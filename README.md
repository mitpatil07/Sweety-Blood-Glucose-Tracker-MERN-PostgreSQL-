# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracking web app built with **Node.js**, **Express**, **PostgreSQL**, and **React (Vite)**. A patient can create an account, log up to 4 readings per day across the 4 daily slots, manage their history, and review Daily, Month-to-date, and Monthly (previous month) reports with a trend chart.

## Features

### Required
- **Authentication**: Sign up and log in with name, email, and password. Passwords are hashed with bcrypt (`bcryptjs`) and authenticated via JWT. Users can only view, edit, and delete their own readings.
- **Readings CRUD**: Add, view, edit, and delete readings with date, time slot (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`), and value in `mg/dL`.
- **Validation** (enforced on both frontend and backend, plus database constraints):
  - Required value: `Please enter a glucose value.`
  - Whole number 40–600: `Value must be between 40 and 600 mgdl.`
  - One reading per slot per day: `You already have an After lunch reading for this date.` (uses the selected slot label)
  - Maximum 4 readings per day: `You can add only 4 readings per day.`
  - No future dates: `Date cannot be in the future.`
- **Reports**:
  - **Daily**: Selected date (e.g., `15 Oct 2026`), plus a list of each reading with its slot.
  - **Month-to-date**: 1st of the selected month to the selected date (e.g., `1 Oct – 15 Oct 2026`).
  - **Monthly**: Entire previous month (e.g., `1 Sep – 30 Sep 2026`), properly handling January rollovers and leap years.
  - Each report displays highest, lowest, average (rounded to 1 decimal), and count — or a friendly empty state when there are no readings.

### Bonus Implemented
- **Pagination**: `GET /api/readings?page=1&limit=20` with Prev/Next controls and optional `?date=YYYY-MM-DD` filter.
- **Charts**: Interactive daily average line chart using **Recharts** with a toggle between Month-to-date and Previous month.
- **Docker**: `docker-compose.yml` + Dockerfiles to run PostgreSQL, the API, and the frontend together.
- **Frontend tests**: **React Testing Library** + Vitest tests for `ReadingForm`.
- **Backend tests**: `node:test` + **Supertest** tests for auth, user isolation, validation rules, pagination, and report calculations.

## Project Structure

```text
Sweety/
├── .env.example
├── docker-compose.yml
├── package.json
├── server/
│   ├── Dockerfile
│   ├── src/
│   │   ├── app.js              # Express app factory (used by server & tests)
│   │   ├── server.js           # Server entrypoint
│   │   ├── config/env.js
│   │   ├── db/
│   │   │   ├── pool.js
│   │   │   ├── schema.sql      # PostgreSQL tables, checks, unique constraint & index
│   │   │   ├── migrate.js
│   │   │   └── seed.js         # Demo user + realistic sample readings
│   │   ├── middleware/
│   │   ├── routes/             # auth.js, readings.js, reports.js
│   │   └── utils/              # constants.js, dates.js, validation.js
│   └── tests/                  # dates.test.js, validation.test.js, api.test.js
└── client/
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── api/client.js
        ├── context/AuthContext.jsx
        ├── components/         # Layout, ReadingForm, ReadingsTable, ReportCard, MonthlyChart, EmptyState
        ├── pages/              # AuthPage, DashboardPage, ReportsPage
        └── utils/
```

## Prerequisites

- Node.js 20+ (tested with Node 24)
- npm 10+
- PostgreSQL 14+ (or Docker Desktop)

## Setup (Local Development)

### 1. Install dependencies

```bash
npm run install:all
```

*(Or run `npm install` inside both `server/` and `client/`.)*

### 2. Configure environment variables

Copy `.env.example` to `.env` in the repository root and update your PostgreSQL credentials and `JWT_SECRET`:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### 3. Create the database, run migrations, and seed demo data

Make sure PostgreSQL is running and create the database:

```bash
createdb sweety
```

Then run the migration and seed script:

```bash
npm run db:migrate
npm run db:seed
```

The seed script is **idempotent** (safe to run multiple times) and creates a demo account with readings across the entire previous month and current month up to today (leaving 1 open slot today so you can immediately try adding a reading):

- **Email**: `demo@sweety.app`
- **Password**: `Password123!`

### 4. Run the server and client

In one terminal:

```bash
npm run dev:server
```

In another terminal:

```bash
npm run dev:client
```

- Frontend: `http://localhost:5173`
- API health check: `http://localhost:5000/api/health`

## Setup with Docker

```bash
docker compose up --build
```

Then optionally seed demo data:

```bash
docker compose exec server node src/db/seed.js
```

Open `http://localhost:5173`.

## Running Tests

Run both backend and frontend test suites:

```bash
npm test
```

Or individually:

```bash
npm run test:server   # node:test + Supertest (19 tests)
npm run test:client   # Vitest + React Testing Library (6 tests)
```

Build the React frontend for production:

```bash
npm run build:client
```

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/auth/register` | Register a new account |
| `POST` | `/api/auth/login` | Log in and receive a JWT |
| `GET` | `/api/auth/me` | Get the current user (auth required) |
| `GET` | `/api/readings?page=1&limit=20&date=YYYY-MM-DD` | List user's readings (paginated, optional date filter) |
| `POST` | `/api/readings` | Create a reading |
| `PUT` | `/api/readings/:id` | Update a reading owned by the user |
| `DELETE` | `/api/readings/:id` | Delete a reading owned by the user |
| `GET` | `/api/reports?date=YYYY-MM-DD` | Daily, Month-to-date, and Monthly (previous month) reports + chart series |

## Screenshots / Recording

Add screenshots or a 2–3 minute screen recording link here before submitting:

- `Login / Register` — *(attach screenshot)*
- `Readings Dashboard (slot pills, form validation, paginated history)` — *(attach screenshot)*
- `Reports & Monthly Trend Chart` — *(attach screenshot)*

## Notes

### Assumptions
- **Time zone**: Dates are stored as PostgreSQL `DATE` values (`YYYY-MM-DD`) and returned as plain strings (`pg` type parser for OID `1082`) to prevent UTC-to-local off-by-one shifts. "Today" and future-date checks use the server's / browser's local calendar date.
- **Units**: All glucose values are stored and displayed as whole integers in `mg/dL`.
- **Auth storage**: JWT is stored in `localStorage` and sent via `Authorization: Bearer <token>` for simplicity in this SPA and easy API testing.
- **Validation order**: When a day already has 4 readings and a user submits another reading for that date, the API returns `"You can add only 4 readings per day."`; when fewer than 4 readings exist and the chosen slot is already taken, it returns `"You already have a(n) <Slot> reading for this date."`.
- **Status badges**: The subtle "Low / In range / Elevated" badges use general educational cutoffs (`<70` low, `>125` elevated for fasting, `>180` elevated post-meal) and are not medical advice.
- **Test DB strategy**: Server API tests inject an in-memory DB stub into `createApp({ db })` so `npm test` passes reliably anywhere without needing a running PostgreSQL instance. Real schema constraints (`CHECK`, `UNIQUE`) match the route checks.
- **Passwords**: `bcryptjs` is used instead of native `bcrypt` so installs work cleanly across Windows and Alpine Docker images without native build toolchains.

### What I'd Improve With More Time
- Move JWT from `localStorage` to `HttpOnly; Secure; SameSite` cookies with refresh tokens and CSRF protection.
- Add Redis caching for report results invalidated on every reading create/update/delete.
- Add a BullMQ daily reminder job for users who logged fewer than 4 readings.
- Add a Doctor role with patient assignment tables and read-only patient report views.
- Add Playwright end-to-end tests running against a real PostgreSQL test database (e.g., via Testcontainers in CI).
- Add CSV/PDF export for monthly reports so patients can easily share them with their doctor.
