# Repository-aware code review

```mermaid
flowchart LR
  GitHub[Signed GitHub PR webhook] --> Diff[Fetch PR diff]
  Diff --> Index[Fetch base commit tree and blobs]
  Index --> Cache[(Project-scoped MySQL RagChunk)]
  Index --> Embed[Local Ollama embeddings]
  Cache --> Rank[Semantic ranking; keyword fallback]
  Embed --> Rank
  Rank --> Review[Existing Groq or Ollama review and Jest prompts]
  Review --> Output[GitHub comment, Review, workflow log, n8n and email]
  Rank -->|failure or empty| Review
```

Set `RAG_ENABLED=true`, apply the Prisma migrations to a dedicated development database, and pull the local embedding model with `ollama pull nomic-embed-text`. `RAG_EMBED_MODEL` selects another local model. `RAG_MAX_FILES` limits indexed files per commit (default 80); changed files are prioritized. `RAG_CONTEXT_TOKENS` limits selected context (default 6000 approximate tokens). `RAG_EMBED_TIMEOUT_MS` defaults to 45000. `RAG_RETRIEVAL_STRATEGY=semantic` is the evidence-based default; `hybrid` reproduces the original ranker and `keyword` is available for diagnostics. Groq receives retrieved context only when `RAG_ALLOW_EXTERNAL_CONTEXT=true`; Ollama reviews can use it by default. The original diff-only review remains available whenever retrieval fails or RAG is disabled.

On an opened or synchronized PR, the signed webhook identifies the authorized project and the PR base commit SHA. The service checks that the project repository matches the webhook repository, resolves the commit to its tree SHA, then reads the immutable tree through the configured GitHub token. Generated directories, minified JavaScript, unusually long lines, binaries, secret-looking files, oversized files, and files containing apparent credentials are skipped. Prisma schema files are eligible because they can establish database constraints; executable repository code is never run during indexing. Chunks preserve paths, line ranges, and detected symbols. MySQL rows are scoped by project and base SHA. Unchanged blobs reuse prior project chunks; changed blob SHAs create new commit-scoped rows. A file's chunks are inserted in one batch to avoid a partial-file cache entry. Cosine similarity ranks candidates when compatible local vectors exist. Missing indexed or query embeddings degrade to keyword ranking. The original hybrid ranker remains selectable for reproduction. Diagnostics log project ID, PR number, mode, and chunk count without source text or credentials.

Both the diff and retrieved snippets are marked as untrusted data in the prompt. The reviewer is instructed to cite changed lines, label uncertain risks, and cite supporting repository paths and line ranges. Model output still needs human review; references are requested, not mechanically validated. The existing review, Jest suggestion, GitHub comment, persistence, notification, and quality-ticket behavior are unchanged.

## Local demonstration

PowerShell commands for the isolated test setup (from the repository root):

```powershell
docker run --name ai-quality-rag-test-20261130 -e MYSQL_ROOT_PASSWORD=rag_local_test_only -e MYSQL_DATABASE=ai_quality_rag_test -p 127.0.0.1:3308:3306 -d mysql:8.4
ollama pull nomic-embed-text
ollama pull qwen2.5-coder:7b
Set-Location backend
$env:DATABASE_URL='mysql://root:rag_local_test_only@127.0.0.1:3308/ai_quality_rag_test'
npm install
npx prisma migrate deploy
npx prisma generate
npx tsx scripts/verify-rag-db.ts
npx tsx --test src/services/rag.test.ts
npx tsx scripts/evaluate-rag.ts
npx tsx scripts/integration-rag.ts
npm run build
```

If the test container already exists, use `docker start ai-quality-rag-test-20261130` instead of `docker run`. Start the Ollama service with `ollama serve` if its HTTP service is not already running. The integration script uses fixture-only GitHub responses and a local test database; it does not post to GitHub or send email.

