using AssetManagement.Application.DTOs.Azure;
using AssetManagement.Application.DTOs.Common;

namespace AssetManagement.Application.Interfaces.Services;

public interface IAzureAdSyncService
{
    Task<ApiResponse<AzureSyncResultDto>> SyncUsersAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<AzureSyncStatusDto>> GetSyncStatusAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<AzureSyncResultDto>> SimulateUserStatusAsync(AzureSimulationRequestDto request, CancellationToken cancellationToken = default);
    Task<ApiResponse<List<AzureAdUserDto>>> GetAzureUsersPreviewAsync(CancellationToken cancellationToken = default);
}
