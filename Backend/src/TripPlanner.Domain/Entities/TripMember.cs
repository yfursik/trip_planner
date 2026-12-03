namespace TripPlanner.Domain.Entities;

public class TripMember
{
    public Guid TripId { get; set; }
    public Trip Trip { get; set; } = null!;
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public DateTime JoinedAt { get; set; }
}
