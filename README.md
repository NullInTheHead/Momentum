# Momentum

[![application tests](https://github.com/NullInTheHead/Momentum/actions/workflows/ci.yml/badge.svg)](https://github.com/NullInTheHead/Momentum/actions/workflows/ci.yml)

**[Open Momentum](https://momentum-pearl.vercel.app/)** · [Project page](https://nullinthehead.github.io/DA-Portfolio/projects/momentum/) · [Service readiness](https://momentum-pearl.vercel.app/api/health)

A habit tracker for people who want a personal routine and an occasional nudge from a partner. Set a schedule, record check-ins, follow a streak, and choose exactly which habits to share.

**Try it without signing up.** Choose **Explore the demo**. Check in for a chapter of reading, open Insights, then open Partners and share your habit with Maya. The sample account stays in this tab. Reloading keeps your tour when session storage is available. Exiting clears it. The demo never submits your sample habits to the account API.

![Sample account with today's five habits, a week of activity and two partners](docs/demo.png)

## What runs where

| Component | Responsibility |
| --- | --- |
| [React, Vite and React Router](frontend/src/App.jsx) | Daily list, check-in history, thirty-day targets, draggable habit constellation, profiles and sharing |
| [HTTP client](frontend/src/api/axios.js) | Same-origin requests under `/api`, browser time zone and session expiry handling |
| [Express 5](backend/src/app.js) | Origin checks, session cookies, validation, authorization, rate limits and readiness |
| [Prisma and MySQL](backend/prisma/schema.prisma) | Unique check-ins, partner links, transactions and a points ledger |
| [Playwright](frontend/e2e/app.spec.js) | Tests a production build with two independent account sessions and an offline mobile tour |

## Run locally

Use Node 24 or Node 22.13+, npm and an **empty** MySQL 8.4+ development database. The two packages have separate lockfiles. The following commands use a POSIX shell.

### API

Create an empty database named `momentum` and a local MySQL user with privileges limited to it. Set the connection URL in `backend/.env`. URL-encode any special characters in the credentials.

```sh
cd backend
npm ci
cp -n .env.example .env
node -e "console.log(require('node:crypto').randomBytes(40).toString('hex'))"
```

Paste the generated value into `JWT_SECRET` in that local file. Keep it private. The API refuses to serve account requests with a blank secret or one shorter than 32 bytes.

```sh
npm run build
npm run migrate
npm start
```

Check [localhost readiness](http://127.0.0.1:5000/ready). The build generates the Prisma client. Migration is a separate, explicit operation. Neither building nor starting the API migrates a database.

### Browser

In another terminal from the repository root, run the web client.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to port 5000. For a different backend use `MOMENTUM_API=http://127.0.0.1:5001 npm run dev`. To preview the production bundle locally, run `npm run build` then `npm run preview`. The default preview origin is [localhost:4173](http://localhost:4173).

**Optional local fixture.** The web demo needs no database. To create a real sample account, use a dedicated local `momentum_demo` database with migrations applied. Supply `DEMO_PASSWORD` privately (12–72 bytes) and run `npm run seed` from the backend. It inserts a new account and prints its generated email. Existing accounts are left alone. The command rejects remote hosts and production mode.

## How the data stays consistent

### Check-ins and progress

- The browser sends its IANA time zone in `X-Time-Zone`. The API uses UTC if omitted. A check-in's date is a civil day, stored as UTC midnight. Its creation timestamp is separate. Calendar operations work on day keys, avoiding an assumed 24-hour local day across daylight-saving boundaries.
- Check-ins use [a transaction](backend/src/api/logs/services.js) and the unique key on habit, participant and day. A duplicate returns 409. Dates before the habit started, future dates, rest days and archived habits are rejected.
- Daily, weekday and weekend streaks count consecutive scheduled dates. A pending day keeps the previous run alive. Flexible goals count consecutive weeks with three or five distinct check-ins. Weeks begin Monday. A completed weekly target stops appearing as due the next day. The account-level streak counts consecutive calendar days with any activity.
- A check-in earns ten points. Completing all due personal habits adds a single 50-point bonus to one entry for that day. Changing that day's logs reconciles the bonus and score in the same transaction. A level is 1,000 points. Partner activity never completes your personal goal.
- History includes your check-ins on archived or previously shared routines. Insights evaluates currently active personal habits over the last 30 days from their start date, under their current schedule. Partial weeks cap targets by eligible days. Changing a schedule recalculates insights. Past schedule versions are not stored.

### Partners and privacy

Search by exact username. A request needs the recipient's acceptance. Friendship alone reveals no private habits. A share exposes the habit name, schedule, start date, streak and latest check-in day. Goals, target times, email and personal log entries stay private. The recipient may keep a separate check-in record on the same habit.

Matching habits appear only after the other person has shared theirs. Sharing yours in return is a separate decision. Removing one link has no effect on independent shares. Unfriending removes both directions. Archiving turns off sharing and restoring does not reinstate it. A departed participant keeps earned activity in their history, but cannot read the habit. Permanent deletion removes all logs attached to the deleted habit, including partner logs. Deleting an account requires password confirmation.

## Tests

Read [the CI workflow](.github/workflows/ci.yml) for the full sequence. CI migrates a fresh MySQL service before testing the API and web client.

```sh
(cd backend && npm run lint && npm test)
(cd frontend && npm run lint && npm test && npm run build)
```

For integration tests, create a separate disposable MySQL database named `momentum_test`. Set `TEST_DATABASE_URL` to its local connection string. The tests reject a remote URL, a different database name, connection-string overrides and production mode.

```sh
(cd backend && DATABASE_URL="$TEST_DATABASE_URL" npm run migrate)
(cd backend && npm run test:integration)
(cd frontend && npx playwright install chromium && npm run test:e2e)
```

Browser tests start their own API and preview server on loopback ports 46171 and 46172. To use a local Chrome binary, set `CHROME_EXECUTABLE` to its absolute path. Tests cover logout replay, authentication errors, image uploads, simultaneous check-ins, scoring and undo, invitation consent, cross-account privacy, revocation, archive, account deletion and offline demo isolation. Browser checks also run axe on the guest sign-in, registration, dashboard and Insights screens at mobile and desktop widths. Automated checks cover only a subset of accessibility requirements.

## Deployment and recovery

- **Vercel** uses `frontend` as the project root with Vite's `dist` output. [Rewrites](frontend/vercel.json) forward `/api/*` to the Render API before the SPA fallback. The browser needs no production server URL or secret.
- **Render** uses `backend`, Node 24, `npm ci && npm run build` and `npm start`. Configure `DATABASE_URL`, a private long `JWT_SECRET`, and `NODE_ENV=production`. The platform supplies `PORT`. Production permits the canonical Vercel origin. Add individual trusted origins with a comma-separated `CORS_ORIGINS` list when using a custom domain. Preview links can always use the demo. Credentialed access requires a trusted origin.
- **Sessions** use a host-only HttpOnly cookie with SameSite=Lax and Secure in production. The client sends `X-Momentum: 1` on writes. The server checks the origin and this header, validates a one-hour signed session and rechecks the account. Revocation and rate limits are scoped to one process. Restarting ends active sessions. Use shared session and rate-limit storage before scaling out.
- **Probes** separate [process liveness](https://momentum-5jip.onrender.com/live) from [readiness](https://momentum-5jip.onrender.com/ready). The API listens even if MySQL is down. `/health`, `/ready` and `/api/health` return 503 for inaccessible data, incompatible core columns or invalid session configuration. The demo works independently. A successful page load cannot establish that account writes are available.
- **Existing database**. Check the provider's service status, network access and TLS settings first. A Prisma P1001 connection failure needs connectivity restored. Before applying any SQL, take a backup and compare the actual schema and migration history with [the migrations](backend/prisma/migrations). The fourth migration follows the three historical migrations. It preserves legacy descriptions, target counts and deadlines, renames the date column, widens photo storage and adds expected fields. A database previously synchronized with schema push may already contain these fields. Reconcile on a clone first and baseline only verified changes. Never reset a shared database.
