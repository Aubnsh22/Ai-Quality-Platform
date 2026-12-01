# Evaluation baseline, before this benchmark

- Nine focused RAG tests pass; one mocked-GitHub signed-webhook fixture exercises real local MySQL and Ollama.
- The existing retrieval smoke test has three small hand-written cases. It measures keyword ranking only and has no held-out set or model accuracy labels.
- The webhook reviewer returns Markdown; Ollama/Groq generation settings are provider defaults. No temperature, seed, or output cap was recorded.
- A single refund A/B fixture found relevant policy and test context, but the model also produced incorrect recommendations. One run cannot estimate accuracy or uncertainty.
- Embeddings are cached per chunk and commit, but the current score mixes raw overlap and cosine weights and can favor irrelevant chunks. Indexing is capped at 80 sorted files, so deep dependencies may be absent.
- Ground truth, repeated trials, citations, model timing, token usage, and cost were not measured. The previous `evaluate-rag.ts` result must not be interpreted as review improvement.

The new benchmark separates fixture snapshots from labels, measures retrieval before reviews, records each model run, and leaves ambiguous review matches for manual adjudication.
