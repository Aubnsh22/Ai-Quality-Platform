# ADR 0004 — Separate retrieval and review evaluation

**Context.** Finding a relevant policy file and correctly diagnosing a bug are different tasks. A good retrieval score can coexist with unsupported findings or contradictory test suggestions.

**Decision.** Report Recall@K, MRR, and nDCG on labeled support files separately from review quality. Preserve raw model outputs, stopped/capped responses, and blinded adjudication packets. Do not promote self-scored F1 to a validated accuracy claim.

**Evidence and trade-offs.** V4 retrieval retrieved relevant files yet some reviews made false claims, including a harmless commutative arithmetic change. The corrected 800-token run ended naturally on 48/48 calls but remains unadjudicated. Independent semantic review is still required before an accuracy conclusion.
