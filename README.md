# TripPlanner - collaborative trip planner

Mobile application for planning a group trip together: one person creates a trip room, the others join it with an invite code, and together they collect places on a map, vote on dates and track shared expenses. The app shows who owes whom and how much, using the minimum number of transfers.

Course project for **AP5PM - Programovani mobilnich aplikaci** (UTB Zlin, 2026).

## Repository structure

```text
.
|-- Backend/                      REST API (.NET, EF Core, PostgreSQL)
|   |-- TripPlanner.slnx
|   |-- docker-compose.yml        PostgreSQL + API
|   |-- src/
|   |   |-- TripPlanner.Domain          entities, no dependencies
|   |   |-- TripPlanner.Application     DTOs, interfaces, services, algorithms
|   |   |-- TripPlanner.Infrastructure  EF Core DbContext, Fluent API, repositories, migrations
|   |   `-- TripPlanner.Api             controllers, DI, CORS, Swagger, error handling
|   `-- tests/
|       `-- TripPlanner.Tests           xUnit tests
`-- Mobile/                       Android client (Ionic + Angular + Capacitor)
    |-- android/                  Native Android Gradle project & AndroidManifest.xml
    |-- capacitor.config.ts       Capacitor config (CapacitorHttp enabled)
    `-- src/app/
        |-- models/               TypeScript DTOs matching Backend API
        |-- services/             Geolocation (GPS), Network, OfflineCache, TripData (offline fallback)
        |-- components/           TripMap (Leaflet + OpenStreetMap), OfflineBanner
        `-- pages/                App pages (Map, Home, UI screens)
```

## Backend architecture

The backend follows a layered (clean) architecture. Dependencies point inwards only:

```text
Api  ->  Application  ->  Domain
 |            ^
 `-> Infrastructure (implements Application interfaces)
```

- **Domain** - `User`, `Trip`, `TripMember`, `Location`, `DateOption`, `Vote`, `Expense`, `ExpenseShare`.
- **Application** - business logic. Services work only with repository interfaces (`ITripRepository`, `IUnitOfWork`, ...), so they can be tested without a real database.
  - `InviteCodeGenerator` - 8-character codes from a 32-character alphabet without ambiguous characters (`0/O`, `1/I`), generated with `RandomNumberGenerator`. Uniqueness is checked against the database with retry.
  - `VoteTally` - ranks date options by number of votes; ties are broken by the earlier start date.
  - `DebtSettlement` - computes net balances (paid minus own share) and settles them greedily: the largest debtor always pays the largest creditor. This needs at most `n - 1` transfers for `n` people.
- **Infrastructure** - `AppDbContext` (EF Core + Npgsql), Fluent API configurations (unique invite code, unique vote per user and option, `decimal(12,2)` amounts, check constraints on coordinates), repositories and migrations.
- **Api** - REST controllers, open CORS policy for the emulator and real phones, OpenAPI document + Swagger UI, global exception handler returning `ProblemDetails` (RFC 7807).

### Error responses

| Situation | HTTP status |
| --- | --- |
| Invalid input (validation, bad invite code format, end date before start) | 400 |
| User is not a member of the trip | 403 |
| Trip, user, location or date option not found | 404 |
| Duplicate date proposal | 409 |
| Unexpected error | 500 |

## Technologies

| Part | Stack |
| --- | --- |
| Backend | C#, ASP.NET Core Web API (.NET 10), Entity Framework Core 10, Npgsql |
| Database | PostgreSQL 17 |
| Tests | xUnit, EF Core InMemory |
| API docs | OpenAPI + Swagger UI |
| Deployment | Docker, Docker Compose |
| Mobile | Ionic 9, Angular 22 (standalone), Capacitor 9 (Android), Leaflet + OpenStreetMap |
| Mobile Native & Offline | `@capacitor/geolocation` (GPS), `@capacitor/preferences` (persistent cache), `@capacitor/network` |
| Mobile Tests | Vitest, ESLint, Prettier, Playwright |

## Running the backend

### Docker (recommended)

```bash
cd Backend
docker compose up --build
```

- API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger`
- Health check: `http://localhost:8080/health`

Migrations are applied automatically on API start-up.

### Locally (Rider / CLI)

```bash
cd Backend
docker compose up -d db
dotnet run --project src/TripPlanner.Api
```

The API listens on `http://localhost:5004` (Swagger at `/swagger`).

