using Microsoft.EntityFrameworkCore;
using TripPlanner.Application.Abstractions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Infrastructure.Persistence;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options), IUnitOfWork
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<TripMember> TripMembers => Set<TripMember>();
    public DbSet<Location> Locations => Set<Location>();
    public DbSet<DateOption> DateOptions => Set<DateOption>();
    public DbSet<Vote> Votes => Set<Vote>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<ExpenseShare> ExpenseShares => Set<ExpenseShare>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
}
