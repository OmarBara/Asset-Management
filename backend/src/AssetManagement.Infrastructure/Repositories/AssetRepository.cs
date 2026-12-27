using System.Text.RegularExpressions;
using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Interfaces.Repositories;
using AssetManagement.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace AssetManagement.Infrastructure.Repositories;

public class AssetRepository : GenericRepository<Asset>, IAssetRepository
{
    public AssetRepository(ApplicationDbContext context) : base(context)
    {
    }

    public override async Task<IReadOnlyList<Asset>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Include(a => a.AssignedLicenses)
            .ToListAsync(cancellationToken);
    }

    public async Task<Asset?> GetByTagAsync(string assetTag, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .Include(a => a.History)
            .Include(a => a.AssignedLicenses)
            .FirstOrDefaultAsync(a => a.AssetTag.ToLower() == assetTag.Trim().ToLower(), cancellationToken);
    }

    public async Task<Asset?> GetBySerialAsync(string serialNumber, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .FirstOrDefaultAsync(a => a.SerialNumber.ToLower() == serialNumber.Trim().ToLower(), cancellationToken);
    }

    public async Task<Asset?> GetWithDetailsAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .Include(a => a.History)
            .Include(a => a.AssignedLicenses)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Asset>> GetExpiringWarrantiesAsync(int daysThreshold = 60, CancellationToken cancellationToken = default)
    {
        var targetDate = DateTime.UtcNow.AddDays(daysThreshold);
        return await _dbSet
            .AsNoTracking()
            .Where(a => a.WarrantyExpiryDate.HasValue && a.WarrantyExpiryDate.Value <= targetDate)
            .OrderBy(a => a.WarrantyExpiryDate)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Asset>> GetByAssigneeAsync(string assigneeName, CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .Where(a => a.Assignee != null && a.Assignee.ToLower() == assigneeName.ToLower())
            .ToListAsync(cancellationToken);
    }

    public async Task<string> GetNextAssetTagAsync(string preferredPrefix = "AST-", CancellationToken cancellationToken = default)
    {
        var tags = await _dbSet
            .AsNoTracking()
            .Select(a => a.AssetTag)
            .ToListAsync(cancellationToken);

        if (tags.Count == 0)
            return $"{preferredPrefix}001";

        var regex = new Regex(@"^([A-Za-z]+[-_]?)(0*)(\d+)$");
        var matchingNumbers = new List<(string prefix, int num, int padLen)>();

        foreach (var tag in tags)
        {
            var match = regex.Match(tag.Trim());
            if (match.Success)
            {
                var prefix = match.Groups[1].Value;
                var padLen = match.Groups[2].Value.Length + match.Groups[3].Value.Length;
                if (int.TryParse(match.Groups[3].Value, out int num))
                {
                    matchingNumbers.Add((prefix, num, padLen));
                }
            }
        }

        var samePrefix = matchingNumbers
            .Where(x => string.Equals(x.prefix, preferredPrefix, StringComparison.OrdinalIgnoreCase))
            .ToList();

        if (samePrefix.Count > 0)
        {
            int maxNum = samePrefix.Max(x => x.num);
            int maxPad = Math.Max(3, samePrefix.Max(x => x.padLen));
            int next = maxNum + 1;
            return $"{preferredPrefix}{next.ToString().PadLeft(maxPad, '0')}";
        }

        return $"{preferredPrefix}001";
    }
}
