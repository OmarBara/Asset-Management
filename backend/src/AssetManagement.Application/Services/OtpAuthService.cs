using System.Security.Cryptography;
using System.Text;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces;
using Microsoft.Extensions.Logging;

namespace AssetManagement.Application.Services;

public class OtpAuthService : IOtpAuthService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IEmailService _emailService;
    private readonly ITokenGenerator _tokenGenerator;
    private readonly ILogger<OtpAuthService> _logger;

    public OtpAuthService(
        IUnitOfWork unitOfWork,
        IEmailService emailService,
        ITokenGenerator tokenGenerator,
        ILogger<OtpAuthService> logger)
    {
        _unitOfWork = unitOfWork;
        _emailService = emailService;
        _tokenGenerator = tokenGenerator;
        _logger = logger;
    }

    public async Task<ApiResponse<RequestOtpResultDto>> RequestOtpAsync(RequestOtpDto dto, string? ipAddress = null, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@'))
        {
            return ApiResponse<RequestOtpResultDto>.Fail("Please enter a valid work email address.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        // Check if employee account exists and is deactivated/blocked in Azure AD
        var existingUser = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);
        if (existingUser != null && (!existingUser.AccountEnabled || string.Equals(existingUser.Status, "inactive", StringComparison.OrdinalIgnoreCase)))
        {
            return ApiResponse<RequestOtpResultDto>.Fail("Access denied: Your employee account has been deactivated or blocked in Microsoft Entra / Azure AD. Please contact the IT Helpdesk for assistance.");
        }

        // Check recent rate limits (max 5 unexpired requests in last 5 minutes)
        var recentCount = await _unitOfWork.OtpCodes.GetRecentAttemptsCountAsync(normalizedEmail, 5, cancellationToken);
        if (recentCount >= 5)
        {
            return ApiResponse<RequestOtpResultDto>.Fail("Too many verification attempts. Please wait a few minutes before trying again.");
        }

        // Generate a 6-digit numeric OTP
        var rawCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString("D6");
        var codeHash = ComputeHash(rawCode);

        var otpEntity = new OtpCode
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            CodeHash = codeHash,
            ExpiresAt = DateTime.UtcNow.AddMinutes(10),
            Attempts = 0,
            IpAddress = ipAddress,
            CreatedAt = DateTime.UtcNow
        };

        await _unitOfWork.OtpCodes.AddAsync(otpEntity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Send OTP email
        await _emailService.SendOtpEmailAsync(normalizedEmail, rawCode, cancellationToken);

        _logger.LogInformation("Issued OTP code for {Email} (expires in 10 minutes)", normalizedEmail);

        return ApiResponse<RequestOtpResultDto>.Ok(new RequestOtpResultDto
        {
            Sent = true,
            DevCode = rawCode
        }, $"A verification passcode has been sent to your email. (Passcode: {rawCode})");
    }

    public async Task<ApiResponse<PortalAuthResponseDto>> VerifyOtpAsync(VerifyOtpDto dto, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Code))
        {
            return ApiResponse<PortalAuthResponseDto>.Fail("Email and OTP passcode are required.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var rawCode = dto.Code.Trim();

        // Retrieve the most recent unexpired and unused OTP code
        var otpRecord = await _unitOfWork.OtpCodes.GetLatestValidOtpAsync(normalizedEmail, cancellationToken);

        if (otpRecord == null)
        {
            return ApiResponse<PortalAuthResponseDto>.Fail("Invalid or expired verification passcode. Please request a new one.");
        }

        if (otpRecord.Attempts >= 5)
        {
            return ApiResponse<PortalAuthResponseDto>.Fail("Maximum verification attempts exceeded. Please request a new code.");
        }

        var providedHash = ComputeHash(rawCode);
        if (!string.Equals(otpRecord.CodeHash, providedHash, StringComparison.OrdinalIgnoreCase))
        {
            otpRecord.Attempts++;
            _unitOfWork.OtpCodes.Update(otpRecord);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return ApiResponse<PortalAuthResponseDto>.Fail("Incorrect verification passcode. Please verify the 6-digit number.");
        }

        // Mark OTP as used
        otpRecord.UsedAt = DateTime.UtcNow;
        _unitOfWork.OtpCodes.Update(otpRecord);

        // Check if user exists in database
        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user != null && (!user.AccountEnabled || string.Equals(user.Status, "inactive", StringComparison.OrdinalIgnoreCase)))
        {
            return ApiResponse<PortalAuthResponseDto>.Fail("Access denied: Your employee account has been deactivated or blocked in Microsoft Entra / Azure AD. Please contact the IT Helpdesk for assistance.");
        }

        if (user == null)
        {
            // Auto-provision employee profile for new portal users
            var namePart = normalizedEmail.Split('@')[0];
            var formattedName = char.ToUpper(namePart[0]) + (namePart.Length > 1 ? namePart[1..] : "");

            user = new User
            {
                Id = Guid.NewGuid(),
                Name = formattedName,
                Email = normalizedEmail,
                Username = normalizedEmail,
                Role = "Employee",
                Department = "General",
                Location = "Headquarters",
                Status = "active",
                CreatedAt = DateTime.UtcNow
            };

            await _unitOfWork.Users.AddAsync(user, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Generate JWT token
        var token = _tokenGenerator.GenerateAccessToken(user);

        var responseDto = new PortalAuthResponseDto
        {
            Token = token,
            Email = user.Email,
            Name = user.Name,
            Department = user.Department,
            Location = user.Location,
            Role = user.Role
        };

        return ApiResponse<PortalAuthResponseDto>.Ok(responseDto, "Authentication successful. Welcome to IT Support.");
    }

    public async Task<ApiResponse<PortalAuthResponseDto>> GetPortalUserAsync(string email, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);

        if (user == null)
        {
            return ApiResponse<PortalAuthResponseDto>.Fail("User profile not found.");
        }

        return ApiResponse<PortalAuthResponseDto>.Ok(new PortalAuthResponseDto
        {
            Email = user.Email,
            Name = user.Name,
            Department = user.Department,
            Location = user.Location,
            Role = user.Role
        });
    }

    private static string ComputeHash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes);
    }
}
