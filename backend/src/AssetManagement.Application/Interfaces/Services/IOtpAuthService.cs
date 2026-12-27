using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;

namespace AssetManagement.Application.Interfaces.Services;

public interface IOtpAuthService
{
    Task<ApiResponse<RequestOtpResultDto>> RequestOtpAsync(RequestOtpDto dto, string? ipAddress = null, CancellationToken cancellationToken = default);
    Task<ApiResponse<PortalAuthResponseDto>> VerifyOtpAsync(VerifyOtpDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<PortalAuthResponseDto>> GetPortalUserAsync(string email, CancellationToken cancellationToken = default);
}
