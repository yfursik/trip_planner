namespace TripPlanner.Application.Dtos;

public sealed record ProposeDateRequest(Guid UserId, DateOnly StartDate, DateOnly EndDate);

public sealed record VoteRequest(Guid UserId);

public sealed record DateOptionDto(
    Guid Id,
    DateOnly StartDate,
    DateOnly EndDate,
    Guid ProposedById,
    int VoteCount,
    IReadOnlyList<Guid> VoterIds);

public sealed record VotingResultDto(IReadOnlyList<DateOptionDto> Ranking, DateOptionDto? Winner, int TotalVotes);
