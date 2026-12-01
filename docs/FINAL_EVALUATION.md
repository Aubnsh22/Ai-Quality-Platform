# RAG code review: measured status (2026-12-01)

Charts below are generated from saved raw artifacts with `python docs/scripts/generate-charts.py` from the repository root. They show retrieval relevance and inference resources; none is a review-accuracy chart.

![V3 development retrieval Recall at three](assets/charts/retrieval-development.svg)

![First V4 retrieval run](assets/charts/retrieval-v4.svg)

![Corrected paired inference latency](assets/charts/inference-latency.svg)

![Corrected paired prompt token consumption](assets/charts/prompt-tokens.svg)

## Scope and decision

The production RAG path now defaults to semantic ranking when a compatible local embedding exists. The original hybrid ranker remains selectable, and keyword ranking is the fallback. This choice came from V3 development retrieval experiments. It does **not** establish that the final AI reviewer is more accurate: the small self-adjudicated review pilot was inconclusive, and V4 review outputs await independent blinded adjudication. Deployment as an unattended code-review gate is not supported by the current evidence.

Before RAG, the signed PR webhook passed the diff to the existing Groq/Ollama reviewer. With RAG enabled, it fetches the authorized project's PR base tree, reuses or creates project-scoped MySQL chunks, embeds locally, selects context, then calls the same reviewer and preserves the existing Jest, GitHub comment, review persistence, and notification path. The [architecture diagram and setup](RAG.md) show the complete flow.

## Dataset and experimental controls

| Version | PRs | Buggy | Harmless | Multi-file diffs | Ground-truth status |
|---|---:|---:|---:|---:|---|
| V3 | 50 | 41 | 9 | 0 | Hand-authored; 50 base tests passed, 29 changed behavior tests caught bugs, 9 harmless behavior tests passed |
| V4 | 8 | 6 | 2 | 2 | Hand-authored and structurally checked; no executable behavior test or independent verification |

All 58 are synthetic, short of the requested 100-case target. More cases were not added solely to increase the count; 42 additional independently checked scenarios and a licensed real-world subset remain future work. No real-world PR subset was added because verified defect evidence and reproducible snapshots were not established. V3 development cases were used to choose retrieval. V4 was newly authored after that tuning, evaluated once, then inspected; its post-fix rerun is explicitly exploratory. Fixtures and labels are separate. The reviewer never receives label objects. The four-mode run uses the same `qwen2.5-coder:7b`, system instructions, diff, temperature 0.2, seed per paired trial, and 300-token output limit; only repository context differs. A separate paired baseline/semantic rerun raises the common output limit to 800. Configuration order alternates. Raw attempts, including failures, are appended to JSONL, and successful keys are skipped on resume.

## Retrieval results

| Dataset and strategy | Recall@3 | Recall@5 | MRR | nDCG@10 |
|---|---:|---:|---:|---:|
| V3 development, keyword (26 buggy) | 0.692 | 0.942 | 0.455 | 0.637 |
| V3 development, original hybrid | 0.846 | 0.981 | 0.487 | 0.671 |
| V3 development, semantic | **0.962** | **1.000** | **0.500** | **0.690** |
| V3 development, RRF10 | 0.827 | 1.000 | 0.500 | 0.678 |
| V4 first run, keyword (6 buggy) | 0.611 | 0.778 | 0.500 | 0.593 |
| V4 first run, original hybrid | **0.667** | 0.944 | 0.500 | 0.699 |
| V4 first run, semantic | **0.667** | 0.944 | **0.583** | **0.728** |

On V3 development cases, semantic-minus-hybrid Recall@3 was +0.115 with a paired scenario-bootstrap 95% interval [0.038, 0.192]. On the six V4 buggy cases, semantic and hybrid tied at Recall@3: difference 0.000, bootstrap interval [0.000, 0.000]. These intervals describe the small synthetic sets and do not imply generalization to real repositories. Recall@1 was zero on V3 development because the modified file often ranked first and the labels score *supporting* files only. The [V3 tuning JSON](../backend/evaluation/results/retrieval-tuning-v3.json), [V4 report](../backend/evaluation/results/report-v4.md), and [V4 chart](../backend/evaluation/results/report-v4-retrieval.svg) contain per-case paths, latency, and context sizes.

The old hybrid score added raw term overlap and a large exact-symbol bonus to cosine similarity, letting generic lexical matches displace semantically relevant context. RRF did not beat semantic Recall@3, and a 90% semantic mixture tied it at extra complexity. The first V4 run revealed that `prisma/schema.prisma` was excluded. After accepting `.prisma` files, an exploratory rerun retrieved that schema at rank two and raised semantic Recall@5 from 0.944 to 1.000; Recall@3 remained 0.667 because another supporting file moved to rank four. This is an observed trade-off, not an independent win.

