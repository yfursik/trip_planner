namespace TripPlanner.Domain.Entities;

public class Trip
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string InviteCode { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public User Owner { get; set; } = null!;
    public DateTime CreatedAt { get; set; }

    public ICollection<TripMember> Members { get; set; } = new List<TripMember>();
    public ICollection<Location> Locations { get; set; } = new List<Location>();
    public ICollection<DateOption> DateOptions { get; set; } = new List<DateOption>();
    public ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public bool HasMember(Guid userId) => Members.Any(m => m.UserId == userId);
}
