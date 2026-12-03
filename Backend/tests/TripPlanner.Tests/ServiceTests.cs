using Microsoft.EntityFrameworkCore;
using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Algorithms;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Application.Services;
using TripPlanner.Infrastructure.Persistence;
using TripPlanner.Infrastructure.Persistence.Repositories;

namespace TripPlanner.Tests;

public class ServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly UserService _users;
    private readonly TripService _trips;
    private readonly DateVotingService _voting;
    private readonly ExpenseService _expenses;
    private readonly LocationService _locations;

    public ServiceTests() : this(new InviteCodeGenerator()) { }

    private ServiceTests(IInviteCodeGenerator generator)
    {
        _db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);
        var clock = TimeProvider.System;
        var userRepo = new UserRepository(_db);
        var tripRepo = new TripRepository(_db);
        _users = new UserService(userRepo, tripRepo, _db, clock);
        _trips = new TripService(tripRepo, userRepo, generator, _db, clock);
        _voting = new DateVotingService(tripRepo, new DateOptionRepository(_db), _db, clock);
        _expenses = new ExpenseService(tripRepo, new ExpenseRepository(_db), _db, clock);
        _locations = new LocationService(tripRepo, new LocationRepository(_db), _db, clock);
    }

    public void Dispose() => _db.Dispose();

    private async Task<(UserDto Owner, TripDto Trip)> CreateTripAsync()
    {
        var owner = await _users.CreateAsync(new CreateUserRequest("Egor"), default);
        var trip = await _trips.CreateAsync(new CreateTripRequest(owner.Id, "Krkonose", null), default);
        return (owner, trip);
    }

    private async Task<UserDto> JoinAsync(TripDto trip, string name)
    {
        var user = await _users.CreateAsync(new CreateUserRequest(name), default);
        await _trips.JoinAsync(new JoinTripRequest(trip.InviteCode.ToLowerInvariant(), user.Id), default);
        return user;
    }

    [Fact]
    public async Task CreateTrip_GeneratesValidCodeAndAddsOwnerAsMember()
    {
        var (owner, trip) = await CreateTripAsync();

        Assert.True(InviteCodeGenerator.IsValid(trip.InviteCode));
        Assert.Equal(owner.Id, Assert.Single(trip.Members).UserId);
    }

    [Fact]
    public async Task CreateTrip_RetriesWhenGeneratedCodeIsTaken()
    {
        using var tests = new ServiceTests(new SequenceGenerator("AAAA2222", "AAAA2222", "BBBB3333"));
        var owner = await tests._users.CreateAsync(new CreateUserRequest("Egor"), default);

        var first = await tests._trips.CreateAsync(new CreateTripRequest(owner.Id, "First", null), default);
        var second = await tests._trips.CreateAsync(new CreateTripRequest(owner.Id, "Second", null), default);

        Assert.Equal("AAAA2222", first.InviteCode);
        Assert.Equal("BBBB3333", second.InviteCode);
    }

    [Fact]
    public async Task Join_ByInviteCode_AddsMemberOnlyOnce()
    {
        var (_, trip) = await CreateTripAsync();
        var ruslana = await JoinAsync(trip, "Ruslana");

        var again = await _trips.JoinAsync(new JoinTripRequest(trip.InviteCode, ruslana.Id), default);

        Assert.Equal(2, again.Members.Count);
    }

    [Fact]
    public async Task Join_UnknownOrMalformedCode_Fails()
    {
        var (owner, _) = await CreateTripAsync();

        await Assert.ThrowsAsync<NotFoundException>(() =>
            _trips.JoinAsync(new JoinTripRequest("ZZZZ9999", owner.Id), default));
        await Assert.ThrowsAsync<BadRequestException>(() =>
            _trips.JoinAsync(new JoinTripRequest("bad!", owner.Id), default));
    }

    [Fact]
    public async Task AddLocation_ByNonMember_IsForbidden()
    {
        var (_, trip) = await CreateTripAsync();
        var stranger = await _users.CreateAsync(new CreateUserRequest("Stranger"), default);

        await Assert.ThrowsAsync<ForbiddenException>(() => _locations.AddAsync(
            trip.Id, new CreateLocationRequest(stranger.Id, "Snezka", null, 50.736, 15.740), default));
    }

    [Fact]
    public async Task Voting_IsIdempotentAndProducesWinner()
    {
        var (owner, trip) = await CreateTripAsync();
        var vitalik = await JoinAsync(trip, "Vitalik");
        var january = await _voting.ProposeAsync(trip.Id, new ProposeDateRequest(owner.Id, new(2027, 1, 15), new(2027, 1, 17)), default);
        var march = await _voting.ProposeAsync(trip.Id, new ProposeDateRequest(owner.Id, new(2027, 3, 5), new(2027, 3, 7)), default);

        await _voting.VoteAsync(trip.Id, march.Id, owner.Id, default);
        await _voting.VoteAsync(trip.Id, march.Id, owner.Id, default);
        await _voting.VoteAsync(trip.Id, march.Id, vitalik.Id, default);
        await _voting.VoteAsync(trip.Id, january.Id, vitalik.Id, default);

        var results = await _voting.GetResultsAsync(trip.Id, default);

        Assert.Equal(march.Id, results.Winner?.Id);
        Assert.Equal(2, results.Winner?.VoteCount);
        Assert.Equal(3, results.TotalVotes);
    }

    [Fact]
    public async Task ProposeDate_EndBeforeStart_IsRejected()
    {
        var (owner, trip) = await CreateTripAsync();

        await Assert.ThrowsAsync<BadRequestException>(() => _voting.ProposeAsync(
            trip.Id, new ProposeDateRequest(owner.Id, new(2027, 1, 17), new(2027, 1, 15)), default));
    }

    [Fact]
    public async Task Settlement_MinimizesTransfersAcrossExpenses()
    {
        var (egor, trip) = await CreateTripAsync();
        var ruslana = await JoinAsync(trip, "Ruslana");
        var vitalik = await JoinAsync(trip, "Vitalik");

        await _expenses.AddAsync(trip.Id, new CreateExpenseRequest(egor.Id, "Cottage", 300m, null), default);
        await _expenses.AddAsync(trip.Id, new CreateExpenseRequest(ruslana.Id, "Food", 60m, [ruslana.Id, vitalik.Id]), default);

        var settlement = await _expenses.GetSettlementAsync(trip.Id, default);

        Assert.Equal(360m, settlement.Total);
        Assert.Equal(0m, settlement.Balances.Sum(b => b.Net));
        Assert.Equal(200m, settlement.Balances.Single(b => b.UserId == egor.Id).Net);
        Assert.Equal(2, settlement.Transfers.Count);
        Assert.All(settlement.Transfers, t => Assert.Equal(egor.Id, t.ToUserId));
        Assert.Equal(130m, settlement.Transfers.Single(t => t.FromUserId == vitalik.Id).Amount);
        Assert.Equal(70m, settlement.Transfers.Single(t => t.FromUserId == ruslana.Id).Amount);
    }

    [Fact]
    public async Task AddExpense_WithParticipantOutsideTrip_IsRejected()
    {
        var (owner, trip) = await CreateTripAsync();

        await Assert.ThrowsAsync<BadRequestException>(() => _expenses.AddAsync(
            trip.Id, new CreateExpenseRequest(owner.Id, "Taxi", 10m, [Guid.NewGuid()]), default));
    }

    private sealed class SequenceGenerator(params string[] codes) : IInviteCodeGenerator
    {
        private int _index;
        public string Generate() => codes[Math.Min(_index++, codes.Length - 1)];
    }
}
