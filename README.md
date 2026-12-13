# Event Ticket Booking System

A full-stack event booking SPA built with React and Tailwind CSS, backed by a
FastAPI REST API and a persistent SQLAlchemy database.

**Live app:** https://nikitha986-event-ticket-booking-web.onrender.com

**API docs:** https://nikitha986-event-ticket-booking-api.onrender.com/docs

## Features

- Register and log in using JWT authentication.
- Browse and filter upcoming events by name, venue, category, price, and date.
- Book tickets and view or cancel bookings before an event starts.
- Admins can create, edit, and delete events, and add seats.
- Prevent duplicate event codes, overbooking, and invalid or late cancellations.
- Booking records retain their ticket count, booking time, status, and total price.

## Run locally

Requirements: Python 3.11+, Node.js 20.19+ or 22.12+, and npm.

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export ADMIN_EMAIL="admin@example.com"
export ADMIN_PASSWORD="choose-a-strong-password"
export FRONTEND_ORIGINS="http://localhost:5173"
uvicorn app.main:app --reload
```

The database defaults to persistent SQLite at `backend/event_booking.db`. Set
`DATABASE_URL` to use PostgreSQL. Set a persistent `SECRET_KEY` for deployments;
without one, a random development key is generated at startup. The configured
admin account is created at startup; registrations do not grant admin access.

### Frontend

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

The API defaults to `http://localhost:8000`. To change it, set
`VITE_API_BASE_URL` in `frontend/.env.local`. API documentation is available at
`http://localhost:8000/docs`.

## Tests

Run backend tests:

```bash
cd backend
python -m pytest -q
```

Run frontend tests, lint, and production build:

```bash
cd frontend
npm ci
npm run test:run
npm run lint
npm run build
```

Latest verified results: **28 backend tests passed**, **29 frontend tests
passed**, lint passed, and production build passed.

## Screenshots

![Upcoming events](screenshots/events.png)

![Ticket booking dialog](screenshots/booking-dialog.png)

## My AI Usage

I used ChatGPT and GitHub Copilot in VS Code during this assessment. I used AI
to discuss the task, inspect the existing code, develop tests, implement and
refine the backend and frontend, and troubleshoot build and test issues.

AI assistance helped me iterate faster, especially when creating regression
tests and debugging. I reviewed the changes and verified them with automated
tests, linting, a production build, and live endpoint checks. I did not copy
conversation transcripts into this README.

## Deployment

The app is deployed on Render. Services are configured to redeploy when changes
are pushed to the `main` branch. The API uses a hosted PostgreSQL database.
Deployment settings are in [`render.yaml`](./render.yaml).
