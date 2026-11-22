namespace TripPlanner.Application.Exceptions;

public abstract class AppException(string message) : Exception(message);

public sealed class NotFoundException(string entity, object key)
    : AppException($"{entity} '{key}' was not found.");

public sealed class BadRequestException(string message) : AppException(message);

public sealed class ForbiddenException(string message) : AppException(message);

public sealed class ConflictException(string message) : AppException(message);
