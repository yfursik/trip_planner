using Microsoft.EntityFrameworkCore;
using TripPlanner.Application.Abstractions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Infrastructure.Persistence.Repositories;

public sealed class UserRepository(AppDbContext db) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, CancellationToken ct) =>
        db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);

    public void Add(User user) => db.Users.Add(user);
}

public sealed class TripRepository(AppDbContext db) : ITripRepository
{
    private IQueryable<Trip> WithMembers => db.Trips.Include(t => t.Members).ThenInclude(m => m.User);

    public Task<Trip?> GetByIdAsync(Guid id, CancellationToken ct) =>
        WithMembers.FirstOrDefaultAsync(t => t.Id == id, ct);

    public Task<Trip?> GetByInviteCodeAsync(string inviteCode, CancellationToken ct) =>
        WithMembers.FirstOrDefaultAsync(t => t.InviteCode == inviteCode, ct);

    public Task<bool> InviteCodeExistsAsync(string inviteCode, CancellationToken ct) =>
        db.Trips.AnyAsync(t => t.InviteCode == inviteCode, ct);

    public Task<List<Trip>> GetForUserAsync(Guid userId, CancellationToken ct) =>
        db.Trips
            .Include(t => t.Members)
            .Where(t => t.Members.Any(m => m.UserId == userId))
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

    public void Add(Trip trip) => db.Trips.Add(trip);

    public void AddMember(TripMember member) => db.TripMembers.Add(member);
}

public sealed class LocationRepository(AppDbContext db) : ILocationRepository
{
    public Task<List<Location>> GetForTripAsync(Guid tripId, CancellationToken ct) =>
        db.Locations
            .Include(l => l.AddedBy)
            .Where(l => l.TripId == tripId)
            .OrderBy(l => l.CreatedAt)
            .ToListAsync(ct);

    public Task<Location?> GetByIdAsync(Guid id, CancellationToken ct) =>
        db.Locations.FirstOrDefaultAsync(l => l.Id == id, ct);

    public void Add(Location location) => db.Locations.Add(location);

    public void Remove(Location location) => db.Locations.Remove(location);
}

public sealed class DateOptionRepository(AppDbContext db) : IDateOptionRepository
{
    public Task<List<DateOption>> GetForTripAsync(Guid tripId, CancellationToken ct) =>
        db.DateOptions.Include(o => o.Votes).Where(o => o.TripId == tripId).ToListAsync(ct);

    public Task<DateOption?> GetByIdAsync(Guid id, CancellationToken ct) =>
        db.DateOptions.Include(o => o.Votes).FirstOrDefaultAsync(o => o.Id == id, ct);

    public void Add(DateOption option) => db.DateOptions.Add(option);

    public void AddVote(Vote vote) => db.Votes.Add(vote);

    public void RemoveVote(Vote vote) => db.Votes.Remove(vote);
}

public sealed class ExpenseRepository(AppDbContext db) : IExpenseRepository
{
    public Task<List<Expense>> GetForTripAsync(Guid tripId, CancellationToken ct) =>
        db.Expenses
            .Include(e => e.Payer)
            .Include(e => e.Shares)
            .Where(e => e.TripId == tripId)
            .ToListAsync(ct);

    public void Add(Expense expense) => db.Expenses.Add(expense);
}
