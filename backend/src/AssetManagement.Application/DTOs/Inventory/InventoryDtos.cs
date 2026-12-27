using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.DTOs.Inventory;

public class AccessoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string Image { get => ImageUrl; set => ImageUrl = value; }
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Manufacturer { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int TotalQuantity { get; set; }
    public int TotalQty { get => TotalQuantity; set => TotalQuantity = value; }
    public int AvailableQuantity { get; set; }
    public int CheckedOutQty => TotalQuantity - AvailableQuantity;
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; }
    public int MinQty { get => MinAlertQuantity; set => MinAlertQuantity = value; }
    public string? Notes { get; set; }
}

public class CreateAccessoryDto
{
    public string Name { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public string? Image { get => ImageUrl; set => ImageUrl = value; }
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Manufacturer { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int TotalQuantity { get; set; }
    public int TotalQty { get => TotalQuantity; set => TotalQuantity = value; }
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; } = 5;
    public int MinQty { get => MinAlertQuantity; set => MinAlertQuantity = value; }
    public string? Notes { get; set; }
}

public class HardwareComponentDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Serial { get => SerialNumber; set => SerialNumber = value; }
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string OrderNumber { get; set; } = string.Empty;
    public DateTime PurchaseDate { get; set; }
    public int TotalQuantity { get; set; }
    public int TotalQty { get => TotalQuantity; set => TotalQuantity = value; }
    public int AvailableQuantity { get; set; }
    public int RemainingQty { get => AvailableQuantity; set => AvailableQuantity = value; }
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; }
    public int MinQty { get => MinAlertQuantity; set => MinAlertQuantity = value; }
    public string? Notes { get; set; }
}

public class CreateHardwareComponentDto
{
    public string Name { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Serial { get => SerialNumber; set => SerialNumber = value; }
    public string Category { get; set; } = string.Empty;
    public string ModelNumber { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string OrderNumber { get; set; } = string.Empty;
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public int TotalQuantity { get; set; }
    public int TotalQty { get => TotalQuantity; set => TotalQuantity = value; }
    public decimal UnitCost { get; set; }
    public int MinAlertQuantity { get; set; } = 2;
    public int MinQty { get => MinAlertQuantity; set => MinAlertQuantity = value; }
    public string? Notes { get; set; }
}

public class StockOperationDto
{
    public int Quantity { get; set; } = 1;
    public string? Assignee { get; set; }
    public string? Notes { get; set; }
    public string? Actor { get; set; }
}
