using AssetManagement.Domain.Common;

namespace AssetManagement.Domain.Entities;

public class User : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Department { get; set; } = string.Empty;
    public string Location { get; set; } = "Main Office";
    public string Role { get; set; } = "Staff";
    public string GroupId { get; set; } = string.Empty;
    public string Status { get; set; } = "active";
    public string? AzureObjectId { get; set; }
    public bool AccountEnabled { get; set; } = true;
    public string? JobTitle { get; set; }
    public DateTime? LastAzureSyncAt { get; set; }
    public string SyncSource { get; set; } = "Local";
}

public class Role : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<string> Privileges { get; set; } = new();
}

public class Privilege : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class UserGroup : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string RoleId { get; set; } = string.Empty;
}

public class Department : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Code { get; set; }
}

public class Location : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
}

public class AssetType : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
}
