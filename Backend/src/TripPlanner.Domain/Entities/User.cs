namespace TripPlanner.Domain.Entities;

public class User
{
    public Guid Id { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public ICollection<TripMember> Memberships { get; set; } = new List<TripMember>();
}
