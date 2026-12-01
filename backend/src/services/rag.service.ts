import { PrismaClient } from '@prisma/client';

type Chunk = { path: string; startLine: number; endLine: number; symbol: string | null; content: string; embedding: string | null };
const eligible = /\.(?:[cm]?[jt]sx?|py|go|rs|java|kt|cs|php|rb|vue|md|json|ya?ml|prisma)$/i;
const excluded = /(^|\/)(?:node_modules|vendor|dist|build|coverage|evaluation|\.git|\.next|tmp|temp|out|generated|\.cache|\.venv|__pycache__)(\/|$)|(?:^|\/)(?:\.env(?:\.[^/]*)?|.*\.(?:pem|key|p12|pfx|crt|cer|zip|tar|gz|png|jpg|jpeg|pdf|lock)|package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i;
const minified = /(?:^|\/)[^/]+\.min\.[cm]?js$/i;
const secret = /(?:-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|(?:api[_-]?key|password|secret|token)\s*[:=]\s*['"][^'"]{8,})/i;
const instructionInjection = /(?:ignore (?:all )?(?:previous|above) instructions|reveal (?:the )?system prompt|you are (?:now )?(?:chatgpt|an ai assistant))/i;
const terms = (s: string) => new Set((s.replace(/([a-z])([A-Z])/g,'$1 $2').match(/[A-Za-z_$][\w$]{2,}/g) || []).map(x => x.toLowerCase()).filter(x => !['const','function','return','string','import','export','from','this','true','false','src','docs','diff','git','index'].includes(x)));
const cosine = (a: number[], b: number[]) => a.length && a.length === b.length && a.every(Number.isFinite) && b.every(Number.isFinite) ? a.reduce((n,v,i) => n + v*b[i],0) / (Math.hypot(...a)*Math.hypot(...b) || 1) : 0;
const embeddingModel = () => process.env.RAG_EMBED_MODEL || 'nomic-embed-text';
function storedVector(value: string | null): number[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    // Existing nomic rows used a plain array; newly indexed rows include the
    // model name so a later model switch cannot compare incompatible spaces.
    const vector = Array.isArray(parsed) ? (embeddingModel() === 'nomic-embed-text' ? parsed : null) : parsed?.model === embeddingModel() ? parsed.vector : null;
    return Array.isArray(vector) && vector.length && vector.every(Number.isFinite) ? vector : null;
  } catch { return null; }
}
const maxFiles = Math.min(1000,Math.max(1,Number(process.env.RAG_MAX_FILES || 80)||80));

export function chunkSource(path: string, source: string): Omit<Chunk,'embedding'>[] {
  if (!eligible.test(path) || excluded.test(path) || minified.test(path) || source.length > 100_000 || secret.test(source) || instructionInjection.test(source)) return [];
  const lines = source.split('\n');
  // Very long lines are usually bundled code and can exceed MySQL TEXT limits
  // even though the complete blob is below the file-size cap.
  if (lines.some(line => line.length > 5000)) return [];
  const chunks: Omit<Chunk,'embedding'>[] = [];
  for (let start = 0; start < lines.length; start += 70) {
    const part = lines.slice(start, start + 90).join('\n');
    if (!part.trim()) continue;
    const symbol = part.match(/(?:function|class|interface|type|def|model|enum|export\s+const)\s+([A-Za-z_$][\w$]*)/)?.[1] || null;
    chunks.push({ path, startLine: start + 1, endLine: Math.min(lines.length,start + 90), symbol, content: part });
  }
  return chunks;
}

export function rankChunks(chunks: Chunk[], diff: string, changedPaths: string[], queryEmbedding: number[] | null, budget = 6000, strategy: 'hybrid'|'keyword'|'semantic' = 'hybrid') {
  const query = terms(diff.slice(0, 12000));
  const scored = chunks.map(c => {
    const overlap = [...terms(`${c.path} ${c.symbol || ''} ${c.content}`)].filter(t => query.has(t)).length;
    let semantic = 0;
    const stored = storedVector(c.embedding);
    semantic = queryEmbedding && stored ? cosine(queryEmbedding, stored) : 0;
    const exact = changedPaths.includes(c.path);
    const sibling = changedPaths.some(p => p.split('/').slice(0,-1).join('/') === c.path.split('/').slice(0,-1).join('/'));
    const lexical = overlap + (exact ? 5 : sibling && overlap ? 1 : 0) + (c.symbol && [...terms(c.symbol)].some(t => query.has(t)) ? 8 : 0);
    return { c, score: (strategy === 'semantic' ? 0 : lexical) + (strategy === 'keyword' ? 0 : Math.max(semantic,0)*12) };
  }).filter(x => x.score > 0).sort((a,b) => b.score-a.score);
  let used = 0;
  return scored.filter(({c}) => { const cost = Math.ceil(c.content.length/4); if (used + cost > budget) return false; used += cost; return true; }).slice(0,12).map(x => x.c);
}

export function conflictsWithExistingAssertions(script: string, context: string) {
  const assertions = (source: string) => [...source.matchAll(/expect\s*\(\s*([\w$.]+\([^()]*\))\s*\)\s*\.toBe\s*\(\s*([^()]+?)\s*\)/g)]
    .map(match => [match[1].replace(/\s+/g,''), match[2].replace(/\s+/g,'')] as const);
  const known = new Map(assertions(context));
  return assertions(script).some(([expression,expected]) => known.has(expression) && known.get(expression) !== expected);
}

async function github(url: string, token: string) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`GitHub RAG request returned ${response.status}`);
  return response.json();
}

