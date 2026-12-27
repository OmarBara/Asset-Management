using AssetManagement.Application.DTOs.Assets;
using AssetManagement.Application.DTOs.Inventory;
using AssetManagement.Application.DTOs.Licenses;
using AssetManagement.Application.DTOs.Users;
using AssetManagement.Domain.Entities;

namespace AssetManagement.Application.Mappings;

public static class MappingExtensions
{
    public static AssetDto ToDto(this Asset entity) => new()
    {
        Id = entity.Id,
        Name = entity.Name,
        AssetTag = entity.AssetTag,
        SerialNumber = entity.SerialNumber,
        Model = entity.Model,
        Type = entity.Type,
        ImageUrl = entity.ImageUrl,
        Status = entity.Status,
        Department = entity.Department,
        Location = entity.Location,
        Assignee = entity.Assignee,
        PurchaseCost = entity.PurchaseCost,
        CurrentValue = entity.CurrentValue,
        PurchaseDate = entity.PurchaseDate,
        WarrantyExpiryDate = entity.WarrantyExpiryDate,
        Notes = entity.Notes,
        CustodyDocumentUrl = entity.CustodyDocumentUrl,
        CustodyDocumentName = entity.CustodyDocumentName,
        AssignedLicenseSeatIds = entity.AssignedLicenses?.Select(s => s.Id).ToList() ?? new()
    };

    public static MasterLicenseDto ToDto(this MasterLicense entity) => new()
    {
        Id = entity.Id,
        Name = entity.Name,
        Key = entity.Key,
        Category = entity.Category,
        Manufacturer = entity.Manufacturer,
        TotalSeats = entity.TotalSeats,
        AssignedSeatsCount = entity.Seats?.Count(s => s.Status == Domain.Enums.LicenseSeatStatus.Assigned) ?? 0,
        CostPerSeat = entity.CostPerSeat,
        PurchaseDate = entity.PurchaseDate,
        ExpirationDate = entity.ExpirationDate,
        Status = entity.Status,
        Notes = entity.Notes,
        ProcurementBatchId = entity.ProcurementBatchId,
        Seats = entity.Seats?.Select(s => s.ToDto()).ToList() ?? new()
    };

    public static LicenseSeatDto ToDto(this LicenseSeat entity) => new()
    {
        Id = entity.Id,
        MasterLicenseId = entity.MasterLicenseId,
        SeatNumber = entity.SeatNumber,
        Status = entity.Status,
        AssignedToType = entity.AssignedToType,
        AssignedToId = entity.AssignedToId,
        AssignedToUser = entity.AssignedToUser,
        AssignedToAssetId = entity.AssignedToAssetId,
        AssignedDate = entity.AssignedDate
    };

    public static AccessoryDto ToDto(this Accessory entity) => new()
    {
        Id = entity.Id,
        Name = entity.Name,
        ImageUrl = entity.ImageUrl,
        Category = entity.Category,
        ModelNumber = entity.ModelNumber,
        Manufacturer = entity.Manufacturer,
        Location = entity.Location,
        TotalQuantity = entity.TotalQuantity,
        AvailableQuantity = entity.AvailableQuantity,
        UnitCost = entity.UnitCost,
        MinAlertQuantity = entity.MinAlertQuantity,
        Notes = entity.Notes
    };

    public static HardwareComponentDto ToDto(this HardwareComponent entity) => new()
    {
        Id = entity.Id,
        Name = entity.Name,
        SerialNumber = entity.SerialNumber,
        Category = entity.Category,
        ModelNumber = entity.ModelNumber,
        Location = entity.Location,
        OrderNumber = entity.OrderNumber,
        PurchaseDate = entity.PurchaseDate,
        TotalQuantity = entity.TotalQuantity,
        AvailableQuantity = entity.AvailableQuantity,
        UnitCost = entity.UnitCost,
        MinAlertQuantity = entity.MinAlertQuantity,
        Notes = entity.Notes
    };

    public static UserDto ToDto(this User entity) => new()
    {
        Id = entity.Id,
        Name = entity.Name,
        Email = entity.Email,
        Username = entity.Username,
        Department = entity.Department,
        Location = entity.Location,
        Role = entity.Role,
        GroupId = entity.GroupId,
        Status = entity.Status,
        AzureObjectId = entity.AzureObjectId,
        AccountEnabled = entity.AccountEnabled,
        JobTitle = entity.JobTitle,
        LastAzureSyncAt = entity.LastAzureSyncAt,
        SyncSource = entity.SyncSource
    };

    public static AssetHistoryDto ToDto(this AssetHistoryEvent entity) => new()
    {
        Id = entity.Id,
        AssetId = entity.AssetId,
        EventDate = entity.EventDate,
        Type = entity.Type,
        Description = entity.Description,
        AssignedTo = entity.AssignedTo,
        AssignedBy = entity.AssignedBy,
        Department = entity.Department,
        FromDepartment = entity.FromDepartment,
        Location = entity.Location,
        FromLocation = entity.FromLocation,
        Status = entity.Status,
        FromStatus = entity.FromStatus,
        Condition = entity.Condition,
        Notes = entity.Notes,
        TicketNumber = entity.TicketNumber,
        AssignmentDuration = entity.AssignmentDuration,
        ExpectedReturnDate = entity.ExpectedReturnDate,
        AcknowledgedBy = entity.AcknowledgedBy,
        ChangedFrom = entity.ChangedFrom,
        ChangedTo = entity.ChangedTo,
        DocumentUrl = entity.DocumentUrl,
        DocumentName = entity.DocumentName
    };
}
