using AssetManagement.Application.DTOs.Assets;
using AssetManagement.Application.DTOs.Common;

namespace AssetManagement.Application.Interfaces.Services;

public interface IAssetService
{
    Task<ApiResponse<IReadOnlyList<AssetDto>>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> GetByTagAsync(string assetTag, CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> CreateAsync(CreateAssetDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> UpdateAsync(UpdateAssetDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> DeleteOrRetireAsync(Guid id, bool permanent = false, string? actor = null, CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> CheckInAsync(Guid id, CheckInAssetDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<AssetDto>> CheckOutAsync(Guid id, CheckOutAssetDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<string>> GetNextAssetTagAsync(string preferredPrefix = "AST-", CancellationToken cancellationToken = default);
    Task<ApiResponse<decimal>> CalculateDepreciationAsync(Guid id, int usefulLifeMonths = 36, CancellationToken cancellationToken = default);
}
