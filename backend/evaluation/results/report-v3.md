# RAG benchmark report

## Method

Synthetic dataset v3: 50 labeled PRs (41 buggy, 9 harmless). Snapshots contain distractor modules. Ground-truth labels are stored separately from indexed snapshots. The original v2 holdout was inspected during exploration; v3 adds eight fresh final-holdout scenarios.
Retrieval uses the production chunker and ranker with local Ollama embeddings. Model comparisons use the production review prompt, the same model/settings/diff, alternating order, and recorded seeds. A temperature-zero exploratory run repeats identically and is not counted as independent stochastic evidence. GitHub and database are not used in the bulk benchmark; the separate signed-webhook integration fixture covers them.

## Retrieval quality

Evaluated 50 scenarios; ranking metrics below exclude harmless controls because they have no relevant files. Numerators are per-scenario relevant files retrieved; denominators are labeled relevant files.

| Strategy | Recall@3 | Recall@5 | Recall@10 | Precision@5 | MRR | nDCG@10 | Mean rank latency (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| keyword | 0.707 | 0.927 | 1.000 | 0.371 | 0.463 | 0.641 | 5.03 |
| semantic | 0.976 | 1.000 | 1.000 | 0.400 | 0.500 | 0.691 | 4.64 |
| hybrid | 0.866 | 0.988 | 1.000 | 0.395 | 0.492 | 0.676 | 4.85 |

![Retrieval Recall@3](report-v3-retrieval.svg)

Paired hybrid-minus-keyword Recall@3: 0.159; scenario-level bootstrap 95% interval: [0.085, 0.232]. This interval describes synthetic retrieval cases only.

### By category

| Category | N | Keyword R@3 | Semantic R@3 | Hybrid R@3 |
|---|---:|---:|---:|---:|
| cross_file | 10 | 0.900 | 1.000 | 0.950 |
| security | 7 | 0.929 | 1.000 | 1.000 |
| api | 6 | 0.583 | 1.000 | 0.750 |
| database | 6 | 0.583 | 0.917 | 0.750 |
| concurrency | 6 | 0.500 | 0.917 | 0.750 |
| validation | 6 | 0.583 | 1.000 | 0.917 |

### Fresh final holdout

Seven buggy cases and one harmless control were added after v2 exploratory analysis. This retrieval comparison was run once after freezing the ranker.

| Strategy | N buggy | Recall@3 | Recall@5 |
|---|---:|---:|---:|
| keyword | 7 | 0.714 | 0.929 |
| semantic | 7 | 1.000 | 1.000 |
| hybrid | 7 | 0.929 | 1.000 |

## Resource use

In-memory chunk construction mean/p50/p95: 0.3 / 0.2 / 0.4 ms. Embedding mean/p50/p95: 1254.6 / 1096.1 / 2087.2 ms. Mean embedding calls: 16.0 per PR. Embedding cache hits: 0/800 (0.000). These are bulk fixture measurements; MySQL storage, GitHub transfer, and production index lifecycle are excluded.

During review-run indexing: 799/1072 embedding lookups were cache hits (0.745); 273 calls reached Ollama. This includes rerun retrieval passes when resuming.

Model executions: 180 successful latest keys across 181 raw attempts (one failed attempt was retained before retry). Mean/p50/p95 inference latency for successful latest keys: 14728.0 / 14146.7 / 21032.8 ms. Recorded prompt tokens: 180/180; completion tokens: 180/180. Monetary cost: N/A (local Ollama).

Output-cap audit: 113/180 API-successful responses ended at the configured maximum output tokens. By mode: baseline 30/90; rag 83/90. Capped text can omit findings or recommendations; the pilot accuracy estimates below are historical self-adjudications of incomplete responses and should not be used as evidence of a reliable review improvement.

| Mode | Successful runs | Mean prompt tokens | Mean completion tokens | Mean inference ms | p95 inference ms |
|---|---:|---:|---:|---:|---:|
| baseline | 90 | 282.1 | 267.2 | 13650.1 | 19592.2 |
| rag | 90 | 777.8 | 297.1 | 15805.9 | 21488.2 |

## Review quality

Self-adjudicated runs: 48/180. Automated lexical matching is not treated as ground truth. Unadjudicated findings are excluded from precision/recall/F1. Independent human review is still needed.

| Mode | Runs | TP | FP | FN | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline | 24 | 15 | 11 | 6 | 0.577 | 0.714 | 0.638 |
| rag | 24 | 19 | 10 | 2 | 0.655 | 0.905 | 0.760 |

| Category | Mode | Adjudicated runs | TP | FP | FN |
|---|---|---:|---:|---:|---:|
| cross_file | baseline | 6 | 0 | 3 | 6 |
| cross_file | rag | 6 | 4 | 3 | 2 |
| security | baseline | 6 | 6 | 3 | 0 |
| security | rag | 6 | 6 | 1 | 0 |
| api | baseline | 6 | 6 | 1 | 0 |
| api | rag | 6 | 6 | 1 | 0 |
| validation | baseline | 3 | 3 | 1 | 0 |
| validation | rag | 3 | 3 | 2 | 0 |
| harmless | baseline | 3 | 0 | 3 | 0 |
| harmless | rag | 3 | 0 | 3 | 0 |

| Group | Mode | Buggy detection | Harmless false alarms | Completely correct |
|---|---|---:|---:|---:|
| all | baseline | 15/21 | 3/3 | 10/24 |
| all | rag | 19/21 | 3/3 | 15/24 |
| context_required | baseline | 12/18 | 0/0 | 8/18 |
| context_required | rag | 16/18 | 0/0 | 14/18 |
| diff_solvable | baseline | 3/3 | 3/3 | 2/6 |
| diff_solvable | rag | 3/3 | 3/3 | 1/6 |

Paired scenario-level quality score (TP minus FP) RAG-minus-baseline: 0.208 across 8 fully adjudicated scenarios; 95% bootstrap interval [-0.125, 0.750]. RAG won 2, matched 4, and lost 2 scenarios. Repeated trials were averaged within each scenario before bootstrap.

| Paired metric | RAG minus baseline | Scenario-bootstrap 95% interval |
|---|---:|---:|
| precision | 0.078 | [-0.088, 0.323] |
| recall | 0.190 | [0.000, 0.500] |
| f1 | 0.122 | [-0.033, 0.372] |

Automatically checkable path-line citations: 9/10 valid; path mentions outside the fixture snapshot: 0/326. This checks references only, not whether the cited line supports a claim. Unsupported-claim and severity rates require manual adjudication and are N/A for unreviewed runs.

Average actionable findings per PR, missed critical issues, severity correctness, and generated Jest compilation/regression-detection rates: N/A in this bulk benchmark. The shared review prompt returns Markdown rather than issue-level structured records, and the bulk runner does not request Jest suggestions. The separate signed-webhook fixture verifies Jest persistence and contradiction fallback, but one fixture cannot estimate a rate.

## Limitations

The benchmark is synthetic and contract-oriented; all PR diffs change one short function, so large multi-file PRs are not represented. 38 cases contain behavior assertions, but the bulk runner does not execute repository code. Labels were hand-authored and reference-validated, not independently reviewed by another human. Review text can include unsupported claims even when retrieval is correct. The inspected v2 holdout cannot be called unbiased. Review quality is only adjudicated for a small subset; the 30-PR full-model run does not imply 30-PR accuracy measurement.

## Reproduce

```powershell
cd backend
npx tsx evaluation/generate.ts
npx tsx scripts/validate-benchmark.ts v3
npx tsx scripts/benchmark-rag.ts --dataset v3 --retrieval-only --split all --out evaluation/results/retrieval-v3-all.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v3 --split development --limit 30 --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/pilot-v3-temp02.jsonl
npx tsx scripts/report-rag.ts --dataset v3 --retrieval evaluation/results/retrieval-v3-all.jsonl --reviews evaluation/results/pilot-v3-temp02.jsonl --adjudications evaluation/results/adjudications-v3.json --out evaluation/results/report-v3.md
```
