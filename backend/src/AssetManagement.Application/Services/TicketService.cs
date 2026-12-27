using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Enums;
using AssetManagement.Domain.Interfaces;
using Microsoft.Extensions.Logging;

namespace AssetManagement.Application.Services;

public class TicketService : ITicketService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IEmailService _emailService;
    private readonly ILogger<TicketService> _logger;

    public TicketService(
        IUnitOfWork unitOfWork,
        IEmailService emailService,
        ILogger<TicketService> logger)
    {
        _unitOfWork = unitOfWork;
        _emailService = emailService;
        _logger = logger;
    }

    public async Task<ApiResponse<List<TicketDto>>> GetRequesterTicketsAsync(string requesterEmail, CancellationToken cancellationToken = default)
    {
        var tickets = await _unitOfWork.Tickets.GetRequesterTicketsAsync(requesterEmail, cancellationToken);
        var dtos = tickets.Select(t => MapToDto(t, isAgent: false)).ToList();
        return ApiResponse<List<TicketDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TicketDto>> GetTicketByIdAsync(Guid id, string userEmail, bool isAgent, CancellationToken cancellationToken = default)
    {
        var ticket = await _unitOfWork.Tickets.GetWithDetailsAsync(id, cancellationToken);

        if (ticket == null)
        {
            return ApiResponse<TicketDto>.Fail("Ticket not found.");
        }

        var normalizedEmail = userEmail.Trim().ToLowerInvariant();
        if (!isAgent && ticket.RequesterEmail.ToLower() != normalizedEmail)
        {
            return ApiResponse<TicketDto>.Fail("You are not authorized to view this ticket.");
        }

        return ApiResponse<TicketDto>.Ok(MapToDto(ticket, isAgent));
    }

    public async Task<ApiResponse<TicketDto>> CreateTicketAsync(string requesterEmail, CreateTicketDto dto, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Subject))
            return ApiResponse<TicketDto>.Fail("Subject is required.");

        if (string.IsNullOrWhiteSpace(dto.Description))
            return ApiResponse<TicketDto>.Fail("Description is required.");

        var normalizedEmail = requesterEmail.Trim().ToLowerInvariant();
        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);

        // Generate Ticket Number: TKT-yyyy-0001
        var ticketNumber = await _unitOfWork.Tickets.GetNextTicketNumberAsync(cancellationToken);

        // Compute SLAs based on priority
        var (firstRespHours, resHours) = dto.Priority switch
        {
            TicketPriority.Critical => (1, 4),
            TicketPriority.High => (2, 8),
            TicketPriority.Medium => (4, 24),
            _ => (8, 48)
        };

        var ticket = new Ticket
        {
            Id = Guid.NewGuid(),
            TicketNumber = ticketNumber,
            Subject = dto.Subject.Trim(),
            Description = dto.Description.Trim(),
            Category = dto.Category,
            Priority = dto.Priority,
            Status = TicketStatus.New,

            RequesterEmail = normalizedEmail,
            RequesterName = user?.Name ?? normalizedEmail.Split('@')[0],
            RequesterId = user?.Id,
            RequesterDepartment = user?.Department,
            RequesterLocation = user?.Location,

            AssetId = dto.AssetId,
            AssetTag = dto.AssetTag,
            AssetName = dto.AssetName,

            FirstResponseDueAt = DateTime.UtcNow.AddHours(firstRespHours),
            ResolutionDueAt = DateTime.UtcNow.AddHours(resHours),
            CreatedAt = DateTime.UtcNow
        };

        // If asset ID given but tag/name missing, resolve from database
        if (dto.AssetId.HasValue && string.IsNullOrEmpty(ticket.AssetTag))
        {
            var asset = await _unitOfWork.Assets.GetByIdAsync(dto.AssetId.Value, cancellationToken);
            if (asset != null)
            {
                ticket.AssetTag = asset.AssetTag;
                ticket.AssetName = asset.Name;
            }
        }

        // Add initial message containing description and optional attachment
        var initialMsg = new TicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticket.Id,
            SenderEmail = normalizedEmail,
            SenderName = ticket.RequesterName,
            SenderRole = "Requester",
            Body = dto.Description.Trim(),
            AttachmentUrl = dto.InitialAttachmentUrl,
            AttachmentName = dto.InitialAttachmentName,
            IsInternal = false,
            CreatedAt = DateTime.UtcNow
        };
        ticket.Messages.Add(initialMsg);

        await _unitOfWork.Tickets.AddAsync(ticket, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Notify IT desk or requester
        _ = _emailService.SendTicketNotificationAsync(
            normalizedEmail,
            $"[Ticket {ticket.TicketNumber}] Received: {ticket.Subject}",
            $"Your ticket {ticket.TicketNumber} has been submitted successfully to the IT Support desk. Our team will review it shortly.",
            CancellationToken.None);

        return ApiResponse<TicketDto>.Ok(MapToDto(ticket, isAgent: false), "Ticket created successfully.");
    }

    public async Task<ApiResponse<TicketMessageDto>> AddMessageAsync(Guid ticketId, string senderEmail, string senderRole, CreateTicketMessageDto dto, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Body) && string.IsNullOrWhiteSpace(dto.AttachmentUrl))
            return ApiResponse<TicketMessageDto>.Fail("Message body or attachment is required.");

        var ticket = await _unitOfWork.Tickets.GetWithDetailsAsync(ticketId, cancellationToken);

        if (ticket == null)
            return ApiResponse<TicketMessageDto>.Fail("Ticket not found.");

        if (ticket.Status == TicketStatus.Closed)
        {
            if (dto.IsInternal)
            {
                // Internal notes on closed tickets are allowed for IT technical logs
            }
            else if (senderRole.Equals("Agent", StringComparison.OrdinalIgnoreCase))
            {
                // Auto-reopen ticket when agent replies publicly to employee
                ticket.Status = TicketStatus.InProgress;
                ticket.ClosedAt = null;
            }
            else
            {
                return ApiResponse<TicketMessageDto>.Fail("This ticket is closed. Please reopen it to continue the conversation.");
            }
        }

        var normalizedEmail = senderEmail.Trim().ToLowerInvariant();
        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);
        var senderName = user?.Name ?? normalizedEmail.Split('@')[0];

        // Lifecycle transitions based on sender
        if (senderRole.Equals("Agent", StringComparison.OrdinalIgnoreCase))
        {
            if (!ticket.FirstRespondedAt.HasValue && !dto.IsInternal)
            {
                ticket.FirstRespondedAt = DateTime.UtcNow;
            }

            if (ticket.Status == TicketStatus.New && !dto.IsInternal)
            {
                ticket.Status = TicketStatus.InProgress;
            }

            // Auto-assign to replying agent if not already assigned
            if (!ticket.AssigneeId.HasValue && user != null)
            {
                ticket.AssigneeId = user.Id;
                ticket.AssigneeName = user.Name;
            }
        }
        else if (senderRole.Equals("Requester", StringComparison.OrdinalIgnoreCase))
        {
            if (ticket.Status == TicketStatus.WaitingOnUser)
            {
                ticket.Status = TicketStatus.InProgress;
            }
        }

        var message = new TicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticketId,
            SenderEmail = normalizedEmail,
            SenderName = senderName,
            SenderRole = senderRole,
            Body = dto.Body?.Trim() ?? string.Empty,
            IsInternal = dto.IsInternal,
            AttachmentUrl = dto.AttachmentUrl,
            AttachmentName = dto.AttachmentName,
            CreatedAt = DateTime.UtcNow
        };

        ticket.UpdatedAt = DateTime.UtcNow;
        _unitOfWork.Tickets.Update(ticket);
        await _unitOfWork.TicketMessages.AddAsync(message, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Send email notification to other party if not internal
        if (!dto.IsInternal)
        {
            if (senderRole.Equals("Agent", StringComparison.OrdinalIgnoreCase))
            {
                _ = _emailService.SendTicketNotificationAsync(
                    ticket.RequesterEmail,
                    $"[Update on {ticket.TicketNumber}] New response from IT Support",
                    $"IT Agent {senderName} replied to your ticket:\n\n{dto.Body}",
                    CancellationToken.None);
            }
        }

        return ApiResponse<TicketMessageDto>.Ok(new TicketMessageDto
        {
            Id = message.Id,
            TicketId = message.TicketId,
            SenderEmail = message.SenderEmail,
            SenderName = message.SenderName,
            SenderRole = message.SenderRole,
            Body = message.Body,
            IsInternal = message.IsInternal,
            AttachmentUrl = message.AttachmentUrl,
            AttachmentName = message.AttachmentName,
            CreatedAt = message.CreatedAt
        }, "Message sent.");
    }

    public async Task<ApiResponse<bool>> ConfirmResolutionAsync(Guid ticketId, string requesterEmail, CancellationToken cancellationToken = default)
    {
        var ticket = await _unitOfWork.Tickets.GetByIdAsync(ticketId, cancellationToken);
        if (ticket == null) return ApiResponse<bool>.Fail("Ticket not found.");

        var normalizedEmail = requesterEmail.Trim().ToLowerInvariant();
        if (ticket.RequesterEmail.ToLower() != normalizedEmail)
            return ApiResponse<bool>.Fail("Unauthorized.");

        ticket.Status = TicketStatus.Closed;
        ticket.ClosedAt = DateTime.UtcNow;
        ticket.UpdatedAt = DateTime.UtcNow;
        _unitOfWork.Tickets.Update(ticket);

        // System audit message
        var sysMsg = new TicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticketId,
            SenderEmail = "system@assetflow.local",
            SenderName = "System",
            SenderRole = "System",
            Body = "Resolution confirmed by requester. Ticket is now closed.",
            CreatedAt = DateTime.UtcNow
        };
        await _unitOfWork.TicketMessages.AddAsync(sysMsg, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true, "Resolution confirmed. Thank you!");
    }

    public async Task<ApiResponse<bool>> ReopenTicketAsync(Guid ticketId, string requesterEmail, string reason, CancellationToken cancellationToken = default)
    {
        var ticket = await _unitOfWork.Tickets.GetByIdAsync(ticketId, cancellationToken);
        if (ticket == null) return ApiResponse<bool>.Fail("Ticket not found.");

        var normalizedEmail = requesterEmail.Trim().ToLowerInvariant();
        if (ticket.RequesterEmail.ToLower() != normalizedEmail)
            return ApiResponse<bool>.Fail("Unauthorized.");

        ticket.Status = TicketStatus.InProgress;
        ticket.ResolvedAt = null;
        ticket.ClosedAt = null;
        ticket.UpdatedAt = DateTime.UtcNow;
        _unitOfWork.Tickets.Update(ticket);

        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);
        var senderName = user?.Name ?? normalizedEmail.Split('@')[0];

        var reopenMsg = new TicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticketId,
            SenderEmail = normalizedEmail,
            SenderName = senderName,
            SenderRole = "Requester",
            Body = $"Ticket reopened: {reason}",
            CreatedAt = DateTime.UtcNow
        };
        await _unitOfWork.TicketMessages.AddAsync(reopenMsg, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true, "Ticket reopened. IT support will follow up.");
    }

    public async Task<ApiResponse<bool>> SubmitFeedbackAsync(Guid ticketId, string requesterEmail, TicketFeedbackDto dto, CancellationToken cancellationToken = default)
    {
        var ticket = await _unitOfWork.Tickets.GetWithDetailsAsync(ticketId, cancellationToken);

        if (ticket == null) return ApiResponse<bool>.Fail("Ticket not found.");

        var normalizedEmail = requesterEmail.Trim().ToLowerInvariant();
        if (ticket.RequesterEmail.ToLower() != normalizedEmail)
            return ApiResponse<bool>.Fail("Unauthorized.");

        if (dto.Rating < 1 || dto.Rating > 5)
            return ApiResponse<bool>.Fail("Rating must be between 1 and 5.");

        if (ticket.Feedback != null)
        {
            ticket.Feedback.Rating = dto.Rating;
            ticket.Feedback.Comment = dto.Comment;
            ticket.Feedback.UpdatedAt = DateTime.UtcNow;
            _unitOfWork.TicketFeedbacks.Update(ticket.Feedback);
        }
        else
        {
            var feedback = new TicketFeedback
            {
                Id = Guid.NewGuid(),
                TicketId = ticketId,
                Rating = dto.Rating,
                Comment = dto.Comment,
                CreatedAt = DateTime.UtcNow
            };
            await _unitOfWork.TicketFeedbacks.AddAsync(feedback, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return ApiResponse<bool>.Ok(true, "Feedback submitted. Thank you for your review!");
    }

    public async Task<ApiResponse<List<RequesterAssetDto>>> GetRequesterAssetsAsync(string requesterEmail, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = requesterEmail.Trim().ToLowerInvariant();
        var user = await _unitOfWork.Users.GetByEmailAsync(normalizedEmail, cancellationToken);

        var list = new List<RequesterAssetDto>();
        var seenIds = new HashSet<Guid>();

        if (user != null && !string.IsNullOrWhiteSpace(user.Name))
        {
            var assetsByName = await _unitOfWork.Assets.GetByAssigneeAsync(user.Name, cancellationToken);
            foreach (var a in assetsByName)
            {
                if (seenIds.Add(a.Id))
                {
                    list.Add(new RequesterAssetDto
                    {
                        Id = a.Id,
                        AssetTag = a.AssetTag,
                        Name = a.Name,
                        Model = a.Model,
                        SerialNumber = a.SerialNumber,
                        Status = a.Status.ToString(),
                        ImageUrl = a.ImageUrl
                    });
                }
            }
        }

        // Also query by email in case Assignee was stored as email
        var assetsByEmail = await _unitOfWork.Assets.GetByAssigneeAsync(normalizedEmail, cancellationToken);
        foreach (var a in assetsByEmail)
        {
            if (seenIds.Add(a.Id))
            {
                list.Add(new RequesterAssetDto
                {
                    Id = a.Id,
                    AssetTag = a.AssetTag,
                    Name = a.Name,
                    Model = a.Model,
                    SerialNumber = a.SerialNumber,
                    Status = a.Status.ToString(),
                    ImageUrl = a.ImageUrl
                });
            }
        }

        return ApiResponse<List<RequesterAssetDto>>.Ok(list.OrderBy(x => x.Name).ToList());
    }

    public async Task<ApiResponse<List<TicketDto>>> GetAllTicketsAsync(
        TicketStatus? status = null,
        TicketPriority? priority = null,
        TicketCategory? category = null,
        Guid? assigneeId = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var tickets = await _unitOfWork.Tickets.GetFilteredTicketsAsync(status, priority, category, assigneeId, search, cancellationToken);
        var dtos = tickets.Select(t => MapToDto(t, isAgent: true)).ToList();
        return ApiResponse<List<TicketDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TicketDto>> UpdateTicketStatusAsync(Guid ticketId, Guid? agentId, string? agentName, UpdateTicketStatusDto dto, CancellationToken cancellationToken = default)
    {
        var ticket = await _unitOfWork.Tickets.GetWithDetailsAsync(ticketId, cancellationToken);

        if (ticket == null)
            return ApiResponse<TicketDto>.Fail("Ticket not found.");

        var oldStatus = ticket.Status;
        ticket.Status = dto.Status;

        if (dto.AssigneeId.HasValue)
        {
            ticket.AssigneeId = dto.AssigneeId.Value;
            ticket.AssigneeName = dto.AssigneeName ?? ticket.AssigneeName;
        }

        if (dto.Priority.HasValue)
        {
            ticket.Priority = dto.Priority.Value;
        }

        if (!string.IsNullOrWhiteSpace(dto.ResolutionSummary))
        {
            ticket.ResolutionSummary = dto.ResolutionSummary;
        }

        if (dto.Status == TicketStatus.Resolved && oldStatus != TicketStatus.Resolved)
        {
            ticket.ResolvedAt = DateTime.UtcNow;
        }
        else if (dto.Status == TicketStatus.Closed && oldStatus != TicketStatus.Closed)
        {
            ticket.ClosedAt = DateTime.UtcNow;
        }

        ticket.UpdatedAt = DateTime.UtcNow;
        _unitOfWork.Tickets.Update(ticket);

        // Log status change audit message
        var auditMsg = new TicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticketId,
            SenderEmail = agentName ?? "IT Desk",
            SenderName = agentName ?? "IT Support",
            SenderRole = "System",
            Body = $"Ticket status updated from {oldStatus} to {dto.Status}." +
                   (!string.IsNullOrWhiteSpace(dto.ResolutionSummary) ? $"\nResolution Summary: {dto.ResolutionSummary}" : ""),
            CreatedAt = DateTime.UtcNow
        };
        await _unitOfWork.TicketMessages.AddAsync(auditMsg, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // Notify user if resolved
        if (dto.Status == TicketStatus.Resolved)
        {
            _ = _emailService.SendTicketNotificationAsync(
                ticket.RequesterEmail,
                $"[Ticket {ticket.TicketNumber}] Resolved: {ticket.Subject}",
                $"Your IT Support ticket has been marked as Resolved.\n\nPlease log in to review the resolution and confirm or reopen if needed.",
                CancellationToken.None);
        }

        return ApiResponse<TicketDto>.Ok(MapToDto(ticket, isAgent: true), "Ticket updated successfully.");
    }

    public async Task<ApiResponse<HelpdeskStatsDto>> GetHelpdeskStatsAsync(CancellationToken cancellationToken = default)
    {
        var total = await _unitOfWork.Tickets.CountAsync(null, cancellationToken);
        var open = await _unitOfWork.Tickets.CountAsync(t => t.Status == TicketStatus.New || t.Status == TicketStatus.InProgress, cancellationToken);
        var unassigned = await _unitOfWork.Tickets.CountAsync(t => t.AssigneeId == null && t.Status != TicketStatus.Closed, cancellationToken);
        var waitingOnUser = await _unitOfWork.Tickets.CountAsync(t => t.Status == TicketStatus.WaitingOnUser, cancellationToken);
        var resolved = await _unitOfWork.Tickets.CountAsync(t => t.Status == TicketStatus.Resolved || t.Status == TicketStatus.Closed, cancellationToken);

        var feedbacks = await _unitOfWork.TicketFeedbacks.GetAllAsync(cancellationToken);
        var avgRating = feedbacks.Count > 0 ? Math.Round(feedbacks.Average(f => (double)f.Rating), 1) : 0.0;

        return ApiResponse<HelpdeskStatsDto>.Ok(new HelpdeskStatsDto
        {
            TotalTickets = total,
            OpenTickets = open,
            UnassignedTickets = unassigned,
            WaitingOnUserTickets = waitingOnUser,
            ResolvedTickets = resolved,
            AverageRating = avgRating
        });
    }

    private static TicketDto MapToDto(Ticket ticket, bool isAgent)
    {
        var messages = ticket.Messages
            .Where(m => isAgent || !m.IsInternal)
            .OrderBy(m => m.CreatedAt)
            .Select(m => new TicketMessageDto
            {
                Id = m.Id,
                TicketId = m.TicketId,
                SenderEmail = m.SenderEmail,
                SenderName = m.SenderName,
                SenderRole = m.SenderRole,
                Body = m.Body,
                IsInternal = m.IsInternal,
                AttachmentUrl = m.AttachmentUrl,
                AttachmentName = m.AttachmentName,
                CreatedAt = m.CreatedAt
            })
            .ToList();

        return new TicketDto
        {
            Id = ticket.Id,
            TicketNumber = ticket.TicketNumber,
            Subject = ticket.Subject,
            Description = ticket.Description,
            Category = ticket.Category,
            Priority = ticket.Priority,
            Status = ticket.Status,

            RequesterEmail = ticket.RequesterEmail,
            RequesterName = ticket.RequesterName,
            RequesterId = ticket.RequesterId,
            RequesterDepartment = ticket.RequesterDepartment,
            RequesterLocation = ticket.RequesterLocation,

            AssigneeId = ticket.AssigneeId,
            AssigneeName = ticket.AssigneeName,

            AssetId = ticket.AssetId,
            AssetTag = ticket.AssetTag,
            AssetName = ticket.AssetName,

            FirstResponseDueAt = ticket.FirstResponseDueAt,
            FirstRespondedAt = ticket.FirstRespondedAt,
            ResolutionDueAt = ticket.ResolutionDueAt,
            ResolvedAt = ticket.ResolvedAt,
            ClosedAt = ticket.ClosedAt,
            ResolutionSummary = ticket.ResolutionSummary,

            CreatedAt = ticket.CreatedAt,
            UpdatedAt = ticket.UpdatedAt,

            Rating = ticket.Feedback?.Rating,
            FeedbackComment = ticket.Feedback?.Comment,

            Messages = messages
        };
    }
}