1. Configure a development MySQL database, a GitHub token with read access to the repository, signed webhook secret, `AI_PROVIDER=ollama`, `RAG_ENABLED=true`, and the Ollama chat and embedding models. Never aim the migration at a production URL without reviewing the baseline and existing schema.
2. From `backend`, run `npm install`, `npx prisma generate`, `npx prisma migrate deploy`, then `npm run dev`. This repository previously had no migration history, so the first migration is a baseline of the existing schema and the second adds `RagChunk`. Existing databases must be baselined before using `migrate deploy`; do not apply the baseline to a populated database.
3. Deliver an `opened` PR webhook from the authorized repository. The review prompt uses the PR diff and ranked base-commit context. Inspect the `RAG retrieval` diagnostic and the review comment; the saved `AiAnalysis.response` includes `ragMode`.
4. Stop Ollama embeddings and deliver a `synchronize` event. Retrieval degrades to keyword mode. Disable GitHub access to confirm diff-only fallback.

Run `npx tsx --test src/services/rag.test.ts` and `npm run build` in `backend`. The test suite exercises chunking, exclusions, ranking, budget, repository/project isolation, caching, invalidation, empty results, embedding failure, and GitHub failure. `npx tsx scripts/verify-rag-db.ts` checks an isolated local database. `npx tsx scripts/integration-rag.ts` sends signed fixture webhooks through the real Express app, uses mocked GitHub API responses, and calls the real local Ollama chat and embedding models; it requires the dedicated local test DB URL at `127.0.0.1:3308/ai_quality_rag_test`. It does not test live GitHub.

Run `npx tsx scripts/evaluate-rag.ts` for deterministic fixture recall, ranking latency, and estimated context tokens. Review accuracy is reported as unavailable until labeled model outputs are supplied; the fixture does not fabricate that metric.

## Observed local fixture result (2026-11-30)

The fixture changes `src/refund.ts` from a full refund to `amount * 0.8`. Its base tree contains `src/refundPolicy.ts`, `src/refund.test.ts`, and `docs/refunds.md`, which all establish a full refund. The mocked-GitHub webhook test retrieved all three supporting files and `src/refund.ts`; the four stored embeddings each had 768 dimensions. Review and Jest suggestion were stored, and a mocked GitHub comment endpoint received the review in both modes. The diff-only review did not identify the documentation contradiction and made unsupported financial/security claims. The RAG review identified the contradiction with `docs/refunds.md` and a $100-to-$80 example, but also incorrectly recommended updating the existing test to accept $80. Both initial generated Jest suggestions asserted $80. The pipeline now rejects a generated Jest assertion when the same expression has a different expected literal in retrieved existing tests, and the final integration rerun stored the TODO fallback for the RAG review. This guard covers simple `expect(...).toBe(...)` assertions, not all possible test semantics. The first run before the prompt correction was worse: it claimed the 80% refund was consistent with the full-refund policy. These are single-run observations, not an accuracy estimate.

Review prompt size was 375 characters without RAG and 906 with RAG; Jest prompt size was 454 and 985 characters. These are character counts, not provider token counts or cost. The deterministic three-scenario keyword-fallback fixture reported recall@12 of 1.0, approximately 92 selected context tokens, and 2.67 ms ranking latency; it excludes GitHub, embedding, and model latency. It retrieved `src/auth.ts` plus `src/auth.test.ts` for token validation, `src/billing.ts` for a charge change, and `src/refund.ts`, `src/refundPolicy.ts`, and `src/refund.test.ts` for the refund change. A cold Ollama embedding load took over a minute locally, so the configured timeout can cause an initial lexical fallback.

A 2026-12-01 rerun of the signed fixture against the final semantic default accepted valid signatures, rejected an invalid signature (401), and deduplicated repeated deliveries (200). It indexed four source/document files with 768-dimensional local vectors, posted mocked GitHub comments, and saved both reviews and Jest suggestions to the dedicated test MySQL database. The diff-only path took 16.5 seconds and used 262 review-prompt tokens; RAG took 24.3 seconds and used 427 review-prompt tokens in this one pair. The RAG review identified the full-refund contradiction but incorrectly recommended changing the established policy and test. Its generated Jest test asserted 80; the assertion guard stored a `test.todo` fallback instead (verified in MySQL). The diff-only suggestion also asserted 80 because it lacked existing-test context. These observations are not an end-to-end latency distribution or a generated-test success rate.

## Known limits

