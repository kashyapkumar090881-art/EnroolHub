# EnrollHub Admissions

Hackathon demo for online applications, document review, admission decisions, and program capacity management.

**Stack:** React, TypeScript, Tailwind CSS, Express, SQLite, and local uploads. Use Node.js 22; no separate database server is required.

## Run locally

1. Configure and start the API:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   Set-Location backend
   npm install
   npm run dev
   ```

   Set a random `JWT_SECRET` of at least 32 characters in `backend\.env`. On first startup, the API creates `backend\data\admissions.db` and loads the schema and demo seed data automatically. `DATABASE_PATH` can be changed to use another SQLite file. The default CORS allowlist supports both `localhost:5173` and `127.0.0.1:5173`.

2. In a second terminal, configure and start the frontend:

   ```powershell
   Copy-Item frontend\.env.example frontend\.env
   Set-Location frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. The API defaults to `http://localhost:4000/api`; set `VITE_API_BASE_URL` in `frontend\.env` to override it.

## Demo accounts

All seeded demo accounts use the password `password`:

- Student: `kabir.menon@student.example.com`
- Reviewer: `meera.reviewer@admissions.example.com`
- Admin: `admin@admissions.example.com`

The student demo includes an action-required application. Reviewers can verify or reject documents and decide admission; admins can also manage programs and seats.

## Demo features

- Document pre-checks run locally in the browser: file readability, size, image resolution, and best-effort keywords in text-based PDFs. They are advisory; scanned documents and photos still need visual review.
- Approved applications show a provisional offer letter. Choose **Print / Save as PDF** in the print dialog to download it.
- Uploaded documents are private. Local storage is used by default; S3-compatible storage can be configured in `backend\.env`.

## Checks

Run `npm run build` and `npm test` from `backend\`, and `npm run build` from `frontend\`.
