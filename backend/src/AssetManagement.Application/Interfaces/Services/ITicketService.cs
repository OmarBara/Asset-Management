using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Application.Interfaces.Services;

public interface ITicketService
{
    // Employee Portal
    Task<ApiResponse<List<TicketDto>>> GetRequesterTicketsAsync(string requesterEmail, CancellationToken cancellationToken = default);
    Task<ApiResponse<TicketDto>> GetTicketByIdAsync(Guid id, string userEmail, bool isAgent, CancellationToken cancellationToken = default);
    Task<ApiResponse<TicketDto>> CreateTicketAsync(string requesterEmail, CreateTicketDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<TicketMessageDto>> AddMessageAsync(Guid ticketId, string senderEmail, string senderRole, CreateTicketMessageDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> ConfirmResolutionAsync(Guid ticketId, string requesterEmail, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> ReopenTicketAsync(Guid ticketId, string requesterEmail, string reason, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> SubmitFeedbackAsync(Guid ticketId, string requesterEmail, TicketFeedbackDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<List<RequesterAssetDto>>> GetRequesterAssetsAsync(string requesterEmail, CancellationToken cancellationToken = default);

    // IT Helpdesk
    Task<ApiResponse<List<TicketDto>>> GetAllTicketsAsync(
        TicketStatus? status = null,
        TicketPriority? priority = null,
        TicketCategory? category = null,
        Guid? assigneeId = null,
        string? search = null,
        CancellationToken cancellationToken = default);
    Task<ApiResponse<TicketDto>> UpdateTicketStatusAsync(Guid ticketId, Guid? agentId, string? agentName, UpdateTicketStatusDto dto, CancellationToken cancellationToken = default);
    Task<ApiResponse<HelpdeskStatsDto>> GetHelpdeskStatsAsync(CancellationToken cancellationToken = default);
}

public class RequesterAssetDto
{
    public Guid Id { get; set; }
    public string AssetTag { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string SerialNumber { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
}
