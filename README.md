# SubTracker — Personal Subscription & SaaS Manager

A full-stack MERN app to track recurring subscriptions, see the true monthly and annual cost in INR, and get reminded before renewals.

**Live demo: [https://subtracker-client.vercel.app/](https://subtracker-client.vercel.app/)**

> The API runs on Render's free tier, so the first request after a period of inactivity can take ~30–60 seconds while the server wakes up. The login page pings `/api/health` as soon as it loads to start this early.

## What Problem It Solves

Streaming services, SaaS tools and memberships renew on different cycles (weekly, monthly, yearly), which makes real spend hard to see and renewals easy to miss. SubTracker normalizes every subscription into one monthly and annual figure in INR, highlights renewals coming up in the next 7 days, and handles Auto-Pay (renews automatically) and manual (expires unless renewed) subscriptions differently, the way real billing works.

## Tech Stack

| Layer     | Technologies |
|-----------|--------------|
| Frontend  | React 19, Vite, React Router, Tailwind CSS v4, Recharts, Axios, react-hot-toast, lucide-react |
| Backend   | Node.js, Express 5, Mongoose, JSON Web Tokens, bcryptjs, node-cron, Nodemailer |
| Database  | MongoDB Atlas |
| Hosting   | Vercel (client), Render (API) |
| Tooling   | oxlint |

## Key Features & Business Logic

- **Accurate renewal date math:** the next billing date is calculated from the original `startDate` by counting whole cycles, with month-end clamping (`Jan 31 → Feb 28 → Mar 31`) and no drift. Dates are stored at UTC midnight, and "today" is computed in IST (`Asia/Kolkata`) on both client and server so calendar days always match. With Auto-Pay ON, a future start date is shown as the first payment. With Auto-Pay OFF, the date shown is the end of the first period, so the subscription stays active through it.
- **Auto-Pay lifecycle:** with **Auto-Pay ON**, a subscription moves to the next cycle once its billing date has passed. With **Auto-Pay OFF**, it stays active through the due date and expires (status `Cancelled`) afterwards. These updates run automatically whenever the dashboard loads data.
- **Consistent spend math:** totals include Active subscriptions only. Monthly equivalents are `Weekly = cost × 52 ÷ 12` and `Yearly = cost ÷ 12`, and `Annual = Monthly × 12`. Amounts use the same `₹` formatting (e.g. `₹1,234.50`) across stat cards, the chart, the table and reminder emails.
- **Security & validation:** JWT authentication with bcrypt-hashed passwords, and the server refuses to start without `JWT_SECRET` (or `MONGODB_URI`). Every query is scoped to the logged-in user, so other users' records return `404`. Input is validated server-side, and search terms are regex-escaped.
- **Billing reminders (Nodemailer SMTP):** a scheduled daily check (9 AM IST by default) plus a non-blocking catch-up run when the server starts. There are two reminder windows, `3–5 days` and `0–2 days` before renewal, and each sent reminder is recorded, so a normal restart does not send it again for the same billing date. If Auto-Pay is switched after a reminder, one corrected email goes out on the next run in that window. Set `DISABLE_REMINDER_JOB=true` for local development against a shared database.
  > Render's free tier blocks outbound SMTP ports (`465`/`587`), so email delivery works locally or on a host that allows SMTP.
- **UI:** full CRUD with client- and server-side validation, Pause/Resume and an Auto-Pay toggle from the table, category spending donut chart, search/filter/sort, toast notifications, confirm-delete dialog, modals with dialog roles, labels and Escape-to-close (no focus trap yet), and responsive card (mobile) or table (desktop) layouts.

### Rules worth knowing

- Editing only the name, cost or category never moves the billing date. Changing the start date or billing cycle recalculates it and resets reminder tracking.
- Paused and Cancelled subscriptions are excluded from totals and reminders. Resuming recalculates the next billing date from the original start date. The web app also turns Auto-Pay back on when you resume; direct API calls must send `autoPay: true` themselves.
- Limits: name 2–50 characters, cost ₹0.01–₹10,00,000, start year 2000–2100.

## API Endpoints

Base URL: `/api`. Protected routes require an `Authorization: Bearer <token>` header.

| Method | Endpoint                      | Auth      | Purpose |
|--------|-------------------------------|-----------|---------|
| GET    | `/api/health`                 | Public    | Health check (also used to wake the server) |
| POST   | `/api/auth/register`          | Public    | Register and receive a JWT |
| POST   | `/api/auth/login`             | Public    | Log in and receive a JWT |
| GET    | `/api/subscriptions`          | Protected | List the user's subscriptions (search, filter, sort) |
| POST   | `/api/subscriptions`          | Protected | Create a subscription |
| PUT    | `/api/subscriptions/:id`      | Protected | Update a subscription (full or partial) |
| DELETE | `/api/subscriptions/:id`      | Protected | Delete a subscription |
| GET    | `/api/subscriptions/summary`  | Protected | Monthly/annual spend and category breakdown |
| GET    | `/api/subscriptions/upcoming` | Protected | Renewals due in the next 7 days |

Status codes: `400` invalid input (including malformed ids and impossible dates such as `2026-02-30`), `401` missing, invalid or expired token, or wrong credentials, `404` not found, `409` email already registered.

## Project Structure

```
.
├── client/              # React + Vite frontend (deployed to Vercel)
│   └── src/
│       ├── components/  # common, dashboard and subscription UI
│       ├── context/     # AuthContext
│       ├── pages/       # LoginPage, RegisterPage
│       ├── services/    # Axios API client
│       └── utils/       # constants and INR/date formatters
├── server/              # Express API (deployed to Render)
│   ├── config/          # env loading, Nodemailer transport
│   ├── controllers/     # auth and subscription handlers
│   ├── database/        # MongoDB connection
│   ├── jobs/            # billing reminder cron job
│   ├── middlewares/     # JWT auth, error handler
│   ├── models/          # User and Subscription schemas
│   ├── routes/          # auth and subscription routes
│   └── utils/           # date math, lifecycle, email, JWT helpers
└── README.md
```

## Local Setup

**Prerequisites:** Node.js 20.19+ (or 22.12+) and a MongoDB Atlas connection string.

### 1. Server

```bash
cd server
npm install
cp .env.example .env   # fill in MONGODB_URI and JWT_SECRET
npm run dev            # http://localhost:5001
```

### 2. Client

```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:5001/api
npm run dev            # http://localhost:5173
```

### Scripts

| Location  | Command           | Description |
|-----------|-------------------|-------------|
| `server/` | `npm run dev`     | Start the API with file watching |
| `server/` | `npm start`       | Start the API |
| `client/` | `npm run dev`     | Start the Vite dev server |
| `client/` | `npm run build`   | Production build |
| `client/` | `npm run preview` | Preview the production build |
| `client/` | `npm run lint`    | Lint with oxlint |

## Environment Variables

### `server/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | API port (default `5001`) |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Secret used to sign tokens; the server will not start without it |
| `JWT_EXPIRE` | No | Token lifetime (default `7d`) |
| `EMAIL_USER` | For reminders | SMTP username (e.g. a Gmail address) |
| `EMAIL_PASS` | For reminders | SMTP password (for Gmail, an App Password) |
| `BILLING_REMINDER_CRON` | No | Cron schedule for reminders (default `0 9 * * *`) |
| `REMINDER_TIME_ZONE` | No | Time zone for the schedule (default `Asia/Kolkata`) |
| `DISABLE_REMINDER_JOB` | No | `true` disables the reminder job (recommended for local dev) |

For a non-Gmail SMTP server, use `MAIL_HOST`, `MAIL_PORT` (default `587`), `MAIL_USER` and `MAIL_PASSWORD` instead of `EMAIL_USER`/`EMAIL_PASS`. Optional: `MAIL_SECURE=true` for port 465, and `MAIL_FROM` to override the sender address.

### `client/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | Yes | API base URL including `/api` (e.g. `http://localhost:5001/api`) |
