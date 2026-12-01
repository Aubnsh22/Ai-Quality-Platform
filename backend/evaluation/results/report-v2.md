# RAG benchmark report

## Method

Synthetic dataset v2: 42 labeled PRs (34 buggy, 8 harmless); 32 development and 10 exploratory holdout cases. Snapshots contain distractor modules. Ground-truth labels are stored separately from indexed snapshots. The v2 holdout was inspected during exploratory retrieval analysis, so it is not an unbiased final holdout.
Retrieval uses the production chunker and ranker with local Ollama embeddings. Model comparisons use the production review prompt, the same model/settings/diff, alternating order, and three independent seeds when completed. GitHub and database are not used in the bulk benchmark; the separate signed-webhook integration fixture covers them.

## Retrieval quality

Evaluated 42 scenarios; ranking metrics below exclude 8 harmless controls because they have no relevant files. Numerators are per-scenario relevant files retrieved; denominators are labeled relevant files.

| Strategy | Recall@3 | Recall@5 | Recall@10 | Precision@5 | MRR | nDCG@10 | Mean rank latency (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| keyword | 0.706 | 0.926 | 1.000 | 0.371 | 0.456 | 0.636 | 4.84 |
| semantic | 0.971 | 1.000 | 1.000 | 0.400 | 0.500 | 0.691 | 4.59 |
| hybrid | 0.853 | 0.985 | 1.000 | 0.394 | 0.490 | 0.673 | 4.90 |

Paired hybrid-minus-keyword Recall@3: 0.147; scenario-level bootstrap 95% interval: [0.074, 0.235]. This interval describes synthetic retrieval cases only.

### By category

| Category | N | Keyword R@3 | Semantic R@3 | Hybrid R@3 |
|---|---:|---:|---:|---:|
| cross_file | 8 | 0.875 | 1.000 | 0.938 |
| security | 6 | 0.917 | 1.000 | 1.000 |
| api | 5 | 0.600 | 1.000 | 0.800 |
| database | 5 | 0.600 | 0.900 | 0.700 |
| concurrency | 5 | 0.500 | 0.900 | 0.700 |
| validation | 5 | 0.600 | 1.000 | 0.900 |

## Resource use

Indexing mean/p50/p95: 0.3 / 0.2 / 0.3 ms. Embedding mean/p50/p95: 1243.2 / 1090.0 / 2087.2 ms. Mean embedding calls: 16.0 per PR. These are bulk fixture measurements; MySQL storage and GitHub time are excluded.

Model executions: 42 recorded (42 succeeded, 0 failed). Mean/p50/p95 inference latency: 13956.1 / 14042.8 / 15837.4 ms. Recorded prompt tokens: 42/42; completion tokens: 42/42. Monetary cost: N/A (local Ollama).

## Review quality

Human-adjudicated runs: 0/42. Automated lexical matching is not treated as ground truth. Unadjudicated findings are excluded from precision/recall/F1.

Precision, recall, F1, false-alarm rate, citation validity, unsupported claims, and severity accuracy: N/A until independent adjudication.

## Limitations

The benchmark is synthetic and contract-oriented. 32 cases contain behavior assertions, but the bulk runner does not execute repository code. Labels were hand-authored and reference-validated, not independently reviewed by another human. Review text can include unsupported claims even when retrieval is correct. The inspected v2 holdout cannot be called unbiased.

## Reproduce

```powershell
cd backend
npx tsx evaluation/generate.ts
npx tsx scripts/benchmark-rag.ts --retrieval-only --split all --out evaluation/results/retrieval-v2.jsonl
npx tsx scripts/benchmark-rag.ts --split development --limit 7 --trials 3 --max-output 300 --out evaluation/results/pilot-v2.jsonl
npx tsx scripts/report-rag.ts
```
