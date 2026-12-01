# V4 retrieval and four-configuration review experiment

## Method and dataset

Eight newly authored synthetic PRs (six buggy, two harmless; two multi-file diffs) were frozen after V3 development tuning. The production chunker and ranker, local `nomic-embed-text` embeddings, and one `qwen2.5-coder:7b` model were used. Three trials per PR/configuration were requested at temperature 0.2, with common seeds and alternating configuration order. The same system instructions, output budget and diff were used for each configuration. The review runner does not use GitHub or MySQL. The separate signed-webhook fixture tests those integrations.
This set was inspected after its first retrieval run; any later tuning or rerun on V4 is exploratory, not a fresh holdout. The hand-authored V4 labels were checked against diff locations but have no executable behavior test or independent human verification. The `.prisma` indexing defect was found by this run; the first V4 measurement below retains that failure.

## Retrieval quality (first frozen run)

| Strategy | Buggy PRs | Recall@3 | Recall@5 | Recall@10 | Precision@5 | MRR | nDCG@10 | Mean rank ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| keyword | 6 | 0.611 | 0.778 | 0.778 | 0.681 | 0.500 | 0.593 | 1.91 |
| semantic | 6 | 0.667 | 0.944 | 0.944 | 0.736 | 0.583 | 0.728 | 2.42 |
| hybrid | 6 | 0.667 | 0.944 | 0.944 | 0.736 | 0.500 | 0.699 | 1.49 |

![V4 retrieval Recall@3](report-v4-retrieval.svg)

### By category

| Category | Buggy PRs | Keyword R@3 | Semantic R@3 | Hybrid R@3 |
|---|---:|---:|---:|---:|
| security | 2 | 0.667 | 0.667 | 0.667 |
| api | 1 | 0.667 | 0.667 | 0.667 |
| concurrency | 1 | 0.667 | 0.667 | 0.667 |
| database | 1 | 0.333 | 0.667 | 0.667 |
| exception | 1 | 0.667 | 0.667 | 0.667 |

Semantic minus original hybrid Recall@3: 0.000; paired scenario-bootstrap 95% interval [0.000, 0.000] across only 6 buggy scenarios. This is an unstable synthetic-set estimate, not evidence of review-quality gain.

### Per-scenario failures

| Scenario | Category | Labeled support files | Semantic top five | Semantic R@3 | Hybrid R@3 |
|---|---|---|---|---:|---:|
| H-001 | security | src/reportRoute.ts, tests/session.test.ts, docs/security.md | tests/session.test.ts, src/session.ts, src/reportRoute.ts, docs/security.md | 0.667 | 0.667 |
| H-002 | api | src/listClient.ts, tests/pagination.test.ts, docs/api.md | src/pagination.ts, tests/pagination.test.ts, src/listClient.ts, docs/api.md | 0.667 | 0.667 |
| H-003 | concurrency | src/store.ts, tests/reservation.test.ts, docs/inventory.md | src/reservation.ts, tests/reservation.test.ts, src/store.ts, docs/inventory.md | 0.667 | 0.667 |
| H-004 | database | prisma/schema.prisma, tests/delivery.test.ts, docs/webhooks.md | src/delivery.ts, tests/delivery.test.ts, docs/webhooks.md | 0.667 | 0.667 |
| H-005 | exception | src/uploadRoute.ts, tests/upload.test.ts, docs/upload.md | src/upload.ts, src/uploadRoute.ts, tests/upload.test.ts, docs/upload.md | 0.667 | 0.667 |
| H-006 | security | src/webhookRoute.ts, tests/signature.test.ts, docs/webhooks.md | src/signature.ts, src/webhookRoute.ts, tests/signature.test.ts, docs/webhooks.md | 0.667 | 0.667 |

H-004 has a labeled Prisma schema dependency absent from the first retrieval: the indexer excluded `.prisma` files. That is an indexing failure. The indexer now accepts `.prisma`, but V4 cannot be treated as untouched for an after-fix score.

Exploratory post-fix rerun: semantic Recall@3 0.667 and Recall@5 1.000 across 6 buggy cases. H-004 now retrieves `prisma/schema.prisma` at rank 2. Recall@3 did not improve because another relevant file moved beyond the first three. This is a failure analysis, not an independent holdout result.

### Retrieval resource use

Mean in-memory chunking 0.5 ms; mean local embedding time 1959.7 ms; mean rank latency is in the strategy table. Embedding calls: 39; cache hits: 0. Mean selected hybrid context size: 119.6 estimated tokens. These do not include GitHub transfer or MySQL writes.

## Full-model execution and cost

