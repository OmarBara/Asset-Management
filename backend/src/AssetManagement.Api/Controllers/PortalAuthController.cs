using System.Security.Claims;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Tickets;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/portal/auth")]
public class PortalAuthController : ControllerBase
{
    private readonly IOtpAuthService _otpAuthService;

    public PortalAuthController(IOtpAuthService otpAuthService)
    {
        _otpAuthService = otpAuthService;
    }

    [HttpPost("request-otp")]
    public async Task<ActionResult<ApiResponse<RequestOtpResultDto>>> RequestOtp([FromBody] RequestOtpDto request, CancellationToken ct)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await _otpAuthService.RequestOtpAsync(request, ip, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPost("verify-otp")]
    public async Task<ActionResult<ApiResponse<PortalAuthResponseDto>>> VerifyOtp([FromBody] VerifyOtpDto request, CancellationToken ct)
    {
        var result = await _otpAuthService.VerifyOtpAsync(request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<PortalAuthResponseDto>>> GetMe(CancellationToken ct)
    {
        var email = User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrEmpty(email))
            return Unauthorized(ApiResponse<PortalAuthResponseDto>.Fail("Unauthorized session."));

        var result = await _otpAuthService.GetPortalUserAsync(email, ct);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }
}
