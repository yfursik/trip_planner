using System.ComponentModel.DataAnnotations;

namespace TripPlanner.Application.Dtos;

public sealed record CreateTripRequest(
    Guid OwnerId,
    [Required, StringLength(100, MinimumLength = 1)] string Name,
    [StringLength(500)] string? Description);

public sealed record JoinTripRequest(
    [Required, StringLength(8, MinimumLength = 8)] string InviteCode,
    Guid UserId);

public sealed record MemberDto(Guid UserId, string DisplayName, DateTime JoinedAt);

public sealed record TripDto(
    Guid Id,
    string Name,
    string? Description,
    string InviteCode,
    Guid OwnerId,
    DateTime CreatedAt,
    IReadOnlyList<MemberDto> Members);

public sealed record TripSummaryDto(Guid Id, string Name, string InviteCode, int MemberCount);
