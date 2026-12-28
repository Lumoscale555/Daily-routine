# Daily-routine

A simple habit tracker built with Vite and React. Tick daily, weekly and monthly tasks, write why you missed one, and see charts, Gemini reports and a reminder at 11 PM. The home page also opens Daily Focus: pick a task, set a timer and work until it ends.

## Run it on your laptop

```
npm install
npm run dev
```

Open http://localhost:3000. Put your keys in `.env` (see `.env.example`). This file is never uploaded to GitHub.
Without `DATABASE_URL`, data is saved in the local `.data` folder.

## Put it online with Vercel

1. Import this repository in Vercel.
2. In the project, open **Storage** and add **Neon**. This sets `DATABASE_URL`.
3. In **Settings > Environment Variables**, add `APP_PASSWORD`, `GEMINI_API_KEY` and `CRON_SECRET` (long random text).
4. Redeploy.

The 11 PM reminder (India time) is set in `vercel.json` under `schedules`.

## Folders

- `src/`: pages and charts
- `api/`, `server/`: backend for the database, Gemini and notifications
- `shared/`: date, streak and percentage calculations
