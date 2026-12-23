# Sweety: blood glucose tracker

Sweety is a web app for people with diabetes who check their blood sugar through the day. A patient signs up, records up to four readings per day (fasting, after breakfast, after lunch, after dinner) and sees the highest, lowest and average for a chosen day, for the month so far, and for the previous month.

Stack: React (Vite), Node.js with Express, PostgreSQL (plain SQL through `pg`, no ORM), JWT auth.

## How I approached it

1. **The database is the last line of defence.** The form validates for quick feedback and the API validates again because requests can bypass the form. `CHECK` and `UNIQUE (user_id, reading_date, slot)` constraints hold even if two requests arrive at the same moment, which an application-level "check, then insert" cannot guarantee. A test covers this.
2. **Max four per day follows from the schema.** There are four allowed slots and each can be used once per day. The API still returns the specific "only 4 readings" message.
3. **Calendar dates are not timestamps.** A reading belongs to a day, so it is stored as `DATE` and passed around as `YYYY-MM-DD` text. "Today" is computed in `APP_TIMEZONE`, so a server running in UTC does not reject an early-morning reading from India as a future date.
4. **Ownership is part of the query.** Every read, update and delete filters on the logged-in user's id. Another user's reading returns 404, so its existence is not revealed.
5. **One query for reports.** The previous month and month-to-date are adjacent ranges, so one indexed query fetches both and the statistics are computed in one place.
6. **Small, testable pieces.** Date ranges and validation are pure functions, and `createApp({ db, getToday })` lets tests fix the date and use a separate database.

## Features

### Required
- **Authentication**: Sign up and log in with name, email, and password. Passwords are hashed with bcrypt (`bcryptjs`) and authenticated via JWT. Users can only view, edit, and delete their own readings.
- **Readings CRUD**: Add, view, edit, and delete readings with date, time slot (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`), and value in `mg/dL`.
- **Validation** (enforced on both frontend and backend, plus database constraints):
  - Required value: `Please enter a glucose value.`
  - Whole number 40–600: `Value must be between 40 and 600 mg/dl.`
  - One reading per slot per day: `You already have an After lunch reading for this date.` (uses the selected slot label)
  - Maximum 4 readings per day: `You can add only 4 readings per day.`
  - No future dates: `Date cannot be in the future.`
- **Reports**:
  - **Daily**: Selected date (e.g., `15 Oct 2026`), plus a list of each reading with its slot.
  - **Month-to-date**: 1st of the selected month to the selected date (e.g., `1 Oct – 15 Oct 2026`).
  - **Monthly**: Entire previous month (e.g., `1 Sep – 30 Sep 2026`), properly handling January rollovers and leap years.
  - Each report displays highest, lowest, average (rounded to 1 decimal), and count — or a friendly empty state when there are no readings.

### Bonus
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

The API tests need a second, disposable PostgreSQL database, because they empty its tables:

```bash
createdb sweety_test
```

Set `TEST_DATABASE_URL` in `.env` (see `.env.example`). Without it those tests are reported as skipped. Never point it at your real database.

Run both test suites:

```bash
npm test
```

Or individually:

```bash
npm run test:server   # node:test + Supertest (21 tests)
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

## Screenshots

| Login | Validation message |
|---|---|
| ![Login](docs/screenshots/1-login.png) | ![Validation](docs/screenshots/2-validation.png) |

![Readings](docs/screenshots/3-readings.png)

![Reports](docs/screenshots/4-reports.png)

<img src="docs/screenshots/5-mobile.png" alt="Mobile view" width="300">

## Notes

### Assumptions
- **Time zone**: all patients are assumed to be in one time zone (`APP_TIMEZONE`, default `Asia/Kolkata`). The browser uses the device's date. Supporting several zones would mean storing one per user.
- **Units**: All glucose values are stored and displayed as whole integers in `mg/dL`.
- **Auth storage**: JWT is stored in `localStorage` and sent via `Authorization: Bearer <token>` for simplicity in this SPA and easy API testing.
- **Validation order**: When a day already has 4 readings and a user submits another reading for that date, the API returns `"You can add only 4 readings per day."`; when fewer than 4 readings exist and the chosen slot is already taken, it returns `"You already have a(n) <Slot> reading for this date."`.
- **Status badges**: The subtle "Low / In range / Elevated" badges use general educational cutoffs (`<70` low, `>125` elevated for fasting, `>180` elevated post-meal) and are not medical advice.
- **Testing**: unit tests for dates and validation, API tests against real PostgreSQL so constraints are exercised, and component tests for the reading form.
- **Passwords**: `bcryptjs` is used instead of native `bcrypt` so installs work cleanly across Windows and Alpine Docker images without native build toolchains.

### What I'd Improve With More Time
- Rate-limit login and registration to slow down password guessing.
- Use versioned migrations instead of one `schema.sql`.
- Move JWT from `localStorage` to `HttpOnly; Secure; SameSite` cookies with refresh tokens and CSRF protection.
- Add Redis caching for report results invalidated on every reading create/update/delete.
- Add a BullMQ daily reminder job for users who logged fewer than 4 readings.
- Add a Doctor role with patient assignment tables and read-only patient report views.
- Add Playwright end-to-end tests running against a real PostgreSQL test database (e.g., via Testcontainers in CI).
- Add CSV/PDF export for monthly reports so patients can easily share them with their doctor.
