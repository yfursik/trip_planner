namespace TripPlanner.Domain.Entities;

public class Vote
{
    public Guid Id { get; set; }
    public Guid DateOptionId { get; set; }
    public DateOption DateOption { get; set; } = null!;
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
}
