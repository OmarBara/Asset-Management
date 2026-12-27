namespace AssetManagement.Application.DTOs.Procurement;

public class PurchaseOrderDto
{
    public string PoNumber { get; set; } = string.Empty;
    public string Vendor { get; set; } = string.Empty;
    public decimal TotalCost { get; set; }
    public DateTime? Date { get; set; }
    public string? DocumentUrl { get; set; }
}

public class DeliveryNoteDto
{
    public string WaybillNumber { get; set; } = string.Empty;
    public DateTime? ReceivedDate { get; set; }
    public string Condition { get; set; } = "good";
    public string? DocumentUrl { get; set; }
}

public class WardMinutesDto
{
    public string MeetingRefNo { get; set; } = string.Empty;
    public DateTime? MeetingDate { get; set; }
    public bool CommitteeSignOff { get; set; }
    public string? DocumentUrl { get; set; }
}

public class ProcurementBatchDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int OrderedQty { get; set; }
    public int ReceivedQty { get; set; }
    public string ItemType { get; set; } = "asset";
    public string Status { get; set; } = "pending";
    public string? Notes { get; set; }

    public PurchaseOrderDto? Po { get; set; }
    public DeliveryNoteDto? Dn { get; set; }
    public WardMinutesDto? Minutes { get; set; }
}
