using System.ComponentModel.DataAnnotations;

namespace TripPlanner.Application.Dtos;

public sealed record CreateLocationRequest(
    Guid UserId,
    [Required, StringLength(100, MinimumLength = 1)] string Name,
    [StringLength(500)] string? Description,
    [Range(-90.0, 90.0)] double Latitude,
    [Range(-180.0, 180.0)] double Longitude);

public sealed record LocationDto(
    Guid Id,
    Guid TripId,
    string Name,
    string? Description,
    double Latitude,
    double Longitude,
    Guid AddedById,
    string AddedByName,
    DateTime CreatedAt);
