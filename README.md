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

The demo account emails are `citizen@crimevision.ai`, `authority@crimevision.ai`, and `admin@crimevision.ai`. The old shared demo password is retired and is no longer stored in source or shown in the app. Persistent deployments must create these users in MongoDB with private passwords.

Set `DEMO_CITIZEN_PASSWORD`, `DEMO_AUTHORITY_PASSWORD`, and `DEMO_ADMIN_PASSWORD` in the backend environment. Use a unique password of at least 10 characters for each account. Then run this idempotent command from the repository root:

```bash
npm run seed:demo
```

The seeder hashes passwords before storage, creates only missing demo accounts, and preserves any existing account, password, and role. Existing users with a demo email are never reset or changed. In-memory development demo accounts also require these environment values. With MongoDB connected, logins always use the persistent `User` collection.

## Deploy to Vercel and Render

The frontend is hosted on Vercel and the Express backend on Render. Set `VITE_API_BASE_URL=https://crimevision-ai-k3cl.onrender.com` in Vercel, then redeploy the frontend. Configure `MONGO_URI`, `JWT_SECRET`, and the three `DEMO_*_PASSWORD` values in the Render backend environment. Run `npm run seed:demo` in the Render service shell after those variables are set and MongoDB is connected.

For a Vercel-only deployment, `vercel.json` and `api/index.ts` can serve the Express API as a serverless function. Configure `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and demo password variables in Vercel, then run `npm run seed:demo` in an environment with access to the same MongoDB database.

Demo passwords are private backend secrets. Never set them as `VITE_*` variables because Vite publishes those values in the frontend bundle.

## Checks

```bash
npm run lint
npm run build
```
