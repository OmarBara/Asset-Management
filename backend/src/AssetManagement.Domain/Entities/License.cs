using AssetManagement.Domain.Common;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Domain.Entities;

public class MasterLicense : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public string Category { get; set; } = "Software";
    public string Manufacturer { get; set; } = string.Empty;
    public int TotalSeats { get; set; }
    public decimal CostPerSeat { get; set; }
    public DateTime PurchaseDate { get; set; }
    public DateTime? ExpirationDate { get; set; }
    public LicenseStatus Status { get; set; } = LicenseStatus.Active;
    public string? Notes { get; set; }
    public string? ProcurementBatchId { get; set; }

    public ICollection<LicenseSeat> Seats { get; set; } = new List<LicenseSeat>();
}

public class LicenseSeat : BaseEntity
{
    public Guid MasterLicenseId { get; set; }
    public MasterLicense? MasterLicense { get; set; }

    public string SeatNumber { get; set; } = string.Empty;
    public LicenseSeatStatus Status { get; set; } = LicenseSeatStatus.Available;

    public string AssignedToType { get; set; } = "unassigned"; // "person" | "asset" | "unassigned"
    public string? AssignedToId { get; set; } // Person name or Asset ID
    public string? AssignedToUser { get; set; }
    public Guid? AssignedToAssetId { get; set; }
    public Asset? AssignedToAsset { get; set; }
    public DateTime? AssignedDate { get; set; }
}
