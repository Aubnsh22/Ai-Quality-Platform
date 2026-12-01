import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', 'evaluation');
const resultRoot = join(root, 'results');
const retrieval = readFileSync(join(resultRoot, 'retrieval-v4-untouched.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse).filter(x => x.kind === 'retrieval');
const afterPath=join(resultRoot,'retrieval-v4-after-prisma-exploratory.jsonl');
const after=existsSync(afterPath)?readFileSync(afterPath,'utf8').trim().split(/\r?\n/).map(JSON.parse).filter(x=>x.kind==='retrieval'):[];
const allRuns = readFileSync(join(resultRoot, 'reviews-v4-four-configs.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse).filter(x => x.kind === 'review');
const runs = [...new Map(allRuns.map(x => [`${x.id}:${x.trial}:${x.mode}`, x])).values()] as any[];
const extendedPath=join(resultRoot,'reviews-v4-baseline-semantic-800.jsonl');
const extended=existsSync(extendedPath)?[...new Map(readFileSync(extendedPath,'utf8').trim().split(/\r?\n/).map(JSON.parse).filter(x=>x.kind==='review').map(x=>[`${x.id}:${x.trial}:${x.mode}`,x])).values()] as any[]:[];
const labels = JSON.parse(readFileSync(join(root, 'labels', 'v4.json'), 'utf8')).labels as any[];
const fixtures = JSON.parse(readFileSync(join(root, 'fixtures', 'v4.json'), 'utf8')).fixtures as any[];
const fixtureById = new Map(fixtures.map(x=>[x.id,x]));
const positives = retrieval.filter(x => labels.find(y => y.id === x.id)?.expectedFindings.length);
const afterPositives=after.filter(x=>labels.find(y=>y.id===x.id)?.expectedFindings.length);
const strategies = ['keyword', 'semantic', 'hybrid'] as const;
const modes = ['baseline', ...strategies];
const mean = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const percentile = (xs: number[], p: number) => xs.length ? [...xs].sort((a,b) => a-b)[Math.max(0, Math.ceil(p*xs.length)-1)] : null;
const fmt = (x: number | null, digits = 3) => x === null ? 'N/A' : x.toFixed(digits);
const values = (strategy: typeof strategies[number], metric: string) => positives.map(x => x.strategies[strategy][metric]).filter((x: number | null) => x !== null);
const delta = positives.map(x => x.strategies.semantic.recall3 - x.strategies.hybrid.recall3);
let state = 20261201;
const random = () => { state = (1664525 * state + 1013904223) >>> 0; return state / 4294967296; };
const draws = Array.from({length: 2000}, () => mean(delta.map(() => delta[Math.floor(random()*delta.length)]))!);
const bars=strategies.map((s,i)=>{const v=mean(values(s,'recall3'))||0;return `<text x="18" y="${55+i*58}" font-size="15">${s}</text><rect x="112" y="${36+i*58}" width="${Math.round(v*400)}" height="27" fill="${['#64748b','#2563eb','#0d9488'][i]}"/><text x="${120+Math.round(v*400)}" y="${56+i*58}" font-size="14">${v.toFixed(3)}</text>`;}).join('');
writeFileSync(join(resultRoot,'report-v4-retrieval.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="620" height="230" role="img" aria-label="V4 retrieval recall at three"><rect width="100%" height="100%" fill="white"/><text x="18" y="22" font-size="17" font-weight="bold">V4 Recall@3, six buggy synthetic PRs</text>${bars}</svg>`);
let pathMentions=0,invalidPaths=0,lineCitations=0,validLineCitations=0;
for(const run of runs.filter(x=>!x.error)){
  const snapshot=fixtureById.get(run.id)?.snapshot||{};
  for(const match of run.review.matchAll(/\b(?:src|tests|docs|prisma)\/[A-Za-z0-9._/-]+\.[A-Za-z]+/g)){
    pathMentions++;if(!snapshot[match[0]])invalidPaths++;
  }
  for(const match of run.review.matchAll(/\b((?:src|tests|docs|prisma)\/[A-Za-z0-9._/-]+\.[A-Za-z]+):(\d+)(?:-(\d+))?/g)){
    lineCitations++;
    const count=snapshot[match[1]]?.split('\n').length||0;
    if(Number(match[2])>=1&&Number(match[3]||match[2])<=count)validLineCitations++;
  }
}
let extendedPathMentions=0,extendedInvalidPaths=0,extendedLineCitations=0,extendedValidLineCitations=0;
for(const run of extended.filter(x=>!x.error)){
  const snapshot=fixtureById.get(run.id)?.snapshot||{};
  for(const match of run.review.matchAll(/\b(?:src|tests|docs|prisma)\/[A-Za-z0-9._/-]+\.[A-Za-z]+/g)){
    extendedPathMentions++;if(!snapshot[match[0]])extendedInvalidPaths++;
  }
  for(const match of run.review.matchAll(/\b((?:src|tests|docs|prisma)\/[A-Za-z0-9._/-]+\.[A-Za-z]+):(\d+)(?:-(\d+))?/g)){
    extendedLineCitations++;
    const count=snapshot[match[1]]?.split('\n').length||0;
    if(Number(match[2])>=1&&Number(match[3]||match[2])<=count)extendedValidLineCitations++;
  }
}
const extendedIds=[...new Set(extended.map(x=>x.id))].filter(id=>[1,2,3].every(trial=>['baseline','semantic'].every(mode=>extended.some(x=>x.id===id&&x.trial===trial&&x.mode===mode&&!x.error))));
const latencyDeltas=extendedIds.map(id=>mean([1,2,3].map(trial=>extended.find(x=>x.id===id&&x.trial===trial&&x.mode==='semantic').latencyMs-extended.find(x=>x.id===id&&x.trial===trial&&x.mode==='baseline').latencyMs))!);
let bootstrapState=20261202;const bootstrapRandom=()=>{bootstrapState=(1664525*bootstrapState+1013904223)>>>0;return bootstrapState/4294967296};
const latencyDraws=latencyDeltas.length>1?Array.from({length:2000},()=>mean(latencyDeltas.map(()=>latencyDeltas[Math.floor(bootstrapRandom()*latencyDeltas.length)]))!):[];
const lines = [
  '# V4 retrieval and four-configuration review experiment', '',
  '## Method and dataset', '',
  'Eight newly authored synthetic PRs (six buggy, two harmless; two multi-file diffs) were frozen after V3 development tuning. The production chunker and ranker, local `nomic-embed-text` embeddings, and one `qwen2.5-coder:7b` model were used. Three trials per PR/configuration were requested at temperature 0.2, with common seeds and alternating configuration order. The same system instructions, output budget and diff were used for each configuration. The review runner does not use GitHub or MySQL. The separate signed-webhook fixture tests those integrations.',
  'This set was inspected after its first retrieval run; any later tuning or rerun on V4 is exploratory, not a fresh holdout. The hand-authored V4 labels were checked against diff locations but have no executable behavior test or independent human verification. The `.prisma` indexing defect was found by this run; the first V4 measurement below retains that failure.', '',
  '## Retrieval quality (first frozen run)', '',
  '| Strategy | Buggy PRs | Recall@3 | Recall@5 | Recall@10 | Precision@5 | MRR | nDCG@10 | Mean rank ms |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...strategies.map(s => `| ${s} | ${positives.length} | ${fmt(mean(values(s,'recall3')))} | ${fmt(mean(values(s,'recall5')))} | ${fmt(mean(values(s,'recall10')))} | ${fmt(mean(values(s,'precision5')))} | ${fmt(mean(values(s,'mrr')))} | ${fmt(mean(values(s,'ndcg10')))} | ${fmt(mean(values(s,'latencyMs')),2)} |`),
  '', '![V4 retrieval Recall@3](report-v4-retrieval.svg)',
  '', '### By category', '', '| Category | Buggy PRs | Keyword R@3 | Semantic R@3 | Hybrid R@3 |', '|---|---:|---:|---:|---:|',
  ...[...new Set(positives.map(x=>x.category))].map(category=>{const rows=positives.filter(x=>x.category===category);return `| ${category} | ${rows.length} | ${fmt(mean(rows.map(x=>x.strategies.keyword.recall3)))} | ${fmt(mean(rows.map(x=>x.strategies.semantic.recall3)))} | ${fmt(mean(rows.map(x=>x.strategies.hybrid.recall3)))} |`;}),
  '', `Semantic minus original hybrid Recall@3: ${fmt(mean(delta))}; paired scenario-bootstrap 95% interval [${fmt(percentile(draws,.025))}, ${fmt(percentile(draws,.975))}] across only ${delta.length} buggy scenarios. This is an unstable synthetic-set estimate, not evidence of review-quality gain.`,
  '', '### Per-scenario failures', '',
  '| Scenario | Category | Labeled support files | Semantic top five | Semantic R@3 | Hybrid R@3 |',
  '|---|---|---|---|---:|---:|',
  ...positives.map(x => { const l=labels.find(y=>y.id===x.id); return `| ${x.id} | ${x.category} | ${l.supportingFiles.join(', ')} | ${x.strategies.semantic.paths.slice(0,5).join(', ')} | ${fmt(x.strategies.semantic.recall3)} | ${fmt(x.strategies.hybrid.recall3)} |`; }),
  '', 'H-004 has a labeled Prisma schema dependency absent from the first retrieval: the indexer excluded `.prisma` files. That is an indexing failure. The indexer now accepts `.prisma`, but V4 cannot be treated as untouched for an after-fix score.',
  ...(afterPositives.length ? ['', `Exploratory post-fix rerun: semantic Recall@3 ${fmt(mean(afterPositives.map(x=>x.strategies.semantic.recall3)))} and Recall@5 ${fmt(mean(afterPositives.map(x=>x.strategies.semantic.recall5)))} across ${afterPositives.length} buggy cases. H-004 now retrieves \`prisma/schema.prisma\` at rank ${after.find(x=>x.id==='H-004')?.strategies.semantic.paths.indexOf('prisma/schema.prisma')+1}. Recall@3 did not improve because another relevant file moved beyond the first three. This is a failure analysis, not an independent holdout result.`] : []),
  '', '### Retrieval resource use', '',
  `Mean in-memory chunking ${fmt(mean(retrieval.map(x=>x.indexingMs)),1)} ms; mean local embedding time ${fmt(mean(retrieval.map(x=>x.embeddingMs)),1)} ms; mean rank latency is in the strategy table. Embedding calls: ${retrieval.reduce((n,x)=>n+x.embeddingCalls,0)}; cache hits: ${retrieval.reduce((n,x)=>n+x.cacheHits,0)}. Mean selected hybrid context size: ${fmt(mean(retrieval.map(x=>x.estimatedContextTokens)),1)} estimated tokens. These do not include GitHub transfer or MySQL writes.`,
  '', '## Full-model execution and cost', '',
  `Raw file contains ${allRuns.length} review attempts and ${runs.length} distinct PR/trial/configuration keys. ${runs.filter(x=>!x.error).length}/${runs.length} latest attempts succeeded. Expected keys: 8 x 3 x 4 = 96.`,
  '| Mode | Successful/attempted keys | Mean prompt tokens | Mean completion tokens | Mean inference ms | p50 ms | p95 ms | p99 ms |',
  '|---|---:|---:|---:|---:|---:|---:|---:|',
  ...modes.map(mode => {const rows=runs.filter(x=>x.mode===mode);const ok=rows.filter(x=>!x.error);const lat=ok.map(x=>x.latencyMs);return `| ${mode} | ${ok.length}/${rows.length} | ${fmt(mean(ok.map(x=>x.promptTokens).filter((x:number|null)=>x!==null)),1)} | ${fmt(mean(ok.map(x=>x.completionTokens).filter((x:number|null)=>x!==null)),1)} | ${fmt(mean(lat),1)} | ${fmt(percentile(lat,.5),1)} | ${fmt(lat.length>=20?percentile(lat,.95):null,1)} | ${fmt(lat.length>=100?percentile(lat,.99):null,1)} |`; }),
  '', 'These are Ollama inference measurements. Indexing, embedding, GitHub, MySQL, and webhook processing are excluded from the inference latency table. p95 is omitted below 20 samples per mode; p99 is omitted below 100. Monetary inference cost is N/A for local Ollama. Prompt and completion tokens are provider-reported when present.',
  '', '### Output-cap validity', '',
  '| Mode | Natural stop | Output-cap stop (`length`) | Other/error |', '|---|---:|---:|---:|',
  ...modes.map(mode=>{const rows=runs.filter(x=>x.mode===mode);return `| ${mode} | ${rows.filter(x=>x.doneReason==='stop').length} | ${rows.filter(x=>x.doneReason==='length').length} | ${rows.filter(x=>x.error||!['stop','length'].includes(x.doneReason)).length} |`;}),
  '', 'Most 300-token outputs are truncated, especially context modes. Their text is retained for audit, but it is not a fair complete-review accuracy experiment. An 800-token baseline-versus-semantic rerun was performed after this defect was found; it is exploratory because V4 had already been inspected.',
  ...(extended.length?['', `### Exploratory 800-token paired rerun (${extended.length}/48 keys recorded)`, '', '| Mode | Runs | Natural stop | Capped | Mean prompt tokens | Mean completion tokens | Mean inference ms | Inference p95 ms |','|---|---:|---:|---:|---:|---:|---:|---:|',...['baseline','semantic'].map(mode=>{const rows=extended.filter(x=>x.mode===mode);return `| ${mode} | ${rows.length} | ${rows.filter(x=>x.doneReason==='stop').length} | ${rows.filter(x=>x.doneReason==='length').length} | ${fmt(mean(rows.map(x=>x.promptTokens).filter((x:number|null)=>x!==null)),1)} | ${fmt(mean(rows.map(x=>x.completionTokens).filter((x:number|null)=>x!==null)),1)} | ${fmt(mean(rows.map(x=>x.latencyMs)),1)} | ${fmt(rows.length>=20?percentile(rows.map(x=>x.latencyMs),.95):null,1)} |`;})]:[]),
  ...(latencyDeltas.length?['',`Paired semantic-minus-baseline inference latency: ${fmt(mean(latencyDeltas),1)} ms across ${latencyDeltas.length} scenarios with three matched trials each; scenario-bootstrap 95% interval ${latencyDraws.length?`[${fmt(percentile(latencyDraws,.025),1)}, ${fmt(percentile(latencyDraws,.975),1)}]`:'N/A'}. This excludes retrieval and indexing.`]:[]),
  '', '## Review quality', '',
  'Precision, recall, F1, false-alarm rate, severity accuracy, evidence support, and wins/ties/losses: **N/A**. The V4 outputs have not been semantically adjudicated by an independent reviewer. In the 300-token run, most outputs are additionally truncated. A blinded review packet and answer key are generated alongside this report. A path existing in a fixture does not prove that the associated claim is correct.',
  '', `Deterministic reference checks on 300-token calls: ${pathMentions-invalidPaths}/${pathMentions} path mentions exist in fixture snapshots; ${validLineCitations}/${lineCitations} explicit path-line citations are within file bounds. On the 800-token paired calls: ${extendedPathMentions-extendedInvalidPaths}/${extendedPathMentions} existing paths and ${extendedValidLineCitations}/${extendedLineCitations} bounded path-line citations. These counts do not establish that a cited line supports a finding.`,
  '', '### Qualitative 300-token trial-one examples (not aggregate scoring)', '',
  '- H-001: the semantic review used `docs/security.md` and an organization-1 versus organization-2 example to state the concrete authorization failure. The diff-only review described the removed check as a possible risk, without proving the policy contradiction.',
  '- H-002: the semantic review identified the `nextCursor` API contradiction; it also incorrectly labeled `tests/pagination.test.ts` as a changed file. The baseline called the rename a simple refactor and only raised conditional regression risk.',
  '- H-003: the semantic review first praised the new read/write sequence as atomic, then identified a race in its Findings. This internal contradiction is a reasoning failure despite retrieving the inventory contract.',
  '- H-004: the first semantic review warned that duplicate delivery IDs would create duplicate rows. The indexed snapshot omitted `prisma/schema.prisma`, whose unique constraint means a retry would instead fail. This is both an indexing failure and an incorrect mechanism claim.',
  '- H-005: the semantic review claimed the change aligned with `docs/upload.md` even though the document requires errors to reach the route. It also offered a speculative security audit without evidence. No review-quality win is claimed for this case.',
  '- H-007: the semantic and original hybrid trial-one reviews treated `amount * 100` versus `100 * amount` as a behavioral contradiction on a harmless PR. The diff-only review recognized the two calculations as equivalent, although it still offered subjective style criticism. This is a concrete false-positive failure of RAG.',
  '', 'The 800-token paired rerun can yield different wording even with the same seed and temperature; output-budget changes are a separate experiment. For H-007 trial one at 800 tokens, both baseline and semantic reviews incorrectly called the commutative multiplication change a bug. Do not generalize the 300-token single-pair contrast to a stable mode effect.',
  '', '## Reproduce', '', '```powershell', 'cd backend', 'npx tsx evaluation/generate-v4.ts', 'npx tsx scripts/benchmark-rag.ts --dataset v4 --retrieval-only --split untouched_v4 --out evaluation/results/retrieval-v4-untouched.jsonl', 'npx tsx scripts/benchmark-rag.ts --dataset v4 --split untouched_v4 --configs baseline,keyword,semantic,hybrid --trials 3 --temperature 0.2 --max-output 300 --out evaluation/results/reviews-v4-four-configs.jsonl', 'npx tsx scripts/report-v4.ts', '```',
  '', 'Do not overwrite the saved first retrieval run if studying the post-fix indexer. Use a new output path and label the result exploratory.'
];
writeFileSync(join(resultRoot, 'report-v4.md'), lines.join('\n')+'\n');
const csv = ['id,category,trial,mode,model,temperature,seed,prompt_tokens,completion_tokens,inference_ms,error', ...runs.map(x => [x.id,x.category,x.trial,x.mode,x.model,x.temperature,x.seed,x.promptTokens??'',x.completionTokens??'',Math.round(x.latencyMs),JSON.stringify(x.error||'')].join(','))];
writeFileSync(join(resultRoot,'reviews-v4-summary.csv'),csv.join('\n')+'\n');
// Keep the key separate from the shuffled packet so a reviewer can score blind.
const packet = runs.map(x => ({code:`V4-${x.id}-${x.trial}-${x.mode}`,scenarioId:x.id,review:x.review||'',error:x.error||null}));
for(let i=packet.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[packet[i],packet[j]]=[packet[j],packet[i]];}
writeFileSync(join(resultRoot,'v4-blinded-review-packet.json'),JSON.stringify(packet.map((x,i)=>({item:i+1,scenarioId:x.scenarioId,review:x.review,error:x.error})),null,2)+'\n');
writeFileSync(join(resultRoot,'v4-blinded-answer-key.json'),JSON.stringify(packet.map((x,i)=>({item:i+1,code:x.code})),null,2)+'\n');
if(extended.length){
  const extendedCsv=['id,category,trial,mode,model,temperature,seed,max_output,done_reason,prompt_tokens,completion_tokens,inference_ms,error',...extended.map(x=>[x.id,x.category,x.trial,x.mode,x.model,x.temperature,x.seed,x.maxOutput,x.doneReason,x.promptTokens??'',x.completionTokens??'',Math.round(x.latencyMs),JSON.stringify(x.error||'')].join(','))];
  writeFileSync(join(resultRoot,'reviews-v4-baseline-semantic-800.csv'),extendedCsv.join('\n')+'\n');
  const hidden=extended.map(x=>({code:`${x.id}:${x.trial}:${x.mode}`,scenarioId:x.id,review:x.review||'',error:x.error||null}));
  for(let i=hidden.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[hidden[i],hidden[j]]=[hidden[j],hidden[i]];}
  writeFileSync(join(resultRoot,'v4-800-blinded-review-packet.json'),JSON.stringify(hidden.map((x,i)=>({item:i+1,scenarioId:x.scenarioId,review:x.review,error:x.error})),null,2)+'\n');
  writeFileSync(join(resultRoot,'v4-800-blinded-answer-key.json'),JSON.stringify(hidden.map((x,i)=>({item:i+1,code:x.code})),null,2)+'\n');
  writeFileSync(join(resultRoot,'v4-800-adjudication-template.csv'),['item,scenario_id,tp,fp,fn,duplicates,unsupported_claims,invalid_recommendations,invalid_citations,needs_human_review,notes',...hidden.map((x,i)=>`${i+1},${x.scenarioId},,,,,,,,,`)].join('\n')+'\n');
}
console.log(`Wrote V4 report, CSV and blinded packet for ${runs.length} review keys.`);
