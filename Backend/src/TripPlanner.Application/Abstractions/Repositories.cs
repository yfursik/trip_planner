using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Abstractions;

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken ct);
    void Add(User user);
}

public interface ITripRepository
{
    Task<Trip?> GetByIdAsync(Guid id, CancellationToken ct);
    Task<Trip?> GetByInviteCodeAsync(string inviteCode, CancellationToken ct);
    Task<bool> InviteCodeExistsAsync(string inviteCode, CancellationToken ct);
    Task<List<Trip>> GetForUserAsync(Guid userId, CancellationToken ct);
    void Add(Trip trip);
    void AddMember(TripMember member);
}

public interface ILocationRepository
{
    Task<List<Location>> GetForTripAsync(Guid tripId, CancellationToken ct);
    Task<Location?> GetByIdAsync(Guid id, CancellationToken ct);
    void Add(Location location);
    void Remove(Location location);
}

public interface IDateOptionRepository
{
    Task<List<DateOption>> GetForTripAsync(Guid tripId, CancellationToken ct);
    Task<DateOption?> GetByIdAsync(Guid id, CancellationToken ct);
    void Add(DateOption option);
    void AddVote(Vote vote);
    void RemoveVote(Vote vote);
}

public interface IExpenseRepository
{
    Task<List<Expense>> GetForTripAsync(Guid tripId, CancellationToken ct);
    void Add(Expense expense);
}
