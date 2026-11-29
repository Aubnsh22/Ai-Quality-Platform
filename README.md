# AI Software Quality Platform

A GitHub-integrated platform for reviewing pull requests, generating regression tests and diagnosing CI failures with language models.

## Architecture

```mermaid
flowchart LR
  A[GitHub] --> B[Signed webhook]
  B --> C[Pull request analysis]
  B --> D[CI log analysis]
  C --> E[AI provider]
  D --> E
  C --> F[PR feedback and Jest tests]
  D --> G[Quality tickets]
  F --> H[(MySQL)]
  G --> H
  H --> I[Project dashboard]
  G --> J[n8n notifications]
```

## Engineering highlights

- Webhook signature verification before processing GitHub events.
- Automated pull request feedback and Jest regression test generation.
- Failed GitHub Actions log analysis and traceable quality tickets.
- Project-scoped authorization enforced by the API.
- Groq and local Ollama inference options.

AI-generated reviews and tests require developer validation.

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
