# OWASP ZAP Security Testing Guide

## 1. Automated Baseline Scan (Docker)

Run an automated passive baseline scan against the running application:

```bash
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t https://your-deployed-app-url.run.app -r zap-baseline-report.html
```

## 2. Authenticated Active Scan Checklist

1. **Spider & Authentication Context**:
   - Launch OWASP ZAP Desktop and proxy your browser through `127.0.0.1:8080`.
   - Sign in via `/login` so ZAP captures the `HttpOnly` `campuscore_session` cookie.
   - Explore `/dashboard`, trigger Add/Edit/Delete student actions, and run Search & Filter queries.
2. **XSS & Header Verification**:
   - Verify `X-Content-Type-Options: nosniff` and `Strict-Transport-Security` are present on responses.
   - Verify HTML angle brackets (`<`, `>`) are stripped by Zod sanitization in `src/server/validation.ts` and React escapes all dynamic text bindings.
3. **SQL Injection & CSRF Verification**:
   - Run ZAP Active Scan against `/api/students?search=...`, `/api/students/:id`, and `/api/auth/login`.
   - Confirm parameterized Drizzle ORM queries prevent SQLi and `csrfProtect` rejects mutating requests without matching `Origin` or `X-Requested-With: XMLHttpRequest`.
4. **Rate Limiting & Access Control**:
   - Verify `/api/auth/login` returns `429 Too Many Requests` after repeated failures.
   - Verify unauthenticated calls to `/api/students` return `401` and `student` role calls to `DELETE /api/students/:id` return `403`.
