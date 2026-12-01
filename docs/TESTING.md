# Testing and evidence

Run the fast checks from the repository root:

```powershell
cd backend
npm run build
npm run test:rag
npm run benchmark:validate
npx tsx scripts/validate-v4.ts
cd ../frontend
npm run lint
npm run build
```

`test:rag` covers the chunker, retrieval, isolation, fallback, and review prompt guards. The benchmark validators check fixture structure; they do not prove an AI finding correct. `backend/scripts/integration-rag.ts` exercises a signed webhook against local MySQL/Ollama with mocked GitHub API calls. That is a local integration test, **not live GitHub delivery**. Read its setup and outputs before interpreting it as an end-to-end production test.

The saved LLM runs are under [backend/evaluation/results](../backend/evaluation/results/). The [evaluation guide](../backend/evaluation/README.md) defines commands and labels. Full-model runs are opt-in because they take time and local compute. Reports preserve capped responses and negative cases. [V4 report](../backend/evaluation/results/report-v4.md) explains why independently adjudicated review accuracy is currently unavailable.

The real UI screenshot procedure is in [Getting started](GETTING_STARTED.md). Chart rendering requires only Python 3 standard library: `python docs/scripts/generate-charts.py`.
