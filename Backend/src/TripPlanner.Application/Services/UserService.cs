using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

public interface IUserService
{
    Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken ct);
    Task<UserDto> GetAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<TripSummaryDto>> GetTripsAsync(Guid userId, CancellationToken ct);
}

public sealed class UserService(
    IUserRepository users,
    ITripRepository trips,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IUserService
{
    public async Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken ct)
    {
        var name = request.DisplayName.Trim();
        if (name.Length == 0) throw new BadRequestException("Display name is required.");

        var user = new User { Id = Guid.NewGuid(), DisplayName = name, CreatedAt = clock.GetUtcNow().UtcDateTime };
        users.Add(user);
        await unitOfWork.SaveChangesAsync(ct);
        return user.ToDto();
    }

    public async Task<UserDto> GetAsync(Guid userId, CancellationToken ct) =>
        (await users.GetByIdAsync(userId, ct) ?? throw new NotFoundException("User", userId)).ToDto();

    public async Task<IReadOnlyList<TripSummaryDto>> GetTripsAsync(Guid userId, CancellationToken ct)
    {
        _ = await users.GetByIdAsync(userId, ct) ?? throw new NotFoundException("User", userId);
        var result = await trips.GetForUserAsync(userId, ct);
        return result.Select(t => t.ToSummary()).ToList();
    }
}
