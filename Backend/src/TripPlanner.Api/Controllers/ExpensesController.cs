using Microsoft.AspNetCore.Mvc;
using TripPlanner.Application.Dtos;
using TripPlanner.Application.Services;

namespace TripPlanner.Api.Controllers;

[ApiController]
[Route("api/trips/{tripId:guid}/expenses")]
public sealed class ExpensesController(IExpenseService expenses) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ExpenseDto>> GetAll(Guid tripId, CancellationToken ct) => expenses.GetAsync(tripId, ct);

    [HttpPost]
    public async Task<ActionResult<ExpenseDto>> Add(Guid tripId, CreateExpenseRequest request, CancellationToken ct)
    {
        var expense = await expenses.AddAsync(tripId, request, ct);
        return Created($"/api/trips/{tripId}/expenses/{expense.Id}", expense);
    }

    [HttpGet("settlement")]
    public Task<SettlementDto> Settlement(Guid tripId, CancellationToken ct) => expenses.GetSettlementAsync(tripId, ct);
}
