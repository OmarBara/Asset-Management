using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Users;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<DashboardMetricsDto>>> GetDashboard(CancellationToken ct)
    {
        var response = await _reportService.GetDashboardMetricsAsync(ct);
        return Ok(response);
    }

    [HttpGet("activity-logs")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<AssetHistoryDto>>>> GetActivityLogs([FromQuery] int limit = 50, CancellationToken ct = default)
    {
        var response = await _reportService.GetGlobalActivityLogsAsync(limit, ct);
        return Ok(response);
    }
}
