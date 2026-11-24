using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Algorithms;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

public interface IExpenseService
{
    Task<IReadOnlyList<ExpenseDto>> GetAsync(Guid tripId, CancellationToken ct);
    Task<ExpenseDto> AddAsync(Guid tripId, CreateExpenseRequest request, CancellationToken ct);
    Task<SettlementDto> GetSettlementAsync(Guid tripId, CancellationToken ct);
}

public sealed class ExpenseService(
    ITripRepository trips,
    IExpenseRepository expenses,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IExpenseService
{
    public async Task<IReadOnlyList<ExpenseDto>> GetAsync(Guid tripId, CancellationToken ct)
    {
        await trips.GetTripAsync(tripId, ct);
        var result = await expenses.GetForTripAsync(tripId, ct);
        return result.OrderByDescending(e => e.CreatedAt).Select(e => e.ToDto()).ToList();
    }

    public async Task<ExpenseDto> AddAsync(Guid tripId, CreateExpenseRequest request, CancellationToken ct)
    {
        var trip = await trips.GetTripForMemberAsync(tripId, request.PayerId, ct);
        var amount = Math.Round(request.Amount, 2, MidpointRounding.AwayFromZero);
        if (amount <= 0) throw new BadRequestException("Amount must be positive.");

        var participants = request.ParticipantIds is { Count: > 0 }
            ? request.ParticipantIds.Distinct().ToList()
            : trip.Members.Select(m => m.UserId).ToList();

        var outsider = participants.FirstOrDefault(id => !trip.HasMember(id));
        if (outsider != Guid.Empty)
            throw new BadRequestException($"User '{outsider}' is not a member of this trip.");

        var expense = new Expense
        {
            Id = Guid.NewGuid(),
            TripId = trip.Id,
            PayerId = request.PayerId,
            Payer = trip.Members.First(m => m.UserId == request.PayerId).User,
            Description = request.Description.Trim(),
            Amount = amount,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        var parts = DebtSettlement.SplitEvenly(amount, participants.Count);
        for (var i = 0; i < participants.Count; i++)
            expense.Shares.Add(new ExpenseShare { ExpenseId = expense.Id, UserId = participants[i], Amount = parts[i] });

        expenses.Add(expense);
        await unitOfWork.SaveChangesAsync(ct);
        return expense.ToDto();
    }

    public async Task<SettlementDto> GetSettlementAsync(Guid tripId, CancellationToken ct)
    {
        var trip = await trips.GetTripAsync(tripId, ct);
        var all = await expenses.GetForTripAsync(tripId, ct);
        var names = trip.Members.ToDictionary(m => m.UserId, m => m.User.DisplayName);

        var net = DebtSettlement.ComputeBalances(all, names.Keys);
        var paid = all.GroupBy(e => e.PayerId).ToDictionary(g => g.Key, g => g.Sum(e => e.Amount));
        var owed = all.SelectMany(e => e.Shares).GroupBy(s => s.UserId).ToDictionary(g => g.Key, g => g.Sum(s => s.Amount));

        var balances = net
            .Select(b => new BalanceDto(
                b.Key,
                names.GetValueOrDefault(b.Key, "?"),
                paid.GetValueOrDefault(b.Key),
                owed.GetValueOrDefault(b.Key),
                b.Value))
            .OrderByDescending(b => b.Net)
            .ToList();

        var transfers = DebtSettlement.Minimize(net)
            .Select(t => new TransferDto(t.From, names.GetValueOrDefault(t.From, "?"), t.To, names.GetValueOrDefault(t.To, "?"), t.Amount))
            .ToList();

        return new SettlementDto(all.Sum(e => e.Amount), balances, transfers);
    }
}
