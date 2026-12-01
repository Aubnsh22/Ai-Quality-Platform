# Backend API

The Express service exposes `/api` routes and compatibility aliases without the prefix. Except health and login, dashboard routes require a JWT bearer token. Responses are scoped to projects assigned to the caller; administrators can manage users and projects. The source of truth for route validation and status codes is [backend/src/app.ts](../backend/src/app.ts).

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Health response |
| `/api/auth/login` | POST | Obtain access token from email/password |
| `/api/auth/me` | GET | Current account |
| `/api/dashboard/overview`, `/api/stats` | GET | Project-scoped workspace totals |
| `/api/projects`, `/api/projects/:id` | GET | Authorized projects |
| `/api/reviews`, `/api/reviews/:id` | GET | Review list and detail |
| `/api/reviews/:id/report.md` | GET | Download review report |
| `/api/tickets`, `/api/tickets/:id` | GET, PATCH | Ticket list and updates |
| `/api/logs`, `/api/logs/:id` | GET | Workflow logs |
| `/webhook/github` | POST | Signed GitHub event receiver |

Admin-only routes create or modify projects and users. Send `Authorization: Bearer <token>` on authenticated routes. The webhook instead authenticates with `X-Hub-Signature-256` over the raw JSON body; it must not use a dashboard token. Do not copy real tokens into examples or issue reports.
