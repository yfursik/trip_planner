namespace TripPlanner.Domain.Entities;

public class DateOption
{
    public Guid Id { get; set; }
    public Guid TripId { get; set; }
    public Trip Trip { get; set; } = null!;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public Guid ProposedById { get; set; }
    public User ProposedBy { get; set; } = null!;
    public DateTime CreatedAt { get; set; }

    public ICollection<Vote> Votes { get; set; } = new List<Vote>();
}
