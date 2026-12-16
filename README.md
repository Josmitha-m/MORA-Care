# MORA Care

From Pregnancy to Recovery, Smart Care for Every Mother.

MORA Care is a full-stack maternal healthcare SaaS platform with role-based dashboards, OTP authentication, IoT device ingestion, smart alerting, reporting, and analytics.

## Local Development First

This project now runs directly on your machine (no Docker required for daily development).

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, React Router, Framer Motion, Recharts
- Backend: FastAPI, SQLAlchemy, Alembic, PostgreSQL, JWT, Twilio

## Project Structure

```text
.
├── src/                  # Frontend application (Vite)
├── backend/              # FastAPI backend
│   ├── app/
│   ├── requirements.txt
│   └── alembic.ini
├── package.json
└── README.md
```

## Environment Configuration

### Frontend (`.env`)

```bash
VITE_API_URL=http://localhost:8000
```

### Backend (`backend/.env`)

```bash
DATABASE_URL=postgresql+psycopg2://YOUR_USERNAME@localhost:5432/mora
# or with password
# DATABASE_URL=postgresql+psycopg2://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/mora

SECRET_KEY=change-me-in-production
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
ALLOWED_ORIGINS=http://localhost:5173
PORT=8000
```

Copy from example first:

```bash
cp backend/.env.example backend/.env
cp .env.example .env
```

## Database

Install PostgreSQL locally, then create the database:

```bash
createdb mora
```

Run migrations:

```bash
cd backend
alembic upgrade head
```

## Run Frontend

```bash
npm install
npm run dev
```

## Run Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## URLs

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- Docs: `http://localhost:8000/docs`

## Key Features

- OTP + JWT authentication with role-based access
- Patient, Doctor, Admin, Postpartum, PHC dashboards
- IoT belt device ingestion and heartbeat tracking
- Smart alert engine (risk detection + SOS + notification logs)
- Report generation + downloadable PDF exports
- Admin and regional analytics APIs

## Validation Checklist

After startup, verify:

1. OTP login flow works
2. Dashboard pages open for all roles
3. Backend APIs respond successfully
4. Reports and PDF downloads work
5. Alerts and notifications load correctly
