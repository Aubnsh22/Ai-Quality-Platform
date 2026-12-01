# ADR 0002 — Prefer semantic retrieval with fallback

**Context.** The original hybrid scorer did not consistently beat semantic ranking. V3 development Recall@3 was 84.6% hybrid and 96.2% semantic on 26 buggy synthetic cases. V4's six buggy cases tied at 66.7% in their first frozen run.

**Alternatives.** Keyword, original hybrid, RRF, and weighted variants were measured in the saved tuning artifacts.

**Decision.** Default to local `nomic-embed-text` semantic ranking; retain keyword retrieval for embedding outages and an explicit hybrid option for experiments.

**Trade-offs.** Semantic retrieval adds embedding latency and prompt context. Improved retrieval does not establish improved review accuracy. The V4 set was inspected after its first run, so post-fix V4 observations are exploratory. [Full evaluation](../FINAL_EVALUATION.md).
