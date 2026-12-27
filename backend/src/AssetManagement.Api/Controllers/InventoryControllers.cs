using AssetManagement.Application.DTOs.Common;
using AssetManagement.Application.DTOs.Inventory;
using AssetManagement.Application.Interfaces.Services;
using Microsoft.AspNetCore.Mvc;

namespace AssetManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AccessoriesController : ControllerBase
{
    private readonly IInventoryService _inventoryService;

    public AccessoriesController(IInventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<AccessoryDto>>>> GetAll(CancellationToken ct)
    {
        var response = await _inventoryService.GetAccessoriesAsync(ct);
        return Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<AccessoryDto>>> Create([FromBody] CreateAccessoryDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CreateAccessoryAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkout")]
    public async Task<ActionResult<ApiResponse<AccessoryDto>>> Checkout(Guid id, [FromBody] StockOperationDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CheckoutAccessoryAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkin")]
    public async Task<ActionResult<ApiResponse<AccessoryDto>>> Checkin(Guid id, [FromBody] StockOperationDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CheckinAccessoryAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }
}

[ApiController]
[Route("api/[controller]")]
public class ComponentsController : ControllerBase
{
    private readonly IInventoryService _inventoryService;

    public ComponentsController(IInventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<HardwareComponentDto>>>> GetAll(CancellationToken ct)
    {
        var response = await _inventoryService.GetComponentsAsync(ct);
        return Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<HardwareComponentDto>>> Create([FromBody] CreateHardwareComponentDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CreateComponentAsync(dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkout")]
    public async Task<ActionResult<ApiResponse<HardwareComponentDto>>> Checkout(Guid id, [FromBody] StockOperationDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CheckoutComponentAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }

    [HttpPost("{id:guid}/checkin")]
    public async Task<ActionResult<ApiResponse<HardwareComponentDto>>> Checkin(Guid id, [FromBody] StockOperationDto dto, CancellationToken ct)
    {
        var response = await _inventoryService.CheckinComponentAsync(id, dto, ct);
        if (!response.Success) return BadRequest(response);
        return Ok(response);
    }
}
