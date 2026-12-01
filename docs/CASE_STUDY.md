# Engineering case study

## The review problem

The platform receives signed GitHub events and turns pull requests and failed workflows into reviews, test suggestions, tickets, and dashboard data. Its original reviewer saw the patch but had no reliable way to inspect a caller, database constraint, test, or policy elsewhere in the repository. That made cross-file changes particularly hard to assess.

## The implementation

The repository-aware path starts from the pull request's base commit. It filters eligible files, stores chunks with paths and line ranges in project-scoped MySQL rows, and creates embeddings through local Ollama. At review time, semantic retrieval selects related code within a context budget. The existing Groq or Ollama reviewer receives that context alongside the same diff and review instructions used by the baseline. Keyword retrieval and diff-only review remain available when repository context cannot be prepared.

The integration was exercised through a signed webhook using a dedicated MySQL database and local Ollama. GitHub API calls were mocked in that test; the result does not establish live GitHub delivery. The same application flow still produces Jest suggestions, GitHub comments, persisted reviews, and quality workflow records.

## What the experiments found

On 26 labeled buggy synthetic development cases, semantic retrieval reached 96.2% Recall@3, compared with 84.6% for the original hybrid ranker. Reciprocal rank fusion and weighted mixtures did not improve the development trade-off, so semantic ranking became the default. The first V4 run found a real indexer omission: Prisma schema files were excluded. That extension was added, and the post-fix V4 result is labeled exploratory because the set had already been inspected.

Retrieval quality is only one part of review quality. Some model responses made unsupported claims despite receiving relevant files. The first review experiment also capped many responses at 300 output tokens. A later paired run raised the common cap to 800 and all 48 responses ended naturally, but its findings still await independent adjudication. There is no validated claim that repository context improves final review accuracy.

## Current limits

The benchmark contains 58 synthetic PRs and no verified real-world subset. MySQL keeps infrastructure simple for a bounded project index, but large-repository indexing and concurrent reviews need load measurements. File filtering and prompt boundaries reduce obvious leakage and injection paths; they do not replace a security review. Generated Jest suggestions need executable checks before they can be treated as regression tests.

See the [RAG implementation](RAG.md), [evaluation report](FINAL_EVALUATION.md), and [raw benchmark records](../backend/evaluation/results/) for the method and evidence behind these conclusions.
