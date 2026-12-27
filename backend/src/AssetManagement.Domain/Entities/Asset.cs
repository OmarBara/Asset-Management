using AssetManagement.Domain.Common;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Domain.Entities;

public class Asset : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string AssetTag { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    
    public AssetStatus Status { get; set; } = AssetStatus.Active;
    
    public string Department { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string? Assignee { get; set; }
    
    public decimal PurchaseCost { get; set; }
    public decimal CurrentValue { get; set; }
    public DateTime PurchaseDate { get; set; }
    public DateTime? WarrantyExpiryDate { get; set; }
    
    public string? Notes { get; set; }
    public string? ProcurementBatchId { get; set; }
    public string? CustodyDocumentUrl { get; set; }
    public string? CustodyDocumentName { get; set; }

    // Navigation properties
    public ICollection<AssetHistoryEvent> History { get; set; } = new List<AssetHistoryEvent>();
    public ICollection<LicenseSeat> AssignedLicenses { get; set; } = new List<LicenseSeat>();
}