The default 80-file cap can miss dependencies in larger repositories. Chunking is line-window based and only detects simple symbols. Secret scanning is heuristic, and the existing diff path can still contain sensitive content; configure provider access accordingly. Model citations and generated Jest expectations are not mechanically validated beyond a simple contradictory-assertion guard. New stored vectors carry their embedding-model name; legacy plain arrays are accepted only for the original `nomic-embed-text` model. Changing `RAG_EMBED_MODEL` does not automatically re-embed cached rows, so affected chunks use keyword retrieval until they are reindexed under a fresh cache/commit. Ollama may produce incorrect conclusions despite retrieved evidence. The fixture uses mocked GitHub APIs, and no live GitHub delivery or production database was used.

## Reproducible benchmark

The [benchmark dataset and commands](../backend/evaluation/README.md) define 50 V3 and eight V4 synthetic PRs, including harmless controls and two multi-file V4 diffs. Fixture snapshots and ground-truth labels are separate files. `npm run benchmark:validate` validates V3 references and runs its locally authored behavior tests. V4 labels are hand-authored and location-checked, but its behavior tests are not executable evidence. The full Ollama review run is opt-in. Each A/B trial uses the same diff, system prompt, model, temperature, seed, and output limit; only retrieved repository context differs. Trial order alternates. Completed calls are saved incrementally for resumption.

Retrieval Recall@K asks, “Of the files known to matter, how many appeared in the first K results?” MRR rewards placing the first relevant file early. Review precision is TP/(TP+FP): how many reported issues were correct. Review recall is TP/(TP+FN): how many known issues were found. F1 combines the two. A system can retrieve the right policy file yet still reason incorrectly about it, so retrieval and review metrics are reported separately. False positives matter because they waste reviewer time and can encourage incorrect changes. Three trials help reveal variation; bootstrap intervals resample PRs, not individual trials, because trials of one PR share the same underlying issue.

See the [V3 measured local report](../backend/evaluation/results/report-v3.md), the [retrieval tuning record](../backend/evaluation/results/retrieval-tuning-v3.json), and the [V4 first-run report](../backend/evaluation/results/report-v4.md). The V3 development subset compared keyword, semantic, original hybrid, RRF and normalized rank mixtures without inspecting V4. Semantic retrieval had the highest Recall@3 (0.962 on 26 buggy development cases), 0.115 above original hybrid with a scenario-bootstrap 95% interval of [0.038, 0.192]. A 90% semantic mixture tied it and added complexity. The original hybrid's unnormalized lexical and symbol scores could outrank strong semantic matches. The first V4 retrieval tied semantic and hybrid at Recall@3 (0.667 each) and found a genuine indexing failure: `.prisma` schema files were excluded. After the fix, an exploratory V4 rerun found the schema at rank two but aggregate Recall@3 still tied. V4 has been inspected, so the rerun is not an independent final test. Review metrics based on unadjudicated model text remain N/A. The self-adjudicated V3 pilot did not establish a reliable review-quality improvement. The benchmark is synthetic, and independent human label review remains necessary before using its precision or recall as a production claim.

The completed V3 local run recorded 180 API-successful Ollama calls across 30 development PRs and three trials per configuration. It also retained one timed-out attempt and its successful retry. A later audit found 113/180 model responses ended at the 300-token output cap, including 83/90 RAG responses, so its self-adjudicated accuracy figures may be biased by incomplete text. Across 50 synthetic retrieval cases, hybrid Recall@3 was 0.866 versus keyword 0.707, while semantic alone reached 0.976. The seven-buggy-case V3 retrieval holdout gave hybrid 0.929 and semantic 1.000. Only 48 model calls from eight scenarios were self-adjudicated: their paired F1 difference was +0.122 with a scenario-bootstrap 95% interval of [-0.033, 0.372], which includes no improvement. RAG generated more prompt tokens and was slower in the bulk model calls. These figures do not establish a production review-accuracy gain. The local signed-webhook refund fixture took about 25.4 seconds without RAG and 32.4 seconds with RAG in one earlier run; an end-to-end p95 cannot be estimated from one pair.

The dedicated local MySQL fixture database held 20 `RagChunk` rows after several webhook demonstrations. MySQL `information_schema` reported approximately 327,680 data bytes and 49,152 index bytes for that table; these are storage-engine allocations for a small fixture database, not a large-repository footprint estimate.
