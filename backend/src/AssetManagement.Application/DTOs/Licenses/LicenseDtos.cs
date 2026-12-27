using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.DTOs.Licenses;

public class LicenseSeatDto
{
    public Guid Id { get; set; }
    public Guid MasterLicenseId { get; set; }
    public string SeatNumber { get; set; } = string.Empty;
    public LicenseSeatStatus Status { get; set; }
    public string AssignedToType { get; set; } = "unassigned";
    public string? AssignedToId { get; set; }
    public string? AssignedToUser { get; set; }
    public Guid? AssignedToAssetId { get; set; }
    public DateTime? AssignedDate { get; set; }
}

public class MasterLicenseDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public string Category { get; set; } = "Software";
    public string Manufacturer { get; set; } = string.Empty;
    public int TotalSeats { get; set; }
    public int AssignedSeatsCount { get; set; }
    public decimal CostPerSeat { get; set; }
    public DateTime PurchaseDate { get; set; }
    public DateTime? ExpirationDate { get; set; }
    public LicenseStatus Status { get; set; }
    public string? Notes { get; set; }
    public string? ProcurementBatchId { get; set; }
    public List<LicenseSeatDto> Seats { get; set; } = new();
}

public class CreateLicenseDto
{
    public string Name { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public string Category { get; set; } = "Software";
    public string Manufacturer { get; set; } = string.Empty;
    public int TotalSeats { get; set; } = 1;
    public decimal CostPerSeat { get; set; }
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public DateTime? ExpirationDate { get; set; }
    public string? Notes { get; set; }
    public string? ProcurementBatchId { get; set; }
}

public class AssignSeatDto
{
    public Guid SeatId { get; set; }
    public string AssignedToType { get; set; } = "person"; // "person" | "asset"
    public string? AssignedToId { get; set; }
    public string? AssignedToUser { get; set; }
    public Guid? AssignedToAssetId { get; set; }
    public string? Actor { get; set; }
}
