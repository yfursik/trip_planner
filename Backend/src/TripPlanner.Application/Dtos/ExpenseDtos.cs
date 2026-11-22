using System.ComponentModel.DataAnnotations;

namespace TripPlanner.Application.Dtos;

public sealed record CreateExpenseRequest(
    Guid PayerId,
    [Required, StringLength(200, MinimumLength = 1)] string Description,
    [Range(typeof(decimal), "0.01", "1000000")] decimal Amount,
    IReadOnlyList<Guid>? ParticipantIds);

public sealed record ExpenseShareDto(Guid UserId, decimal Amount);

public sealed record ExpenseDto(
    Guid Id,
    Guid PayerId,
    string PayerName,
    string Description,
    decimal Amount,
    DateTime CreatedAt,
    IReadOnlyList<ExpenseShareDto> Shares);

public sealed record BalanceDto(Guid UserId, string DisplayName, decimal Paid, decimal Owed, decimal Net);

public sealed record TransferDto(Guid FromUserId, string FromName, Guid ToUserId, string ToName, decimal Amount);

public sealed record SettlementDto(decimal Total, IReadOnlyList<BalanceDto> Balances, IReadOnlyList<TransferDto> Transfers);
