# CrimeVision AI

CrimeVision AI is a crime reporting, incident monitoring, threat analysis, and saferoute application. It uses a React frontend, an Express API, and MongoDB for persistent users and incidents.

## Run locally

Prerequisites: Node.js 20 or later and npm.

```bash
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:3000. If `MONGO_URI` is not set, the app uses temporary in-memory data. Data created in this mode is lost when the server restarts.

## Environment variables

Set these values in a private `.env` file locally or in the appropriate deployment provider's environment settings:

```text
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_secret
GEMINI_API_KEY=your_gemini_api_key
JWT_EXPIRE=7d
JWT_COOKIE_EXPIRE=7
```

`MONGO_URI` enables persistent users and incidents. `GEMINI_API_KEY` enables Gemini-backed AI features. Never commit `.env` files or real secrets.

## Demo accounts

The public citizen demo login is shown on the sign-in screen. It is a shared account for trying the app; do not use it for private reports. Authority and admin demo credentials are shown only in a Vercel Preview build configured for a separate staging backend and database.

To create the public citizen demo and any optional private authority/admin demo users, run this idempotent command from the repository root:

```bash
npm run seed:demo
```

The seeder hashes passwords before storage, creates only missing accounts, and preserves any existing account, password, and role. To seed authority/admin staging accounts, set their `DEMO_*_PASSWORD` values, `DEMO_SANDBOX=true`, and `DEMO_DATABASE_NAME` matching the staging database. Existing users are never reset or changed. With MongoDB connected, logins always use the persistent `User` collection.

## Deploy to Vercel and Render

The production frontend uses `https://crimevision-ai-k3cl.onrender.com`. For role demos, create a separate Render staging service connected to a separate MongoDB database whose name includes `staging` or `demo`. On that service set `DEMO_SANDBOX=true`, matching `DEMO_DATABASE_NAME`, `MONGO_URI`, `JWT_SECRET`, and private `DEMO_AUTHORITY_PASSWORD` / `DEMO_ADMIN_PASSWORD` values; run `npm run seed:demo` there. In Vercel, set `VITE_PUBLIC_ROLE_DEMO=true`, `VITE_API_BASE_URL` to the staging Render URL, and matching `VITE_DEMO_AUTHORITY_PASSWORD` / `VITE_DEMO_ADMIN_PASSWORD` values for the **Preview** environment only. Do not set these role credential variables in Production. The frontend fails closed if role demo mode is pointed at the production API URL.

For a Vercel-only deployment, `vercel.json` and `api/index.ts` can serve the Express API as a serverless function. Configure `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and demo password variables in Vercel, then run `npm run seed:demo` in an environment with access to the same MongoDB database.

Private authority/admin demo passwords are backend secrets. Never set them as `VITE_*` variables because Vite publishes those values in the frontend bundle. The citizen demo password is public by design.

## Checks

```bash
npm run lint
npm run build
```
