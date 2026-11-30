using Microsoft.AspNetCore.Mvc;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Services;

namespace TripPlanner.Api.Controllers;

[ApiController]
[Route("api/trips/{tripId:guid}/dates")]
public sealed class DatesController(IDateVotingService voting) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DateOptionDto>> GetAll(Guid tripId, CancellationToken ct) => voting.GetOptionsAsync(tripId, ct);

    [HttpPost]
    public async Task<ActionResult<DateOptionDto>> Propose(Guid tripId, ProposeDateRequest request, CancellationToken ct)
    {
        var option = await voting.ProposeAsync(tripId, request, ct);
        return Created($"/api/trips/{tripId}/dates/{option.Id}", option);
    }

    [HttpPost("{optionId:guid}/votes")]
    public Task<DateOptionDto> Vote(Guid tripId, Guid optionId, VoteRequest request, CancellationToken ct) =>
        voting.VoteAsync(tripId, optionId, request.UserId, ct);

    [HttpDelete("{optionId:guid}/votes")]
    public Task<DateOptionDto> Unvote(Guid tripId, Guid optionId, [FromQuery] Guid userId, CancellationToken ct) =>
        voting.UnvoteAsync(tripId, optionId, userId, ct);

    [HttpGet("results")]
    public Task<VotingResultDto> Results(Guid tripId, CancellationToken ct) => voting.GetResultsAsync(tripId, ct);
}