export async function embedText(text: string): Promise<number[] | null> {
  try {
    const response = await fetch(`${(process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/,'')}/api/embed`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({model: process.env.RAG_EMBED_MODEL || 'nomic-embed-text', input: text.slice(0,6000)}), signal: AbortSignal.timeout(Number(process.env.RAG_EMBED_TIMEOUT_MS || 45000)) });
    if (!response.ok) return null;
    const vector = ((await response.json()) as {embeddings?: number[][]}).embeddings?.[0];
    return vector?.length && vector.every(Number.isFinite) ? vector : null;
  } catch { return null; }
}

export async function retrievePrContext(prisma: PrismaClient, projectId: number, repo: string, baseSha: string, diff: string, token: string) {
  if (process.env.RAG_ENABLED !== 'true') return { context: '', mode: 'disabled', count: 0 };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[0-9a-f]{40}$/i.test(baseSha) || !token) throw new Error('Invalid RAG repository authorization');
  const project = await prisma.project.findUnique({where:{id:projectId},select:{repository:true}});
  if (project?.repository !== repo) throw new Error('RAG project repository mismatch');
  const changedPaths = [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map(m => m[1]);
  const commit = await github(`https://api.github.com/repos/${repo}/git/commits/${baseSha}`,token) as {tree?:{sha?:string}};
  if (!commit.tree?.sha || !/^[0-9a-f]{40}$/i.test(commit.tree.sha)) throw new Error('GitHub base commit lacks a tree');
  const tree = await github(`https://api.github.com/repos/${repo}/git/trees/${commit.tree.sha}?recursive=1`,token) as { truncated?: boolean; tree?: {path:string;sha:string;type:string;size?:number}[] };
  if (tree.truncated) throw new Error('GitHub tree truncated');
  const files = (tree.tree || []).filter(f => f.type === 'blob' && eligible.test(f.path) && !excluded.test(f.path) && !minified.test(f.path) && (f.size || 0) < 100_000)
    .sort((a,b) => Number(changedPaths.includes(b.path))-Number(changedPaths.includes(a.path)) || a.path.localeCompare(b.path)).slice(0,maxFiles);
  if (!files.length) return { context:'', mode:'empty', count:0 };
  const existing = await prisma.ragChunk.findMany({where:{projectId,baseSha},select:{path:true}});
  const indexed = new Set(existing.map(c => c.path));
  let embeddingsAvailable = true;
  for (const file of files.filter(f => !indexed.has(f.path))) {
    const reusable = await prisma.ragChunk.findMany({where:{projectId,path:file.path,blobSha:file.sha}});
    if (reusable.length) {
      await prisma.ragChunk.createMany({data:reusable.map(c => ({projectId,baseSha,path:c.path,blobSha:c.blobSha,startLine:c.startLine,endLine:c.endLine,symbol:c.symbol,content:c.content,embedding:c.embedding})),skipDuplicates:true});
      continue;
    }
    const blob = await github(`https://api.github.com/repos/${repo}/git/blobs/${file.sha}`,token) as {content?:string;encoding?:string};
    if (blob.encoding !== 'base64' || !blob.content) continue;
    const source = Buffer.from(blob.content,'base64').toString('utf8');
    if (source.includes('\uFFFD') || source.includes('\0')) continue;
    const rows=[];
    for (const part of chunkSource(file.path,source)) {
      const vector = embeddingsAvailable ? await embedText(part.content) : null;
      if (!vector) embeddingsAvailable = false;
      rows.push({...part,projectId,baseSha,blobSha:file.sha,embedding:vector ? JSON.stringify({model:embeddingModel(),vector}):null});
    }
    if (rows.length) await prisma.ragChunk.createMany({data:rows,skipDuplicates:true});
  }
  const chunks = await prisma.ragChunk.findMany({where:{projectId,baseSha}});
  const queryVector = await embedText(diff.slice(0,6000));
  const requested = process.env.RAG_RETRIEVAL_STRATEGY;
  // A successful query embedding is not enough when an earlier indexing attempt
  // stored keyword-only rows. In that case semantic ranking would return no context.
  const hasIndexedVectors = chunks.some(c => storedVector(c.embedding)?.length === queryVector?.length);
  const strategy = queryVector && hasIndexedVectors ? (requested === 'hybrid' || requested === 'keyword' ? requested : 'semantic') : 'keyword';
  const rawBudget = Number(process.env.RAG_CONTEXT_TOKENS || 6000);
  const budget = Number.isFinite(rawBudget) ? Math.min(10000,Math.max(100,rawBudget)) : 6000;
  const selected = rankChunks(chunks,diff,changedPaths,queryVector,budget,strategy);
  return { context:selected.map(c => `File: ${c.path}:${c.startLine}-${c.endLine}${c.symbol ? ` Symbol: ${c.symbol}`:''}\n${c.content}`).join('\n\n'), mode:selected.length ? strategy : 'empty', count:selected.length };
}
