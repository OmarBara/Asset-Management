using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Enums;

namespace AssetManagement.Domain.Interfaces.Repositories;

public interface IAssetRepository : IGenericRepository<Asset>
{
    Task<Asset?> GetByTagAsync(string assetTag, CancellationToken cancellationToken = default);
    Task<Asset?> GetBySerialAsync(string serialNumber, CancellationToken cancellationToken = default);
    Task<Asset?> GetWithDetailsAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Asset>> GetExpiringWarrantiesAsync(int daysThreshold = 60, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Asset>> GetByAssigneeAsync(string assigneeName, CancellationToken cancellationToken = default);
    Task<string> GetNextAssetTagAsync(string preferredPrefix = "AST-", CancellationToken cancellationToken = default);
}

public interface ILicenseRepository : IGenericRepository<MasterLicense>
{
    Task<MasterLicense?> GetWithSeatsAsync(Guid id, CancellationToken cancellationToken = default);
    Task<LicenseSeat?> GetSeatByIdAsync(Guid seatId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<LicenseSeat>> GetSeatsByAssetIdAsync(Guid assetId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<LicenseSeat>> GetSeatsByAssigneeAsync(string assigneeName, CancellationToken cancellationToken = default);
}

public interface IAccessoryRepository : IGenericRepository<Accessory>
{
    Task<IReadOnlyList<Accessory>> GetLowStockAsync(CancellationToken cancellationToken = default);
}

public interface IComponentRepository : IGenericRepository<HardwareComponent>
{
    Task<IReadOnlyList<HardwareComponent>> GetLowStockAsync(CancellationToken cancellationToken = default);
}

public interface IUserRepository : IGenericRepository<User>
{
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);
}

public interface IAssetHistoryRepository : IGenericRepository<AssetHistoryEvent>
{
    Task<IReadOnlyList<AssetHistoryEvent>> GetByAssetIdAsync(Guid assetId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AssetHistoryEvent>> GetRecentGlobalLogsAsync(int limit = 50, CancellationToken cancellationToken = default);
}

public interface ITicketRepository : IGenericRepository<Ticket>
{
    Task<Ticket?> GetWithDetailsAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Ticket>> GetRequesterTicketsAsync(string requesterEmail, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Ticket>> GetFilteredTicketsAsync(
        TicketStatus? status = null,
        TicketPriority? priority = null,
        TicketCategory? category = null,
        Guid? assigneeId = null,
        string? search = null,
        CancellationToken cancellationToken = default);
    Task<string> GetNextTicketNumberAsync(CancellationToken cancellationToken = default);
}

public interface IOtpRepository : IGenericRepository<OtpCode>
{
    Task<OtpCode?> GetLatestValidOtpAsync(string email, CancellationToken cancellationToken = default);
    Task<int> GetRecentAttemptsCountAsync(string email, int minutesWindow = 5, CancellationToken cancellationToken = default);
}
