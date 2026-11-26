using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TripPlanner.Application.Abstractions;
using TripPlanner.Infrastructure.Persistence;
using TripPlanner.Infrastructure.Persistence.Repositories;

namespace TripPlanner.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, string connectionString)
    {
        services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<AppDbContext>());
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ITripRepository, TripRepository>();
        services.AddScoped<ILocationRepository, LocationRepository>();
        services.AddScoped<IDateOptionRepository, DateOptionRepository>();
        services.AddScoped<IExpenseRepository, ExpenseRepository>();
        return services;
    }

    public static async Task MigrateDatabaseAsync(this IServiceProvider services, int retries = 10)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await using var scope = services.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
                return;
            }
            catch (Exception) when (attempt < retries)
            {
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }
    }
}
