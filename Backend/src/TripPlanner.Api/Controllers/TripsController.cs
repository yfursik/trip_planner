using Microsoft.AspNetCore.Mvc;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Services;

namespace TripPlanner.Api.Controllers;

[ApiController]
[Route("api/trips")]
public sealed class TripsController(ITripService trips) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<TripDto>> Create(CreateTripRequest request, CancellationToken ct)
    {
        var trip = await trips.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { tripId = trip.Id }, trip);
    }

    [HttpGet("{tripId:guid}")]
    public Task<TripDto> Get(Guid tripId, CancellationToken ct) => trips.GetAsync(tripId, ct);

    [HttpPost("join")]
    public Task<TripDto> Join(JoinTripRequest request, CancellationToken ct) => trips.JoinAsync(request, ct);
}
