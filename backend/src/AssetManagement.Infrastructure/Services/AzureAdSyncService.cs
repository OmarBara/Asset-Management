using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Text.Json;
using AssetManagement.Application.DTOs.Azure;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace AssetManagement.Infrastructure.Services;

public class AzureAdSyncService : IAzureAdSyncService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IConfiguration _configuration;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<AzureAdSyncService> _logger;

    // Stateful simulation cache for testing without live Azure credentials
    private static readonly ConcurrentDictionary<string, AzureAdUserDto> _mockAzureDirectory = new(StringComparer.OrdinalIgnoreCase);
    private static DateTime? _lastSyncTimestamp;

    static AzureAdSyncService()
    {
        InitializeMockDirectory();
    }

    public AzureAdSyncService(
        IUnitOfWork unitOfWork,
        IConfiguration configuration,
        IHttpClientFactory httpClientFactory,
        ILogger<AzureAdSyncService> logger)
    {
        _unitOfWork = unitOfWork;
        _configuration = configuration;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    private AzureAdOptions GetOptions()
    {
        var options = new AzureAdOptions();
        _configuration.GetSection("AzureAd").Bind(options);

        // Fallback checks: if TenantId/ClientId are empty or dummy placeholders, use mock mode
        if (string.IsNullOrWhiteSpace(options.TenantId) || 
            options.TenantId == "00000000-0000-0000-0000-000000000000" ||
            string.IsNullOrWhiteSpace(options.ClientId) ||
            string.IsNullOrWhiteSpace(options.ClientSecret))
        {
            options.UseMockForTesting = true;
        }

        return options;
    }

    public async Task<ApiResponse<AzureSyncStatusDto>> GetSyncStatusAsync(CancellationToken cancellationToken = default)
    {
        var options = GetOptions();
        var allUsers = await _unitOfWork.Users.GetAllAsync(cancellationToken);
        var userList = allUsers.ToList();

        var activeCount = userList.Count(u => u.AccountEnabled && string.Equals(u.Status, "active", StringComparison.OrdinalIgnoreCase));
        var deactivatedCount = userList.Count(u => !u.AccountEnabled || string.Equals(u.Status, "inactive", StringComparison.OrdinalIgnoreCase));

        var statusDto = new AzureSyncStatusDto
        {
            IsMockMode = options.UseMockForTesting,
            TenantConfigured = !string.IsNullOrWhiteSpace(options.TenantId) && options.TenantId != "00000000-0000-0000-0000-000000000000",
            TenantId = string.IsNullOrWhiteSpace(options.TenantId) ? "Simulation Tenant (Test Mode)" : options.TenantId,
            AutoDeactivateEnabled = options.AutoDeactivateEmployees,
            LastSyncTime = _lastSyncTimestamp,
            TotalUsers = userList.Count,
            ActiveUsers = activeCount,
            DeactivatedUsers = deactivatedCount
        };

        return ApiResponse<AzureSyncStatusDto>.Ok(statusDto);
    }

    public async Task<ApiResponse<List<AzureAdUserDto>>> GetAzureUsersPreviewAsync(CancellationToken cancellationToken = default)
    {
        var options = GetOptions();
        if (options.UseMockForTesting)
        {
            return ApiResponse<List<AzureAdUserDto>>.Ok(_mockAzureDirectory.Values.ToList());
        }

        try
        {
            var liveUsers = await FetchUsersFromMicrosoftGraphAsync(options, cancellationToken);
            return ApiResponse<List<AzureAdUserDto>>.Ok(liveUsers);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to preview users from Microsoft Graph API");
            return ApiResponse<List<AzureAdUserDto>>.Fail($"Microsoft Graph API error: {ex.Message}");
        }
    }

    public async Task<ApiResponse<AzureSyncResultDto>> SyncUsersAsync(CancellationToken cancellationToken = default)
    {
        var options = GetOptions();
        List<AzureAdUserDto> azureUsers;

        if (options.UseMockForTesting)
        {
            _logger.LogInformation("Executing Azure AD Sync using simulated enterprise directory (Mock Mode).");
            azureUsers = _mockAzureDirectory.Values.ToList();
        }
        else
        {
            try
            {
                _logger.LogInformation("Executing Azure AD Sync with Microsoft Graph API for Tenant {TenantId}...", options.TenantId);
                azureUsers = await FetchUsersFromMicrosoftGraphAsync(options, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to connect to Microsoft Graph API. Tenant: {TenantId}", options.TenantId);
                return ApiResponse<AzureSyncResultDto>.Fail($"Azure AD Graph API sync failed: {ex.Message}. Tip: Enable 'UseMockForTesting' in appsettings.json to test without live Azure credentials.");
            }
        }

        var result = await ApplyAzureUsersSyncAsync(azureUsers, options, cancellationToken);
        _lastSyncTimestamp = DateTime.UtcNow;

        return ApiResponse<AzureSyncResultDto>.Ok(result, result.Message);
    }

    public async Task<ApiResponse<AzureSyncResultDto>> SimulateUserStatusAsync(AzureSimulationRequestDto request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return ApiResponse<AzureSyncResultDto>.Fail("Employee email is required for simulation.");
        }

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        // Update or add user in simulated Azure directory
        if (_mockAzureDirectory.TryGetValue(normalizedEmail, out var existingMock))
        {
            existingMock.AccountEnabled = request.AccountEnabled;
            if (!string.IsNullOrWhiteSpace(request.DisplayName)) existingMock.DisplayName = request.DisplayName;
            if (!string.IsNullOrWhiteSpace(request.Department)) existingMock.Department = request.Department;
            if (!string.IsNullOrWhiteSpace(request.JobTitle)) existingMock.JobTitle = request.JobTitle;
        }
        else
        {
            var namePart = normalizedEmail.Split('@')[0];
            var newMock = new AzureAdUserDto
            {
                Id = Guid.NewGuid().ToString(),
                DisplayName = request.DisplayName ?? (char.ToUpper(namePart[0]) + (namePart.Length > 1 ? namePart[1..] : "")),
                UserPrincipalName = normalizedEmail,
                Mail = normalizedEmail,
                AccountEnabled = request.AccountEnabled,
                Department = request.Department ?? "Operations",
                JobTitle = request.JobTitle ?? "Employee",
                OfficeLocation = "HQ - Floor 1"
            };
            _mockAzureDirectory[normalizedEmail] = newMock;
        }

        _logger.LogInformation("Simulation updated Azure AD account for {Email}: AccountEnabled={Enabled}", normalizedEmail, request.AccountEnabled);

        // Run sync immediately to reflect this change
        var options = GetOptions();
        options.UseMockForTesting = true; // Ensure simulation sync runs in mock mode
        var syncResult = await ApplyAzureUsersSyncAsync(_mockAzureDirectory.Values.ToList(), options, cancellationToken);
        _lastSyncTimestamp = DateTime.UtcNow;

        var stateDesc = request.AccountEnabled ? "ENABLED (Active)" : "BLOCKED / DISABLED (Deactivated)";
        syncResult.Message = $"Simulation successful: Account '{normalizedEmail}' set to {stateDesc} in Azure. Sync processed.";

        return ApiResponse<AzureSyncResultDto>.Ok(syncResult, syncResult.Message);
    }

    private async Task<AzureSyncResultDto> ApplyAzureUsersSyncAsync(
        List<AzureAdUserDto> azureUsers, 
        AzureAdOptions options, 
        CancellationToken cancellationToken)
    {
        var result = new AzureSyncResultDto
        {
            TotalFoundInAzure = azureUsers.Count,
            IsMockMode = options.UseMockForTesting,
            SyncedAt = DateTime.UtcNow
        };

        var allLocalUsers = (await _unitOfWork.Users.GetAllAsync(cancellationToken)).ToList();
        var allAssets = (await _unitOfWork.Assets.GetAllAsync(cancellationToken)).ToList();

        foreach (var azureUser in azureUsers)
        {
            var email = azureUser.EffectiveEmail.Trim().ToLowerInvariant();
            
            // Match by AzureObjectId first, then by Email or Username
            var localUser = allLocalUsers.FirstOrDefault(u => 
                (!string.IsNullOrEmpty(u.AzureObjectId) && string.Equals(u.AzureObjectId, azureUser.Id, StringComparison.OrdinalIgnoreCase)) ||
                string.Equals(u.Email, email, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(u.Username, email, StringComparison.OrdinalIgnoreCase));

            // Find assigned assets for this employee (by Assignee name or email)
            var userAssets = localUser != null
                ? allAssets.Where(a => 
                    !string.IsNullOrWhiteSpace(a.Assignee) && (
                        string.Equals(a.Assignee, localUser.Name, StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(a.Assignee, localUser.Email, StringComparison.OrdinalIgnoreCase) ||
                        (!string.IsNullOrWhiteSpace(localUser.Email) && a.Assignee.ToLower().Contains(localUser.Email.ToLower()))
                    )).ToList()
                : new List<Asset>();

            var assetTags = userAssets.Select(a => $"{a.AssetTag} ({a.Name})").ToList();

            if (localUser != null)
            {
                // User already exists in AssetFlow database
                localUser.AzureObjectId = azureUser.Id;
                localUser.SyncSource = "AzureAd";
                localUser.LastAzureSyncAt = DateTime.UtcNow;

                if (!azureUser.AccountEnabled)
                {
                    // ACCOUNT IS DISABLED / BLOCKED IN AZURE AD
                    var wasActive = localUser.AccountEnabled && string.Equals(localUser.Status, "active", StringComparison.OrdinalIgnoreCase);

                    if (options.AutoDeactivateEmployees)
                    {
                        localUser.AccountEnabled = false;
                        localUser.Status = "inactive";
                    }

                    string? alert = null;
                    if (assetTags.Any())
                    {
                        alert = $"⚠️ OFFBOARDING ALERT: User has {assetTags.Count} assigned asset(s): [{string.Join(", ", assetTags)}]. Recovery required!";
                    }

                    result.Details.Add(new AzureUserSyncDetailDto
                    {
                        Email = email,
                        DisplayName = localUser.Name,
                        Action = wasActive ? "Deactivated" : "AlreadyInactive",
                        AccountEnabled = false,
                        AssignedAssetsCount = assetTags.Count,
                        AssignedAssetTags = assetTags,
                        OffboardingAlert = alert
                    });

                    if (wasActive)
                    {
                        result.DeactivatedCount++;
                        _logger.LogWarning("Azure AD Sync: User {Email} was deactivated because account is disabled in Azure. Has {Count} assigned assets.", email, assetTags.Count);
                    }

                    _unitOfWork.Users.Update(localUser);
                }
                else
                {
                    // ACCOUNT IS ACTIVE IN AZURE AD
                    var wasInactive = !localUser.AccountEnabled || string.Equals(localUser.Status, "inactive", StringComparison.OrdinalIgnoreCase);

                    if (wasInactive)
                    {
                        localUser.AccountEnabled = true;
                        localUser.Status = "active";
                        result.ReactivatedCount++;
                        result.Details.Add(new AzureUserSyncDetailDto
                        {
                            Email = email,
                            DisplayName = localUser.Name,
                            Action = "Reactivated",
                            AccountEnabled = true,
                            AssignedAssetsCount = assetTags.Count,
                            AssignedAssetTags = assetTags
                        });
                        _logger.LogInformation("Azure AD Sync: User {Email} was reactivated because account is active in Azure.", email);
                    }
                    else
                    {
                        // Update profile fields
                        if (!string.IsNullOrWhiteSpace(azureUser.Department)) localUser.Department = azureUser.Department;
                        if (!string.IsNullOrWhiteSpace(azureUser.OfficeLocation)) localUser.Location = azureUser.OfficeLocation;
                        if (!string.IsNullOrWhiteSpace(azureUser.JobTitle)) localUser.JobTitle = azureUser.JobTitle;

                        result.UpdatedCount++;
                        result.Details.Add(new AzureUserSyncDetailDto
                        {
                            Email = email,
                            DisplayName = localUser.Name,
                            Action = "Updated",
                            AccountEnabled = true,
                            AssignedAssetsCount = assetTags.Count,
                            AssignedAssetTags = assetTags
                        });
                    }

                    _unitOfWork.Users.Update(localUser);
                }
            }
            else
            {
                // USER DOES NOT EXIST IN ASSETFLOW
                if (azureUser.AccountEnabled)
                {
                    // Provision new user from Azure
                    var newUser = new User
                    {
                        Id = Guid.NewGuid(),
                        AzureObjectId = azureUser.Id,
                        Name = !string.IsNullOrWhiteSpace(azureUser.DisplayName) ? azureUser.DisplayName : email.Split('@')[0],
                        Email = email,
                        Username = email,
                        PasswordHash = "", // Azure users use SSO/OTP auth
                        Department = azureUser.Department ?? "General",
                        Location = azureUser.OfficeLocation ?? "Headquarters",
                        Role = options.DefaultRoleForNewUsers,
                        Status = "active",
                        AccountEnabled = true,
                        JobTitle = azureUser.JobTitle,
                        SyncSource = "AzureAd",
                        LastAzureSyncAt = DateTime.UtcNow,
                        CreatedAt = DateTime.UtcNow
                    };

                    await _unitOfWork.Users.AddAsync(newUser, cancellationToken);
                    result.CreatedCount++;
                    result.Details.Add(new AzureUserSyncDetailDto
                    {
                        Email = email,
                        DisplayName = newUser.Name,
                        Action = "Created",
                        AccountEnabled = true,
                        AssignedAssetsCount = 0
                    });

                    _logger.LogInformation("Azure AD Sync: Auto-provisioned new employee {Email} ({Name}) from Azure directory.", email, newUser.Name);
                }
                else
                {
                    result.Details.Add(new AzureUserSyncDetailDto
                    {
                        Email = email,
                        DisplayName = azureUser.DisplayName,
                        Action = "Ignored",
                        AccountEnabled = false,
                        AssignedAssetsCount = 0,
                        OffboardingAlert = "Disabled in Azure; skipped provisioning."
                    });
                }
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        result.Message = $"Azure AD sync completed. Found: {result.TotalFoundInAzure}, Created: {result.CreatedCount}, Updated: {result.UpdatedCount}, Deactivated: {result.DeactivatedCount}, Reactivated: {result.ReactivatedCount}.";
        return result;
    }

    private async Task<List<AzureAdUserDto>> FetchUsersFromMicrosoftGraphAsync(AzureAdOptions options, CancellationToken cancellationToken)
    {
        var httpClient = _httpClientFactory.CreateClient();

        // Step 1: Acquire OAuth2 access token via Client Credentials Grant
        var tokenUrl = $"{options.Authority.TrimEnd('/')}/{options.TenantId}/oauth2/v2.0/token";
        var tokenRequest = new HttpRequestMessage(HttpMethod.Post, tokenUrl)
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = options.ClientId,
                ["client_secret"] = options.ClientSecret,
                ["scope"] = "https://graph.microsoft.com/.default",
                ["grant_type"] = "client_credentials"
            })
        };

        var tokenResponse = await httpClient.SendAsync(tokenRequest, cancellationToken);
        if (!tokenResponse.IsSuccessStatusCode)
        {
            var err = await tokenResponse.Content.ReadAsStringAsync(cancellationToken);
            throw new InvalidOperationException($"Failed to acquire OAuth2 token from Azure AD: {tokenResponse.StatusCode} - {err}");
        }

        using var tokenDoc = await JsonDocument.ParseAsync(await tokenResponse.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
        var accessToken = tokenDoc.RootElement.GetProperty("access_token").GetString()
            ?? throw new InvalidOperationException("Azure AD token response did not contain 'access_token'.");

        // Step 2: Query Microsoft Graph Users
        var usersList = new List<AzureAdUserDto>();
        var graphUrl = $"{options.GraphEndpoint.TrimEnd('/')}/users?$select=id,displayName,userPrincipalName,mail,accountEnabled,jobTitle,department,officeLocation,mobilePhone&$top=999";

        while (!string.IsNullOrEmpty(graphUrl))
        {
            var graphRequest = new HttpRequestMessage(HttpMethod.Get, graphUrl);
            graphRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

            var graphResponse = await httpClient.SendAsync(graphRequest, cancellationToken);
            if (!graphResponse.IsSuccessStatusCode)
            {
                var err = await graphResponse.Content.ReadAsStringAsync(cancellationToken);
                throw new InvalidOperationException($"Microsoft Graph API call failed: {graphResponse.StatusCode} - {err}");
            }

            using var graphDoc = await JsonDocument.ParseAsync(await graphResponse.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
            var root = graphDoc.RootElement;

            if (root.TryGetProperty("value", out var valueArray) && valueArray.ValueKind == JsonValueKind.Array)
            {
                foreach (var userElem in valueArray.EnumerateArray())
                {
                    var id = userElem.TryGetProperty("id", out var idProp) ? idProp.GetString() ?? "" : "";
                    var displayName = userElem.TryGetProperty("displayName", out var dnProp) ? dnProp.GetString() ?? "" : "";
                    var upn = userElem.TryGetProperty("userPrincipalName", out var upnProp) ? upnProp.GetString() ?? "" : "";
                    var mail = userElem.TryGetProperty("mail", out var mProp) && mProp.ValueKind == JsonValueKind.String ? mProp.GetString() : null;
                    var accountEnabled = !userElem.TryGetProperty("accountEnabled", out var aeProp) || aeProp.GetBoolean();
                    var jobTitle = userElem.TryGetProperty("jobTitle", out var jtProp) && jtProp.ValueKind == JsonValueKind.String ? jtProp.GetString() : null;
                    var department = userElem.TryGetProperty("department", out var depProp) && depProp.ValueKind == JsonValueKind.String ? depProp.GetString() : null;
                    var officeLocation = userElem.TryGetProperty("officeLocation", out var offProp) && offProp.ValueKind == JsonValueKind.String ? offProp.GetString() : null;
                    var mobilePhone = userElem.TryGetProperty("mobilePhone", out var mobProp) && mobProp.ValueKind == JsonValueKind.String ? mobProp.GetString() : null;

                    usersList.Add(new AzureAdUserDto
                    {
                        Id = id,
                        DisplayName = displayName,
                        UserPrincipalName = upn,
                        Mail = mail,
                        AccountEnabled = accountEnabled,
                        JobTitle = jobTitle,
                        Department = department,
                        OfficeLocation = officeLocation,
                        MobilePhone = mobilePhone
                    });
                }
            }

            // Check for next page
            graphUrl = root.TryGetProperty("@odata.nextLink", out var nextLink) ? nextLink.GetString() : null;
        }

        return usersList;
    }

    private static void InitializeMockDirectory()
    {
        var initialUsers = new List<AzureAdUserDto>
        {
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000001",
                DisplayName = "System Administrator",
                UserPrincipalName = "admin@company.com",
                Mail = "admin@company.com",
                AccountEnabled = true,
                JobTitle = "Principal IT Architect",
                Department = "IT Infrastructure",
                OfficeLocation = "HQ - Floor 2"
            },
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000002",
                DisplayName = "Sarah Johnson",
                UserPrincipalName = "sarah.j@company.com",
                Mail = "sarah.j@company.com",
                AccountEnabled = true,
                JobTitle = "Senior Lead Architect",
                Department = "Engineering",
                OfficeLocation = "HQ - Floor 2"
            },
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000003",
                DisplayName = "Mike Peters",
                UserPrincipalName = "mike.p@company.com",
                Mail = "mike.p@company.com",
                AccountEnabled = true,
                JobTitle = "Backend Engineer",
                Department = "Engineering",
                OfficeLocation = "HQ - Floor 1"
            },
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000004",
                DisplayName = "Alex Rivera",
                UserPrincipalName = "alex.r@company.com",
                Mail = "alex.r@company.com",
                AccountEnabled = true,
                JobTitle = "Product Designer",
                Department = "Design",
                OfficeLocation = "HQ - Floor 3"
            },
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000005",
                DisplayName = "John Doe",
                UserPrincipalName = "john.doe@company.com",
                Mail = "john.doe@company.com",
                AccountEnabled = true,
                JobTitle = "Field Operations Specialist",
                Department = "Operations",
                OfficeLocation = "HQ - Floor 1"
            },
            new()
            {
                Id = "a1111111-0000-0000-0000-000000000006",
                DisplayName = "Emily Watson",
                UserPrincipalName = "emily.watson@company.com",
                Mail = "emily.watson@company.com",
                AccountEnabled = true,
                JobTitle = "Product Manager",
                Department = "Product",
                OfficeLocation = "HQ - Floor 2"
            }
        };

        foreach (var u in initialUsers)
        {
            _mockAzureDirectory[u.EffectiveEmail.ToLowerInvariant()] = u;
        }
    }
}
