using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

public interface ILocationService
{
    Task<IReadOnlyList<LocationDto>> GetAsync(Guid tripId, CancellationToken ct);
    Task<LocationDto> AddAsync(Guid tripId, CreateLocationRequest request, CancellationToken ct);
    Task DeleteAsync(Guid tripId, Guid locationId, Guid userId, CancellationToken ct);
}

public sealed class LocationService(
    ITripRepository trips,
    ILocationRepository locations,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : ILocationService
{
    public async Task<IReadOnlyList<LocationDto>> GetAsync(Guid tripId, CancellationToken ct)
    {
        await trips.GetTripAsync(tripId, ct);
        var result = await locations.GetForTripAsync(tripId, ct);
        return result.Select(l => l.ToDto()).ToList();
    }

    public async Task<LocationDto> AddAsync(Guid tripId, CreateLocationRequest request, CancellationToken ct)
    {
        var trip = await trips.GetTripForMemberAsync(tripId, request.UserId, ct);
        if (request.Latitude is < -90 or > 90 || request.Longitude is < -180 or > 180)
            throw new BadRequestException("Coordinates are out of range.");

        var location = new Location
        {
            Id = Guid.NewGuid(),
            TripId = trip.Id,
            Name = request.Name.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            AddedById = request.UserId,
            AddedBy = trip.Members.First(m => m.UserId == request.UserId).User,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        locations.Add(location);
        await unitOfWork.SaveChangesAsync(ct);
        return location.ToDto();
    }

    public async Task DeleteAsync(Guid tripId, Guid locationId, Guid userId, CancellationToken ct)
    {
        await trips.GetTripForMemberAsync(tripId, userId, ct);
        var location = await locations.GetByIdAsync(locationId, ct);
        if (location is null || location.TripId != tripId) throw new NotFoundException("Location", locationId);

        locations.Remove(location);
        await unitOfWork.SaveChangesAsync(ct);
    }
}
