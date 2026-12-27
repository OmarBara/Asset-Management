namespace AssetManagement.Domain.Enums;

public enum AssetStatus
{
    Active = 0,
    Maintenance = 1,
    Retired = 2
}

public enum LicenseStatus
{
    Active = 0,
    Expiring = 1,
    Expired = 2
}

public enum LicenseSeatStatus
{
    Available = 0,
    Assigned = 1
}

public enum HistoryEventType
{
    Creation = 0,
    Assignment = 1,
    Status = 2,
    Maintenance = 3,
    Location = 4,
    Checkout = 5,
    Checkin = 6,
    Transfer = 7,
    Audit = 8,
    Update = 9
}
