using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Inventory;
using AssetManagement.Application.DTOs.Licenses;
using AssetManagement.Application.DTOs.Users;

namespace AssetManagement.Application.Interfaces.Services;

public interface ILicenseService
{
    Task<ApiResponse<IReadOnlyList<MasterLicenseDto>>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<MasterLicenseDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ApiResponse<MasterLicenseDto>> CreateAsync(CreateLicenseDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> AssignSeatAsync(AssignSeatDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> RevokeSeatAsync(Guid seatId, string? actor = null, CancellationToken cancellationToken = default);
}

public interface IInventoryService
{
    Task<ApiResponse<IReadOnlyList<AccessoryDto>>> GetAccessoriesAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<AccessoryDto>> CreateAccessoryAsync(CreateAccessoryDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<AccessoryDto>> CheckoutAccessoryAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<AccessoryDto>> CheckinAccessoryAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default);

    Task<ApiResponse<IReadOnlyList<HardwareComponentDto>>> GetComponentsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<HardwareComponentDto>> CreateComponentAsync(CreateHardwareComponentDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<HardwareComponentDto>> CheckoutComponentAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<HardwareComponentDto>> CheckinComponentAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default);
}

public interface IUserService
{
    Task<ApiResponse<IReadOnlyList<UserDto>>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<UserDto>> CreateAsync(CreateUserDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<UserEquipmentCustodyDto>> GetUserCustodyAsync(string userName, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> OffboardUserAsync(string userName, string? actor = null, CancellationToken cancellationToken = default);
}

public interface IReportService
{
    Task<ApiResponse<DashboardMetricsDto>> GetDashboardMetricsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<IReadOnlyList<AssetHistoryDto>>> GetGlobalActivityLogsAsync(int limit = 50, CancellationToken cancellationToken = default);
}
