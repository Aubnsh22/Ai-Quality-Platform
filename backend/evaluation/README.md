# Synthetic PR benchmark

`seed.ts` is the hand-authored source for 50 V3 synthetic PRs. `generate.ts` writes immutable base snapshots and unified diffs to `fixtures/v3.json`, and expected outcomes to `labels/v3.json`. `generate-v4.ts` separately defines eight fresh synthetic PRs, including two multi-file diffs. The bulk runner loads only fixture snapshots for indexing and prompting; labels are read later by validation and reporting. No real repository content or paid API is used.

Categories: cross-file business logic (10), security (7), API compatibility (6), database consistency (6), concurrency (6), validation (6), harmless controls (9). Every fixture has a changed source file, contract module, relevant test file, README, and 11 distractor modules. Thirty-eight have executable behavior assertions; 29 changed versions fail their assertion and nine harmless changes retain it. The remaining cases have executable contract-presence tests but need stronger behavioral ground truth. These fixtures are deliberately compact and do not represent the complexity of a real repository.

Each PR currently changes one file, and many cases use a short function template. Cross-file dependencies appear in the base snapshot rather than as multiple changed files. This limits generalization to large, multi-file PRs and should be addressed in a future dataset version before production claims.

The first 42 V3 cases are exploratory. The eight `final_holdout` cases were added after inspecting V2 retrieval results; do not tune on their results and continue to call V2 holdout exploratory. V4 was authored only after V3 development tuning, then inspected after its first retrieval evaluation. The first V4 run is preserved; later V4 runs are exploratory. None of the 58 cases are independently sourced real-world PRs. `validate-benchmark.ts` checks V3 file/line references and executes only locally authored fixture tests in a restricted VM; the production indexer never executes repository content. V4 labels were hand-checked against their diffs but do not have executable behavioral verification.

## Commands

From `backend`, with local Ollama running and `nomic-embed-text` installed:

```powershell
npx tsx evaluation/generate.ts
npx tsx scripts/validate-benchmark.ts v3
npx tsx scripts/benchmark-rag.ts --dataset v3 --retrieval-only --split all --out evaluation/results/retrieval-v3-all.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v3 --split development --limit 30 --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/pilot-v3-temp02.jsonl
npx tsx scripts/report-rag.ts --dataset v3 --retrieval evaluation/results/retrieval-v3-all.jsonl --reviews evaluation/results/pilot-v3-temp02.jsonl --adjudications evaluation/results/adjudications-v3.json --out evaluation/results/report-v3.md
npx tsx scripts/tune-retrieval.ts
npx tsx evaluation/generate-v4.ts
npx tsx scripts/validate-v4.ts
npx tsx scripts/benchmark-rag.ts --dataset v4 --retrieval-only --split untouched_v4 --out evaluation/results/retrieval-v4-untouched.jsonl
npx tsx scripts/benchmark-rag.ts --dataset v4 --split untouched_v4 --configs baseline,keyword,semantic,hybrid --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/reviews-v4-four-configs.jsonl
npx tsx scripts/report-v4.ts
```

`--retrieval-only` avoids chat inference. `--no-embeddings` tests keyword fallback. `--split`, `--category`, `--limit`, `--trials`, `--model`, `--temperature`, `--max-output`, `--mode`, `--configs`, and `--out` select experiments. Each completed review is appended to JSONL with its model parameters, seed, timing, and provider token counts. A repeated command skips successful reviews by scenario/trial/mode; failed calls remain eligible for retry. `embedding-cache-local.json` is local and ignored by Git. `report-v4.ts` produces a mode-blinded review packet with a separate answer key. The packet has not been independently adjudicated.

The report script writes Markdown, an SVG retrieval chart, review-run CSV, and `*-raw-findings.json`. The latter extracts Markdown Findings and Recommendations sections into records with unknown issue type, severity, and line left `null`; it is an adjudication aid, not an automatically scored issue list.

## Scoring rules

Retrieval metrics use labeled supporting files, excluding harmless controls from recall denominators. Recall@K is relevant files in the first K results divided by relevant files in the label. Precision@K is relevant files divided by returned files in the first K. MRR is the inverse rank of the first relevant file. nDCG discounts relevant files appearing lower in the ranking. No ground-truth label is included in an embedding input or review prompt.

Review precision, recall, and F1 use adjudicated issue counts only: TP is a specific correct mechanism with evidence, FP is an unsupported actionable finding, and FN is a labeled issue omitted by the review. A generic conditional warning is not a TP. Harmless PRs have zero expected issues, so any actionable false alarm is an FP. The current `adjudications-v3.json` contains self-adjudication of eight pilot scenarios; independent human review is still required. Two cases (`PR-021` and `PR-025`) have label uncertainty and are not included in those accuracy counts. Reviewer comments in `report-v3-adjudication-queue.md` preserve the source text for audit.

For any new adjudication, count a concrete issue only once. Repeated wording of the same mechanism is a duplicate, not a second TP; record it separately. A finding with the right topic but the wrong causal mechanism is an FP and leaves the expected issue as an FN. A recommendation to alter an established passing assertion or policy merely to accept the changed behavior is invalid even if the review also identifies the contradiction. Check cited paths against the snapshot, changed-file claims against the diff, and line numbers against file bounds. Path validity alone does not establish evidence support. Score severity only where labels contain a verified severity; V4's generic `REVIEW` labels do not support severity accuracy. Mark unclear semantics as `needs_human_review` rather than forcing TP or FP. The packet hides configuration names, but a reviewer may still infer the mode from context references; independent human assessment is not claimed.

The first V3 and V4 bulk review runs used a 300-token output budget. A later audit found 113/180 V3 and 82/96 V4 API-successful outputs stopped at that cap. Their review-quality estimates are historical and should not be presented as complete-review accuracy. The 800-token V4 baseline/semantic rerun completed 48/48 calls with `doneReason=stop`, but was run after V4 inspection. The `v4-800-blinded-review-packet.json` and `v4-800-adjudication-template.csv` can be given to a human scorer without the separate `v4-800-blinded-answer-key.json`. No human scoring has occurred; inspect `doneReason` before scoring any future result.

Bootstrap intervals sample scenarios, then average their repeated trials within each scenario. This avoids treating three runs of one PR as three independent PRs. The pilot is too small for a claim of statistically significant review improvement. The temperature-zero exploratory run is retained but repeated outputs are not independent evidence.

Never place private repository snapshots or credentials in these fixture/result directories. The default runner is synthetic-only.
