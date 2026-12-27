using AssetManagement.Application.DTOs.Common;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LookupsController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public LookupsController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet("departments")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetDepartments(CancellationToken ct)
    {
        var depts = await _unitOfWork.Departments.GetAllAsync(ct);
        var names = depts.Select(d => d.Name).ToList();
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(names));
    }

    [HttpPost("departments")]
    public async Task<ActionResult<ApiResponse<Department>>> AddDepartment([FromBody] Department dept, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dept.Name))
            return BadRequest(ApiResponse<Department>.Fail("Department name is required."));

        await _unitOfWork.Departments.AddAsync(dept, ct);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<Department>.Ok(dept, "Department added."));
    }

    [HttpGet("locations")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetLocations(CancellationToken ct)
    {
        var locs = await _unitOfWork.Locations.GetAllAsync(ct);
        var names = locs.Select(l => l.Name).ToList();
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(names));
    }

    [HttpPost("locations")]
    public async Task<ActionResult<ApiResponse<Location>>> AddLocation([FromBody] Location loc, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(loc.Name))
            return BadRequest(ApiResponse<Location>.Fail("Location name is required."));

        await _unitOfWork.Locations.AddAsync(loc, ct);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<Location>.Ok(loc, "Location added."));
    }

    [HttpGet("types")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetAssetTypes(CancellationToken ct)
    {
        var types = await _unitOfWork.AssetTypes.GetAllAsync(ct);
        var names = types.Select(t => t.Name).ToList();
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(names));
    }

    [HttpPost("types")]
    public async Task<ActionResult<ApiResponse<AssetType>>> AddAssetType([FromBody] AssetType type, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(type.Name))
            return BadRequest(ApiResponse<AssetType>.Fail("Asset type name is required."));

        await _unitOfWork.AssetTypes.AddAsync(type, ct);
        await _unitOfWork.SaveChangesAsync(ct);
        return Ok(ApiResponse<AssetType>.Ok(type, "Asset type added."));
    }
}

[ApiController]
[Route("api/departments")]
public class DepartmentsController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public DepartmentsController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetAll(CancellationToken ct)
    {
        var depts = await _unitOfWork.Departments.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(depts.Select(d => d.Name).ToList()));
    }
}

[ApiController]
[Route("api/locations")]
public class LocationsController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public LocationsController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetAll(CancellationToken ct)
    {
        var locs = await _unitOfWork.Locations.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(locs.Select(l => l.Name).ToList()));
    }
}

[ApiController]
[Route("api/asset-types")]
public class AssetTypesController : ControllerBase
{
    private readonly IUnitOfWork _unitOfWork;

    public AssetTypesController(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<string>>>> GetAll(CancellationToken ct)
    {
        var types = await _unitOfWork.AssetTypes.GetAllAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<string>>.Ok(types.Select(t => t.Name).ToList()));
    }
}
