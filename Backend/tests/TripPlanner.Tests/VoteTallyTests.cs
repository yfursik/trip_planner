using TripPlanner.Application.Algorithms;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Tests;

public class VoteTallyTests
{
    private static DateOption Option(int day, int votes) => new()
    {
        Id = Guid.NewGuid(),
        StartDate = new DateOnly(2027, 1, day),
        EndDate = new DateOnly(2027, 1, day + 2),
        Votes = Enumerable.Range(0, votes).Select(_ => new Vote { Id = Guid.NewGuid(), UserId = Guid.NewGuid() }).ToList()
    };

    [Fact]
    public void Winner_IsOptionWithMostVotes()
    {
        var popular = Option(10, 3);

        var winner = VoteTally.Winner([Option(1, 1), popular, Option(20, 2)]);

        Assert.Same(popular, winner);
    }

    [Fact]
    public void Winner_TieIsBrokenByEarlierStartDate()
    {
        var early = Option(5, 2);

        var winner = VoteTally.Winner([Option(15, 2), early]);

        Assert.Same(early, winner);
    }

    [Fact]
    public void Winner_WithoutVotes_IsNull()
    {
        Assert.Null(VoteTally.Winner([Option(1, 0), Option(2, 0)]));
        Assert.Null(VoteTally.Winner([]));
    }

    [Fact]
    public void Rank_OrdersByVotesDescending()
    {
        var ranked = VoteTally.Rank([Option(1, 1), Option(2, 4), Option(3, 2)]);

        Assert.Equal(new[] { 4, 2, 1 }, ranked.Select(o => o.Votes.Count));
    }
}
