using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Algorithms;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

public interface ITripService
{
    Task<TripDto> CreateAsync(CreateTripRequest request, CancellationToken ct);
    Task<TripDto> GetAsync(Guid tripId, CancellationToken ct);
    Task<TripDto> JoinAsync(JoinTripRequest request, CancellationToken ct);
}

public sealed class TripService(
    ITripRepository trips,
    IUserRepository users,
    IInviteCodeGenerator codeGenerator,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : ITripService
{
    public const int MaxCodeAttempts = 10;

    public async Task<TripDto> CreateAsync(CreateTripRequest request, CancellationToken ct)
    {
        var owner = await users.GetByIdAsync(request.OwnerId, ct) ?? throw new NotFoundException("User", request.OwnerId);
        var name = request.Name.Trim();
        if (name.Length == 0) throw new BadRequestException("Trip name is required.");

        var now = clock.GetUtcNow().UtcDateTime;
        var trip = new Trip
        {
            Id = Guid.NewGuid(),
            Name = name,
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            InviteCode = await GenerateUniqueCodeAsync(ct),
            OwnerId = owner.Id,
            Owner = owner,
            CreatedAt = now
        };
        trip.Members.Add(new TripMember { TripId = trip.Id, UserId = owner.Id, User = owner, JoinedAt = now });

        trips.Add(trip);
        await unitOfWork.SaveChangesAsync(ct);
        return trip.ToDto();
    }

    public async Task<TripDto> GetAsync(Guid tripId, CancellationToken ct) =>
        (await trips.GetTripAsync(tripId, ct)).ToDto();

    public async Task<TripDto> JoinAsync(JoinTripRequest request, CancellationToken ct)
    {
        var code = InviteCodeGenerator.Normalize(request.InviteCode);
        if (!InviteCodeGenerator.IsValid(code))
            throw new BadRequestException("Invite code has an invalid format.");

        var trip = await trips.GetByInviteCodeAsync(code, ct) ?? throw new NotFoundException("Trip with invite code", code);
        var user = await users.GetByIdAsync(request.UserId, ct) ?? throw new NotFoundException("User", request.UserId);

        if (!trip.HasMember(user.Id))
        {
            var member = new TripMember { TripId = trip.Id, UserId = user.Id, User = user, JoinedAt = clock.GetUtcNow().UtcDateTime };
            trips.AddMember(member);
            if (!trip.Members.Contains(member)) trip.Members.Add(member);
            await unitOfWork.SaveChangesAsync(ct);
        }
        return trip.ToDto();
    }

    private async Task<string> GenerateUniqueCodeAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt < MaxCodeAttempts; attempt++)
        {
            var code = codeGenerator.Generate();
            if (!await trips.InviteCodeExistsAsync(code, ct)) return code;
        }
        throw new ConflictException("Could not generate a unique invite code.");
    }
}
