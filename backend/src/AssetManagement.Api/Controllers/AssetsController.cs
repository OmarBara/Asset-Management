using AssetManagement.Application.DTOs.Assets;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AssetsController : ControllerBase
{
    private readonly IAssetService _assetService;

    public AssetsController(IAssetService assetService)
    {
        _assetService = assetService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<AssetDto>>>> GetAll(CancellationToken ct)
    {
        var response = await _assetService.GetAllAsync(ct);
        return Ok(response);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<AssetDto>>> GetById(Guid id, CancellationToken ct)
    {
        var response = await _assetService.GetByIdAsync(id, ct);
        if (!response.Success) return NotFound(response);
        return Ok(response);
    }

    [HttpGet("tag/{tag}")]
    public async Task<ActionResult<ApiResponse<AssetDto>>> GetByTag(string tag, CancellationToken ct)
    {
        var response = await _assetService.GetByTagAsync(tag, ct);
        if (!response.Success) return NotFound(response);
        return Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<AssetDto>>> Create([FromBody] CreateAssetDto dto, CancellationToken ct)
    {
        dto.Actor ??= User.Identity?.Name ?? "System Admin";
        var response = await _assetService.CreateAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return CreatedAtAction(nameof(GetById), new { id = response.Data!.Id }, response);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<AssetDto>>> Update(Guid id, [FromBody] UpdateAssetDto dto, CancellationToken ct)
    {
        dto.Id = id;
        dto.Actor ??= User.Identity?.Name ?? "System Admin";
        var response = await _assetService.UpdateAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(Guid id, [FromQuery] bool permanent = false, [FromQuery] string? actor = null, CancellationToken ct = default)
    {
        var resolvedActor = actor ?? User.Identity?.Name ?? "System Admin";
        var response = await _assetService.DeleteOrRetireAsync(id, permanent, resolvedActor, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkin")]
    public async Task<ActionResult<ApiResponse<AssetDto>>> CheckIn(Guid id, [FromBody] CheckInAssetDto dto, CancellationToken ct)
    {
        dto.Actor ??= User.Identity?.Name ?? "System Admin";
        var response = await _assetService.CheckInAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkout")]
    public async Task<ActionResult<ApiResponse<AssetDto>>> CheckOut(Guid id, [FromBody] CheckOutAssetDto dto, CancellationToken ct)
    {
        dto.Actor ??= User.Identity?.Name ?? "System Admin";
        var response = await _assetService.CheckOutAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpGet("next-tag")]
    public async Task<ActionResult<ApiResponse<string>>> GetNextTag([FromQuery] string prefix = "AST-", CancellationToken ct = default)
    {
        var response = await _assetService.GetNextAssetTagAsync(prefix, ct);
        return Ok(response);
    }

    [HttpPost("{id:guid}/auto-depreciate")]
    public async Task<ActionResult<ApiResponse<decimal>>> AutoDepreciate(Guid id, [FromQuery] int usefulLifeMonths = 36, CancellationToken ct = default)
    {
        var response = await _assetService.CalculateDepreciationAsync(id, usefulLifeMonths, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("upload-document")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ApiResponse<UploadDocumentResultDto>>> UploadDocument(IFormFile? file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(ApiResponse<UploadDocumentResultDto>.Fail("No file was uploaded."));

        if (file.Length > 20 * 1024 * 1024)
            return BadRequest(ApiResponse<UploadDocumentResultDto>.Fail("Document file exceeds maximum permitted size of 20MB."));

        var safeExtension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".pdf", ".webp", ".bmp", ".tiff" };
        if (!allowedExtensions.Contains(safeExtension))
            return BadRequest(ApiResponse<UploadDocumentResultDto>.Fail("Only image files (.jpg, .jpeg, .png, .webp) and PDF documents (.pdf) are allowed."));

        var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "documents");
        if (!Directory.Exists(uploadsDir)) Directory.CreateDirectory(uploadsDir);

        var sanitizedFileName = Path.GetFileNameWithoutExtension(file.FileName).Replace(" ", "_");
        var uniqueFileName = $"{DateTime.UtcNow:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..8]}_{sanitizedFileName}{safeExtension}";
        var fullPath = Path.Combine(uploadsDir, uniqueFileName);

        using (var stream = new FileStream(fullPath, FileMode.Create))
        {
            await file.CopyToAsync(stream, ct);
        }

        var relativeUrl = $"/uploads/documents/{uniqueFileName}";
        return Ok(ApiResponse<UploadDocumentResultDto>.Ok(new UploadDocumentResultDto
        {
            FileUrl = relativeUrl,
            FileName = file.FileName,
            ContentType = file.ContentType,
            FileSize = file.Length
        }, "Signed delivery document uploaded successfully."));
    }
}