## Review quality and resource cost

The earlier V3 original-hybrid versus diff-only pilot had 48 self-adjudicated runs from eight scenarios (24 per mode), out of 180 API-successful model calls across 30 development PRs. Its issue-level precision was 15/(15+11)=0.577 for diff-only and 19/(19+10)=0.655 for RAG. Recall was 15/(15+6)=0.714 and 19/(19+2)=0.905; F1 was 0.638 and 0.760. The paired F1 difference was +0.122, with a scenario-bootstrap 95% interval [-0.033, 0.372]. RAG won two scenarios, tied four, and lost two. **A later audit found 113/180 V3 responses hit the 300-token output cap** (83/90 RAG, 30/90 baseline), so these pilot accuracy numbers are additionally biased by incomplete reviews. They are retained as historical self-adjudication, not evidence of a reliable improvement. The V4 findings are unadjudicated, so their precision, recall, F1, severity accuracy, false-alarm rate, and win/loss counts are **N/A**.

V4 completed 96/96 local Ollama API calls: eight PRs × three trials × four configurations. **82/96 responses hit the 300-token output cap** (baseline 15/24, keyword 22/24, semantic 22/24, hybrid 23/24). The calls are useful for cost measurement and failure analysis, but their incomplete texts do not support a fair review-quality comparison. Provider-reported tokens and model inference latency were:

| Configuration | Prompt tokens, mean | Completion tokens, mean | Inference mean | Inference p95 |
|---|---:|---:|---:|---:|
| Diff-only | 281.4 | 288.3 | 16.50 s | 20.68 s |
| Keyword context | 413.5 | 297.1 | 17.46 s | 22.93 s |
| Semantic context | 423.0 | 299.5 | 18.07 s | 23.48 s |
| Original hybrid context | 423.0 | 299.2 | 19.97 s | 35.06 s |

The 24 samples per mode are too few for a useful p99. These times are inference only; the first V4 retrieval measured mean local embedding time 1.96 s per fixture and mean semantic rank time 2.42 ms, excluding GitHub and MySQL. A separate signed-webhook fixture took 18.3 s diff-only and 20.3 s RAG in the latest single pair; it is not an end-to-end distribution. A previous isolated MySQL fixture reported about 327,680 data bytes and 49,152 index bytes for 20 chunk rows, which is not a large-repository storage estimate. Monetary cost is N/A for local Ollama. Large-repository indexing, concurrent reviews, CPU/GPU utilization, and production cost were not measured.

An exploratory paired baseline/semantic rerun at an 800-token output cap was completed after the truncation defect was found: **48/48 responses stopped naturally** (24 per mode). Baseline mean inference was 15.65 s and semantic mean was 18.11 s; p95 was 22.49 s and 27.22 s. The paired semantic-minus-baseline inference overhead averaged 2.46 s across eight PRs after averaging three trials per PR; a scenario-bootstrap 95% interval was [0.72, 4.48] s. Mean prompt tokens were 281.4 baseline and 428.1 semantic; completion tokens were 343.8 and 409.6. The raw [JSONL](../backend/evaluation/results/reviews-v4-baseline-semantic-800.jsonl), [CSV](../backend/evaluation/results/reviews-v4-baseline-semantic-800.csv), [blinded packet](../backend/evaluation/results/v4-800-blinded-review-packet.json), and separate [answer key](../backend/evaluation/results/v4-800-blinded-answer-key.json) are saved. Because V4 had already been inspected, this rerun is not an untouched final test. The [V4 report](../backend/evaluation/results/report-v4.md) summarizes the settings and failure cases.

Deterministic V4 reference checks found 261/261 mentioned paths in fixture snapshots and 1/1 explicit path-line citation within file bounds for the 300-token run; the 800-token pair had 132/132 existing path mentions and 2/2 bounded path-line citations. Those checks do **not** validate whether citations support a claim. H-002 mislabeled an existing test file as changed; H-003 praised a read/write sequence as atomic and then warned about its race; H-004 described duplicate records despite a unique schema constraint absent from its first retrieved context; H-005 said the code aligned with documentation it contradicted; H-007 raised a false behavioral contradiction for commutative multiplication. H-001 gave a useful organization-mismatch example. See the raw [V4 reviews](../backend/evaluation/results/reviews-v4-four-configs.jsonl), [blinded packet](../backend/evaluation/results/v4-blinded-review-packet.json), and separate [answer key](../backend/evaluation/results/v4-blinded-answer-key.json). Independent human adjudication has **not** occurred.

