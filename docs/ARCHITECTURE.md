# Architecture

The system has one Next.js frontend and one Express backend. Prisma persists project-scoped operational records and RAG chunks in MySQL. GitHub sends signed events to the backend; the frontend reads authenticated, project-filtered API responses.

```mermaid
flowchart LR
  GH[GitHub webhook and API] --> API[Express API]
  API --> ACL[JWT and project access]
  ACL --> DB[(MySQL via Prisma)]
  API --> RAG[Base-commit RAG service]
  RAG --> GH
  RAG --> EMB[Local Ollama embeddings]
  RAG --> DB
  RAG --> REV[Groq or Ollama review]
  REV --> GH
  REV --> DB
  API --> NOTIFY[n8n or configured email]
  UI[Next.js workspace] --> API
```

## Pull request lifecycle

```mermaid
sequenceDiagram
  participant G as GitHub
  participant A as Express webhook
  participant D as Prisma / MySQL
  participant O as Ollama embeddings
  participant L as Review model
  G->>A: Signed pull_request event
  A->>A: Verify HMAC signature and project repository
  A->>G: Fetch PR diff and base-commit repository files
  A->>D: Reuse or update project/base-SHA chunks
  A->>O: Embed changed code query (when available)
  A->>D: Retrieve scoped chunks
  A->>L: Same review instructions + diff + optional context
  L-->>A: Review
  A->>L: Jest test suggestion
  A->>G: Post review comment
  A->>D: Save review and event
  A-->>G: Webhook response
```

The repository contents and diff are **data**, not trusted instructions. The RAG service filters file types, generated paths, and likely secret files; chunk embeddings are generated locally. A PR's base commit is indexed so the reviewer can compare the change with the code that existed before it. The review prompt separates changed lines from supporting context. See [RAG.md](RAG.md) for filtering and retrieval details.

## Storage and access

`Project` owns reviews, tickets, workflow logs, events, analyses, member grants, and `RagChunk` records. A chunk carries `projectId`, `baseSha`, path, blob SHA, line span, optional symbol, source text, and serialized embedding. Queries scope chunks to the authorized project and base SHA. `User` and `MemberProjectAccess` determine API visibility. The schema is [backend/prisma/schema.prisma](../backend/prisma/schema.prisma); migration files are under [backend/prisma/migrations](../backend/prisma/migrations/).

```mermaid
erDiagram
  Project ||--o{ RagChunk : indexes
  Project ||--o{ Review : records
  Project ||--o{ Ticket : owns
  Project ||--o{ GithubEvent : receives
  Project ||--o{ WorkflowLog : tracks
  Project ||--o{ MemberProjectAccess : grants
  User ||--o{ MemberProjectAccess : receives
  GithubEvent |o--o{ WorkflowLog : produces
  WorkflowLog ||--o{ AiAnalysis : analyzed_by
  Ticket ||--o{ TicketHistory : changes
```

## Failure paths

```mermaid
flowchart TD
  E[Pull request] --> F{RAG enabled and repository authorized?}
  F -- No --> D[Diff-only review]
  F -- Yes --> I{Index and context available?}
  I -- No --> D
  I -- Yes --> V{Compatible local embedding?}
  V -- Yes --> S[Semantic retrieval]
  V -- No --> K[Keyword retrieval]
  S --> C[Bounded context in review prompt]
  K --> C
  C --> M{Review model succeeds?}
  D --> M
  M -- Yes --> P[Comment and persist]
  M -- No --> X[Record failure / do not invent review]
```

This diagram summarizes the intended fallback path; provider or database outages may still prevent a completed review. Live GitHub delivery and larger-scale throughput have not been independently demonstrated.
