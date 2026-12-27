using AssetManagement.Domain.Interfaces;
using AssetManagement.Domain.Interfaces.Repositories;
using AssetManagement.Infrastructure.Data;
using AssetManagement.Infrastructure.Repositories;
using AssetManagement.Infrastructure.UnitOfWork;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AssetManagement.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructureServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? "Host=localhost;Port=5432;Database=AssetManagementDb;Username=postgres;Password=postgres";

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseNpgsql(connectionString, b => b.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName)));

        // Repositories
        services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
        services.AddScoped<IAssetRepository, AssetRepository>();
        services.AddScoped<ILicenseRepository, LicenseRepository>();
        services.AddScoped<IAccessoryRepository, AccessoryRepository>();
        services.AddScoped<IComponentRepository, ComponentRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IAssetHistoryRepository, AssetHistoryRepository>();

        // Unit of Work
        services.AddScoped<IUnitOfWork, UnitOfWork.UnitOfWork>();

        // Security & Token Services
        services.AddScoped<AssetManagement.Application.Interfaces.Services.IPasswordHasher, Security.PasswordHasher>();
        services.AddScoped<AssetManagement.Application.Interfaces.Services.ITokenGenerator, Security.JwtTokenService>();
        services.AddScoped<AssetManagement.Application.Interfaces.Services.IEmailService, Services.EmailService>();
        services.AddScoped<AssetManagement.Application.Interfaces.Services.IAzureAdSyncService, Services.AzureAdSyncService>();

        return services;
    }
}
