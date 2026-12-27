using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.DTOs.Tickets;

public class TicketDto
{
    public Guid Id { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public TicketCategory Category { get; set; }
    public TicketPriority Priority { get; set; }
    public TicketStatus Status { get; set; }

    public string RequesterEmail { get; set; } = string.Empty;
    public string RequesterName { get; set; } = string.Empty;
    public Guid? RequesterId { get; set; }
    public string? RequesterDepartment { get; set; }
    public string? RequesterLocation { get; set; }

    public Guid? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }

    public Guid? AssetId { get; set; }
    public string? AssetTag { get; set; }
    public string? AssetName { get; set; }

    public DateTime? FirstResponseDueAt { get; set; }
    public DateTime? FirstRespondedAt { get; set; }
    public DateTime? ResolutionDueAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public string? ResolutionSummary { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public int? Rating { get; set; }
    public string? FeedbackComment { get; set; }
    public List<TicketMessageDto> Messages { get; set; } = new();
}

public class TicketMessageDto
{
    public Guid Id { get; set; }
    public Guid TicketId { get; set; }
    public string SenderEmail { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = "Requester";
    public string Body { get; set; } = string.Empty;
    public bool IsInternal { get; set; }
    public string? AttachmentUrl { get; set; }
    public string? AttachmentName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateTicketDto
{
    public string Subject { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public TicketCategory Category { get; set; } = TicketCategory.Hardware;
    public TicketPriority Priority { get; set; } = TicketPriority.Medium;

    public Guid? AssetId { get; set; }
    public string? AssetTag { get; set; }
    public string? AssetName { get; set; }

    public string? InitialAttachmentUrl { get; set; }
    public string? InitialAttachmentName { get; set; }
}

public class CreateTicketMessageDto
{
    public string Body { get; set; } = string.Empty;
    public bool IsInternal { get; set; } = false;
    public string? AttachmentUrl { get; set; }
    public string? AttachmentName { get; set; }
}

public class UpdateTicketStatusDto
{
    public TicketStatus Status { get; set; }
    public Guid? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }
    public TicketPriority? Priority { get; set; }
    public string? ResolutionSummary { get; set; }
}

public class TicketFeedbackDto
{
    public int Rating { get; set; } // 1 - 5
    public string? Comment { get; set; }
}

public class RequestOtpDto
{
    public string Email { get; set; } = string.Empty;
}

public class RequestOtpResultDto
{
    public bool Sent { get; set; }
    public string? DevCode { get; set; }
}

public class VerifyOtpDto
{
    public string Email { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
}

public class PortalAuthResponseDto
{
    public string Token { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Department { get; set; }
    public string? Location { get; set; }
    public string Role { get; set; } = "Requester";
}

public class HelpdeskStatsDto
{
    public int TotalTickets { get; set; }
    public int OpenTickets { get; set; }
    public int UnassignedTickets { get; set; }
    public int WaitingOnUserTickets { get; set; }
    public int ResolvedTickets { get; set; }
    public double AverageRating { get; set; }
}
