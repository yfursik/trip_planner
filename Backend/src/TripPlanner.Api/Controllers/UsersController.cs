using Microsoft.AspNetCore.Mvc;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Services;

namespace TripPlanner.Api.Controllers;

[ApiController]
[Route("api/users")]
public sealed class UsersController(IUserService users) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request, CancellationToken ct)
    {
        var user = await users.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { userId = user.Id }, user);
    }

    [HttpGet("{userId:guid}")]
    public Task<UserDto> Get(Guid userId, CancellationToken ct) => users.GetAsync(userId, ct);

    [HttpGet("{userId:guid}/trips")]
    public Task<IReadOnlyList<TripSummaryDto>> GetTrips(Guid userId, CancellationToken ct) => users.GetTripsAsync(userId, ct);
}
