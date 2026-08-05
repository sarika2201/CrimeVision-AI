# CrimeVision AI

CrimeVision AI is a smart crime reporting, incident-monitoring, threat-analysis, and safer-route application. It uses a React frontend and an Express API, with MongoDB for persistent data when configured.

## Run locally

Prerequisites: Node.js 20 or later and npm.

```bash
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:3000.

If `MONGO_URI` is not set, the app starts in demo mode with in-memory data. Data created in this mode is lost when the server restarts.

## Environment variables

Set these values in `.env` for local development and in your deployment provider's environment-variable settings for production:

```text
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_secret
GEMINI_API_KEY=your_gemini_api_key
JWT_EXPIRE=7d
JWT_COOKIE_EXPIRE=7
```

`MONGO_URI` is needed for persistent users and incidents. `GEMINI_API_KEY` enables Gemini-backed AI features; the app uses fallback demo responses when it is absent.

Never commit `.env` files or real secrets.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Citizen | `citizen@crimevision.ai` | `password123` |
| Authority responder | `authority@crimevision.ai` | `password123` |
| Admin | `admin@crimevision.ai` | `password123` |

## Deploy to Vercel

This project includes `vercel.json` and `api/index.ts`, which route `/api/*` requests to the Express backend as a Vercel serverless function.

1. Push this repository to GitHub and import it in Vercel, or deploy from the project folder:

   ```bash
   npx vercel login
   npx vercel --prod
   ```

2. In **Vercel → Project → Settings → Environment Variables**, add `MONGO_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`.
3. Redeploy after adding or changing environment variables.

The application and its API are served from the same Vercel domain, so the frontend can safely call paths such as `/api/auth/login`.

## Checks

```bash
npm run lint
npm run build
```
