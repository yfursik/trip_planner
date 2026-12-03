using System.ComponentModel.DataAnnotations;

namespace TripPlanner.Application.Dtos;

public sealed record CreateUserRequest([Required, StringLength(50, MinimumLength = 1)] string DisplayName);

public sealed record UserDto(Guid Id, string DisplayName, DateTime CreatedAt);
