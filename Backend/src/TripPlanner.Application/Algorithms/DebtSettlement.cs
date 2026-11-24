using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Algorithms;

public sealed record Transfer(Guid From, Guid To, decimal Amount);

public static class DebtSettlement
{
    private static readonly Comparer<(decimal Amount, Guid Id)> LargestFirst = Comparer<(decimal Amount, Guid Id)>.Create(
        (a, b) => a.Amount != b.Amount ? b.Amount.CompareTo(a.Amount) : a.Id.CompareTo(b.Id));

    public static Dictionary<Guid, decimal> ComputeBalances(IEnumerable<Expense> expenses, IEnumerable<Guid> members)
    {
        var balances = members.Distinct().ToDictionary(id => id, _ => 0m);
        foreach (var expense in expenses)
        {
            balances[expense.PayerId] = balances.GetValueOrDefault(expense.PayerId) + expense.Amount;
            foreach (var share in expense.Shares)
                balances[share.UserId] = balances.GetValueOrDefault(share.UserId) - share.Amount;
        }
        return balances;
    }

    public static IReadOnlyList<Transfer> Minimize(IReadOnlyDictionary<Guid, decimal> balances)
    {
        if (balances.Values.Sum() != 0m)
            throw new ArgumentException("Balances must sum to zero.", nameof(balances));

        var creditors = new PriorityQueue<Guid, (decimal, Guid)>(LargestFirst);
        var debtors = new PriorityQueue<Guid, (decimal, Guid)>(LargestFirst);
        foreach (var (id, balance) in balances)
        {
            if (balance > 0) creditors.Enqueue(id, (balance, id));
            else if (balance < 0) debtors.Enqueue(id, (-balance, id));
        }

        var transfers = new List<Transfer>();
        while (creditors.TryDequeue(out var creditor, out var credit) &&
               debtors.TryDequeue(out var debtor, out var debt))
        {
            var amount = Math.Min(credit.Item1, debt.Item1);
            transfers.Add(new Transfer(debtor, creditor, amount));

            if (credit.Item1 > amount) creditors.Enqueue(creditor, (credit.Item1 - amount, creditor));
            if (debt.Item1 > amount) debtors.Enqueue(debtor, (debt.Item1 - amount, debtor));
        }
        return transfers;
    }

    public static IReadOnlyList<decimal> SplitEvenly(decimal amount, int parts)
    {
        if (parts <= 0) throw new ArgumentOutOfRangeException(nameof(parts));

        var cents = (long)Math.Round(amount * 100m, MidpointRounding.AwayFromZero);
        var baseCents = cents / parts;
        var remainder = cents % parts;
        return Enumerable.Range(0, parts)
            .Select(i => (baseCents + (i < remainder ? 1 : 0)) / 100m)
            .ToList();
    }
}
