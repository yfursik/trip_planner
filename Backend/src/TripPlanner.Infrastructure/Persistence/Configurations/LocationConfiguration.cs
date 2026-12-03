using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TripPlanner.Domain.Entities;

namespace TripPlanner.Infrastructure.Persistence.Configurations;

public sealed class LocationConfiguration : IEntityTypeConfiguration<Location>
{
    public void Configure(EntityTypeBuilder<Location> builder)
    {
        builder.ToTable("locations", t =>
        {
            t.HasCheckConstraint("ck_locations_latitude", "\"Latitude\" BETWEEN -90 AND 90");
            t.HasCheckConstraint("ck_locations_longitude", "\"Longitude\" BETWEEN -180 AND 180");
        });
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.Property(l => l.Name).HasMaxLength(100).IsRequired();
        builder.Property(l => l.Description).HasMaxLength(500);

        builder.HasOne(l => l.Trip)
            .WithMany(t => t.Locations)
            .HasForeignKey(l => l.TripId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(l => l.AddedBy)
            .WithMany()
            .HasForeignKey(l => l.AddedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
