using AssetManagement.Application.DTOs.Assets;
using AssetManagement.Application.DTOs.Licenses;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.DTOs.Users;

public class UserDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Department { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string Role { get; set; } = "Staff";
    public string GroupId { get; set; } = string.Empty;
    public string Status { get; set; } = "active";
    public string? AzureObjectId { get; set; }
    public bool AccountEnabled { get; set; } = true;
    public string? JobTitle { get; set; }
    public DateTime? LastAzureSyncAt { get; set; }
    public string SyncSource { get; set; } = "Local";
}

public class CreateUserDto
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Username { get; set; }
    public string Department { get; set; } = string.Empty;
    public string? Location { get; set; } = "Main Office";
    public string Role { get; set; } = "Staff";
    public string? GroupId { get; set; } = "general-staff";
    public string? Status { get; set; } = "active";
}

public class UserEquipmentCustodyDto
{
    public UserDto User { get; set; } = new();
    public List<AssetDto> AssignedAssets { get; set; } = new();
    public List<LicenseSeatDto> AssignedLicenseSeats { get; set; } = new();
}

public class AssetHistoryDto
{
    public Guid Id { get; set; }
    public Guid AssetId { get; set; }
    public DateTime EventDate { get; set; }
    public DateTime Date => EventDate;
    public HistoryEventType Type { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? AssignedTo { get; set; }
    public string? AssignedBy { get; set; }
    public string? Department { get; set; }
    public string? FromDepartment { get; set; }
    public string? Location { get; set; }
    public string? FromLocation { get; set; }
    public string? Status { get; set; }
    public string? FromStatus { get; set; }
    public string? Condition { get; set; }
    public string? Notes { get; set; }
    public string? TicketNumber { get; set; }
    public string? AssignmentDuration { get; set; }
    public DateTime? ExpectedReturnDate { get; set; }
    public string? AcknowledgedBy { get; set; }
    public string? ChangedFrom { get; set; }
    public string? ChangedTo { get; set; }
    public string? DocumentUrl { get; set; }
    public string? DocumentName { get; set; }
}

public class DashboardMetricsDto
{
    public int TotalAssets { get; set; }
    public int DeployedAssetsCount { get; set; }
    public int InStockAssetsCount { get; set; }
    public int MaintenanceAssetsCount { get; set; }
    public int RetiredAssetsCount { get; set; }
    public int TotalLicensesCount { get; set; }
    public int TotalAccessoriesCount { get; set; }
    public int TotalComponentsCount { get; set; }
    public decimal TotalInventoryValue { get; set; }
    public List<AssetDto> ExpiringWarranties { get; set; } = new();
}
