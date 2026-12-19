# SubTracker — Personal Subscription & SaaS Manager

A full-stack MERN application for tracking subscriptions, seeing what they cost per month and per year, and getting reminded before they renew.

**Live:** frontend on Vercel, API on Render (free tier), database on MongoDB Atlas.

## Tech Stack

- **Backend:** Node.js, Express 5, MongoDB/Mongoose, JWT + bcrypt, node-cron, Nodemailer
- **Frontend:** React 19 (Vite), React Router, Tailwind CSS v4, Recharts, Axios, react-hot-toast

## Getting Started

### Prerequisites
- Node.js >= 18
- A MongoDB connection string (local MongoDB or a free MongoDB Atlas cluster)

### Backend

```bash
cd server
npm install
cp .env.example .env   # then fill in MONGODB_URI and JWT_SECRET (required)
npm run dev
```

The API server starts on `http://localhost:5001`. The server refuses to start if `MONGODB_URI` or `JWT_SECRET` is missing.

If your local `.env` points at a shared or production database, set `DISABLE_REMINDER_JOB=true` so the local server never sends reminder emails to real users.

### Frontend

```bash
cd client
npm install
npm run dev
```

The dev server starts on `http://localhost:5173`. Set `VITE_API_URL` in `client/.env` (see `client/.env.example`).

### Checks

```bash
cd client
npm run lint    # oxlint
npm run build   # production build
```

There is no automated test suite yet (`npm test` in `server/` is a placeholder).

## API Endpoints

### Authentication (Public)
| Method | Endpoint             | Description                          |
|--------|----------------------|--------------------------------------|
| POST   | `/api/auth/register` | Register new user & get JWT token    |
| POST   | `/api/auth/login`    | Login with email/password & get JWT  |

### Subscriptions (All Protected via Bearer JWT)
| Method | Endpoint                      | Description                                        |
|--------|-------------------------------|----------------------------------------------------|
| GET    | `/api/subscriptions`          | List the user's subscriptions (search/filter/sort) |
| POST   | `/api/subscriptions`          | Create a subscription                              |
| PUT    | `/api/subscriptions/:id`      | Update a subscription (full or partial update)     |
| DELETE | `/api/subscriptions/:id`      | Delete a subscription                              |
| GET    | `/api/subscriptions/summary`  | Monthly/annual spend & category breakdown          |
| GET    | `/api/subscriptions/upcoming` | Renewals due in the next 7 days                    |

### Other
| Method | Endpoint      | Description  |
|--------|---------------|--------------|
| GET    | `/api/health` | Health check |

Every subscription query is filtered by the logged-in user's id, so a user can only ever see or change their own data (other users' records return 404).

Status codes: `400` invalid input (including malformed ids and impossible dates such as `2026-02-30`), `401` missing/invalid/expired token or wrong credentials, `404` not found, `409` email already registered.

## Business Rules

- **Next billing date:** the start date is the first payment. A future start date bills on that date (shown as "First payment"). Otherwise the app counts whole cycles from the original start date until it reaches today or later. Month-end dates are clamped (Jan 31 → Feb 28/29 → Mar 31) with no permanent drift.
- **Auto-Pay ON:** when a billing date passes, the subscription renews to the next cycle.
- **Auto-Pay OFF:** the subscription stays active until its billing date, then expires (status becomes Cancelled), like turning off auto-renew.
- **Due today** still counts as active for the whole day; renewal/expiry only happens once the date is in the past.
- **Editing:** changing only the name, cost or category never moves the billing date. Changing the start date or billing cycle recalculates it and resets reminder tracking.
- **Paused / Cancelled:** excluded from spend totals and reminders. Resuming recalculates the next billing date from the original start date (always today or later) and turns Auto-Pay back on.
- **Spend:** weekly = cost × 52 / 12 per month, yearly = cost / 12 per month. Annual spend = monthly spend × 12. Only Active subscriptions count (including ones with a future start date, since they are a committed recurring cost). The dashboard totals always cover all active subscriptions; table filters don't change them.
- **Limits:** name 2–50 characters, cost ₹0.01–₹10,00,000, start year 2000–2100. Amounts are rounded to 2 decimals and shown as ₹1,234.50 everywhere (dashboard and emails).
- **Dates** are stored as calendar dates (UTC midnight) and "today" is calculated in India time (IST) on both server and client.

## Billing Reminders

- A daily cron job (9 AM IST) sends an email when a renewal is 3–5 days away and again at 0–2 days ("today" / "tomorrow" / "in N days").
- Auto-Pay ON emails say the subscription will be charged; Auto-Pay OFF emails say it ends on that date and how to keep it. Subscription names are HTML-escaped.
- Each reminder is sent at most once per billing date (tracked on the subscription), so restarts or repeated runs never send duplicates.
- The job also runs once when the server starts, to catch up if the server was asleep at 9 AM (Render free tier sleeps after inactivity).
- Lifecycle updates (renew/expire) also run on every dashboard request, so data is correct even if the cron job never ran.
- **Free-tier note:** Render's free tier blocks outbound SMTP ports, so emails only send locally or on a paid instance. On the free tier, an HTTPS email API (e.g. Brevo/Resend) would be needed.

## Features

- JWT authentication with bcrypt password hashing; expired tokens log the user out cleanly
- Full CRUD for subscriptions with client-side & server-side validation
- Pause / Resume and Auto-Pay toggle directly from the table
- Dashboard with monthly spend, annual spend and active count
- Donut chart for category-based monthly spending (Recharts)
- Upcoming renewal alerts (next 7 days)
- Search, filter, and sort on the subscription table
- Toast notifications for all CRUD operations
- Loading states, error state with retry, and a "server waking up" hint for Render cold starts
- Confirm-delete dialog instead of `window.confirm()`
- Global Express error-handling middleware (no internal errors leaked to the client)
- Accessible modal (Escape key, ARIA attributes, scroll lock)
- Responsive layout: card view on mobile, table view on desktop
- Environment-variable-based API URL configuration