Raw file contains 96 review attempts and 96 distinct PR/trial/configuration keys. 96/96 latest attempts succeeded. Expected keys: 8 x 3 x 4 = 96.
| Mode | Successful/attempted keys | Mean prompt tokens | Mean completion tokens | Mean inference ms | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline | 24/24 | 281.4 | 288.3 | 16502.8 | 15671.1 | 20684.5 | N/A |
| keyword | 24/24 | 413.5 | 297.1 | 17460.1 | 17949.2 | 22931.4 | N/A |
| semantic | 24/24 | 423.0 | 299.5 | 18072.7 | 18681.1 | 23476.3 | N/A |
| hybrid | 24/24 | 423.0 | 299.2 | 19973.0 | 19047.7 | 35057.8 | N/A |

These are Ollama inference measurements. Indexing, embedding, GitHub, MySQL, and webhook processing are excluded from the inference latency table. p95 is omitted below 20 samples per mode; p99 is omitted below 100. Monetary inference cost is N/A for local Ollama. Prompt and completion tokens are provider-reported when present.

### Output-cap validity

| Mode | Natural stop | Output-cap stop (`length`) | Other/error |
|---|---:|---:|---:|
| baseline | 9 | 15 | 0 |
| keyword | 2 | 22 | 0 |
| semantic | 2 | 22 | 0 |
| hybrid | 1 | 23 | 0 |

Most 300-token outputs are truncated, especially context modes. Their text is retained for audit, but it is not a fair complete-review accuracy experiment. An 800-token baseline-versus-semantic rerun was performed after this defect was found; it is exploratory because V4 had already been inspected.

### Exploratory 800-token paired rerun (48/48 keys recorded)

| Mode | Runs | Natural stop | Capped | Mean prompt tokens | Mean completion tokens | Mean inference ms | Inference p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline | 24 | 24 | 0 | 281.4 | 343.8 | 15650.2 | 22489.3 |
| semantic | 24 | 24 | 0 | 428.1 | 409.6 | 18113.9 | 27217.1 |

Paired semantic-minus-baseline inference latency: 2463.7 ms across 8 scenarios with three matched trials each; scenario-bootstrap 95% interval [719.9, 4476.7]. This excludes retrieval and indexing.

## Review quality

Precision, recall, F1, false-alarm rate, severity accuracy, evidence support, and wins/ties/losses: **N/A**. The V4 outputs have not been semantically adjudicated by an independent reviewer. In the 300-token run, most outputs are additionally truncated. A blinded review packet and answer key are generated alongside this report. A path existing in a fixture does not prove that the associated claim is correct.

Deterministic reference checks on 300-token calls: 261/261 path mentions exist in fixture snapshots; 1/1 explicit path-line citations are within file bounds. On the 800-token paired calls: 132/132 existing paths and 2/2 bounded path-line citations. These counts do not establish that a cited line supports a finding.

### Qualitative 300-token trial-one examples (not aggregate scoring)

- H-001: the semantic review used `docs/security.md` and an organization-1 versus organization-2 example to state the concrete authorization failure. The diff-only review described the removed check as a possible risk, without proving the policy contradiction.
- H-002: the semantic review identified the `nextCursor` API contradiction; it also incorrectly labeled `tests/pagination.test.ts` as a changed file. The baseline called the rename a simple refactor and only raised conditional regression risk.
- H-003: the semantic review first praised the new read/write sequence as atomic, then identified a race in its Findings. This internal contradiction is a reasoning failure despite retrieving the inventory contract.
- H-004: the first semantic review warned that duplicate delivery IDs would create duplicate rows. The indexed snapshot omitted `prisma/schema.prisma`, whose unique constraint means a retry would instead fail. This is both an indexing failure and an incorrect mechanism claim.
- H-005: the semantic review claimed the change aligned with `docs/upload.md` even though the document requires errors to reach the route. It also offered a speculative security audit without evidence. No review-quality win is claimed for this case.
- H-007: the semantic and original hybrid trial-one reviews treated `amount * 100` versus `100 * amount` as a behavioral contradiction on a harmless PR. The diff-only review recognized the two calculations as equivalent, although it still offered subjective style criticism. This is a concrete false-positive failure of RAG.

The 800-token paired rerun can yield different wording even with the same seed and temperature; output-budget changes are a separate experiment. For H-007 trial one at 800 tokens, both baseline and semantic reviews incorrectly called the commutative multiplication change a bug. Do not generalize the 300-token single-pair contrast to a stable mode effect.

## Reproduce

```powershell
cd backend
npx tsx evaluation/generate-v4.ts
npx tsx scripts/benchmark-rag.ts --dataset v4 --retrieval-only --split untouched_v4 --out evaluation/results/retrieval-v4-untouched.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v4 --split untouched_v4 --configs baseline,keyword,semantic,hybrid --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/reviews-v4-four-configs.jsonl
npx tsx scripts/report-v4.ts
```

Do not overwrite the saved first retrieval run if studying the post-fix indexer. Use a new output path and label the result exploratory.