## Reliability and security verification

- Backend RAG/prompt tests: 14 passed, 0 failed. V3 fixture validation: 50 base tests passed, 29 buggy changes caught by executable tests, nine harmless changes passed. V4 structural validation: 8/8, with no executable behavior claim.
- Backend TypeScript build, frontend lint/build, Prisma schema validation, and migration status passed. `npm run prisma:deploy` found no pending migrations on the dedicated `ai_quality_rag_test` database. Local MySQL insert/read, tenant isolation, base-SHA invalidation, existing Project model, and cascade checks passed.
- The final signed-webhook fixture passed for RAG and diff-only using real local MySQL and Ollama and **mocked GitHub APIs**. It rejected an invalid signature, returned 200 for repeated deliveries, posted mocked comments, saved both reviews, and stored Jest suggestions. The RAG suggestion asserting the wrong 80% outcome was blocked and stored as a TODO. The RAG review text itself still incorrectly recommended changing the legitimate policy/test.
- Common credential-pattern scanning found no live-token or private-key signatures in the workspace. `.env` files are ignored. Source indexing excludes common generated directories, minified JS, unusually long lines, apparent secrets, and oversized blobs. The indexer never executes PR code. Project IDs and base SHAs scope cache queries. New vectors record the embedding model, and incompatible cached vectors use keyword fallback.

Live GitHub delivery, n8n notification delivery, a production database, independent semantic citation review, generated Jest compilation against real projects, and concurrent/large-repository load were not verified in this final run. The unrelated local modification to `n8n/quality-ticket-workflow.json` was preserved.

## Implementation files

- `backend/src/services/rag.service.ts` and `rag.test.ts`: indexing, chunking, ranking, model-compatible embeddings, and failure tests.
- `backend/src/services/review-prompt.ts` and its test, plus `backend/src/app.ts`: shared review instructions and signed-webhook RAG integration.
- `backend/prisma/schema.prisma` and `backend/prisma/migrations/`: project-scoped chunk table and migration history.
- `backend/evaluation/`, `backend/scripts/benchmark-rag.ts`, `tune-retrieval.ts`, `report-rag.ts`, `report-v4.ts`, `validate-benchmark.ts`, `validate-v4.ts`, `integration-rag.ts`, and `verify-rag-db.ts`: versioned fixtures, raw results, reproducible evaluation, and local integration checks.
- `README.md`, `docs/RAG.md`, `docs/FINAL_EVALUATION.md`, `docs/CASE_STUDY.md`, `backend/.env.example`, and `backend/package.json`: setup, architecture, evidence, and commands.

## Reproduction

Use the dedicated local MySQL/Ollama setup in [RAG.md](RAG.md). From `backend`:

```powershell
$env:DATABASE_URL='mysql://root:rag_local_test_only@127.0.0.1:3308/ai_quality_rag_test'
npx prisma migrate status
npm run test:rag
npm run benchmark:validate
npx tsx scripts/validate-v4.ts
npx tsx scripts/tune-retrieval.ts
npx tsx scripts/benchmark-rag.ts --dataset v4 --retrieval-only --split untouched_v4 --out evaluation/results/retrieval-v4-reproduction.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v4 --split untouched_v4 --configs baseline,keyword,semantic,hybrid --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/reviews-v4-reproduction.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v4 --split untouched_v4 --configs baseline,semantic --trials 3 --temperature 0.2 --max-output 800 --out evaluation/results/reviews-v4-800-reproduction.jsonl
npx tsx scripts/integration-rag.ts
```

The V4 reproduction output uses the current post-fix indexer and is exploratory. The full-model command is expensive and opt-in. Use different output paths to preserve the original records. `npx tsx scripts/report-v4.ts` regenerates the checked-in report from the original canonical result paths; it does not read these separate reproduction files. The [engineering case study](CASE_STUDY.md) summarizes the implementation and its measured limits.

## Production-readiness assessment

The indexing, fallback, signed-webhook integration, and local deployment checks are credible for a development demonstration. The reviewer remains advisory. Before using it as an automatic merge gate, add independently verified real-world PRs, executable V4-style behavior tests, blinded semantic adjudication, stronger finding and Jest validation, model-version cache regeneration, and large-repository/concurrent-load measurements. The present data support a retrieval architecture choice, not a claim of statistically established code-review accuracy improvement.
