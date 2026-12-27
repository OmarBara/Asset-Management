using System.Security.Claims;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/portal/tickets")]
public class PortalTicketsController : ControllerBase
{
    private readonly ITicketService _ticketService;

    public PortalTicketsController(ITicketService ticketService)
    {
        _ticketService = ticketService;
    }

    private string? CurrentUserEmail => User.FindFirstValue(ClaimTypes.Email);

    [HttpGet("my-assets")]
    public async Task<ActionResult<ApiResponse<List<RequesterAssetDto>>>> GetMyAssets(CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.GetRequesterAssetsAsync(email, ct);
        return Ok(result);
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<TicketDto>>>> GetMyTickets(CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.GetRequesterTicketsAsync(email, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<TicketDto>>> GetTicket(Guid id, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var isAgent = User.IsInRole("Admin") || User.IsInRole("SuperAdmin") || User.IsInRole("IT_Agent");
        var result = await _ticketService.GetTicketByIdAsync(id, email, isAgent, ct);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<TicketDto>>> CreateTicket([FromBody] CreateTicketDto request, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.CreateTicketAsync(email, request, ct);
        if (!result.Success)
            return BadRequest(result);

        return CreatedAtAction(nameof(GetTicket), new { id = result.Data!.Id }, result);
    }

    [HttpPost("{id:guid}/messages")]
    public async Task<ActionResult<ApiResponse<TicketMessageDto>>> AddMessage(Guid id, [FromBody] CreateTicketMessageDto request, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        // Requester messages cannot be marked as internal
        request.IsInternal = false;

        var result = await _ticketService.AddMessageAsync(id, email, "Requester", request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("{id:guid}/confirm")]
    public async Task<ActionResult<ApiResponse<bool>>> ConfirmResolution(Guid id, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.ConfirmResolutionAsync(id, email, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("{id:guid}/reopen")]
    public async Task<ActionResult<ApiResponse<bool>>> ReopenTicket(Guid id, [FromBody] ReopenTicketRequest request, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.ReopenTicketAsync(id, email, request.Reason ?? "Issue not resolved.", ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("{id:guid}/feedback")]
    public async Task<ActionResult<ApiResponse<bool>>> SubmitFeedback(Guid id, [FromBody] TicketFeedbackDto request, CancellationToken ct)
    {
        var email = CurrentUserEmail;
        if (string.IsNullOrEmpty(email)) return Unauthorized();

        var result = await _ticketService.SubmitFeedbackAsync(id, email, request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("upload-attachment")]
    public async Task<ActionResult<ApiResponse<UploadAttachmentResultDto>>> UploadAttachment(IFormFile? file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(ApiResponse<UploadAttachmentResultDto>.Fail("No file was uploaded."));

        if (file.Length > 20 * 1024 * 1024)
            return BadRequest(ApiResponse<UploadAttachmentResultDto>.Fail("Attachment file exceeds maximum permitted size of 20MB."));

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".txt", ".log", ".docx", ".zip" };
        if (!allowedExtensions.Contains(extension))
            return BadRequest(ApiResponse<UploadAttachmentResultDto>.Fail("File format not supported for ticket attachment."));

        var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "tickets");
        if (!Directory.Exists(uploadsDir)) Directory.CreateDirectory(uploadsDir);

        var uniqueFileName = $"tkt_{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(uploadsDir, uniqueFileName);

        using (var stream = new FileStream(fullPath, FileMode.Create))
        {
            await file.CopyToAsync(stream, ct);
        }

        var relativeUrl = $"/uploads/tickets/{uniqueFileName}";

        return Ok(ApiResponse<UploadAttachmentResultDto>.Ok(new UploadAttachmentResultDto
        {
            Url = relativeUrl,
            FileName = file.FileName,
            FileSize = file.Length
        }, "Attachment uploaded successfully."));
    }
}

public class ReopenTicketRequest
{
    public string? Reason { get; set; }
}

public class UploadAttachmentResultDto
{
    public string Url { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
}
