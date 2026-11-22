using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

internal static class TripAccess
{
    public static async Task<Trip> GetTripAsync(this ITripRepository trips, Guid tripId, CancellationToken ct) =>
        await trips.GetByIdAsync(tripId, ct) ?? throw new NotFoundException("Trip", tripId);

    public static async Task<Trip> GetTripForMemberAsync(this ITripRepository trips, Guid tripId, Guid userId, CancellationToken ct)
    {
        var trip = await trips.GetTripAsync(tripId, ct);
        if (!trip.HasMember(userId))
            throw new ForbiddenException($"User '{userId}' is not a member of trip '{tripId}'.");
        return trip;
    }
}
