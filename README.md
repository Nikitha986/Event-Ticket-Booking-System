# Event Ticket Booking System

A full-stack event discovery and ticket booking application. The React single-page
app uses a FastAPI REST API backed by SQLAlchemy and a persistent SQLite database
by default. PostgreSQL can be selected with `DATABASE_URL`.

## Features

- Register and log in with signed JWT bearer tokens and Argon2 password hashes.
- Browse upcoming events; search by name, venue, category, price, and date range.
- Book one or more tickets, with availability checked and decremented by the API.
- View bookings and cancel a confirmed booking before the event starts.
- Admin tools to create, edit, and delete events, and add seats.
- Booking records retain their ticket count, booking timestamp, status, and
  booking-time total price.
- Responsive React UI styled with Tailwind CSS.

## Project layout

```text
backend/
  app/
    database.py       SQLAlchemy engine and session configuration
    main.py           FastAPI routes, models, validation, and auth
  tests/test_api.py   API and business-rule tests
frontend/
  src/App.jsx         SPA and application flows
  src/services/api.js Axios client and bearer-token interceptor
  src/**/*.test.jsx   UI component and application tests
```

## Requirements

- Python 3.11 or newer
- Node.js 20.19+ or 22.12+
- npm

## Run locally

### 1. Start the API

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows, activate the environment with `.venv\Scripts\activate`.

Set a persistent JWT secret and optional bootstrap admin account before starting
the API. The application generates a temporary random signing key if
`SECRET_KEY` is omitted; tokens issued with that temporary key stop working
after a restart.

```bash
export SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
export ADMIN_EMAIL="admin@example.com"
export ADMIN_PASSWORD="replace-with-a-strong-password"
export FRONTEND_ORIGINS="https://your-frontend.example.com"
uvicorn app.main:app --reload
```

The configured admin account is created when the application starts. If the
email already belongs to a user, startup grants that account the admin role.
Without both `ADMIN_EMAIL` and `ADMIN_PASSWORD`, new registrations are regular
users and no admin account is bootstrapped. Do not commit credentials or secrets.
For deployment, set `FRONTEND_ORIGINS` to the exact public frontend origin (or a
comma-separated list of origins) so the browser can call the API.

By default, the API creates `backend/event_booking.db`. Set `DATABASE_URL` to
use a different SQLAlchemy database URL, for example:

```bash
export DATABASE_URL="postgresql+psycopg://user:password@localhost:5432/event_booking"
```

Interactive API documentation is available at <http://localhost:8000/docs>.

### 2. Start the frontend

In another terminal:

```bash
cd frontend
npm ci
```

Create `frontend/.env.local` with the API URL (the default is
`http://localhost:8000`):

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

Then start Vite:

```bash
npm run dev -- --host 0.0.0.0
```

Open the local URL printed by Vite. In GitHub Codespaces, set
`VITE_API_BASE_URL` to the forwarded backend URL if the browser cannot reach
`localhost:8000`.

## API overview

All routes are prefixed by `/api`. Protected routes require
`Authorization: Bearer <access_token>`. Event listings and search are public.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a regular user account |
| POST | `/api/auth/login` | Public | Authenticate and return a JWT |
| GET | `/api/auth/me` | User | Get the current account |
| GET | `/api/events` | Public | List upcoming events |
| GET | `/api/events/search` | Public | Search upcoming events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/{id}` | Admin | Update an event |
| DELETE | `/api/events/{id}` | Admin | Delete an event without bookings |
| POST | `/api/events/{id}/book` | User | Book tickets |
| POST | `/api/events/{id}/add-seats` | Admin | Increase event capacity |
| GET | `/api/bookings/me` | User | List the current user's bookings |
| POST | `/api/bookings/{id}/cancel` | Booking owner | Cancel before the event starts |

Search accepts optional `search` (matches name, venue, or category), `name`,
`venue`, `category`, `min_price`, `max_price`, `start_date`, and `end_date`
query parameters. Dates use ISO 8601 datetimes, such as
`2027-06-01T00:00:00Z`.

Event writes require `event_code`, `name`, `category`, `venue`, `date`,
`ticket_price`, and `available_seats`. Booking requests use
`{"tickets": 2}`; seat additions use `{"seats": 50}`.

## Business rules

- Event codes are unique; duplicate codes return HTTP 409.
- Ticket and seat counts are positive whole numbers; invalid booking requests do
  not decrement availability.
- Only future events can be booked. Booking quantity may not exceed available
  seats.
- Cancellation is restricted to the booking owner and is only allowed once,
  before the event starts. Successful cancellation returns tickets to inventory.
- A booking stores a ticket-price snapshot as its total, even if the event price
  later changes.
- Events with booking records cannot be deleted.
- Registering an account never grants the admin role. Use the bootstrap
  environment variables above to provision an administrator.

## Tests and verification

Run the backend tests:

```bash
cd backend
python -m pytest -q
```

Run frontend tests, lint, and a production build:

```bash
cd frontend
npm ci
npm run test:run
npm run lint
npm run build
```

Latest verified results for this workspace:

- Backend: **23 passed** (`python -m pytest -q`)
- Frontend: **28 passed** (`npm run test:run`)
- Frontend ESLint: **passed**
- Production build: **passed**

## Screenshots

The screenshots below were captured from the running frontend against the
isolated local API demo database.

### Event listing and filters

![Upcoming events listing](screenshots/events.png)

### Ticket booking dialog

![Ticket booking dialog](screenshots/booking-dialog.png)

## My AI Usage

I used **GitHub Copilot in VS Code (Copilot SDK)** during this assessment to
inspect the existing codebase, identify missing API behavior, draft focused
regression tests, implement and refine backend and frontend changes, and
troubleshoot the test and lint runs. I reviewed the generated changes against
the requirements and validated them with the automated test suites, frontend
lint, and production build.

AI assistance accelerated test scaffolding and helped expose an unsafe
registration-to-admin role assignment. It did not replace running the tests or
reviewing the resulting behavior. I checked the booking, cancellation, search,
and filter paths with targeted tests, and corrected issues found during
verification.

Include the **unedited Copilot chat export for every assessment session** in a
root-level `prompts/` directory before submission. The current coding
environment does not provide an export of the complete conversation transcript,
so no fabricated or partial transcript is included in this repository.

## Submission checklist

- Capture and add screenshots under `screenshots/`.
- Export and add complete, unedited assessment chat history under `prompts/`.
- Confirm the repository is a fresh submission and its first commit meets the
  assessment's date requirement before sharing the public GitHub URL or bundle.
