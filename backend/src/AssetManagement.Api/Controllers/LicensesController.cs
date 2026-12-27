using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Licenses;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LicensesController : ControllerBase
{
    private readonly ILicenseService _licenseService;

    public LicensesController(ILicenseService licenseService)
    {
        _licenseService = licenseService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MasterLicenseDto>>>> GetAll(CancellationToken ct)
    {
        var response = await _licenseService.GetAllAsync(ct);
        return Ok(response);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MasterLicenseDto>>> GetById(Guid id, CancellationToken ct)
    {
        var response = await _licenseService.GetByIdAsync(id, ct);
        if (!response.Success) return NotFound(response);
        return Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<MasterLicenseDto>>> Create([FromBody] CreateLicenseDto dto, CancellationToken ct)
    {
        var response = await _licenseService.CreateAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return CreatedAtAction(nameof(GetById), new { id = response.Data!.Id }, response);
    }

    [HttpPost("seats/assign")]
    public async Task<ActionResult<ApiResponse<bool>>> AssignSeat([FromBody] AssignSeatDto dto, CancellationToken ct)
    {
        var response = await _licenseService.AssignSeatAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("seats/{seatId:guid}/revoke")]
    public async Task<ActionResult<ApiResponse<bool>>> RevokeSeat(Guid seatId, [FromQuery] string? actor = null, CancellationToken ct = default)
    {
        var response = await _licenseService.RevokeSeatAsync(seatId, actor, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }
}
