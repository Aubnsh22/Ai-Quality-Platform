<p align="center"><img src="docs/assets/branding/quality-platform-banner.svg" alt="AI Quality Platform — repository-aware code review and delivery signals" width="100%"></p>

<p align="center"><strong>Repository-aware pull request reviews, test suggestions, and delivery signals in one project workspace.</strong></p>

![Running project dashboard populated with archived GitHub activity and executed local checks](docs/assets/screenshots/dashboard.png)

<sub>Real application capture. The dashboard uses public GitHub history and recorded local verification runs in an isolated database; it is not a live production feed.</sub>

The [screenshot evidence snapshot](docs/SHOWCASE_EVIDENCE.md) links the underlying repositories, pull request, CI run, and tracked issue, and explains exactly what each displayed metric counts.

<p align="center"><img src="docs/assets/branding/stack-badges.svg" alt="TypeScript · Next.js · MySQL · Ollama" width="490"></p>

<p align="center"><a href="docs/README.md">Documentation</a> · <a href="docs/RAG.md">RAG design</a> · <a href="docs/FINAL_EVALUATION.md">Evaluation</a> · <a href="docs/GETTING_STARTED.md">Get started</a></p>

GitHub diffs often omit the policy, caller, or test that makes a change dangerous. AI Quality Platform indexes the pull request's **base commit**, retrieves related repository code with local embeddings, and supplies that evidence to the existing reviewer. Signed webhooks also drive GitHub comments, Jest suggestions, workflow failure analysis, tickets, and project dashboards. RAG is optional; diff-only review remains available when context cannot be retrieved.

## What is implemented

| Capability | Implementation |
|---|---|
| Pull request review | Signed GitHub webhook → authorized project → Groq or local Ollama → GitHub comment and MySQL review |
| Repository context | Filtered base-commit files → code chunks → local `nomic-embed-text` vectors in MySQL → semantic ranking with keyword fallback |
| Quality workflow | Jest suggestion, GitHub Actions failure analysis, tickets, optional n8n notifications |
| Workspace | Next.js dashboards, repository/project scope, reviews, tickets, logs, and administration |
| Evaluation | Versioned synthetic PR fixtures, deterministic retrieval checks, resumable LLM runs, raw outputs and documented uncertainty |

<p align="center"><img src="docs/assets/screenshots/review.png" alt="Archived AI review from a real GitHub pull request" width="49%"> <img src="docs/assets/screenshots/workflow-detail.png" alt="Recorded execution details from a real check" width="49%"></p>

## Evidence, with its limits

The V3 development retrieval set contains 26 labeled buggy synthetic PRs. Recall@3 was **69.2% keyword**, **84.6% original hybrid**, and **96.2% semantic**; the paired scenario-bootstrap interval for semantic minus hybrid was **+3.8 to +19.2 percentage points**. In the separate V4 set (six buggy PRs), semantic and hybrid tied at 66.7% Recall@3. These are retrieval measures, **not code review accuracy**.

Across the documented experiments, **324 successful review executions** remain across 325 recorded attempts (one failed V3 attempt was retried). In the corrected 800-output-token paired run, **48/48** responses ended naturally; mean local Ollama inference time was **15.65 s diff-only** and **18.11 s semantic RAG**. The review findings still require independent human adjudication. A historical self-scored F1 estimate is not presented as a validated accuracy gain. [Inspect methodology, raw results, and failure cases](docs/FINAL_EVALUATION.md).

![Measured development retrieval Recall at three](docs/assets/charts/retrieval-development.svg)

## Architecture

```mermaid
flowchart LR
  GH[GitHub signed webhook] --> API[Express API]
  API --> AUTH[Project authorization]
  AUTH --> IDX[Base-commit index]
  IDX --> OLL[Ollama embeddings]
  IDX --> DB[(Prisma / MySQL)]
  DB --> RET[Semantic retrieval]
  RET --> LLM[Groq or Ollama review]
  LLM --> GH
  LLM --> DB
  API --> JEST[Jest suggestion]
  API --> N8N[n8n notification]
  DB --> UI[Next.js workspace]
```

The backend is TypeScript/Express 5 with Prisma 6 and MySQL. The frontend is Next.js 16 and React 19. Local inference uses Ollama; hosted inference uses Groq when configured. [Detailed architecture and failure paths](docs/ARCHITECTURE.md).

## Start locally

Prerequisites: Node.js, npm, MySQL, and optional [Ollama](https://ollama.com/) for local AI/RAG. Use a **dedicated development database**.

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Set a real `DATABASE_URL`, `JWT_SECRET`, bootstrap admin credentials, GitHub token and webhook secret in `backend/.env`. For local review, run `ollama pull qwen2.5-coder:7b` and `ollama pull nomic-embed-text`, then set `AI_PROVIDER=ollama` and `RAG_ENABLED=true`. Open `http://localhost:3000`. [Full setup, configuration and webhook instructions](docs/GETTING_STARTED.md).

## Verify

```powershell
cd backend
npm run build
npm run test:rag
npm run benchmark:validate
npx tsx scripts/validate-v4.ts
cd ../frontend
npm run lint
npm run build
```

The bulk LLM benchmark is opt-in and needs local Ollama. [Testing levels and reproducible screenshot demo](docs/TESTING.md) · [Evaluation design](backend/evaluation/README.md).

## Boundaries

Repository files are untrusted input. The index excludes common secret and generated paths, scopes chunks to a project, and permits sending retrieved private context to Groq only with `RAG_ALLOW_EXTERNAL_CONTEXT=true`. These filters are heuristic; use repository access review and normal secret scanning. Review findings and generated Jest tests require human inspection before adoption. See [security and operations](docs/OPERATIONS.md).

Maintained by [Aubnsh22](https://github.com/Aubnsh22). No license file is present, so this repository does not currently grant an open-source license. Contributions and reuse require the owner's permission. [Contributing guide](CONTRIBUTING.md) · [Engineering case study](docs/CASE_STUDY.md).
