using AssetManagement.Application.DTOs.Azure;
using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/azure")]
public class AzureAdController : ControllerBase
{
    private readonly IAzureAdSyncService _azureSyncService;

    public AzureAdController(IAzureAdSyncService azureSyncService)
    {
        _azureSyncService = azureSyncService;
    }

    /// <summary>
    /// Gets the current Azure AD sync status, configuration info, and employee counts.
    /// </summary>
    [HttpGet("status")]
    public async Task<ActionResult<ApiResponse<AzureSyncStatusDto>>> GetStatus(CancellationToken ct)
    {
        var result = await _azureSyncService.GetSyncStatusAsync(ct);
        return Ok(result);
    }

    /// <summary>
    /// Previews users from Azure AD / Microsoft Graph without modifying the database.
    /// </summary>
    [HttpGet("preview")]
    public async Task<ActionResult<ApiResponse<List<AzureAdUserDto>>>> PreviewUsers(CancellationToken ct)
    {
        var result = await _azureSyncService.GetAzureUsersPreviewAsync(ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// Triggers an immediate employee synchronization from Azure AD / Microsoft Entra ID.
    /// Deactivates disabled users and flags any assigned equipment for reclamation.
    /// </summary>
    [HttpPost("sync")]
    public async Task<ActionResult<ApiResponse<AzureSyncResultDto>>> TriggerSync(CancellationToken ct)
    {
        var result = await _azureSyncService.SyncUsersAsync(ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// Integration Testing Endpoint: Simulates an employee account status change in Azure AD 
    /// (e.g. AccountEnabled = false for blocked/terminated employees) and immediately syncs.
    /// </summary>
    [HttpPost("simulate-user-status")]
    public async Task<ActionResult<ApiResponse<AzureSyncResultDto>>> SimulateUserStatus(
        [FromBody] AzureSimulationRequestDto request, 
        CancellationToken ct)
    {
        var result = await _azureSyncService.SimulateUserStatusAsync(request, ct);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
