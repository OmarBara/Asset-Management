using AssetManagement.Application.DTOs.Common;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RolesController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public RolesController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<Role>>>> GetAll(CancellationToken ct)
    {
        var roles = await _unitOfWork.Roles.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<Role>>.Ok(roles));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<Role>>> Update(Guid id, [FromBody] Role updated, CancellationToken ct)
    {
        var role = await _unitOfWork.Roles.GetByIdAsync(id, ct);
        if (role == null) return NotFound(ApiResponse<Role>.Fail("Role not found."));

        role.Name = updated.Name;
        role.Description = updated.Description;
        role.Privileges = updated.Privileges;

        _unitOfWork.Roles.Update(role);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<Role>.Ok(role, "Role updated."));
    }
}

[ApiController]
[Route("api/[controller]")]
public class PrivilegesController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public PrivilegesController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<Privilege>>>> GetAll(CancellationToken ct)
    {
        var privs = await _unitOfWork.Privileges.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<Privilege>>.Ok(privs));
    }
}

[ApiController]
[Route("api/[controller]")]
public class GroupsController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public GroupsController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<UserGroup>>>> GetAll(CancellationToken ct)
    {
        var groups = await _unitOfWork.UserGroups.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<UserGroup>>.Ok(groups));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<UserGroup>>> Create([FromBody] UserGroup group, CancellationToken ct)
    {
        await _unitOfWork.UserGroups.AddAsync(group, ct);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<UserGroup>.Ok(group, "User group created."));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<UserGroup>>> Update(Guid id, [FromBody] UserGroup updated, CancellationToken ct)
    {
        var group = await _unitOfWork.UserGroups.GetByIdAsync(id, ct);
        if (group == null) return NotFound(ApiResponse<UserGroup>.Fail("Group not found."));

        group.Name = updated.Name;
        group.Description = updated.Description;
        group.RoleId = updated.RoleId;

        _unitOfWork.UserGroups.Update(group);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<UserGroup>.Ok(group, "User group updated."));
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(Guid id, CancellationToken ct)
    {
        var group = await _unitOfWork.UserGroups.GetByIdAsync(id, ct);
        if (group == null) return NotFound(ApiResponse<bool>.Fail("Group not found."));

        _unitOfWork.UserGroups.Delete(group);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<bool>.Ok(true, "Group deleted."));
    }
}
