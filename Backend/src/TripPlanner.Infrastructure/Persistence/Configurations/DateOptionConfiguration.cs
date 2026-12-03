using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Infrastructure.Persistence.Configurations;

public sealed class DateOptionConfiguration : IEntityTypeConfiguration<DateOption>
{
    public void Configure(EntityTypeBuilder<DateOption> builder)
    {
        builder.ToTable("date_options", t =>
            t.HasCheckConstraint("ck_date_options_range", "\"EndDate\" >= \"StartDate\""));
        builder.HasKey(o => o.Id);
        builder.Property(o => o.Id).ValueGeneratedNever();
        builder.HasIndex(o => new { o.TripId, o.StartDate, o.EndDate }).IsUnique();

        builder.HasOne(o => o.Trip)
            .WithMany(t => t.DateOptions)
            .HasForeignKey(o => o.TripId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(o => o.ProposedBy)
            .WithMany()
            .HasForeignKey(o => o.ProposedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class VoteConfiguration : IEntityTypeConfiguration<Vote>
{
    public void Configure(EntityTypeBuilder<Vote> builder)
    {
        builder.ToTable("votes");
        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id).ValueGeneratedNever();
        builder.HasIndex(v => new { v.DateOptionId, v.UserId }).IsUnique();

        builder.HasOne(v => v.DateOption)
            .WithMany(o => o.Votes)
            .HasForeignKey(v => v.DateOptionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(v => v.User)
            .WithMany()
            .HasForeignKey(v => v.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
