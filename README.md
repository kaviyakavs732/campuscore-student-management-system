# CampusCore — Secure & Scalable Student Management System

Full-stack Student Management System built with **React, Vite, Tailwind CSS, React Router, Axios, Node.js, Express, Drizzle ORM, and Cloud SQL (PostgreSQL)** alongside **Firebase Google Authentication** and **HttpOnly JWT Cookie Sessions**.

## Architecture & Feature Map

| Feature | What It Does | Why It Is Used | Implementation File(s) | How To Test |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL Schema & Indexes** | Defines `users` and `students` tables with PKs, FKs, unique constraints, and B-tree indexes. | Prevents duplicate register numbers/emails and keeps search queries fast at scale. | `src/db/schema.ts`, `sql/schema.sql`, `src/db/index.ts` | Run Drizzle push or inspect `information_schema.columns`. |
| **Authentication & RBAC** | Email/password registration (`bcryptjs` + HttpOnly `SameSite=None; Partitioned` JWT cookie) + Google Firebase Auth (`verifyIdToken`) + `admin`/`staff`/`student` roles. | Secures credentials and enforces server-side access control on every endpoint. | `src/server/routes/authRoutes.ts`, `src/server/middleware/auth.ts`, `src/server/security.ts` | Submit `/register` & `/login`, or run `npm test`. |
| **Student SQL CRUD** | Parameterized Create, Read (paginated), Update, and Delete REST endpoints with transaction safety and error sanitization. | Guarantees data integrity without leaking SQL internals. | `src/server/services/studentService.ts`, `src/server/routes/studentRoutes.ts` | Use the Dashboard UI or Postman collection (`testing/postman/`). |
| **Debounced Search & Combined Filters** | 300ms debounced real-time search across name, register number, email, department, and phone plus Department & Year filters. | Avoids full-table fetches on every keystroke. | `src/pages/DashboardPage.tsx`, `src/server/services/studentService.ts` | Type `"IT"` or `"CSE"`, or combine Department + Year filters. |
| **Security Hardening** | Helmet headers, strict CORS allowlist, CSRF origin/`X-Requested-With` validation, rate limiters, Zod validation/sanitization. | Protects against XSS, CSRF, SQLi, and brute-force attacks. | `src/server/app.ts`, `src/server/validation.ts`, `src/server/security.ts` | Run Jest tests and OWASP ZAP (`testing/owasp-zap/README.md`). |
| **Load & Unit Testing** | Jest + Supertest API test suite, Postman collection, and k6 50/100/500 VU load test script. | Validates correctness and throughput under concurrency. | `tests/api.test.ts`, `testing/k6/load-test.js` | Run `npm test` and `k6 run testing/k6/load-test.js`. |

## Local Setup

1. Configure `.env` based on `.env.example` (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`).
2. Install dependencies: `npm install`
3. Push schema: `npx drizzle-kit push --config=src/db/drizzle.config.ts --force`
4. Start dev server on port 3000: `npm run dev`
5. Run Jest suite: `npm test`

## Deployment

- **AI Studio / Cloud Run**: Use AI Studio's **Share / Deploy** flow (`npm run build` followed by `npm start` serving `server.ts` with Cloud SQL connected via `SQL_*` runtime variables).
- **Split Hosting (Vercel + Node.js + Managed SQL)**: Deploy the Vite frontend (`npm run build` -> `dist/`) to Vercel with API proxy rewrites or `CORS_ORIGIN` configured on the Express backend (`npm start`).
