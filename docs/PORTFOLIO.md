# AI Software Quality Platform: portfolio and interview notes

## Project description

Built a GitHub webhook driven code-quality platform that stores reviews, analyzes failed workflows, suggests Jest regression tests, and creates traceable quality tickets. An optional repository-aware review path indexes the PR base commit in project-scoped MySQL, embeds eligible code locally with Ollama, retrieves supporting files, and passes them to the existing Groq or Ollama reviewer. A signed-webhook local fixture exercised the pipeline with real MySQL and Ollama and mocked GitHub APIs. The fixture did not access a live GitHub repository or production database.

**Suggested GitHub description:** GitHub PR review and quality-ticket platform with project-scoped RAG, local Ollama embeddings, signed webhooks, and a reproducible synthetic evaluation harness.

## CV bullets

### AI and data engineering

- Implemented project-scoped indexing of GitHub PR base commits in Prisma/MySQL, with local `nomic-embed-text` embeddings, blob reuse, file/line metadata, and keyword fallback.
- Compared keyword, semantic, original hybrid, RRF, and weighted retrieval on a labeled synthetic development set; selected semantic ranking because it achieved 0.962 Recall@3 across 26 buggy cases, versus 0.846 for the original hybrid.
- Built a resumable Ollama benchmark with versioned synthetic PR snapshots, separated labels, repeated paired trials, provider token counts, retrieval metrics, and scenario-level bootstrap intervals.

### Software engineering

- Integrated repository context into the existing pull-request review and Jest suggestion workflow while retaining GitHub comments, MySQL persistence, quality tickets, and notifications.
- Added tests for tenant isolation, base-commit cache invalidation, generated-file and secret exclusions, embedding failures, GitHub errors, and contradictory Jest assertions.
- Exercised signed GitHub webhook processing end to end against a dedicated MySQL database and local Ollama using fixture GitHub responses; documented which integrations were mocked.

### DevOps and LLMOps

- Added feature flags, local embedding timeouts, diff-only fallback, and retrieval diagnostics without logging repository source or credentials.
- Automated reproducible retrieval and review experiments with incremental JSONL results, CSV summaries, recorded model settings, and opt-in full-model execution.
- Verified the RAG migration on a dedicated local MySQL instance and ran backend/frontend builds plus focused integration and smoke checks before reporting results.

## Two-minute interview presentation

“The platform receives signed GitHub events and already generated AI code reviews, Jest suggestions, quality tickets, and dashboard data. The review originally saw only the PR diff, which made cross-file contracts hard to assess. I added a repository-aware path that fetches the **base commit** of the authorized project, filters generated and sensitive files, stores code chunks in the existing MySQL database, and embeds them with local Ollama. At review time it ranks relevant context and sends it with the diff to the same reviewer. If indexing or embeddings fail, the review can continue with keyword context or the original diff-only path.

I then built a versioned synthetic PR benchmark. It separates repository snapshots from answer labels and measures retrieval separately from LLM reasoning. On 26 buggy development cases, semantic retrieval reached 0.962 Recall@3, while the original hybrid scored 0.846. I tested rank fusion and weighted mixtures; none gave a better useful trade-off, so I used semantic ranking as the default. A separate eight-case set exposed a missing `.prisma` indexing path, which I fixed and reported as a failure rather than hiding it.

For review quality, the early 48-run self-adjudicated pilot suggested improvement, but its scenario-bootstrap F1 interval crossed zero. A later audit also found many model responses had been cut off at the output limit. I cannot claim a reliable accuracy gain. The important engineering lesson is that retrieving the right file does not guarantee correct reasoning or safe generated tests. I verified a signed-webhook flow with real MySQL and local Ollama, mocked GitHub, and I kept full-model evaluation opt-in and resumable. The next step is independent blinded adjudication on a larger, more realistic dataset before calling this production ready.”

## Twenty interview questions

1. **Why RAG?** A diff omits callers, tests, policies, and schema constraints; retrieval supplies those at review time.
2. **Why the base commit?** It represents the repository state before the PR and avoids future-change leakage.
3. **What is hybrid retrieval?** A ranking method combining lexical or symbol matches with embedding similarity.
4. **Why use embeddings?** They can connect related behavior even when names and wording differ.
5. **Why keep keyword search?** Exact identifiers matter, and it works when the local embedding service fails.
6. **Why choose semantic as default?** On the development fixtures it beat the original hybrid at Recall@3; added fusion did not improve the trade-off.
7. **What did the holdout reveal?** The first V4 run missed a Prisma schema dependency because `.prisma` was not eligible for indexing.
8. **What is Recall@3?** The fraction of labeled relevant files found among the first three retrieved results.
9. **What is MRR?** The average reciprocal rank of the first relevant result; earlier evidence scores higher.
10. **Why separate retrieval and review evaluation?** A correct file can be retrieved while the LLM still draws the wrong conclusion.
11. **What are precision and recall for findings?** Precision is correct findings divided by all actionable findings; recall is found labeled issues divided by all labeled issues.
12. **Why do false positives matter?** They waste reviewer attention and can prompt harmful “fixes” to correct code.
13. **Why repeated trials?** Model output varies; one run can give a misleading impression.
14. **Why bootstrap by scenario?** Trials of the same PR share the same underlying issue, so treating them as separate PRs understates uncertainty.
15. **What is the evidence for review improvement?** None yet that is reliable. The small self-adjudicated pilot's F1 interval includes zero, and many outputs were truncated.
16. **How is tenant isolation enforced?** The webhook resolves an authorized project and RAG rows are queried by project ID and base SHA.
17. **How are secrets handled?** File-path exclusions and content heuristics block likely secrets; they are imperfect, so external context needs explicit configuration.
18. **How is prompt injection addressed?** Repository text is serialized as untrusted data and the reviewer is instructed to ignore embedded instructions; model compliance still needs evaluation.
19. **Can generated Jest tests be trusted?** No. A simple contradictory-assertion guard exists, but executable regression validity is not established by the benchmark.
20. **What is needed before scale-up?** Larger independently verified PRs, blinded adjudication, model-specific embedding cache metadata, repository-size measurements, stronger citation/test validation, and concurrent load testing.

## Trade-offs and unsuccessful experiments

The existing MySQL database stores embeddings as JSON, avoiding a separate vector service for small project indexes. Its linear ranking and default 80-file cap limit scale. RRF and weighted lexical-semantic combinations did not outperform semantic-only Recall@3 on the development fixtures; retaining the original hybrid as an option supports reproducibility. The V3 self-adjudicated review pilot cannot establish a reliable accuracy improvement, and the 300-token output budget truncated many responses. The V4 first retrieval exposed a schema-file exclusion; after that discovery V4 is no longer an unbiased test set for changes made in response to it.
