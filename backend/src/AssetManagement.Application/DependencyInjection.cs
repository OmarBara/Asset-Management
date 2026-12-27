using AssetManagement.Application.Interfaces.Services;
using AssetManagement.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace AssetManagement.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.AddScoped<IAssetService, AssetService>();
        services.AddScoped<ILicenseService, LicenseService>();
        services.AddScoped<IInventoryService, InventoryService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IOtpAuthService, OtpAuthService>();
        services.AddScoped<ITicketService, TicketService>();

        return services;
    }
}
