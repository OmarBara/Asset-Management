using AssetManagement.Application.DTOs.Assets;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Application.Mappings;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Enums;
using AssetManagement.Domain.Interfaces;

namespace AssetManagement.Application.Services;

public class AssetService : IAssetService
{
    private readonly IUnitOfWork _unitOfWork;

    public AssetService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<ApiResponse<IReadOnlyList<AssetDto>>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var assets = await _unitOfWork.Assets.GetAllAsync(cancellationToken);
        var dtos = assets.Select(a => a.ToDto()).ToList();
        return ApiResponse<IReadOnlyList<AssetDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<AssetDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetWithDetailsAsync(id, cancellationToken);
        if (asset == null)
            return ApiResponse<AssetDto>.Fail($"Asset with ID {id} not found.");

        return ApiResponse<AssetDto>.Ok(asset.ToDto());
    }

    public async Task<ApiResponse<AssetDto>> GetByTagAsync(string assetTag, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByTagAsync(assetTag, cancellationToken);
        if (asset == null)
            return ApiResponse<AssetDto>.Fail($"Asset with tag '{assetTag}' not found.");

        return ApiResponse<AssetDto>.Ok(asset.ToDto());
    }

    public async Task<ApiResponse<AssetDto>> CreateAsync(CreateAssetDto dto, CancellationToken cancellationToken = default)
    {
        // 1. Tag validation / auto-generation
        string tag = string.IsNullOrWhiteSpace(dto.AssetTag)
            ? await _unitOfWork.Assets.GetNextAssetTagAsync("AST-", cancellationToken)
            : dto.AssetTag.Trim();

        var existingTag = await _unitOfWork.Assets.GetByTagAsync(tag, cancellationToken);
        if (existingTag != null)
            return ApiResponse<AssetDto>.Fail($"Asset Tag '{tag}' is already assigned to another asset.");

        // 2. Serial number validation
        if (!string.IsNullOrWhiteSpace(dto.SerialNumber))
        {
            var existingSerial = await _unitOfWork.Assets.GetBySerialAsync(dto.SerialNumber, cancellationToken);
            if (existingSerial != null)
                return ApiResponse<AssetDto>.Fail($"Serial number '{dto.SerialNumber}' is already registered.");
        }

        var asset = new Asset
        {
            Name = dto.Name,
            AssetTag = tag,
            SerialNumber = dto.SerialNumber,
            Model = dto.Model,
            Type = dto.Type,
            ImageUrl = dto.ImageUrl ?? "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=200",
            Status = dto.Status,
            Department = dto.Department,
            Location = dto.Location,
            Assignee = string.IsNullOrWhiteSpace(dto.Assignee) ? null : dto.Assignee,
            PurchaseCost = dto.PurchaseCost,
            CurrentValue = dto.CurrentValue ?? dto.PurchaseCost,
            PurchaseDate = dto.PurchaseDate,
            WarrantyExpiryDate = dto.WarrantyExpiryDate,
            Notes = dto.Notes,
            CustodyDocumentUrl = dto.CustodyDocumentUrl,
            CustodyDocumentName = dto.CustodyDocumentName
        };

        // Create audit event
        var creationEvent = new AssetHistoryEvent
        {
            AssetId = asset.Id,
            Type = HistoryEventType.Creation,
            Description = $"Asset created and registered into inventory with tag {tag}",
            AssignedTo = asset.Assignee ?? "IT Stock",
            AssignedBy = dto.Actor ?? "System",
            Department = asset.Department,
            Location = asset.Location,
            Status = asset.Status.ToString()
        };

        await _unitOfWork.Assets.AddAsync(asset, cancellationToken);
        await _unitOfWork.History.AddAsync(creationEvent, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<AssetDto>.Ok(asset.ToDto(), "Asset created successfully");
    }

    public async Task<ApiResponse<AssetDto>> UpdateAsync(UpdateAssetDto dto, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByIdAsync(dto.Id, cancellationToken);
        if (asset == null)
            return ApiResponse<AssetDto>.Fail($"Asset with ID {dto.Id} not found.");

        // Check duplicate tag
        if (!string.IsNullOrWhiteSpace(dto.AssetTag) && !dto.AssetTag.Equals(asset.AssetTag, StringComparison.OrdinalIgnoreCase))
        {
            var existing = await _unitOfWork.Assets.GetByTagAsync(dto.AssetTag, cancellationToken);
            if (existing != null && existing.Id != asset.Id)
                return ApiResponse<AssetDto>.Fail($"Asset Tag '{dto.AssetTag}' is already in use.");
            asset.AssetTag = dto.AssetTag;
        }

        asset.Name = dto.Name;
        asset.SerialNumber = dto.SerialNumber;
        asset.Model = dto.Model;
        asset.Type = dto.Type;
        asset.Status = dto.Status;
        asset.Department = dto.Department;
        asset.Location = dto.Location;
        asset.Assignee = string.IsNullOrWhiteSpace(dto.Assignee) ? null : dto.Assignee;
        asset.PurchaseCost = dto.PurchaseCost;
        asset.CurrentValue = dto.CurrentValue ?? asset.CurrentValue;
        asset.PurchaseDate = dto.PurchaseDate;
        asset.WarrantyExpiryDate = dto.WarrantyExpiryDate;
        asset.Notes = dto.Notes;
        if (dto.CustodyDocumentUrl != null)
        {
            asset.CustodyDocumentUrl = string.IsNullOrWhiteSpace(dto.CustodyDocumentUrl) ? null : dto.CustodyDocumentUrl;
            asset.CustodyDocumentName = string.IsNullOrWhiteSpace(dto.CustodyDocumentName) ? null : dto.CustodyDocumentName;
        }

        var updateEvent = new AssetHistoryEvent
        {
            AssetId = asset.Id,
            Type = HistoryEventType.Update,
            Description = $"Asset specs/details updated by {dto.Actor ?? "Admin"}",
            AssignedBy = dto.Actor ?? "System",
            Department = asset.Department,
            Location = asset.Location,
            Status = asset.Status.ToString()
        };

        _unitOfWork.Assets.Update(asset);
        await _unitOfWork.History.AddAsync(updateEvent, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<AssetDto>.Ok(asset.ToDto(), "Asset updated successfully");
    }

    public async Task<ApiResponse<bool>> DeleteOrRetireAsync(Guid id, bool permanent = false, string? actor = null, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByIdAsync(id, cancellationToken);
        if (asset == null)
            return ApiResponse<bool>.Fail($"Asset with ID {id} not found.");

        if (permanent)
        {
            asset.IsDeleted = true; // Flags DbContext to proceed with physical SQL DELETE
            _unitOfWork.Assets.Delete(asset);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return ApiResponse<bool>.Ok(true, "Asset permanently deleted.");
        }
        else
        {
            // Soft retirement to preserve audit trail
            asset.Status = AssetStatus.Retired;
            var retireEvent = new AssetHistoryEvent
            {
                AssetId = asset.Id,
                Type = HistoryEventType.Status,
                Description = $"Asset marked as RETIRED by {actor ?? "Admin"}. Historical records preserved.",
                AssignedBy = actor ?? "System",
                Status = "Retired"
            };
            _unitOfWork.Assets.Update(asset);
            await _unitOfWork.History.AddAsync(retireEvent, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return ApiResponse<bool>.Ok(true, "Asset marked as retired.");
        }
    }

    public async Task<ApiResponse<AssetDto>> CheckInAsync(Guid id, CheckInAssetDto dto, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByIdAsync(id, cancellationToken);
        if (asset == null)
            return ApiResponse<AssetDto>.Fail($"Asset with ID {id} not found.");

        string previousAssignee = asset.Assignee ?? "Unassigned";
        asset.Assignee = null;
        asset.CustodyDocumentUrl = null;
        asset.CustodyDocumentName = null;

        var checkInEvent = new AssetHistoryEvent
        {
            AssetId = asset.Id,
            Type = HistoryEventType.Checkin,
            Description = $"Asset returned to inventory stock from {previousAssignee}",
            ChangedFrom = previousAssignee,
            ChangedTo = "IT Stock",
            AssignedBy = dto.Actor ?? "System",
            Notes = dto.Notes
        };

        _unitOfWork.Assets.Update(asset);
        await _unitOfWork.History.AddAsync(checkInEvent, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<AssetDto>.Ok(asset.ToDto(), "Asset checked in to stock.");
    }

    public async Task<ApiResponse<AssetDto>> CheckOutAsync(Guid id, CheckOutAssetDto dto, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByIdAsync(id, cancellationToken);
        if (asset == null)
            return ApiResponse<AssetDto>.Fail($"Asset with ID {id} not found.");

        string previousAssignee = asset.Assignee ?? "IT Stock";
        asset.Assignee = dto.Assignee;
        if (!string.IsNullOrWhiteSpace(dto.Department)) asset.Department = dto.Department;
        if (!string.IsNullOrWhiteSpace(dto.Location)) asset.Location = dto.Location;
        asset.Status = AssetStatus.Active;
        if (!string.IsNullOrWhiteSpace(dto.DocumentUrl))
        {
            asset.CustodyDocumentUrl = dto.DocumentUrl;
            asset.CustodyDocumentName = dto.DocumentName ?? "Signed_Delivery_Document";
        }

        var checkOutEvent = new AssetHistoryEvent
        {
            AssetId = asset.Id,
            Type = HistoryEventType.Checkout,
            Description = $"Asset checked out and assigned to {dto.Assignee}",
            AssignedTo = dto.Assignee,
            AssignedBy = dto.Actor ?? "System",
            ChangedFrom = previousAssignee,
            ChangedTo = dto.Assignee,
            Department = asset.Department,
            Location = asset.Location,
            Condition = dto.Condition ?? "Good",
            Notes = dto.Notes,
            DocumentUrl = dto.DocumentUrl,
            DocumentName = dto.DocumentName ?? (string.IsNullOrWhiteSpace(dto.DocumentUrl) ? null : "Signed_Delivery_Document")
        };

        _unitOfWork.Assets.Update(asset);
        await _unitOfWork.History.AddAsync(checkOutEvent, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<AssetDto>.Ok(asset.ToDto(), $"Asset checked out to {dto.Assignee}.");
    }

    public async Task<ApiResponse<string>> GetNextAssetTagAsync(string preferredPrefix = "AST-", CancellationToken cancellationToken = default)
    {
        var nextTag = await _unitOfWork.Assets.GetNextAssetTagAsync(preferredPrefix, cancellationToken);
        return ApiResponse<string>.Ok(nextTag);
    }

    public async Task<ApiResponse<decimal>> CalculateDepreciationAsync(Guid id, int usefulLifeMonths = 36, CancellationToken cancellationToken = default)
    {
        var asset = await _unitOfWork.Assets.GetByIdAsync(id, cancellationToken);
        if (asset == null)
            return ApiResponse<decimal>.Fail($"Asset with ID {id} not found.");

        var ageMonths = Math.Max(0, (DateTime.UtcNow.Year - asset.PurchaseDate.Year) * 12 + DateTime.UtcNow.Month - asset.PurchaseDate.Month);
        decimal residual = asset.PurchaseCost * 0.10m; // 10% salvage value
        decimal depreciableBase = asset.PurchaseCost - residual;

        decimal monthlyDepreciation = depreciableBase / usefulLifeMonths;
        decimal currentVal = Math.Max(residual, asset.PurchaseCost - (monthlyDepreciation * ageMonths));

        asset.CurrentValue = Math.Round(currentVal, 2);
        _unitOfWork.Assets.Update(asset);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return ApiResponse<decimal>.Ok(asset.CurrentValue, "Auto-depreciation calculated successfully.");
    }
}
