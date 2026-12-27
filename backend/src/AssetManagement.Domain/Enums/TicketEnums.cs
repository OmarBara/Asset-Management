namespace AssetManagement.Domain.Enums;

public enum TicketStatus
{
    New = 0,
    Assigned = 1,
    InProgress = 2,
    WaitingOnUser = 3,
    Resolved = 4,
    Closed = 5,
    Cancelled = 6
}

public enum TicketPriority
{
    Low = 0,
    Medium = 1,
    High = 2,
    Critical = 3
}

public enum TicketCategory
{
    Hardware = 0,
    Software = 1,
    Network = 2,
    Access = 3,
    Other = 4
}
