using Microsoft.AspNetCore.Mvc;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Services;

namespace TripPlanner.Api.Controllers;

[ApiController]
[Route("api/trips/{tripId:guid}/locations")]
public sealed class LocationsController(ILocationService locations) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<LocationDto>> GetAll(Guid tripId, CancellationToken ct) => locations.GetAsync(tripId, ct);

    [HttpPost]
    public async Task<ActionResult<LocationDto>> Add(Guid tripId, CreateLocationRequest request, CancellationToken ct)
    {
        var location = await locations.AddAsync(tripId, request, ct);
        return Created($"/api/trips/{tripId}/locations/{location.Id}", location);
    }

    [HttpDelete("{locationId:guid}")]
    public async Task<IActionResult> Delete(Guid tripId, Guid locationId, [FromQuery] Guid userId, CancellationToken ct)
    {
        await locations.DeleteAsync(tripId, locationId, userId, ct);
        return NoContent();
    }
}
