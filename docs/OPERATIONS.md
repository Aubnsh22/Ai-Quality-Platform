# Operations and security

## Deployment boundary

Run MySQL migrations on a dedicated development database first. A production rollout would require secret management, authorization review, rate-limit and retry policy, observability, load testing, data retention rules, and independent review-quality adjudication. This repository does not establish those gates as complete.

## Configuration

Backend configuration is in [backend/.env.example](../backend/.env.example). Important controls:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection used by Prisma |
| `JWT_SECRET` | Session token signing |
| `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET` | Repository API access and signed webhook verification |
| `AI_PROVIDER`, `GROQ_API_KEY`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Review inference |
| `RAG_ENABLED`, `RAG_EMBED_MODEL`, `RAG_RETRIEVAL_STRATEGY` | Repository context |
| `RAG_MAX_FILES`, `RAG_CONTEXT_TOKENS` | Index and prompt bounds |
| `RAG_ALLOW_EXTERNAL_CONTEXT` | Explicit opt-in before retrieved private context reaches Groq |
| `N8N_WEBHOOK_URL` | Optional quality-ticket notification |

Use a private `.env`; never commit tokens or model prompts containing private source. Project authorization is enforced in API routes and RAG indexing; the UI is not the security boundary. Do not treat file filtering as a DLP system: unusually named secrets or sensitive business code can still enter the index. Review provider permissions before enabling hosted inference.

## Reliability

The index is keyed by project and PR base SHA; blob SHA supports reuse and changed-file invalidation. The retrieval path has keyword fallback when local embeddings are unavailable or incompatible. If no usable context is found, the review path can continue diff-only. A missing review model cannot be repaired by retrieval fallback. Webhook delivery IDs help prevent duplicate event processing; test this against your deployment topology before relying on exactly-once behavior.

Log IDs, timing, outcomes, and counts instead of credentials or source snippets. The screenshot archive imports only public GitHub repositories, but still review captures before sharing because issue text and comments are user-authored. Production traces may contain private repository names or user details. The current benchmark does not measure large-repository or concurrent production load.

## n8n

The existing [quality-ticket workflow](../n8n/quality-ticket-workflow.json) is an optional integration. Import it into your own n8n instance, configure notification destinations, activate it, and set `N8N_WEBHOOK_URL`. The screenshot archive does not assert that external notifications were delivered.
