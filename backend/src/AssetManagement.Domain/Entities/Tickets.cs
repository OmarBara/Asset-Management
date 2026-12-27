using AssetManagement.Domain.Common;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Domain.Entities;

public class Ticket : BaseEntity
{
    public string TicketNumber { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public TicketCategory Category { get; set; } = TicketCategory.Other;
    public TicketPriority Priority { get; set; } = TicketPriority.Medium;
    public TicketStatus Status { get; set; } = TicketStatus.New;

    // Requester (Employee)
    public string RequesterEmail { get; set; } = string.Empty;
    public string RequesterName { get; set; } = string.Empty;
    public Guid? RequesterId { get; set; }
    public string? RequesterDepartment { get; set; }
    public string? RequesterLocation { get; set; }

    // IT Agent Assigned
    public Guid? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }

    // Related Hardware Asset from AssetFlow
    public Guid? AssetId { get; set; }
    public string? AssetTag { get; set; }
    public string? AssetName { get; set; }

    // SLAs & Milestones
    public DateTime? FirstResponseDueAt { get; set; }
    public DateTime? FirstRespondedAt { get; set; }
    public DateTime? ResolutionDueAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public string? ResolutionSummary { get; set; }

    // Navigation
    public ICollection<TicketMessage> Messages { get; set; } = new List<TicketMessage>();
    public TicketFeedback? Feedback { get; set; }
}

public class TicketMessage : BaseEntity
{
    public Guid TicketId { get; set; }
    public string SenderEmail { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = "Requester"; // "Requester" | "Agent" | "System"
    public string Body { get; set; } = string.Empty;
    public bool IsInternal { get; set; } = false; // Hidden from employee if true
    public string? AttachmentUrl { get; set; }
    public string? AttachmentName { get; set; }
    public DateTime? ReadAt { get; set; }
}

public class TicketFeedback : BaseEntity
{
    public Guid TicketId { get; set; }
    public int Rating { get; set; } // 1 - 5
    public string? Comment { get; set; }
}

public class OtpCode : BaseEntity
{
    public string Email { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public int Attempts { get; set; } = 0;
    public DateTime? UsedAt { get; set; }
    public string? IpAddress { get; set; }
}
