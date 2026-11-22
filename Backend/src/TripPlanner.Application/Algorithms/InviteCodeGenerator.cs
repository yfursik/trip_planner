using System.Security.Cryptography;
using TripPlanner.Application.Abstractions;

namespace TripPlanner.Application.Algorithms;

public sealed class InviteCodeGenerator : IInviteCodeGenerator
{
    public const int Length = 8;
    public const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public string Generate() => string.Create(Length, 0, static (span, _) =>
    {
        for (var i = 0; i < span.Length; i++)
            span[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
    });

    public static string Normalize(string code) => code.Trim().ToUpperInvariant();

    public static bool IsValid(string code) => code.Length == Length && code.All(Alphabet.Contains);
}