### Tests

```bash
cd Backend
dotnet test
```

### Migrations

```bash
dotnet tool install --global dotnet-ef --version "10.*"
cd Backend
dotnet ef migrations add <Name> --project src/TripPlanner.Infrastructure --startup-project src/TripPlanner.Api --output-dir Persistence/Migrations
```

## Connecting the mobile app

| Client | Base URL |
| --- | --- |
| Android emulator | `http://10.0.2.2:8080` (emulator alias for the host computer) |
| Physical phone on the same Wi-Fi | `http://<computer-LAN-IP>:8080` |
| Browser (`ionic serve`) | `http://localhost:8080` |

The API uses plain HTTP in development. A Capacitor Android app is served from `https://localhost`, so the mobile client enables `CapacitorHttp` in `Mobile/capacitor.config.ts` and `android:usesCleartextTraffic="true"` in `Mobile/android/app/src/main/AndroidManifest.xml`.

## Running the mobile app & building APK

### Browser development & unit tests

```bash
cd Mobile
npm install
npm start            # dev server at http://localhost:4200
npm run test:unit    # Vitest unit tests (geolocation, offline cache, network, coordinates)
npm run lint         # ESLint + Prettier + e2e typecheck
```

### Sync & build Android APK locally (requires JDK 21 + Android SDK)

```bash
cd Mobile
npm run build
npx cap sync android
cd android
./gradlew assembleDebug   # Windows: .\gradlew.bat assembleDebug
```

The generated APK is located at `Mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

### Automated APK build (GitHub Actions)

The workflow `.github/workflows/android-apk.yml` automatically runs mobile unit tests, linting, Angular production build, `npx cap sync android`, and `./gradlew assembleDebug`, then uploads **`TripPlanner-debug-apk`** as a downloadable artifact in the GitHub **Actions** tab.

## API endpoints

All bodies are JSON. Identity is the `userId` returned by `POST /api/users`, which the app stores locally (Capacitor Preferences).

### Users

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/users` | Create a user `{ displayName }` |
| GET | `/api/users/{userId}` | User detail |
| GET | `/api/users/{userId}/trips` | Trips the user belongs to |

### Trips

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/trips` | Create a trip `{ ownerId, name, description }`, returns invite code |
| GET | `/api/trips/{tripId}` | Trip detail with members |
| POST | `/api/trips/join` | Join by code `{ inviteCode, userId }` (case-insensitive, idempotent) |

### Locations

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/trips/{tripId}/locations` | All places of the trip |
| POST | `/api/trips/{tripId}/locations` | Add a place `{ userId, name, description, latitude, longitude }` |
| DELETE | `/api/trips/{tripId}/locations/{locationId}?userId=` | Remove a place |

### Dates and voting

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/trips/{tripId}/dates` | Proposed date ranges |
| POST | `/api/trips/{tripId}/dates` | Propose `{ userId, startDate, endDate }` (`yyyy-MM-dd`) |
| POST | `/api/trips/{tripId}/dates/{optionId}/votes` | Vote `{ userId }` (idempotent) |
| DELETE | `/api/trips/{tripId}/dates/{optionId}/votes?userId=` | Remove vote |
| GET | `/api/trips/{tripId}/dates/results` | Ranking, winner and total votes |

### Expenses

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/trips/{tripId}/expenses` | All expenses with shares |
| POST | `/api/trips/{tripId}/expenses` | Add `{ payerId, description, amount, participantIds }`; `null` participants = all members, split evenly to the cent |
| GET | `/api/trips/{tripId}/expenses/settlement` | Balances and minimal list of transfers |

Example settlement response:

```json
{
  "total": 360.00,
  "balances": [
    { "userId": "...", "displayName": "Egor", "paid": 300.00, "owed": 100.00, "net": 200.00 }
  ],
  "transfers": [
    { "fromUserId": "...", "fromName": "Vitalik", "toUserId": "...", "toName": "Egor", "amount": 130.00 }
  ]
}
```

## Team and responsibilities

| Member | Role | Responsibility |
| --- | --- | --- |
| Egor | Backend | REST API, database model, business logic (invite codes, voting, debt settlement), Docker, backend tests |
| Ruslana | Frontend / UI | Screens, navigation, forms, map UI, UX |
| Vitalik | Native / Offline / QA | Capacitor plugins (GPS, Preferences), offline cache, Android build (APK), testing |
