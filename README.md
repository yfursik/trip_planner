# TripPlanner - collaborative trip planner

Mobile application for planning a group trip together: one person creates a trip room, the others join it with an invite code, and together they collect places on a map, vote on dates and track shared expenses. The app shows who owes whom and how much, reducing the number of settlement transfers.

Course project for **AP5PM - Programovani mobilnich aplikaci** (UTB Zlin, 2026).

## Application features

- User profile creation and persistent local identity.
- Trips dashboard with creation and joining of trips using invite codes.
- Shared interactive map with saved places and GPS location.
- Travel date proposals, voting and voting results.
- Shared expenses with selectable participants.
- Automatic calculation of member balances and settlement transfers.
- Offline access to previously cached trip data.
- Responsive mobile user interface and custom application icon.

## Repository structure

```text
.
|-- .github/workflows/
|   `-- android-apk.yml           GitHub Actions CI (tests, lint, Android APK build)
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
`-- Mobile/                       Android and web client (Ionic + Angular + Capacitor)
    |-- README.md                 Detailed mobile documentation
    |-- android/                  Native Android project and custom launcher icons
    |-- capacitor.config.ts       Capacitor config (CapacitorHttp enabled)
    |-- e2e/                      Playwright end-to-end tests
    `-- src/
        |-- assets/               Application assets and favicon
        |-- environments/         API URL configuration
        `-- app/
            |-- models/           TypeScript DTOs matching Backend API
            |-- utils/            Coordinate validation and calculations
            |-- services/         GPS, Network, OfflineCache, TripData, TripApi
            |-- components/       TripMap, OfflineBanner, TripDates, TripBudget
            |-- home/             Trips dashboard
            `-- pages/
                |-- onboarding/   User profile creation
                |-- trip-detail/  Places, Dates and Budget tabs
                `-- map/          Interactive map and GPS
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

## Mobile frontend

The mobile client is implemented using Ionic, Angular, Capacitor and TypeScript.

The application provides the following main screens:

- **Onboarding** - user profile creation using a display name.
- **Trips dashboard** - list of trips, trip creation and joining by invite code.
- **Trip details** - trip information, members, invite code and three main tabs:
  - **Places** - interactive map, GPS location, adding and removing places.
  - **Dates** - travel date proposals, voting and displaying the leading date option.
  - **Budget** - shared expenses in CZK, participant selection, balances and debt settlement.

The frontend uses standalone Angular components, Signals, Angular Forms and reusable Ionic UI components.

`TripApiService` handles REST API operations for creating users, managing trips, places, votes and expenses.

`TripDataService` provides data retrieval with automatic fallback to previously cached data.

The application includes a consistent visual design, responsive layouts, input validation, loading indicators, error messages and custom launcher icons.

For detailed mobile architecture, features, testing and usage instructions, see [Mobile documentation](Mobile/README.md).

## Technologies

| Part | Stack |
| --- | --- |
| Backend | C#, ASP.NET Core Web API (.NET 10), Entity Framework Core 10, Npgsql |
| Database | PostgreSQL 17 |
| Tests | xUnit, EF Core InMemory |
| API docs | OpenAPI + Swagger UI |
| Deployment | Docker, Docker Compose |
| Mobile | Ionic 9, Angular 22 (standalone), Capacitor 9 (Android), TypeScript, Leaflet + OpenStreetMap |
| Mobile UI | Ionic components, Angular Forms, Signals, SCSS |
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

| Client | API Base URL |
| --- | --- |
| Android emulator | `http://10.0.2.2:8080/api` (emulator alias for the host computer) |
| Physical phone on the same Wi-Fi | `http://<computer-LAN-IP>:8080/api` |
| Browser (`npm start`) | `http://localhost:8080/api` |

The API uses plain HTTP in development. A Capacitor Android app is served from `https://localhost`, so the mobile client enables `CapacitorHttp` in `Mobile/capacitor.config.ts` and `android:usesCleartextTraffic="true"` in `Mobile/android/app/src/main/AndroidManifest.xml`.

API URLs are configured in:

- `Mobile/src/environments/environment.ts`
- `Mobile/src/environments/environment.prod.ts`

The default production configuration targets the Android emulator. To run the application on a physical Android device, update the production API URL to the local IP address of the computer running the backend before building the APK.

## Running the mobile app & building APK

### Browser development & unit tests

Requires Node.js 24 and npm.

Start the backend first, then open a separate terminal:

```bash
cd Mobile
npm install
npm start            # dev server at http://localhost:4200
npm run test:unit    # Vitest unit tests
npm run lint         # ESLint + Prettier + e2e typecheck
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution is restricted.

### End-to-end tests

```bash
cd Mobile
npx playwright install chromium
npm run test:e2e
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

## How to use TripPlanner

1. Start the backend and mobile application.
2. Enter a display name to create a user profile.
3. Create a new trip or join an existing trip using an invite code.
4. Share the invite code with other participants.
5. Open the trip details.
6. Use the Places tab to collect locations on the shared map.
7. Use the Dates tab to propose travel dates and vote.
8. Use the Budget tab to record expenses and select participants.
9. View member balances and settlement transfers.

To test collaboration between multiple users in the browser, use separate browser profiles or an additional incognito window.

## Offline mode

The mobile application uses Capacitor Preferences to store previously loaded data locally.

