using System.Security.Claims;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/helpdesk")]
public class HelpdeskController : ControllerBase
{
    private readonly ITicketService _ticketService;

    public HelpdeskController(ITicketService ticketService)
    {
        _ticketService = ticketService;
    }

    private string? CurrentUserEmail => User.FindFirstValue(ClaimTypes.Email);
    private string? CurrentUserName => User.FindFirstValue("displayName") ?? User.FindFirstValue(ClaimTypes.Name);
    private Guid? CurrentUserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    [HttpGet("stats")]
    public async Task<ActionResult<ApiResponse<HelpdeskStatsDto>>> GetStats(CancellationToken ct)
    {
        var result = await _ticketService.GetHelpdeskStatsAsync(ct);
        return Ok(result);
    }

    [HttpGet("tickets")]
    public async Task<ActionResult<ApiResponse<List<TicketDto>>>> GetAllTickets(
        [FromQuery] TicketStatus? status,
        [FromQuery] TicketPriority? priority,
        [FromQuery] TicketCategory? category,
        [FromQuery] Guid? assigneeId,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var result = await _ticketService.GetAllTicketsAsync(status, priority, category, assigneeId, search, ct);
        return Ok(result);
    }

    [HttpGet("tickets/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TicketDto>>> GetTicket(Guid id, CancellationToken ct)
    {
        var email = CurrentUserEmail ?? "admin@assetflow.local";
        var result = await _ticketService.GetTicketByIdAsync(id, email, isAgent: true, ct);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPatch("tickets/{id:guid}")]
    public async Task<ActionResult<ApiResponse<TicketDto>>> UpdateTicket(Guid id, [FromBody] UpdateTicketStatusDto request, CancellationToken ct)
    {
        var agentName = CurrentUserName ?? "IT Support";
        var result = await _ticketService.UpdateTicketStatusAsync(id, CurrentUserId, agentName, request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("tickets/{id:guid}/messages")]
    public async Task<ActionResult<ApiResponse<TicketMessageDto>>> AddAgentMessage(Guid id, [FromBody] CreateTicketMessageDto request, CancellationToken ct)
    {
        var email = CurrentUserEmail ?? "support@assetflow.local";
        var result = await _ticketService.AddMessageAsync(id, email, "Agent", request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
