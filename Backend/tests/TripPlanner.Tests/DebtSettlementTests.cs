using TripPlanner.Application.Algorithms;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Tests;

public class DebtSettlementTests
{
    private static readonly Guid Anna = Guid.Parse("00000000-0000-0000-0000-00000000000a");
    private static readonly Guid Boris = Guid.Parse("00000000-0000-0000-0000-00000000000b");
    private static readonly Guid Cyril = Guid.Parse("00000000-0000-0000-0000-00000000000c");
    private static readonly Guid Dana = Guid.Parse("00000000-0000-0000-0000-00000000000d");

    [Fact]
    public void Minimize_TwoPeople_ProducesSingleTransfer()
    {
        var transfers = DebtSettlement.Minimize(new Dictionary<Guid, decimal> { [Anna] = 50m, [Boris] = -50m });

        var transfer = Assert.Single(transfers);
        Assert.Equal(new Transfer(Boris, Anna, 50m), transfer);
    }

    [Fact]
    public void Minimize_OnePayerForThree_EveryoneElsePaysPayer()
    {
        var transfers = DebtSettlement.Minimize(new Dictionary<Guid, decimal>
        {
            [Anna] = 60m, [Boris] = -30m, [Cyril] = -30m
        });

        Assert.Equal(2, transfers.Count);
        Assert.All(transfers, t => Assert.Equal(Anna, t.To));
        Assert.All(transfers, t => Assert.Equal(30m, t.Amount));
    }

    [Fact]
    public void Minimize_SettledGroup_ReturnsNoTransfers()
    {
        var transfers = DebtSettlement.Minimize(new Dictionary<Guid, decimal> { [Anna] = 0m, [Boris] = 0m });

        Assert.Empty(transfers);
    }

    [Fact]
    public void Minimize_ChainOfDebts_IsCollapsed()
    {
        var transfers = DebtSettlement.Minimize(new Dictionary<Guid, decimal>
        {
            [Anna] = 10m, [Boris] = 0m, [Cyril] = -10m
        });

        Assert.Equal(new Transfer(Cyril, Anna, 10m), Assert.Single(transfers));
    }

    [Fact]
    public void Minimize_MixedGroup_SettlesEveryBalanceWithAtMostNMinusOneTransfers()
    {
        var balances = new Dictionary<Guid, decimal>
        {
            [Anna] = 120.50m, [Boris] = -70.25m, [Cyril] = 15.75m, [Dana] = -66m
        };

        var transfers = DebtSettlement.Minimize(balances);

        var remaining = new Dictionary<Guid, decimal>(balances);
        foreach (var t in transfers)
        {
            Assert.True(t.Amount > 0);
            remaining[t.From] += t.Amount;
            remaining[t.To] -= t.Amount;
        }
        Assert.All(remaining.Values, v => Assert.Equal(0m, v));
        Assert.True(transfers.Count <= balances.Count - 1);
    }

    [Fact]
    public void Minimize_UnbalancedInput_Throws()
    {
        Assert.Throws<ArgumentException>(() =>
            DebtSettlement.Minimize(new Dictionary<Guid, decimal> { [Anna] = 10m, [Boris] = -5m }));
    }

    [Theory]
    [InlineData(100, 3)]
    [InlineData(0.05, 2)]
    [InlineData(999.99, 7)]
    public void SplitEvenly_PartsSumToAmountAndDifferByAtMostOneCent(decimal amount, int parts)
    {
        var result = DebtSettlement.SplitEvenly(amount, parts);

        Assert.Equal(parts, result.Count);
        Assert.Equal(amount, result.Sum());
        Assert.True(result.Max() - result.Min() <= 0.01m);
    }

    [Fact]
    public void ComputeBalances_PayerGetsCreditAndParticipantsGetDebit()
    {
        var expense = new Expense
        {
            PayerId = Anna,
            Amount = 90m,
            Shares =
            {
                new ExpenseShare { UserId = Anna, Amount = 30m },
                new ExpenseShare { UserId = Boris, Amount = 30m },
                new ExpenseShare { UserId = Cyril, Amount = 30m }
            }
        };

        var balances = DebtSettlement.ComputeBalances([expense], [Anna, Boris, Cyril, Dana]);

        Assert.Equal(60m, balances[Anna]);
        Assert.Equal(-30m, balances[Boris]);
        Assert.Equal(-30m, balances[Cyril]);
        Assert.Equal(0m, balances[Dana]);
    }
}