When the network connection is unavailable, users can access cached trips, locations, date proposals, expenses and settlement information.

An offline banner indicates the connection status. Operations that modify shared trip data are disabled while offline.

Map tiles require an internet connection unless they are already available in the cache.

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
| GET | `/api/trips/{tripId}/expenses/settlement` | Balances and settlement transfers |

Example settlement response:

```json
{
  "total": 360.00,
  "balances": [
    { "userId": "...", "displayName": "Egor", "paid": 300.00, "owed": 100.00, "net": 200.00 }
  ],
  "transfers": [
    { "fromUserId": "...", "fromName": "Vitalii", "toUserId": "...", "toName": "Egor", "amount": 130.00 }
  ]
}
```

## Team and responsibilities

The project was developed collaboratively using dedicated feature branches merged into `main` via pull requests (`backend-dev` -> PR #1, `feature-maps-offline` -> PR #2, `feature-ui-screens` -> PR #3).

| Member | Role | Branch / PR | Main Area |
| --- | --- | --- | --- |
| **Yehor Fursik** | Backend Developer | `backend-dev` (PR #1) | .NET 10 REST API, PostgreSQL + EF Core, business logic, Docker, backend tests |
| **Vitalii Kalinskyi** | Native / Offline / QA Developer | `feature-maps-offline` (PR #2) | Mobile project setup, Leaflet map, GPS, offline cache, unit tests, Android Capacitor & CI APK build |
| **Ruslana Ponomarenko** | Frontend / UI / UX Developer | `feature-ui-screens` (PR #3) | Mobile UI screens, navigation, REST API write integration, responsive styling, custom app icon, E2E update |

### Detailed work breakdown

#### Yehor Fursik — Backend, Database & DevOps (`Backend/`)
- Designed and initialized the Clean Architecture .NET 10 solution (`Domain`, `Application`, `Infrastructure`, `Api`, `Tests`).
- Implemented domain entities (`User`, `Trip`, `TripMember`, `Location`, `DateOption`, `Vote`, `Expense`, `ExpenseShare`), EF Core Fluent API configurations, repositories and initial PostgreSQL migration.
- Implemented core business logic and algorithms: unique invite code generation (`InviteCodeGenerator`), travel date ranking (`VoteTally`) and greedy debt settlement minimizing transfer count (`DebtSettlement`).
- Built REST controllers (`Users`, `Trips`, `Locations`, `Dates`, `Expenses`), OpenAPI + Swagger UI, CORS configuration and RFC 7807 `GlobalExceptionHandler`.
- Configured containerization (`Dockerfile`, `docker-compose.yml` with PostgreSQL 17 and automatic startup migrations) and wrote xUnit test suites (`DebtSettlementTests`, `InviteCodeTests`, `VoteTallyTests`, `ServiceTests`).

#### Vitalii Kalinskyi — Native Features, Maps, Offline Mode, QA & Android Build (`Mobile/`, `.github/`)
- Initialized the Ionic 9 + Angular 22 (standalone) + Capacitor 9 mobile workspace, environment configuration (`environment.ts`, `environment.prod.ts`) and shared TypeScript DTO models (`src/app/models/`) matching the Backend API.
- Integrated Leaflet + OpenStreetMap into a reusable `TripMapComponent`, coordinate validation and Haversine distance utilities (`coordinates.utils.ts`) and the standalone `/map` page.
- Implemented native device GPS access (`GeolocationService` via `@capacitor/geolocation`) with permission handling, accuracy indicator and map centering.
- Implemented persistent offline storage (`OfflineCacheService` via `@capacitor/preferences`), live connectivity tracking (`NetworkService` via `@capacitor/network`), offline-first data loading with automatic cache fallback (`TripDataService`) and the reusable `OfflineBannerComponent`.
- Wrote 29 Vitest unit tests across 8 spec files covering coordinate utilities, geolocation, network monitoring, offline caching, API fallback and UI components.
- Configured the native Capacitor Android project (`Mobile/android/`, `CapacitorHttp`, `AndroidManifest.xml` GPS/network/cleartext permissions) and set up the GitHub Actions CI/CD workflow (`.github/workflows/android-apk.yml`) to run tests, linting and assemble `TripPlanner-debug-apk`.

#### Ruslana Ponomarenko — Frontend UI/UX, Navigation & API Integration (`Mobile/src/`, Android icons)
- Implemented `TripApiService` for REST write operations (creating users, creating and joining trips, adding and deleting places, proposing dates, voting/unvoting, recording expenses).
- Built the user onboarding screen (`pages/onboarding/`), trips dashboard with trip creation and invite-code joining (`home/`), and trip detail screen with tabbed navigation (`pages/trip-detail/`).
- Connected the **Places** tab to live Backend locations, the reusable map component and GPS controls.
- Built the **Dates** tab (`components/trip-dates/`) for proposing date ranges, voting/unvoting and highlighting the leading option, and the **Budget** tab (`components/trip-budget/`) for recording expenses in CZK, selecting participants and displaying member balances and settlement transfers.
- Designed the cohesive visual theme, responsive mobile layouts, form validation, loading/empty/error states, custom TripPlanner launcher icons across all Android screen densities (`mipmap-*`) and browser favicon, updated `e2e/app.spec.ts` and expanded mobile documentation.
