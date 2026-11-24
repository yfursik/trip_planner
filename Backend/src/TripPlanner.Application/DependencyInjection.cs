using Microsoft.Extensions.DependencyInjection;
using TripPlanner.Application.Abstractions;
using TripPlanner.Application.Algorithms;
using TripPlanner.Application.Services;

namespace TripPlanner.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IInviteCodeGenerator, InviteCodeGenerator>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<ITripService, TripService>();
        services.AddScoped<ILocationService, LocationService>();
        services.AddScoped<IDateVotingService, DateVotingService>();
        services.AddScoped<IExpenseService, ExpenseService>();
        return services;
    }
}
