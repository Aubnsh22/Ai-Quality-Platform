# ADR 0001 — Retain MySQL for code chunks

**Context.** The application already uses Prisma and MySQL for projects and reviews. The RAG candidate set is bounded by a project and pull request base commit.

**Alternatives.** A separate vector database would support native approximate-neighbor search at much larger scale, but add an operational service and synchronization boundary.

**Decision.** Store path, line range, symbol, content, and serialized embedding in project-scoped `RagChunk` rows; rank the bounded candidate set in the backend.

**Evidence and trade-offs.** This enabled local signed-webhook integration with the existing database and no extra infrastructure. It has not been benchmarked at large repository scale. Storage growth, full-scan ranking, and migration lifecycle still need production load tests.
