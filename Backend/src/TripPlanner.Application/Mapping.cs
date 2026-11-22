using TripPlanner.Application.Dtos;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Application;

internal static class Mapping
{
    public static UserDto ToDto(this User user) => new(user.Id, user.DisplayName, user.CreatedAt);

    public static TripDto ToDto(this Trip trip) => new(
        trip.Id,
        trip.Name,
        trip.Description,
        trip.InviteCode,
        trip.OwnerId,
        trip.CreatedAt,
        trip.Members
            .OrderBy(m => m.JoinedAt)
            .Select(m => new MemberDto(m.UserId, m.User.DisplayName, m.JoinedAt))
            .ToList());

    public static TripSummaryDto ToSummary(this Trip trip) =>
        new(trip.Id, trip.Name, trip.InviteCode, trip.Members.Count);

    public static LocationDto ToDto(this Location location) => new(
        location.Id,
        location.TripId,
        location.Name,
        location.Description,
        location.Latitude,
        location.Longitude,
        location.AddedById,
        location.AddedBy.DisplayName,
        location.CreatedAt);

    public static DateOptionDto ToDto(this DateOption option) => new(
        option.Id,
        option.StartDate,
        option.EndDate,
        option.ProposedById,
        option.Votes.Count,
        option.Votes.Select(v => v.UserId).ToList());

    public static ExpenseDto ToDto(this Expense expense) => new(
        expense.Id,
        expense.PayerId,
        expense.Payer.DisplayName,
        expense.Description,
        expense.Amount,
        expense.CreatedAt,
        expense.Shares.Select(s => new ExpenseShareDto(s.UserId, s.Amount)).ToList());
}
