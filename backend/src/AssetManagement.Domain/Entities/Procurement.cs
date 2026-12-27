using AssetManagement.Domain.Common;

namespace AssetManagement.Domain.Entities;

public class ProcurementBatch : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int OrderedQty { get; set; }
    public int ReceivedQty { get; set; }
    public string ItemType { get; set; } = "asset"; // "asset" | "license"
    public string Status { get; set; } = "pending"; // "pending" | "partially_received" | "received" | "commissioned"
    public string? Notes { get; set; }

    // Purchase Order
    public string? PoNumber { get; set; }
    public string? PoVendor { get; set; }
    public decimal PoTotalCost { get; set; }
    public DateTime? PoDate { get; set; }
    public string? PoDocumentUrl { get; set; }

    // Delivery Note
    public string? DnWaybillNumber { get; set; }
    public DateTime? DnReceivedDate { get; set; }
    public string? DnCondition { get; set; } // "good" | "damaged" | "partial"
    public string? DnDocumentUrl { get; set; }

    // Ward Minutes
    public string? MinutesMeetingRefNo { get; set; }
    public DateTime? MinutesMeetingDate { get; set; }
    public bool MinutesCommitteeSignOff { get; set; }
    public string? MinutesDocumentUrl { get; set; }
}
