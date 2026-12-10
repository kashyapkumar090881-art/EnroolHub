# EnrollHub Admissions

Hackathon demo for online applications, document review, admission decisions, and program capacity management.

**Stack:** React, TypeScript, Tailwind CSS, Express, Supabase PostgreSQL, and local uploads. Use Node.js 22.

## Team & Contributors

- **Kashyap Kumar M Ghatke** — SRN: `434CS23043`
- **Pavan R** — [pavanrpasarad@gmail.com](mailto:pavanrpasarad@gmail.com)
- **Kavya M** — [Kavyailiger160@gmail.com](mailto:Kavyailiger160@gmail.com)
- **Priyanka C** — [priya9742175977@gmail.com](mailto:priya9742175977@gmail.com)

### Team Contributions & Architecture Breakdown

The application is organized into four parts, each with a clear area of ownership.

| Member | SRN | Assigned part |
| --- | --- | --- |
| Member 1: Pavan R | R25EF18 | Database Architecture, Schema Design & Seed Data |
| Member 2: Priyanka C | R25EF204 | Backend REST API, Authentication & Admission Workflow Logic |
| Member 3: Kavya M | R25EF115 | Student Portal UI & Application Wizard |
| Member 4: Kashyap Kumar M Ghatke | 434CS23043 | Admissions Reviewer Console, Admin Dashboard & UI Design System |

### Module ownership

- **Pavan R — Database:** Designs the `users`, `programs`, `applications`, and `application_documents` tables; maintains PostgreSQL schema, foreign-key constraints, seed scripts, and data-integrity rules.
- **Priyanka C — Backend:** Owns the Express/Node.js server, JWT role-based authentication for students, reviewers, and admins, application lifecycle transitions, document upload and pre-check endpoints, and transactional seat allocation.
- **Kavya M — Student portal:** Builds login and registration, program discovery, the multi-step application wizard with eligibility checks, document upload and resubmission, the status tracker, and the provisional admission offer letter view.
- **Kashyap Kumar M Ghatke — Reviewer and admin experience:** Builds the filtered reviewer queue, side-by-side document preview and verification controls, program seat management, analytics cards, and the unified EnrollHub design system.

## Run locally

1. Configure and start the API:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   Set-Location backend
   npm install
   npm run dev
   ```

   Set `DATABASE_URL` to your Supabase PostgreSQL connection string and set a random `JWT_SECRET` of at least 32 characters in `backend\.env`. Run `database\schema.sql` and `database\seed.sql` in the Supabase SQL Editor before starting the API; the backend does not create or seed the database at startup. The default CORS allowlist supports both `localhost:5173` and `127.0.0.1:5173`.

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
