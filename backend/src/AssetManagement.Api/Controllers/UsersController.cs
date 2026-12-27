using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Users;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<UserDto>>>> GetAll(CancellationToken ct)
    {
        var response = await _userService.GetAllAsync(ct);
        return Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<UserDto>>> Create([FromBody] CreateUserDto dto, CancellationToken ct)
    {
        var response = await _userService.CreateAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return CreatedAtAction(nameof(GetAll), null, response);
    }

    [HttpGet("{userName}/custody")]
    public async Task<ActionResult<ApiResponse<UserEquipmentCustodyDto>>> GetCustody(string userName, CancellationToken ct)
    {
        var response = await _userService.GetUserCustodyAsync(userName, ct);
        if (!response.Success) return NotFound(response);
        return Ok(response);
    }

    [HttpPost("{userName}/offboard")]
    public async Task<ActionResult<ApiResponse<bool>>> Offboard(string userName, [FromQuery] string? actor = null, CancellationToken ct = default)
    {
        var response = await _userService.OffboardUserAsync(userName, actor, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }
}
