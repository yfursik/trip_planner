namespace TripPlanner.Domain.Entities;

public class Location
{
    public Guid Id { get; set; }
    public Guid TripId { get; set; }
    public Trip Trip { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public Guid AddedById { get; set; }
    public User AddedBy { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
}
