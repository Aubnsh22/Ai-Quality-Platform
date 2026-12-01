# ADR 0003 — Index the pull request base commit

**Context.** A reviewer needs the repository contract against which a proposed change is judged. Indexing the PR head can hide a regression or expose future code that was not available at the time of change.

**Decision.** Use the authorized project's repository at the PR base SHA. Cache by project/base SHA and invalidate changed blobs. Keep the diff separate from retrieved supporting context.

**Trade-offs.** GitHub API access and base-tree traversal add latency. A stale or inaccessible base leads to bounded fallback, not an invented reference. The saved benchmark fixtures reproduce base snapshots; they are synthetic rather than live public PRs.
