using AssetManagement.Domain.Interfaces.Repositories;

namespace AssetManagement.Domain.Interfaces;

public interface IUnitOfWork : IDisposable
{
    IAssetRepository Assets { get; }
    ILicenseRepository Licenses { get; }
    IAccessoryRepository Accessories { get; }
    IComponentRepository Components { get; }
    IUserRepository Users { get; }
    IAssetHistoryRepository History { get; }
    IGenericRepository<Entities.Department> Departments { get; }
    IGenericRepository<Entities.Location> Locations { get; }
    IGenericRepository<Entities.AssetType> AssetTypes { get; }
    IGenericRepository<Entities.Role> Roles { get; }
    IGenericRepository<Entities.Privilege> Privileges { get; }
    IGenericRepository<Entities.UserGroup> UserGroups { get; }
    IGenericRepository<Entities.ProcurementBatch> ProcurementBatches { get; }
    ITicketRepository Tickets { get; }
    IGenericRepository<Entities.TicketMessage> TicketMessages { get; }
    IGenericRepository<Entities.TicketFeedback> TicketFeedbacks { get; }
    IOtpRepository OtpCodes { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task BeginTransactionAsync(CancellationToken cancellationToken = default);
    Task CommitTransactionAsync(CancellationToken cancellationToken = default);
    Task RollbackTransactionAsync(CancellationToken cancellationToken = default);
}
