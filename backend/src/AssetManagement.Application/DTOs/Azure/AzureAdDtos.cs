namespace AssetManagement.Application.DTOs.Azure;

public class AzureAdOptions
{
    public string TenantId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientSecret { get; set; } = string.Empty;
    public string Authority { get; set; } = "https://login.microsoftonline.com";
    public string GraphEndpoint { get; set; } = "https://graph.microsoft.com/v1.0";
    public bool UseMockForTesting { get; set; } = true;
    public bool AutoDeactivateEmployees { get; set; } = true;
    public string DefaultRoleForNewUsers { get; set; } = "Staff";
}

public class AzureAdUserDto
{
    public string Id { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string UserPrincipalName { get; set; } = string.Empty;
    public string? Mail { get; set; }
    public bool AccountEnabled { get; set; } = true;
    public string? JobTitle { get; set; }
    public string? Department { get; set; }
    public string? OfficeLocation { get; set; }
    public string? MobilePhone { get; set; }

    public string EffectiveEmail => !string.IsNullOrWhiteSpace(Mail) ? Mail : UserPrincipalName;
}

public class AzureUserSyncDetailDto
{
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // "Created", "Updated", "Deactivated", "Reactivated", "NoChange"
    public bool AccountEnabled { get; set; } = true;
    public int AssignedAssetsCount { get; set; }
    public List<string> AssignedAssetTags { get; set; } = new();
    public string? OffboardingAlert { get; set; }
}

public class AzureSyncResultDto
{
    public int TotalFoundInAzure { get; set; }
    public int CreatedCount { get; set; }
    public int UpdatedCount { get; set; }
    public int DeactivatedCount { get; set; }
    public int ReactivatedCount { get; set; }
    public DateTime SyncedAt { get; set; } = DateTime.UtcNow;
    public bool IsMockMode { get; set; }
    public string Message { get; set; } = string.Empty;
    public List<AzureUserSyncDetailDto> Details { get; set; } = new();
}

public class AzureSimulationRequestDto
{
    public string Email { get; set; } = string.Empty;
    public bool AccountEnabled { get; set; }
    public string? DisplayName { get; set; }
    public string? Department { get; set; }
    public string? JobTitle { get; set; }
}

public class AzureSyncStatusDto
{
    public bool IsMockMode { get; set; }
    public bool TenantConfigured { get; set; }
    public string TenantId { get; set; } = string.Empty;
    public bool AutoDeactivateEnabled { get; set; }
    public DateTime? LastSyncTime { get; set; }
    public int TotalUsers { get; set; }
    public int ActiveUsers { get; set; }
    public int DeactivatedUsers { get; set; }
}
