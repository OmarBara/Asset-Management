using AssetManagement.Domain.Common;

namespace AssetManagement.Domain.Entities;

public class Accessory : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Manufacturer { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int TotalQuantity { get; set; }
    public int AvailableQuantity { get; set; }
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; } = 5;
    public string? Notes { get; set; }
}

public class HardwareComponent : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string OrderNumber { get; set; } = string.Empty;
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public int TotalQuantity { get; set; }
    public int AvailableQuantity { get; set; }
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; } = 2;
    public string? Notes { get; set; }
}
