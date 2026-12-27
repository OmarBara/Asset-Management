using AssetManagement.Domain.Interfaces;
using AssetManagement.Domain.Interfaces.Repositories;
using AssetManagement.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Storage;

namespace AssetManagement.Infrastructure.UnitOfWork;

public class UnitOfWork : IUnitOfWork
{
    private readonly ApplicationDbContext _context;
    private IDbContextTransaction? _currentTransaction;

    public IAssetRepository Assets { get; }
    public ILicenseRepository Licenses { get; }
    public IAccessoryRepository Accessories { get; }
    public IComponentRepository Components { get; }
    public IUserRepository Users { get; }
    public IAssetHistoryRepository History { get; }
    public IGenericRepository<Domain.Entities.Department> Departments { get; }
    public IGenericRepository<Domain.Entities.Location> Locations { get; }
    public IGenericRepository<Domain.Entities.AssetType> AssetTypes { get; }
    public IGenericRepository<Domain.Entities.Role> Roles { get; }
    public IGenericRepository<Domain.Entities.Privilege> Privileges { get; }
    public IGenericRepository<Domain.Entities.UserGroup> UserGroups { get; }
    public IGenericRepository<Domain.Entities.ProcurementBatch> ProcurementBatches { get; }
    public ITicketRepository Tickets { get; }
    public IGenericRepository<Domain.Entities.TicketMessage> TicketMessages { get; }
    public IGenericRepository<Domain.Entities.TicketFeedback> TicketFeedbacks { get; }
    public IOtpRepository OtpCodes { get; }

    public UnitOfWork(
        ApplicationDbContext context,
        IAssetRepository assets,
        ILicenseRepository licenses,
        IAccessoryRepository accessories,
        IComponentRepository components,
        IUserRepository users,
        IAssetHistoryRepository history,
        IGenericRepository<Domain.Entities.Department> departments,
        IGenericRepository<Domain.Entities.Location> locations,
        IGenericRepository<Domain.Entities.AssetType> assetTypes,
        IGenericRepository<Domain.Entities.Role> roles,
        IGenericRepository<Domain.Entities.Privilege> privileges,
        IGenericRepository<Domain.Entities.UserGroup> userGroups,
        IGenericRepository<Domain.Entities.ProcurementBatch> procurementBatches)
    {
        _context = context;
        Assets = assets;
        Licenses = licenses;
        Accessories = accessories;
        Components = components;
        Users = users;
        History = history;
        Departments = departments;
        Locations = locations;
        AssetTypes = assetTypes;
        Roles = roles;
        Privileges = privileges;
        UserGroups = userGroups;
        ProcurementBatches = procurementBatches;
        Tickets = new Repositories.TicketRepository(context);
        TicketMessages = new Repositories.GenericRepository<Domain.Entities.TicketMessage>(context);
        TicketFeedbacks = new Repositories.GenericRepository<Domain.Entities.TicketFeedback>(context);
        OtpCodes = new Repositories.OtpRepository(context);
    }

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_currentTransaction != null) return;
        _currentTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);
    }

    public async Task CommitTransactionAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            if (_currentTransaction != null)
            {
                await _currentTransaction.CommitAsync(cancellationToken);
            }
        }
        catch
        {
            await RollbackTransactionAsync(cancellationToken);
            throw;
        }
        finally
        {
            if (_currentTransaction != null)
            {
                await _currentTransaction.DisposeAsync();
                _currentTransaction = null;
            }
        }
    }

    public async Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            if (_currentTransaction != null)
            {
                await _currentTransaction.RollbackAsync(cancellationToken);
            }
        }
        finally
        {
            if (_currentTransaction != null)
            {
                await _currentTransaction.DisposeAsync();
                _currentTransaction = null;
            }
        }
    }

    public void Dispose()
    {
        _currentTransaction?.Dispose();
        // Do not dispose _context directly; DbContext lifetime is managed by ASP.NET Core DI
        GC.SuppressFinalize(this);
    }
}
