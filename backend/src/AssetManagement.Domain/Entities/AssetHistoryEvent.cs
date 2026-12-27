using AssetManagement.Domain.Common;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Domain.Entities;

public class AssetHistoryEvent : BaseEntity
{
    public Guid AssetId { get; set; }
    public Asset? Asset { get; set; }

    public DateTime EventDate { get; set; } = DateTime.UtcNow;
    public HistoryEventType Type { get; set; }
    public string Description { get; set; } = string.Empty;

    // Assignment & Custody
    public string? AssignedTo { get; set; }
    public string? AssignedBy { get; set; }
    public string? Department { get; set; }
    public string? FromDepartment { get; set; }

    // Status & Location
    public string? Location { get; set; }
    public string? FromLocation { get; set; }
    public string? Status { get; set; }
    public string? FromStatus { get; set; }

    // Operational context
    public string? Condition { get; set; }
    public string? Notes { get; set; }
    public string? TicketNumber { get; set; }
    public string? AssignmentDuration { get; set; }
    public DateTime? ExpectedReturnDate { get; set; }
    public string? AcknowledgedBy { get; set; }

    // Legacy diff values
    public string? ChangedFrom { get; set; }
    public string? ChangedTo { get; set; }
    public string? DocumentUrl { get; set; }
    public string? DocumentName { get; set; }
}
