using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.DTOs.Assets;

public class AssetDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string AssetTag { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string Image { get => ImageUrl; set => ImageUrl = value; }
    public AssetStatus Status { get; set; }
    public string Department { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string? Assignee { get; set; }
    public decimal PurchaseCost { get; set; }
    public decimal CurrentValue { get; set; }
    public DateTime PurchaseDate { get; set; }
    public DateTime? WarrantyExpiryDate { get; set; }
    public string? Notes { get; set; }
    public string? CustodyDocumentUrl { get; set; }
    public string? CustodyDocumentName { get; set; }
    public List<Guid> AssignedLicenseSeatIds { get; set; } = new();
    public List<string> AssignedLicenses 
    { 
        get => AssignedLicenseSeatIds.Select(x => x.ToString()).ToList();
        set => AssignedLicenseSeatIds = value?.Select(Guid.Parse).ToList() ?? new();
    }
}

public class CreateAssetDto
{
    public string Name { get; set; } = string.Empty;
    public string? AssetTag { get; set; }
    public string SerialNumber { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string Type { get; set; } = "Laptop";
    public string? ImageUrl { get; set; }
    public string? Image { get => ImageUrl; set => ImageUrl = value; }
    public AssetStatus Status { get; set; } = AssetStatus.Active;
    public string Department { get; set; } = "General IT";
    public string Location { get; set; } = "Main Office";
    public string? Assignee { get; set; }
    public decimal PurchaseCost { get; set; }
    public decimal? CurrentValue { get; set; }
    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;
    public DateTime? WarrantyExpiryDate { get; set; }
    public string? Notes { get; set; }
    public string? CustodyDocumentUrl { get; set; }
    public string? CustodyDocumentName { get; set; }
    public List<Guid>? AssignedLicenseSeatIds { get; set; }
    public List<string>? AssignedLicenses
    {
        get => AssignedLicenseSeatIds?.Select(x => x.ToString()).ToList();
        set => AssignedLicenseSeatIds = value?.Select(Guid.Parse).ToList();
    }
    public string? Actor { get; set; }
}

public class UpdateAssetDto : CreateAssetDto
{
    public Guid Id { get; set; }
}

public class CheckInAssetDto
{
    public string? Notes { get; set; }
    public string? Actor { get; set; }
}

public class CheckOutAssetDto
{
    public string Assignee { get; set; } = string.Empty;
    public string Department { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string? Condition { get; set; }
    public string? Actor { get; set; }
    public string? DocumentUrl { get; set; }
    public string? DocumentName { get; set; }
}

public class UploadDocumentResultDto
{
    public string FileUrl { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSize { get; set; }
}
