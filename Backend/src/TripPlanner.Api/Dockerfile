FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/TripPlanner.Domain/TripPlanner.Domain.csproj src/TripPlanner.Domain/
COPY src/TripPlanner.Application/TripPlanner.Application.csproj src/TripPlanner.Application/
COPY src/TripPlanner.Infrastructure/TripPlanner.Infrastructure.csproj src/TripPlanner.Infrastructure/
COPY src/TripPlanner.Api/TripPlanner.Api.csproj src/TripPlanner.Api/
RUN dotnet restore src/TripPlanner.Api/TripPlanner.Api.csproj
COPY src/ src/
RUN dotnet publish src/TripPlanner.Api/TripPlanner.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "TripPlanner.Api.dll"]
