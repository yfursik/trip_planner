using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Algorithms;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Exceptions;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application.Services;

public interface IDateVotingService
{
    Task<IReadOnlyList<DateOptionDto>> GetOptionsAsync(Guid tripId, CancellationToken ct);
    Task<DateOptionDto> ProposeAsync(Guid tripId, ProposeDateRequest request, CancellationToken ct);
    Task<DateOptionDto> VoteAsync(Guid tripId, Guid optionId, Guid userId, CancellationToken ct);
    Task<DateOptionDto> UnvoteAsync(Guid tripId, Guid optionId, Guid userId, CancellationToken ct);
    Task<VotingResultDto> GetResultsAsync(Guid tripId, CancellationToken ct);
}

public sealed class DateVotingService(
    ITripRepository trips,
    IDateOptionRepository options,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IDateVotingService
{
    public async Task<IReadOnlyList<DateOptionDto>> GetOptionsAsync(Guid tripId, CancellationToken ct)
    {
        await trips.GetTripAsync(tripId, ct);
        var result = await options.GetForTripAsync(tripId, ct);
        return result.OrderBy(o => o.StartDate).Select(o => o.ToDto()).ToList();
    }

    public async Task<DateOptionDto> ProposeAsync(Guid tripId, ProposeDateRequest request, CancellationToken ct)
    {
        await trips.GetTripForMemberAsync(tripId, request.UserId, ct);
        if (request.EndDate < request.StartDate)
            throw new BadRequestException("End date must not be before start date.");

        var existing = await options.GetForTripAsync(tripId, ct);
        if (existing.Any(o => o.StartDate == request.StartDate && o.EndDate == request.EndDate))
            throw new ConflictException("This date range has already been proposed.");

        var option = new DateOption
        {
            Id = Guid.NewGuid(),
            TripId = tripId,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            ProposedById = request.UserId,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        options.Add(option);
        await unitOfWork.SaveChangesAsync(ct);
        return option.ToDto();
    }

    public async Task<DateOptionDto> VoteAsync(Guid tripId, Guid optionId, Guid userId, CancellationToken ct)
    {
        var option = await GetOptionForMemberAsync(tripId, optionId, userId, ct);
        if (option.Votes.Any(v => v.UserId == userId)) return option.ToDto();

        var vote = new Vote { Id = Guid.NewGuid(), DateOptionId = option.Id, UserId = userId, CreatedAt = clock.GetUtcNow().UtcDateTime };
        options.AddVote(vote);
        if (!option.Votes.Contains(vote)) option.Votes.Add(vote);
        await unitOfWork.SaveChangesAsync(ct);
        return option.ToDto();
    }

    public async Task<DateOptionDto> UnvoteAsync(Guid tripId, Guid optionId, Guid userId, CancellationToken ct)
    {
        var option = await GetOptionForMemberAsync(tripId, optionId, userId, ct);
        var vote = option.Votes.FirstOrDefault(v => v.UserId == userId);
        if (vote is null) return option.ToDto();

        options.RemoveVote(vote);
        option.Votes.Remove(vote);
        await unitOfWork.SaveChangesAsync(ct);
        return option.ToDto();
    }

    public async Task<VotingResultDto> GetResultsAsync(Guid tripId, CancellationToken ct)
    {
        await trips.GetTripAsync(tripId, ct);
        var all = await options.GetForTripAsync(tripId, ct);
        return new VotingResultDto(
            VoteTally.Rank(all).Select(o => o.ToDto()).ToList(),
            VoteTally.Winner(all)?.ToDto(),
            all.Sum(o => o.Votes.Count));
    }

    private async Task<DateOption> GetOptionForMemberAsync(Guid tripId, Guid optionId, Guid userId, CancellationToken ct)
    {
        await trips.GetTripForMemberAsync(tripId, userId, ct);
        var option = await options.GetByIdAsync(optionId, ct);
        if (option is null || option.TripId != tripId) throw new NotFoundException("Date option", optionId);
        return option;
    }
}
