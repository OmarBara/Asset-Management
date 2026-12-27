using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Inventory;
using AssetManagement.Application.DTOs.Licenses;
using AssetManagement.Application.DTOs.Users;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Application.Mappings;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Enums;
using AssetManagement.Domain.Interfaces;

namespace AssetManagement.Application.Services;

public class LicenseService : ILicenseService
{
    private readonly IUnitOfWork _unitOfWork;

    public LicenseService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ApiResponse<IReadOnlyList<MasterLicenseDto>>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var licenses = await _unitOfWork.Licenses.GetAllAsync(cancellationToken);
        var dtos = licenses.Select(l => l.ToDto()).ToList();
        return ApiResponse<IReadOnlyList<MasterLicenseDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<MasterLicenseDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var license = await _unitOfWork.Licenses.GetWithSeatsAsync(id, cancellationToken);
        if (license == null) return ApiResponse<MasterLicenseDto>.Fail("License not found.");
        return ApiResponse<MasterLicenseDto>.Ok(license.ToDto());
    }

    public async Task<ApiResponse<MasterLicenseDto>> CreateAsync(CreateLicenseDto dto, CancellationToken cancellationToken = default)
    {
        var license = new MasterLicense
        {
            Name = dto.Name,
            Key = dto.Key,
            Category = string.IsNullOrWhiteSpace(dto.Category) ? "Software" : dto.Category,
            Manufacturer = dto.Manufacturer,
            TotalSeats = dto.TotalSeats,
            CostPerSeat = dto.CostPerSeat,
            PurchaseDate = dto.PurchaseDate,
            ExpirationDate = dto.ExpirationDate,
            Notes = dto.Notes,
            ProcurementBatchId = dto.ProcurementBatchId,
            Status = LicenseStatus.Active
        };

        for (int i = 1; i <= dto.TotalSeats; i++)
        {
            license.Seats.Add(new LicenseSeat
            {
                SeatNumber = $"Seat {i:D3}",
                Status = LicenseSeatStatus.Available,
                AssignedToType = "unassigned"
            });
        }

        await _unitOfWork.Licenses.AddAsync(license, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<MasterLicenseDto>.Ok(license.ToDto(), "License created with seats.");
    }

    public async Task<ApiResponse<bool>> AssignSeatAsync(AssignSeatDto dto, CancellationToken cancellationToken = default)
    {
        var seat = await _unitOfWork.Licenses.GetSeatByIdAsync(dto.SeatId, cancellationToken);
        if (seat == null)
            return ApiResponse<bool>.Fail("License seat not found.");

        seat.Status = LicenseSeatStatus.Assigned;
        seat.AssignedToType = string.IsNullOrWhiteSpace(dto.AssignedToType) ? (dto.AssignedToAssetId.HasValue ? "asset" : "person") : dto.AssignedToType;
        seat.AssignedToId = dto.AssignedToId ?? dto.AssignedToUser ?? dto.AssignedToAssetId?.ToString();
        seat.AssignedToUser = dto.AssignedToUser;
        seat.AssignedToAssetId = dto.AssignedToAssetId;
        seat.AssignedDate = DateTime.UtcNow;

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<bool>.Ok(true, "Seat assigned successfully.");
    }

    public async Task<ApiResponse<bool>> RevokeSeatAsync(Guid seatId, string? actor = null, CancellationToken cancellationToken = default)
    {
        var seat = await _unitOfWork.Licenses.GetSeatByIdAsync(seatId, cancellationToken);
        if (seat == null)
            return ApiResponse<bool>.Fail("License seat not found.");

        seat.Status = LicenseSeatStatus.Available;
        seat.AssignedToType = "unassigned";
        seat.AssignedToId = null;
        seat.AssignedToUser = null;
        seat.AssignedToAssetId = null;
        seat.AssignedDate = null;

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true, "Seat revoked successfully.");
    }
}

