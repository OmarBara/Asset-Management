using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces.Repositories;
using AssetManagement.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace AssetManagement.Infrastructure.Repositories;

public class LicenseRepository : GenericRepository<MasterLicense>, ILicenseRepository
{
    public LicenseRepository(ApplicationDbContext context) : base(context)
    {
    }

    public override async Task<IReadOnlyList<MasterLicense>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Include(l => l.Seats)
            .ToListAsync(cancellationToken);
    }

    public async Task<MasterLicense?> GetWithSeatsAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .Include(l => l.Seats)
            .FirstOrDefaultAsync(l => l.Id == id, cancellationToken);
    }

    public async Task<LicenseSeat?> GetSeatByIdAsync(Guid seatId, CancellationToken cancellationToken = default)
    {
        return await _context.LicenseSeats
            .Include(s => s.MasterLicense)
            .FirstOrDefaultAsync(s => s.Id == seatId, cancellationToken);
    }

    public async Task<IReadOnlyList<LicenseSeat>> GetSeatsByAssetIdAsync(Guid assetId, CancellationToken cancellationToken = default)
    {
        return await _context.LicenseSeats
            .AsNoTracking()
            .Where(s => s.AssignedToAssetId == assetId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<LicenseSeat>> GetSeatsByAssigneeAsync(string assigneeName, CancellationToken cancellationToken = default)
    {
        return await _context.LicenseSeats
            .AsNoTracking()
            .Where(s => s.AssignedToUser != null && s.AssignedToUser.ToLower() == assigneeName.ToLower())
            .ToListAsync(cancellationToken);
    }
}

public class AccessoryRepository : GenericRepository<Accessory>, IAccessoryRepository
{
    public AccessoryRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<Accessory>> GetLowStockAsync(CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Where(a => a.AvailableQuantity <= a.MinAlertQuantity)
            .ToListAsync(cancellationToken);
    }
}

public class ComponentRepository : GenericRepository<HardwareComponent>, IComponentRepository
{
    public ComponentRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<HardwareComponent>> GetLowStockAsync(CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Where(c => c.AvailableQuantity <= c.MinAlertQuantity)
            .ToListAsync(cancellationToken);
    }
}

public class UserRepository : GenericRepository<User>, IUserRepository
{
    public UserRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email.Trim().ToLower(), cancellationToken);
    }
}

public class AssetHistoryRepository : GenericRepository<AssetHistoryEvent>, IAssetHistoryRepository
{
    public AssetHistoryRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<AssetHistoryEvent>> GetByAssetIdAsync(Guid assetId, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Where(h => h.AssetId == assetId)
            .OrderByDescending(h => h.EventDate)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AssetHistoryEvent>> GetRecentGlobalLogsAsync(int limit = 50, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .OrderByDescending(h => h.EventDate)
            .Take(limit)
            .ToListAsync(cancellationToken);
    }
}

public class TicketRepository : GenericRepository<Ticket>, ITicketRepository
{
    public TicketRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<Ticket?> GetWithDetailsAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .Include(t => t.Messages)
            .Include(t => t.Feedback)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Ticket>> GetRequesterTicketsAsync(string requesterEmail, CancellationToken cancellationToken = default)
    {
        var norm = requesterEmail.Trim().ToLowerInvariant();
        return await _dbSet
            .AsNoTracking()
            .Include(t => t.Messages)
            .Include(t => t.Feedback)
            .Where(t => t.RequesterEmail.ToLower() == norm)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Ticket>> GetFilteredTicketsAsync(
        Domain.Enums.TicketStatus? status = null,
        Domain.Enums.TicketPriority? priority = null,
        Domain.Enums.TicketCategory? category = null,
        Guid? assigneeId = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var query = _dbSet
            .AsNoTracking()
            .Include(t => t.Messages)
            .Include(t => t.Feedback)
            .AsQueryable();

        if (status.HasValue) query = query.Where(t => t.Status == status.Value);
        if (priority.HasValue) query = query.Where(t => t.Priority == priority.Value);
        if (category.HasValue) query = query.Where(t => t.Category == category.Value);
        if (assigneeId.HasValue) query = query.Where(t => t.AssigneeId == assigneeId.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(t => t.TicketNumber.ToLower().Contains(s) ||
                                     t.Subject.ToLower().Contains(s) ||
                                     t.RequesterEmail.ToLower().Contains(s) ||
                                     t.RequesterName.ToLower().Contains(s) ||
                                     (t.AssetTag != null && t.AssetTag.ToLower().Contains(s)));
        }

        return await query.OrderByDescending(t => t.CreatedAt).ToListAsync(cancellationToken);
    }

    public async Task<string> GetNextTicketNumberAsync(CancellationToken cancellationToken = default)
    {
        var year = DateTime.UtcNow.Year;
        var count = await _dbSet.CountAsync(t => t.CreatedAt.Year == year, cancellationToken);
        return $"TKT-{year}-{(count + 1):D4}";
    }
}

public class OtpRepository : GenericRepository<OtpCode>, IOtpRepository
{
    public OtpRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<OtpCode?> GetLatestValidOtpAsync(string email, CancellationToken cancellationToken = default)
    {
        var norm = email.Trim().ToLowerInvariant();
        return await _dbSet
            .Where(o => o.Email == norm && o.UsedAt == null && o.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<int> GetRecentAttemptsCountAsync(string email, int minutesWindow = 5, CancellationToken cancellationToken = default)
    {
        var norm = email.Trim().ToLowerInvariant();
        var since = DateTime.UtcNow.AddMinutes(-minutesWindow);
        return await _dbSet.CountAsync(o => o.Email == norm && o.CreatedAt >= since, cancellationToken);
    }
}

