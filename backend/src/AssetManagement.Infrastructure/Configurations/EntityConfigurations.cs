using AssetManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AssetManagement.Infrastructure.Configurations;

public class AssetConfiguration : IEntityTypeConfiguration<Asset>
{
    public void Configure(EntityTypeBuilder<Asset> builder)
    {
        builder.HasKey(a => a.Id);
        builder.Property(a => a.AssetTag).IsRequired().HasMaxLength(50);
        builder.HasIndex(a => a.AssetTag)
               .IsUnique()
               .HasFilter("\"IsDeleted\" = false");

        builder.Property(a => a.Name).IsRequired().HasMaxLength(150);
        builder.Property(a => a.SerialNumber).HasMaxLength(100);
        builder.Property(a => a.PurchaseCost).HasPrecision(18, 2);
        builder.Property(a => a.CurrentValue).HasPrecision(18, 2);

        builder.HasMany(a => a.History)
               .WithOne(h => h.Asset)
               .HasForeignKey(h => h.AssetId)
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(a => a.AssignedLicenses)
               .WithOne(s => s.AssignedToAsset)
               .HasForeignKey(s => s.AssignedToAssetId)
               .OnDelete(DeleteBehavior.SetNull);
    }
}

public class MasterLicenseConfiguration : IEntityTypeConfiguration<MasterLicense>
{
    public void Configure(EntityTypeBuilder<MasterLicense> builder)
    {
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Name).IsRequired().HasMaxLength(150);
        builder.Property(l => l.Key).IsRequired().HasMaxLength(250);
        builder.Property(l => l.CostPerSeat).HasPrecision(18, 2);

        builder.HasMany(l => l.Seats)
               .WithOne(s => s.MasterLicense)
               .HasForeignKey(s => s.MasterLicenseId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.HasKey(u => u.Id);
        builder.Property(u => u.Email).IsRequired().HasMaxLength(150);
        builder.HasIndex(u => u.Email)
               .IsUnique()
               .HasFilter("\"IsDeleted\" = false");
        builder.Property(u => u.Name).IsRequired().HasMaxLength(100);
    }
}
