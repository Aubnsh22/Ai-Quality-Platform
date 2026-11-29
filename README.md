# AI Software Quality Platform

The platform receives GitHub events, reviews pull requests with AI, generates Jest non-regression tests, analyzes failed GitHub Actions workflows, creates traceable quality tickets, and exposes project-scoped dashboards.

## Architecture

```mermaid
flowchart LR
  GH[GitHub events] --> WH[Signed webhook endpoint]
  WH --> API[Backend services]
  API --> AI[Groq or local Ollama]
  API --> DB[(MySQL via Prisma)]
  API --> N8N[n8n notifications]
  DB --> UI[Next.js project dashboard]
  API --> GH
```

The webhook signature is checked before an event is processed. Project membership is enforced by the API; hiding a control in the dashboard is not treated as authorization. The local Ollama option keeps analysis available without a hosted model provider.

This repository contains the platform implementation and deployment configuration. The README describes implemented paths; it does not claim measured review accuracy, production uptime, or an external deployment.

## Collaboration and contribution scope

This is a team project. Ayoub's merged contribution is the [local n8n workflow import fix](https://github.com/Aubnsh22/Ai-Quality-Platform/pull/1). His [dashboard and self-service notification work](https://github.com/Aubnsh22/Ai-Quality-Platform/pull/6) and [architecture documentation](https://github.com/Aubnsh22/Ai-Quality-Platform/pull/7) are open pull requests, so they should not be presented as shipped on `main`. Other implementation work in this repository belongs to its respective contributors.

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and provide your own secrets.
2. Copy `frontend/.env.example` to `frontend/.env.local` when the API is not hosted at `http://localhost:8080/api`.
3. In `backend`, run `npm install`, `npx prisma generate`, `npx prisma db push`, then `npm run dev`.
4. In `frontend`, run `npm install`, then `npm run dev`.
5. Open `http://localhost:3000` (or the port printed by Next.js).

## GitHub webhook

Create a repository webhook whose payload URL is `<PUBLIC_BACKEND_URL>/webhook/github`, content type is `application/json`, and secret exactly matches `GITHUB_WEBHOOK_SECRET`. Subscribe to push, pull request, and workflow run events. The backend validates `X-Hub-Signature-256` before storing or processing a payload.

Pull-request events trigger an AI review, Jest TNR generation, a GitHub PR comment, persistence in MySQL, and optional n8n notification. Completed workflow events download GitHub Actions logs; failed runs are cleaned, analyzed by AI, and converted into quality tickets.

Import `n8n/quality-ticket-workflow.json` into n8n, connect its formatted outputs to your email or messaging nodes, activate it, and set `N8N_WEBHOOK_URL` to its production webhook URL.

## AI providers

Groq is the default. To keep analysis local, run Ollama, pull the configured model, and set `AI_PROVIDER=ollama`. The provider configuration is shared by pull-request review and workflow-log analysis.

## Access model

Administrators manage accounts, roles, passwords, projects, and member assignments. Members can access only explicitly assigned projects. The API enforces project scope on protected routes; the frontend does not act as the security boundary.

Never commit `.env` files or tokens. Rotate any secret that was pasted into a chat, terminal recording, screenshot, or public repository.

## Repository workflow

Branch naming, promotion, and pull request requirements are documented in `docs/BRANCHING_STRATEGY.md`. GitHub Actions validates backend type checking/build and frontend lint/build on `main` and `develop`.
