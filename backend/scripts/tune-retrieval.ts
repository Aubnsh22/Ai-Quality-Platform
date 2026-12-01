import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import crypto from 'node:crypto';
import { chunkSource, rankChunks } from '../src/services/rag.service';

const root=join(__dirname,'..','evaluation');
const fixtures=JSON.parse(readFileSync(join(root,'fixtures','v3.json'),'utf8')).fixtures as any[];
const labels=new Map((JSON.parse(readFileSync(join(root,'labels','v3.json'),'utf8')).labels as any[]).map(x=>[x.id,x]));
const cache=JSON.parse(readFileSync(join(root,'results','embedding-cache-local.json'),'utf8')) as Record<string,number[]>;
const key=(text:string)=>crypto.createHash('sha256').update(`nomic-embed-text\0${text}`).digest('hex');
const options=['keyword','semantic','hybrid','rrf10','rrf60','semantic90','semantic75'] as const;
function stats(paths:string[],relevant:string[]){const at=(n:number)=>paths.slice(0,n);const r=(n:number)=>relevant.length?at(n).filter(p=>relevant.includes(p)).length/relevant.length:null;const first=paths.findIndex(p=>relevant.includes(p));const dcg=(xs:string[])=>xs.reduce((v,p,i)=>v+(relevant.includes(p)?1/Math.log2(i+2):0),0);const ideal=dcg(relevant.slice(0,10));return {recall1:r(1),recall3:r(3),recall5:r(5),mrr:first<0?0:1/(first+1),ndcg10:ideal?dcg(at(10))/ideal:null};}
function fused(keyword:string[],semantic:string[],strategy:string){const all=[...new Set([...semantic,...keyword])];const rank=(xs:string[],p:string)=>{const i=xs.indexOf(p);return i<0?xs.length+1:i+1};const k=strategy==='rrf60'?60:10;return all.sort((a,b)=>{const score=(p:string)=>strategy.startsWith('rrf')?1/(k+rank(keyword,p))+1/(k+rank(semantic,p)):(strategy==='semantic90'?.1:.25)/(rank(keyword,p))+(strategy==='semantic90'?.9:.75)/(rank(semantic,p));return score(b)-score(a)});}
const rows:any[]=[];
for(const fixture of fixtures.filter(x=>x.split==='development')){
  const label=labels.get(fixture.id);if(!label?.expectedFindings.length)continue;
  const chunks=Object.entries(fixture.snapshot).flatMap(([path,source])=>chunkSource(path,String(source)).map(c=>({...c,embedding:cache[key(c.content)]?JSON.stringify(cache[key(c.content)]):null})));
  const query=cache[key(fixture.diff)];if(!query)throw new Error(`Missing cached query vector for ${fixture.id}`);
  const ranked:any={};const timing:any={};
  for(const strategy of ['keyword','semantic','hybrid'] as const){const start=performance.now();ranked[strategy]=rankChunks(chunks,fixture.diff,fixture.changedFiles,query,6000,strategy).map(c=>c.path);timing[strategy]=performance.now()-start;}
  for(const strategy of options.slice(3)){const start=performance.now();ranked[strategy]=fused(ranked.keyword,ranked.semantic,strategy);timing[strategy]=timing.keyword+timing.semantic+performance.now()-start;}
  rows.push({id:fixture.id,category:fixture.category,strategies:Object.fromEntries(options.map(s=>[s,{...stats(ranked[s],label.supportingFiles),paths:ranked[s],latencyMs:timing[s],contextChars:ranked[s].slice(0,5).reduce((n:number,p:string)=>n+(fixture.snapshot[p]?.length||0),0)}]))});
}
const summary=Object.fromEntries(options.map(s=>{const mean=(k:string)=>rows.reduce((n,r)=>n+(r.strategies[s][k]||0),0)/rows.length;return [s,{recall1:mean('recall1'),recall3:mean('recall3'),recall5:mean('recall5'),mrr:mean('mrr'),ndcg10:mean('ndcg10'),latencyMs:mean('latencyMs'),contextChars:mean('contextChars')}]}));
let state=20261201;const random=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296};
const pairedBootstrap=(metric:string)=>{const differences=rows.map(r=>r.strategies.semantic[metric]-r.strategies.hybrid[metric]);const mean=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length;const draws=Array.from({length:2000},()=>mean(differences.map(()=>differences[Math.floor(random()*differences.length)]))).sort((a,b)=>a-b);return {difference:mean(differences),ci95:[draws[Math.floor(.025*draws.length)],draws[Math.floor(.975*draws.length)]]};};
const paired={semanticMinusHybridRecall3:pairedBootstrap('recall3'),semanticMinusHybridNdcg10:pairedBootstrap('ndcg10')};
const output={dataset:'v3',split:'development',n:rows.length,summary,paired,rows};
writeFileSync(join(root,'results','retrieval-tuning-v3.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({n:rows.length,summary,paired},null,2));
