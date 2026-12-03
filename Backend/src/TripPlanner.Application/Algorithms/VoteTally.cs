using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Algorithms;

public static class VoteTally
{
    public static IReadOnlyList<DateOption> Rank(IEnumerable<DateOption> options) =>
        options
            .OrderByDescending(o => o.Votes.Count)
            .ThenBy(o => o.StartDate)
            .ThenBy(o => o.EndDate)
            .ToList();

    public static DateOption? Winner(IEnumerable<DateOption> options) =>
        Rank(options).FirstOrDefault(o => o.Votes.Count > 0);
}
