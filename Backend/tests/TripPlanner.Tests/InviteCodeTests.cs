using TripPlanner.Application.Algorithms;

namespace TripPlanner.Tests;

public class InviteCodeTests
{
    private readonly InviteCodeGenerator _generator = new();

    [Fact]
    public void Generate_ReturnsCodeOfExpectedLengthAndAlphabet()
    {
        var code = _generator.Generate();

        Assert.Equal(InviteCodeGenerator.Length, code.Length);
        Assert.All(code, c => Assert.Contains(c, InviteCodeGenerator.Alphabet));
        Assert.True(InviteCodeGenerator.IsValid(code));
    }

    [Fact]
    public void Generate_ProducesDistinctCodes()
    {
        var codes = Enumerable.Range(0, 1000).Select(_ => _generator.Generate()).ToHashSet();

        Assert.Equal(1000, codes.Count);
    }

    [Fact]
    public void Alphabet_ExcludesAmbiguousCharacters()
    {
        Assert.DoesNotContain('0', InviteCodeGenerator.Alphabet);
        Assert.DoesNotContain('O', InviteCodeGenerator.Alphabet);
        Assert.DoesNotContain('1', InviteCodeGenerator.Alphabet);
        Assert.DoesNotContain('I', InviteCodeGenerator.Alphabet);
    }

    [Theory]
    [InlineData(" abcd2345 ", "ABCD2345", true)]
    [InlineData("ABCD234", "ABCD234", false)]
    [InlineData("ABCD234O", "ABCD234O", false)]
    public void NormalizeAndValidate(string input, string normalized, bool valid)
    {
        var code = InviteCodeGenerator.Normalize(input);

        Assert.Equal(normalized, code);
        Assert.Equal(valid, InviteCodeGenerator.IsValid(code));
    }
}
