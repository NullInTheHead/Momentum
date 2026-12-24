# Momentum

A habit tracker for individual routines and partner check-ins. Create a habit, record a day, follow a streak and share progress with a friend.

[**Open the login preview**](https://momentum-pearl.vercel.app/) · [Portfolio case study](https://nullinthehead.github.io/DA-Portfolio/projects/momentum/) · [API entry point](backend/src/server.js) · [Database schema](backend/prisma/schema.prisma)

The hosted login page loaded during the deployment check. The separate API health request timed out, so sign-in and data persistence on the hosted version remain unverified.

## Follow a check-in

| Layer | What to inspect |
|---|---|
| React and Vite | [Dashboard](frontend/src/pages/Dashboard.jsx), [habit details](frontend/src/pages/HabitDetail.jsx), [history](frontend/src/pages/History.jsx) and [statistics](frontend/src/pages/Stats.jsx) |
| Express | [Authenticated log routes](backend/src/api/logs/routes.js), [streak calculation](backend/src/utils/streakCalculator.js) and [partner progress](backend/src/api/shared/routes.js) |
| Prisma and MySQL | [HabitLog](backend/prisma/schema.prisma) has a unique key on habit, user and log date. Sharing a habit keeps each participant’s log distinct. |

## Run locally

Use a current Node.js release compatible with Vite 7, npm and an empty local MySQL database. The frontend and backend have separate lockfiles and run in separate terminals.

### 1. Start the API

In `backend/.env`, set `DATABASE_URL` to the connection string for your development database, `JWT_SECRET` to a local signing secret and `PORT` to `5000`. The default allowed frontend origin includes `http://localhost:5173`. Set `CORS_ORIGINS` if you use another origin.

```sh
cd backend
npm ci
npm run build
npx prisma migrate deploy
npm start
```

The build script generates the Prisma client. Check `http://localhost:5000/health` before starting the frontend.

### 2. Start the frontend

From the repository root in a second terminal, override the deployment URL for this local run.

```sh
cd frontend
npm ci
VITE_API_URL=http://localhost:5000 npm run dev
```

Open the address Vite prints. The [request client](frontend/src/api/axios.js) reads `VITE_API_URL` as the server origin.

## Manual checks

Use two test accounts. Create a habit, record one day and reload the history page. Confirm that the day appears once, then share the habit and compare the partner view with the owner’s view. Remove the share and check access again.

These are suggested manual checks. The backend package has a Jest command, but the repository does not include a corresponding automated test suite.
