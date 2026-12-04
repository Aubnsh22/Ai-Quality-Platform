# Getting started

## Requirements

Node.js and npm for the TypeScript backend and Next.js frontend; MySQL for persistence; an authorized GitHub repository and webhook secret for live events. Ollama is optional for diff-only reviews with Groq, but required for local embedding-based RAG. No production database is needed for local development.

## Install and configure

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Run the frontend separately with `cd frontend; npm ci; npm run dev`. Open `http://localhost:3000`. Set `DATABASE_URL` to a **dedicated development schema** before running `prisma migrate deploy`. On a pre-existing non-Prisma database, follow the baseline procedure in [RAG.md](RAG.md) instead of applying an initial migration blindly.

For local AI:

```powershell
ollama pull qwen2.5-coder:7b
ollama pull nomic-embed-text
```

Set `AI_PROVIDER=ollama`, `OLLAMA_MODEL=qwen2.5-coder:7b`, `RAG_ENABLED=true`, and `RAG_RETRIEVAL_STRATEGY=semantic` in `backend/.env`. Ollama's default API is `http://127.0.0.1:11434`; set `OLLAMA_BASE_URL` when different. `RAG_ENABLED=false` chooses the original diff-only path. If using Groq, provide `GROQ_API_KEY`; retrieved private context is sent to Groq only with `RAG_ALLOW_EXTERNAL_CONTEXT=true`.

The complete variable list and placeholders are in [backend/.env.example](../backend/.env.example). Keep `.env` files out of commits. `INITIAL_ADMIN_*` values are bootstrap-only and should be removed after the first account is created.

## GitHub integration

Set `GITHUB_TOKEN` with access to the authorized repository and `GITHUB_WEBHOOK_SECRET` to a long random value. Configure a GitHub repository webhook with JSON payload at `<PUBLIC_BACKEND_URL>/webhook/github`; subscribe to pull request, push, and workflow run events. Use the same secret in GitHub and the backend. The backend verifies `X-Hub-Signature-256` before processing. Add the repository to a project in the workspace.

## Reproduce the screenshots

The documentation screenshots came from a dedicated local schema named `ai_quality_docs_demo`. They combine public GitHub history with checks that were actually executed locally. The importer refuses any other database name. With Docker and the GitHub CLI authenticated, reproduce them with:

```powershell
docker run -d --name ai-quality-docs-showcase -p 127.0.0.1:3309:3306 -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=ai_quality_docs_demo mysql:8.4
$env:DATABASE_URL='mysql://root@127.0.0.1:3309/ai_quality_docs_demo'
$env:EVIDENCE_VIEWER_PASSWORD='choose-a-local-password-of-at-least-16-characters'
cd backend
npx prisma migrate deploy
npx tsx scripts/import-github-history.ts
npx tsx scripts/record-local-verification.ts
npx tsx scripts/ensure-evidence-viewer.ts
```

Start backend and frontend against that database, using the same `DATABASE_URL` override for the backend. The importer uses the GitHub CLI's authenticated account to read the listed public repositories. It stores source URLs and original event timestamps; it does not turn commits into push events or create fictional reviews. The verification script stores the exit code and output of each check. For captures, return to the repository root and run:

```powershell
npm install --no-save --no-package-lock --prefix docs/.capture-tools playwright
node docs/scripts/capture-screenshots.cjs
```

Keep `EVIDENCE_VIEWER_PASSWORD` set. The script uses installed Microsoft Edge at 1600 × 1000 and saves nine PNGs. The capture tool is ignored and is not an application dependency. Public GitHub activity changes over time, so fresh captures may show higher totals than the examples in this repository.

## Troubleshooting

`prisma migrate deploy` needs a reachable MySQL schema and correct credentials. A missing `nomic-embed-text` model causes semantic retrieval to fall back. If the browser cannot authenticate, check `NEXT_PUBLIC_API_URL`, `FRONTEND_URL`, and backend health at `/api/health`. GitHub webhooks require the raw signed JSON body; use the signed integration fixture in [Testing](TESTING.md) before exposing a public endpoint.