public class InventoryService : IInventoryService
{
    private readonly IUnitOfWork _unitOfWork;

    public InventoryService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ApiResponse<IReadOnlyList<AccessoryDto>>> GetAccessoriesAsync(CancellationToken cancellationToken = default)
    {
        var items = await _unitOfWork.Accessories.GetAllAsync(cancellationToken);
        return ApiResponse<IReadOnlyList<AccessoryDto>>.Ok(items.Select(a => a.ToDto()).ToList());
    }

    public async Task<ApiResponse<AccessoryDto>> CreateAccessoryAsync(CreateAccessoryDto dto, CancellationToken cancellationToken = default)
    {
        var acc = new Accessory
        {
            Name = dto.Name,
            ImageUrl = dto.ImageUrl ?? dto.Image ?? string.Empty,
            Category = dto.Category,
            ModelNumber = dto.ModelNumber,
            Manufacturer = dto.Manufacturer,
            Location = dto.Location,
            TotalQuantity = dto.TotalQuantity,
            AvailableQuantity = dto.TotalQuantity,
            UnitCost = dto.UnitCost,
            MinAlertQuantity = dto.MinAlertQuantity,
            Notes = dto.Notes
        };
        await _unitOfWork.Accessories.AddAsync(acc, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<AccessoryDto>.Ok(acc.ToDto(), "Accessory created.");
    }

    public async Task<ApiResponse<AccessoryDto>> CheckoutAccessoryAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default)
    {
        var item = await _unitOfWork.Accessories.GetByIdAsync(id, cancellationToken);
        if (item == null) return ApiResponse<AccessoryDto>.Fail("Accessory not found.");
        if (item.AvailableQuantity < dto.Quantity) return ApiResponse<AccessoryDto>.Fail("Not enough available stock.");

        item.AvailableQuantity -= dto.Quantity;
        _unitOfWork.Accessories.Update(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<AccessoryDto>.Ok(item.ToDto(), $"{dto.Quantity} checked out.");
    }

    public async Task<ApiResponse<AccessoryDto>> CheckinAccessoryAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default)
    {
        var item = await _unitOfWork.Accessories.GetByIdAsync(id, cancellationToken);
        if (item == null) return ApiResponse<AccessoryDto>.Fail("Accessory not found.");

        item.AvailableQuantity = Math.Min(item.TotalQuantity, item.AvailableQuantity + dto.Quantity);
        _unitOfWork.Accessories.Update(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<AccessoryDto>.Ok(item.ToDto(), $"{dto.Quantity} checked in.");
    }

    public async Task<ApiResponse<IReadOnlyList<HardwareComponentDto>>> GetComponentsAsync(CancellationToken cancellationToken = default)
    {
        var items = await _unitOfWork.Components.GetAllAsync(cancellationToken);
        return ApiResponse<IReadOnlyList<HardwareComponentDto>>.Ok(items.Select(c => c.ToDto()).ToList());
    }

    public async Task<ApiResponse<HardwareComponentDto>> CreateComponentAsync(CreateHardwareComponentDto dto, CancellationToken cancellationToken = default)
    {
        var comp = new HardwareComponent
        {
            Name = dto.Name,
            SerialNumber = string.IsNullOrWhiteSpace(dto.SerialNumber) ? dto.Serial : dto.SerialNumber,
            Category = dto.Category,
            ModelNumber = dto.ModelNumber,
            Location = dto.Location,
            OrderNumber = dto.OrderNumber,
            PurchaseDate = dto.PurchaseDate,
            TotalQuantity = dto.TotalQuantity,
            AvailableQuantity = dto.TotalQuantity,
            UnitCost = dto.UnitCost,
            MinAlertQuantity = dto.MinAlertQuantity,
            Notes = dto.Notes
        };
        await _unitOfWork.Components.AddAsync(comp, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<HardwareComponentDto>.Ok(comp.ToDto(), "Component created.");
    }

    public async Task<ApiResponse<HardwareComponentDto>> CheckoutComponentAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default)
    {
        var item = await _unitOfWork.Components.GetByIdAsync(id, cancellationToken);
        if (item == null) return ApiResponse<HardwareComponentDto>.Fail("Component not found.");
        if (item.AvailableQuantity < dto.Quantity) return ApiResponse<HardwareComponentDto>.Fail("Not enough available stock.");

        item.AvailableQuantity -= dto.Quantity;
        _unitOfWork.Components.Update(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<HardwareComponentDto>.Ok(item.ToDto(), $"{dto.Quantity} checked out.");
    }

    public async Task<ApiResponse<HardwareComponentDto>> CheckinComponentAsync(Guid id, StockOperationDto dto, CancellationToken cancellationToken = default)
    {
        var item = await _unitOfWork.Components.GetByIdAsync(id, cancellationToken);
        if (item == null) return ApiResponse<HardwareComponentDto>.Fail("Component not found.");

        item.AvailableQuantity = Math.Min(item.TotalQuantity, item.AvailableQuantity + dto.Quantity);
        _unitOfWork.Components.Update(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<HardwareComponentDto>.Ok(item.ToDto(), $"{dto.Quantity} checked in.");
    }
}

public class UserService : IUserService
{
    private readonly IUnitOfWork _unitOfWork;

    public UserService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ApiResponse<IReadOnlyList<UserDto>>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var users = await _unitOfWork.Users.GetAllAsync(cancellationToken);
        return ApiResponse<IReadOnlyList<UserDto>>.Ok(users.Select(u => u.ToDto()).ToList());
    }

    public async Task<ApiResponse<UserDto>> CreateAsync(CreateUserDto dto, CancellationToken cancellationToken = default)
    {
        var existing = await _unitOfWork.Users.GetByEmailAsync(dto.Email, cancellationToken);
        if (existing != null)
            return ApiResponse<UserDto>.Fail("A user with this email already exists.");

        var username = !string.IsNullOrWhiteSpace(dto.Username) 
            ? dto.Username.Trim() 
            : dto.Email.Split('@')[0];

        var user = new User
        {
            Name = dto.Name,
            Email = dto.Email,
            Username = username,
            Department = dto.Department,
            Location = dto.Location ?? "Main Office",
            Role = dto.Role ?? "Staff",
            GroupId = dto.GroupId ?? "general-staff",
            Status = dto.Status ?? "active"
        };
        await _unitOfWork.Users.AddAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<UserDto>.Ok(user.ToDto(), "User created successfully.");
    }

    public async Task<ApiResponse<UserEquipmentCustodyDto>> GetUserCustodyAsync(string userName, CancellationToken cancellationToken = default)
    {
        var users = await _unitOfWork.Users.FindAsync(u => u.Name == userName, cancellationToken);
        var user = users.FirstOrDefault();
        if (user == null)
            return ApiResponse<UserEquipmentCustodyDto>.Fail($"User '{userName}' not found.");

        var assignedAssets = await _unitOfWork.Assets.GetByAssigneeAsync(userName, cancellationToken);
        var assignedSeats = await _unitOfWork.Licenses.GetSeatsByAssigneeAsync(userName, cancellationToken);

        var custody = new UserEquipmentCustodyDto
        {
            User = user.ToDto(),
            AssignedAssets = assignedAssets.Select(a => a.ToDto()).ToList(),
            AssignedLicenseSeats = assignedSeats.Select(s => s.ToDto()).ToList()
        };

        return ApiResponse<UserEquipmentCustodyDto>.Ok(custody);
    }

    public async Task<ApiResponse<bool>> OffboardUserAsync(string userName, string? actor = null, CancellationToken cancellationToken = default)
    {
        var custodyResponse = await GetUserCustodyAsync(userName, cancellationToken);
        if (!custodyResponse.Success || custodyResponse.Data == null)
            return ApiResponse<bool>.Fail("User not found for offboarding.");

        // Check in all hardware assets
        foreach (var asset in custodyResponse.Data.AssignedAssets)
        {
            var entity = await _unitOfWork.Assets.GetByIdAsync(asset.Id, cancellationToken);
            if (entity != null)
            {
                entity.Assignee = null;
                var evt = new AssetHistoryEvent
                {
                    AssetId = entity.Id,
                    Type = HistoryEventType.Checkin,
                    Description = $"Asset returned automatically during offboarding of {userName}",
                    AssignedBy = actor ?? "System",
                    ChangedFrom = userName,
                    ChangedTo = "IT Stock"
                };
                _unitOfWork.Assets.Update(entity);
                await _unitOfWork.History.AddAsync(evt, cancellationToken);
            }
        }

        // Revoke all license seats directly
        foreach (var seatDto in custodyResponse.Data.AssignedLicenseSeats)
        {
            var seat = await _unitOfWork.Licenses.GetSeatByIdAsync(seatDto.Id, cancellationToken);
            if (seat != null)
            {
                seat.Status = LicenseSeatStatus.Available;
                seat.AssignedToType = "unassigned";
                seat.AssignedToId = null;
                seat.AssignedToUser = null;
                seat.AssignedToAssetId = null;
                seat.AssignedDate = null;
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true, $"Successfully offboarded {userName} and returned all custody items.");
    }
}

public class ReportService : IReportService
{
    private readonly IUnitOfWork _unitOfWork;

    public ReportService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ApiResponse<DashboardMetricsDto>> GetDashboardMetricsAsync(CancellationToken cancellationToken = default)
    {
        var allAssets = await _unitOfWork.Assets.GetAllAsync(cancellationToken);
        var licenses = await _unitOfWork.Licenses.GetAllAsync(cancellationToken);
        var accessories = await _unitOfWork.Accessories.GetAllAsync(cancellationToken);
        var components = await _unitOfWork.Components.GetAllAsync(cancellationToken);
        var expiring = await _unitOfWork.Assets.GetExpiringWarrantiesAsync(60, cancellationToken);

        decimal assetVal = allAssets.Sum(a => a.PurchaseCost);
        decimal accVal = accessories.Sum(a => a.TotalQuantity * a.UnitCost);
        decimal compVal = components.Sum(c => c.TotalQuantity * c.UnitCost);

        var metrics = new DashboardMetricsDto
        {
            TotalAssets = allAssets.Count,
            DeployedAssetsCount = allAssets.Count(a => a.Status == AssetStatus.Active && !string.IsNullOrEmpty(a.Assignee)),
            InStockAssetsCount = allAssets.Count(a => a.Status == AssetStatus.Active && string.IsNullOrEmpty(a.Assignee)),
            MaintenanceAssetsCount = allAssets.Count(a => a.Status == AssetStatus.Maintenance),
            RetiredAssetsCount = allAssets.Count(a => a.Status == AssetStatus.Retired),
            TotalLicensesCount = licenses.Count,
            TotalAccessoriesCount = accessories.Count,
            TotalComponentsCount = components.Count,
            TotalInventoryValue = assetVal + accVal + compVal,
            ExpiringWarranties = expiring.Select(a => a.ToDto()).ToList()
        };

        return ApiResponse<DashboardMetricsDto>.Ok(metrics);
    }

    public async Task<ApiResponse<IReadOnlyList<AssetHistoryDto>>> GetGlobalActivityLogsAsync(int limit = 50, CancellationToken cancellationToken = default)
    {
        var logs = await _unitOfWork.History.GetRecentGlobalLogsAsync(limit, cancellationToken);
        return ApiResponse<IReadOnlyList<AssetHistoryDto>>.Ok(logs.Select(l => l.ToDto()).ToList());
    }
}
