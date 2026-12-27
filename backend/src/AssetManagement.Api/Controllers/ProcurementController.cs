using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Procurement;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProcurementController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public ProcurementController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ProcurementBatchDto>>>> GetAll(CancellationToken ct)
    {
        var batches = await _unitOfWork.ProcurementBatches.GetAllAsync(ct);
        var dtos = batches.Select(b => ToDto(b)).ToList();
        return Ok(ApiResponse<IReadOnlyList<ProcurementBatchDto>>.Ok(dtos));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ProcurementBatchDto>>> GetById(Guid id, CancellationToken ct)
    {
        var b = await _unitOfWork.ProcurementBatches.GetByIdAsync(id, ct);
        if (b == null) return NotFound(ApiResponse<ProcurementBatchDto>.Fail("Batch not found."));
        return Ok(ApiResponse<ProcurementBatchDto>.Ok(ToDto(b)));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<ProcurementBatchDto>>> Create([FromBody] ProcurementBatchDto dto, CancellationToken ct)
    {
        var entity = new ProcurementBatch
        {
            Name = dto.Name,
            OrderedQty = dto.OrderedQty,
            ReceivedQty = dto.ReceivedQty,
            ItemType = dto.ItemType,
            Status = dto.Status,
            Notes = dto.Notes,

            PoNumber = dto.Po?.PoNumber,
            PoVendor = dto.Po?.Vendor,
            PoTotalCost = dto.Po?.TotalCost ?? 0,
            PoDate = dto.Po?.Date,
            PoDocumentUrl = dto.Po?.DocumentUrl,

            DnWaybillNumber = dto.Dn?.WaybillNumber,
            DnReceivedDate = dto.Dn?.ReceivedDate,
            DnCondition = dto.Dn?.Condition,
            DnDocumentUrl = dto.Dn?.DocumentUrl,

            MinutesMeetingRefNo = dto.Minutes?.MeetingRefNo,
            MinutesMeetingDate = dto.Minutes?.MeetingDate,
            MinutesCommitteeSignOff = dto.Minutes?.CommitteeSignOff ?? false,
            MinutesDocumentUrl = dto.Minutes?.DocumentUrl
        };

        await _unitOfWork.ProcurementBatches.AddAsync(entity, ct);
        await _unitOfWork.SaveChangesAsync(ct);

        return Ok(ApiResponse<ProcurementBatchDto>.Ok(ToDto(entity), "Procurement batch created."));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ProcurementBatchDto>>> Update(Guid id, [FromBody] ProcurementBatchDto dto, CancellationToken ct)
    {
        var entity = await _unitOfWork.ProcurementBatches.GetByIdAsync(id, ct);
        if (entity == null) return NotFound(ApiResponse<ProcurementBatchDto>.Fail("Batch not found."));

        entity.Name = dto.Name;
        entity.OrderedQty = dto.OrderedQty;
        entity.ReceivedQty = dto.ReceivedQty;
        entity.ItemType = dto.ItemType;
        entity.Status = dto.Status;
        entity.Notes = dto.Notes;

        if (dto.Po != null)
        {
            entity.PoNumber = dto.Po.PoNumber;
            entity.PoVendor = dto.Po.Vendor;
            entity.PoTotalCost = dto.Po.TotalCost;
            entity.PoDate = dto.Po.Date;
            entity.PoDocumentUrl = dto.Po.DocumentUrl;
        }

        if (dto.Dn != null)
        {
            entity.DnWaybillNumber = dto.Dn.WaybillNumber;
            entity.DnReceivedDate = dto.Dn.ReceivedDate;
            entity.DnCondition = dto.Dn.Condition;
            entity.DnDocumentUrl = dto.Dn.DocumentUrl;
        }

        if (dto.Minutes != null)
        {
            entity.MinutesMeetingRefNo = dto.Minutes.MeetingRefNo;
            entity.MinutesMeetingDate = dto.Minutes.MeetingDate;
            entity.MinutesCommitteeSignOff = dto.Minutes.CommitteeSignOff;
            entity.MinutesDocumentUrl = dto.Minutes.DocumentUrl;
        }

        _unitOfWork.ProcurementBatches.Update(entity);
        await _unitOfWork.SaveChangesAsync(ct);

        return Ok(ApiResponse<ProcurementBatchDto>.Ok(ToDto(entity), "Procurement batch updated."));
    }

    private static ProcurementBatchDto ToDto(ProcurementBatch b)
    {
        return new ProcurementBatchDto
        {
            Id = b.Id,
            Name = b.Name,
            OrderedQty = b.OrderedQty,
            ReceivedQty = b.ReceivedQty,
            ItemType = b.ItemType,
            Status = b.Status,
            Notes = b.Notes,
            Po = string.IsNullOrEmpty(b.PoNumber) ? null : new PurchaseOrderDto
            {
                PoNumber = b.PoNumber,
                Vendor = b.PoVendor ?? string.Empty,
                TotalCost = b.PoTotalCost,
                Date = b.PoDate,
                DocumentUrl = b.PoDocumentUrl
            },
            Dn = string.IsNullOrEmpty(b.DnWaybillNumber) ? null : new DeliveryNoteDto
            {
                WaybillNumber = b.DnWaybillNumber,
                ReceivedDate = b.DnReceivedDate,
                Condition = b.DnCondition ?? "good",
                DocumentUrl = b.DnDocumentUrl
            },
            Minutes = string.IsNullOrEmpty(b.MinutesMeetingRefNo) ? null : new WardMinutesDto
            {
                MeetingRefNo = b.MinutesMeetingRefNo,
                MeetingDate = b.MinutesMeetingDate,
                CommitteeSignOff = b.MinutesCommitteeSignOff,
                DocumentUrl = b.MinutesDocumentUrl
            }
        };
    }
}
