using AssetManagement.Domain.Entities;
using AssetManagement.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace AssetManagement.Infrastructure.Data;

public static class DbInitializer
{
    public static async Task SeedAsync(ApplicationDbContext context)
    {
        try
        {
            await context.Database.ExecuteSqlRawAsync(@"
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AzureObjectId"" text;
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AccountEnabled"" boolean NOT NULL DEFAULT true;
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""JobTitle"" text;
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""LastAzureSyncAt"" timestamp with time zone;
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""SyncSource"" text NOT NULL DEFAULT 'Local';
            ");
        }
        catch
        {
            // Ignore if table does not exist yet
        }

        if (await context.Assets.AnyAsync()) return;

        var hasher = new Security.PasswordHasher();
        var defaultPasswordHash = hasher.HashPassword("password");

        // Seed Users
        var admin = new User
        {
            Name = "System Administrator",
            Email = "admin@company.com",
            Username = "admin",
            PasswordHash = defaultPasswordHash,
            Department = "IT Infrastructure",
            Location = "HQ - Floor 2",
            Role = "Admin",
            GroupId = "grp-it-admin",
            Status = "active"
        };
        var sarah = new User
        {
            Name = "Sarah Johnson",
            Email = "sarah.j@company.com",
            Username = "sarah.j",
            PasswordHash = defaultPasswordHash,
            Department = "Engineering",
            Location = "HQ - Floor 2",
            Role = "Admin",
            GroupId = "grp-it-admin",
            Status = "active"
        };
        var mike = new User
        {
            Name = "Mike Peters",
            Email = "mike.p@company.com",
            Username = "mike.p",
            PasswordHash = defaultPasswordHash,
            Department = "Engineering",
            Location = "HQ - Floor 1",
            Role = "Staff",
            GroupId = "grp-dev-team",
            Status = "active"
        };
        var alex = new User
        {
            Name = "Alex Rivera",
            Email = "alex.r@company.com",
            Username = "alex.r",
            PasswordHash = defaultPasswordHash,
            Department = "Design",
            Location = "HQ - Floor 3",
            Role = "Staff",
            GroupId = "grp-dev-team",
            Status = "active"
        };

        await context.Users.AddRangeAsync(admin, sarah, mike, alex);

        // Seed Assets
        var asset1 = new Asset
        {
            Name = "MacBook Pro M3",
            AssetTag = "AST-001",
            SerialNumber = "C02XYZ123",
            Model = "M3 Pro 14-inch",
            Type = "Laptop",
            Status = AssetStatus.Active,
            Location = "HQ - Floor 2",
            Department = "Engineering",
            Assignee = sarah.Name,
            PurchaseCost = 2499,
            CurrentValue = 2100,
            PurchaseDate = new DateTime(2024, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            WarrantyExpiryDate = new DateTime(2027, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            Notes = "Equipped with AppleCare+ for Enterprise until Jan 2027.",
            ImageUrl = "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=200"
        };

        var asset2 = new Asset
        {
            Name = "Dell XPS 15",
            AssetTag = "AST-002",
            SerialNumber = "DL-456-ABC",
            Model = "9530",
            Type = "Laptop",
            Status = AssetStatus.Maintenance,
            Location = "IT Repair Bay",
            Department = "Engineering",
            Assignee = mike.Name,
            PurchaseCost = 1899,
            CurrentValue = 1200,
            PurchaseDate = new DateTime(2023, 11, 20, 0, 0, 0, DateTimeKind.Utc),
            WarrantyExpiryDate = new DateTime(2024, 11, 20, 0, 0, 0, DateTimeKind.Utc),
            Notes = "Dell ProSupport expired. Scheduled for refresh or extended warranty.",
            ImageUrl = "https://images.unsplash.com/photo-1593642632823-8f78536788c6?auto=format&fit=crop&q=80&w=200"
        };

        var asset3 = new Asset
        {
            Name = "Dell UltraSharp 27 Monitor",
            AssetTag = "AST-003",
            SerialNumber = "CN-098-MNP",
            Model = "U2723QE 4K",
            Type = "Monitor",
            Status = AssetStatus.Active,
            Location = "HQ - Floor 2",
            Department = "Engineering",
            Assignee = sarah.Name,
            PurchaseCost = 650,
            CurrentValue = 480,
            PurchaseDate = new DateTime(2024, 2, 1, 0, 0, 0, DateTimeKind.Utc),
            WarrantyExpiryDate = new DateTime(2027, 2, 1, 0, 0, 0, DateTimeKind.Utc),
            Notes = "Dual 4K display setup for senior engineer workstation.",
            ImageUrl = "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=200"
        };

        await context.Assets.AddRangeAsync(asset1, asset2, asset3);

        // Seed History
        var h1 = new AssetHistoryEvent
        {
            AssetId = asset1.Id,
            Type = HistoryEventType.Creation,
            Description = "Asset procured and initialized into inventory",
            AssignedTo = "IT Inventory",
            AssignedBy = "Admin User",
            Department = "Operations",
            Location = "HQ - Floor 1",
            Status = "Active",
            Condition = "Brand New"
        };

        var h2 = new AssetHistoryEvent
        {
            AssetId = asset1.Id,
            Type = HistoryEventType.Assignment,
            Description = "Asset assigned to Sarah Johnson for Senior Full-Stack role",
            AssignedTo = sarah.Name,
            AssignedBy = "Admin User",
            Department = "Engineering",
            FromDepartment = "Operations",
            Location = "HQ - Floor 2",
            FromLocation = "HQ - Floor 1",
            Status = "Active",
            Condition = "Brand New"
        };

        await context.AssetHistoryEvents.AddRangeAsync(h1, h2);

        // Seed License
        var license = new MasterLicense
        {
            Name = "JetBrains All Products Pack",
            Key = "JB-ENT-2024-9981-ABC",
            Manufacturer = "JetBrains",
            TotalSeats = 10,
            CostPerSeat = 249,
            PurchaseDate = new DateTime(2024, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            ExpirationDate = new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            Status = LicenseStatus.Active
        };

        for (int i = 1; i <= 10; i++)
        {
            license.Seats.Add(new LicenseSeat
            {
                SeatNumber = $"Seat {i:D3}",
                Status = i <= 2 ? LicenseSeatStatus.Assigned : LicenseSeatStatus.Available,
                AssignedToUser = i == 1 ? sarah.Name : i == 2 ? mike.Name : null,
                AssignedDate = i <= 2 ? DateTime.UtcNow : null
            });
        }

        await context.MasterLicenses.AddAsync(license);

        // Seed Accessories
        var acc1 = new Accessory
        {
            Name = "Apple Magic Keyboard with Touch ID",
            Category = "Keyboards",
            ModelNumber = "MK293LL/A",
            Manufacturer = "Apple",
            Location = "IT Storage Room A",
            TotalQuantity = 15,
            AvailableQuantity = 8,
            UnitCost = 149
        };

        var acc2 = new Accessory
        {
            Name = "Logitech MX Master 3S Wireless Mouse",
            Category = "Mice",
            ModelNumber = "910-006557",
            Manufacturer = "Logitech",
            Location = "IT Storage Room A",
            TotalQuantity = 20,
            AvailableQuantity = 12,
            UnitCost = 99
        };

        await context.Accessories.AddRangeAsync(acc1, acc2);

        // Seed Hardware Components
        var comp1 = new HardwareComponent
        {
            Name = "Samsung 990 PRO 2TB NVMe PCIe 4.0 SSD",
            SerialNumber = "S990P-2TB-001",
            Category = "Storage",
            Location = "Repair Workshop",
            TotalQuantity = 8,
            AvailableQuantity = 6,
            UnitCost = 179
        };

        var comp2 = new HardwareComponent
        {
            Name = "Crucial 32GB DDR5 5600MHz SODIMM RAM",
            SerialNumber = "CT32G56C46S5",
            Category = "Memory",
            Location = "Repair Workshop",
            TotalQuantity = 12,
            AvailableQuantity = 10,
            UnitCost = 89
        };

        await context.HardwareComponents.AddRangeAsync(comp1, comp2);

        // Seed Roles & Privileges
        var p1 = new Privilege { Name = "assets.manage", Description = "Create, edit, checkout, and retire assets" };
        var p2 = new Privilege { Name = "assets.view", Description = "View asset inventory and specs" };
        var p3 = new Privilege { Name = "licenses.manage", Description = "Manage software licenses and seats" };
        var p4 = new Privilege { Name = "users.manage", Description = "Manage user directories and custody" };
        await context.Privileges.AddRangeAsync(p1, p2, p3, p4);

        var adminRole = new Role
        {
            Name = "Administrator",
            Description = "Full unrestricted IT management access",
            Privileges = new List<string> { p1.Id.ToString(), p2.Id.ToString(), p3.Id.ToString(), p4.Id.ToString() }
        };
        var staffRole = new Role
        {
            Name = "Staff User",
            Description = "Standard staff member read-only privileges",
            Privileges = new List<string> { p2.Id.ToString() }
        };
        await context.Roles.AddRangeAsync(adminRole, staffRole);

        // Seed User Groups
        var itGroup = new UserGroup
        {
            Name = "IT Administration",
            Description = "Enterprise infrastructure and workstation operations",
            RoleId = adminRole.Id.ToString()
        };
        var devGroup = new UserGroup
        {
            Name = "Engineering Staff",
            Description = "Software development and QA team members",
            RoleId = staffRole.Id.ToString()
        };
        await context.UserGroups.AddRangeAsync(itGroup, devGroup);

        // Seed Departments
        var dept1 = new Department { Name = "Engineering", Code = "ENG" };
        var dept2 = new Department { Name = "IT Infrastructure", Code = "IT" };
        var dept3 = new Department { Name = "Design", Code = "DSN" };
        var dept4 = new Department { Name = "Finance", Code = "FIN" };
        var dept5 = new Department { Name = "Marketing", Code = "MKT" };
        await context.Departments.AddRangeAsync(dept1, dept2, dept3, dept4, dept5);

        // Seed Locations
        var loc1 = new Location { Name = "HQ - Floor 1", Address = "Main Campus, Building A" };
        var loc2 = new Location { Name = "HQ - Floor 2", Address = "Main Campus, Building A" };
        var loc3 = new Location { Name = "HQ - Floor 3", Address = "Main Campus, Building A" };
        var loc4 = new Location { Name = "Repair Workshop", Address = "Main Campus, Basement" };
        var loc5 = new Location { Name = "IT Storage Room A", Address = "Main Campus, Floor 2" };
        await context.Locations.AddRangeAsync(loc1, loc2, loc3, loc4, loc5);

        // Seed Asset Types
        var type1 = new AssetType { Name = "Laptop", Description = "Portable workstations and ultrabooks" };
        var type2 = new AssetType { Name = "Desktop", Description = "Fixed workstations and towers" };
        var type3 = new AssetType { Name = "Server", Description = "Rack-mounted servers and compute units" };
        var type4 = new AssetType { Name = "Monitor", Description = "Displays and visual peripherals" };
        var type5 = new AssetType { Name = "Mobile", Description = "Smartphones and tablets" };
        await context.AssetTypes.AddRangeAsync(type1, type2, type3, type4, type5);

        // Seed Procurement Batch
        var batch1 = new ProcurementBatch
        {
            Name = "2024 Q1 Engineering Hardware Refresh",
            OrderedQty = 10,
            ReceivedQty = 10,
            ItemType = "asset",
            Status = "commissioned",
            Notes = "Complete rollout of MacBook Pro M3 and Dell XPS workstations.",
            PoNumber = "PO-2024-0891",
            PoVendor = "Apple Enterprise Direct",
            PoTotalCost = 24990,
            PoDate = new DateTime(2024, 1, 10, 0, 0, 0, DateTimeKind.Utc),
            DnWaybillNumber = "WB-DHL-992104",
            DnReceivedDate = new DateTime(2024, 1, 14, 0, 0, 0, DateTimeKind.Utc),
            DnCondition = "good",
            MinutesMeetingRefNo = "WM-2024-01-IT",
            MinutesMeetingDate = new DateTime(2024, 1, 15, 0, 0, 0, DateTimeKind.Utc),
            MinutesCommitteeSignOff = true
        };
        await context.ProcurementBatches.AddAsync(batch1);

        await context.SaveChangesAsync();
    }
}
