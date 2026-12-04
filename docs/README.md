# Documentation

Start with [the project README](../README.md) for a one-page overview.

| Guide | Purpose |
|---|---|
| [Getting started](GETTING_STARTED.md) | Development database, configuration, Ollama, GitHub webhook, and evidence screenshots |
| [Architecture](ARCHITECTURE.md) | Services, request sequence, storage, and fallback paths |
| [Backend API](API.md) | Authentication, core routes, and response scope |
| [RAG implementation](RAG.md) | Indexing, retrieval, model context, controls, and local demonstration |
| [Evaluation](FINAL_EVALUATION.md) | Experiments, results, errors, and limits of the evidence |
| [Benchmark fixtures](../backend/evaluation/README.md) | Dataset construction, runner commands, and raw artifacts |
| [Testing](TESTING.md) | Fast checks, integration fixtures, and what each test proves |
| [Screenshot evidence](SHOWCASE_EVIDENCE.md) | Source links, exact snapshot counts, and metric definitions |
| [Operations and security](OPERATIONS.md) | Secrets, project isolation, logging, and deployment boundaries |
| [Architecture decisions](adr/README.md) | Decisions supported by measurements and implementation constraints |
| [Engineering case study](CASE_STUDY.md) | Problem, implementation, measured results, and remaining limits |
| [Branching strategy](BRANCHING_STRATEGY.md) | Repository workflow |

All screenshots in [assets/screenshots](assets/screenshots/) are captures of the running local UI populated from public GitHub records and actual local verification runs in an isolated database. Archived events retain their original timestamps and source URLs. The screenshots are a historical view, not evidence of a continuously running production deployment. Charts in [assets/charts](assets/charts/) are generated from saved raw artifacts with `python docs/scripts/generate-charts.py`.

## Application tour

| Screen | Real local capture |
|---|---|
| Dashboard | [Overview](assets/screenshots/dashboard.png) · [Repository table](assets/screenshots/dashboard-repositories.png) |
| Project management | [Platform](assets/screenshots/projects.png) · [Integration test repository](assets/screenshots/projects-integration-test.png) |
| Archived AI review | [Open](assets/screenshots/review.png) |
| Quality tickets | [Open](assets/screenshots/tickets.png) |
| Workflow logs | [List](assets/screenshots/workflow-logs.png) · [Run detail](assets/screenshots/workflow-detail.png) |
| Settings | [Open](assets/screenshots/settings.png) |
