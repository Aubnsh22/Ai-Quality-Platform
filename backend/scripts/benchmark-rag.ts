import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import crypto from 'node:crypto';
import { chunkSource, embedText, rankChunks } from '../src/services/rag.service';
import { REVIEW_SYSTEM_PROMPT, buildReviewPrompt } from '../src/services/review-prompt';

type Fixture={id:string;category:string;split:string;diff:string;changedFiles:string[];snapshot:Record<string,string>};
type Label={id:string;category:string;split:string;supportingFiles:string[];supportingSymbols:string[];expectedFindings:any[];requiresContext:boolean};
const args=process.argv.slice(2);
const arg=(name:string, fallback:string)=>{const n=args.indexOf(`--${name}`);return n<0?fallback:args[n+1]};
const has=(name:string)=>args.includes(`--${name}`);
const root=join(__dirname,'..','evaluation');
const dataset=arg('dataset','v3');
const fixtures=(JSON.parse(readFileSync(join(root,'fixtures',`${dataset}.json`),'utf8')).fixtures as Fixture[]);
const labels=(JSON.parse(readFileSync(join(root,'labels',`${dataset}.json`),'utf8')).labels as Label[]);
const labelMap=new Map(labels.map(l=>[l.id,l]));
const split=arg('split','development');
const category=arg('category','all');
const limit=Number(arg('limit','42'));
const trials=Number(arg('trials','3'));
const mode=arg('mode','all');
const configs=arg('configs','baseline,rag').split(',').filter(Boolean);
const model=arg('model','qwen2.5-coder:7b');
const maxOutput=Number(arg('max-output','400'));
const temperature=Number(arg('temperature','0'));
const output=arg('out',join(root,'results',`${dataset}-${split}-${model.replace(/[^\w.-]/g,'_')}.jsonl`));
const selected=fixtures.filter(f=>(split==='all'||f.split===split)&&(category==='all'||f.category===category));
// Round-robin categories gives a diverse partial run when --limit is used.
const categories=[...new Set(selected.map(f=>f.category))];
const ordered:Fixture[]=[];
for(let i=0;ordered.length<selected.length;i++) for(const c of categories){const f=selected.filter(x=>x.category===c)[i];if(f) ordered.push(f);}
const cases=ordered.slice(0,limit);
mkdirSync(join(root,'results'),{recursive:true});
const done=new Set<string>();
if(existsSync(output)) for(const line of readFileSync(output,'utf8').split('\n').filter(Boolean)) {try{const x=JSON.parse(line);if(x.kind==='review'&&!x.error) done.add(`${x.id}:${x.trial}:${x.mode}`);}catch{}}
const cachePath=arg('embedding-cache',join(root,'results','embedding-cache-local.json'));
const embeddingCache:Record<string,number[]>=existsSync(cachePath)?JSON.parse(readFileSync(cachePath,'utf8')):{};
const embedCached=async(text:string)=>{const key=crypto.createHash('sha256').update(`${process.env.RAG_EMBED_MODEL||'nomic-embed-text'}\0${text}`).digest('hex');if(embeddingCache[key]) return {vector:embeddingCache[key],hit:true};const vector=await embedText(text);if(vector) embeddingCache[key]=vector;return {vector,hit:false};};
const observations:any[]=[];
const record=(value:any)=>{appendFileSync(output,JSON.stringify(value)+'\n');observations.push(value)};
function metrics(paths:string[],relevant:string[]){
  const unique=[...new Set(paths)];
  const at=(k:number)=>unique.slice(0,k);
  const recall=(k:number)=>relevant.length?at(k).filter(x=>relevant.includes(x)).length/relevant.length:null;
  const precision=(k:number)=>at(k).length?at(k).filter(x=>relevant.includes(x)).length/at(k).length:null;
  const first=unique.findIndex(x=>relevant.includes(x));
  const dcg=(xs:string[])=>xs.reduce((sum,x,i)=>sum+(relevant.includes(x)?1/Math.log2(i+2):0),0);
  const ideal=dcg(relevant.slice(0,10));
  return {recall3:recall(3),recall5:recall(5),recall10:recall(10),precision3:precision(3),precision5:precision(5),precision10:precision(10),mrr:first<0?0:1/(first+1),ndcg10:ideal?dcg(at(10))/ideal:null,coverage:relevant.length?unique.filter(x=>relevant.includes(x)).length/relevant.length:null};
}
async function evaluate() {
  const reviewJobs:any[]=[];
  for(const fixture of cases){
    const label=labelMap.get(fixture.id)!;
    const start=performance.now();
    const chunks=Object.entries(fixture.snapshot).flatMap(([path,source])=>chunkSource(path,source).map(c=>({...c,embedding:null as string|null})));
    const indexingMs=performance.now()-start;
    let embeddingCalls=0,embeddingMs=0,cacheHits=0;
    if(!has('no-embeddings')) for(const chunk of chunks){const t=performance.now();const result=await embedCached(chunk.content);embeddingMs+=performance.now()-t;if(result.hit) cacheHits++;else embeddingCalls++;chunk.embedding=result.vector?JSON.stringify(result.vector):null;}
    const queryStart=performance.now();
    const queryResult=has('no-embeddings')?{vector:null,hit:false}:await embedCached(fixture.diff);
    const queryVector=queryResult.vector;
    embeddingMs+=performance.now()-queryStart;if(!has('no-embeddings')) {if(queryResult.hit) cacheHits++;else embeddingCalls++;}
    const retrievals:any={};
    for(const strategy of ['keyword','semantic','hybrid'] as const){
      const t=performance.now();
      const ranked=rankChunks(chunks,fixture.diff,fixture.changedFiles,queryVector,6000,strategy);
      const paths=ranked.map(c=>c.path);
      retrievals[strategy]={...metrics(paths,label.supportingFiles),paths,symbolCoverage:label.supportingSymbols.length?ranked.filter(c=>c.symbol&&label.supportingSymbols.includes(c.symbol)).length/label.supportingSymbols.length:null,latencyMs:performance.now()-t};
    }
    const contexts=Object.fromEntries((['keyword','semantic','hybrid'] as const).map(strategy=>[strategy,rankChunks(chunks,fixture.diff,fixture.changedFiles,queryVector,6000,strategy).map(c=>`File: ${c.path}:${c.startLine}-${c.endLine}${c.symbol?` Symbol: ${c.symbol}`:''}\n${c.content}`).join('\n\n')]));
    const context=contexts.hybrid;
    record({kind:'retrieval',id:fixture.id,category:fixture.category,split:fixture.split,strategies:retrievals,indexingMs,embeddingMs,embeddingCalls,cacheHits,embeddingAvailable:Boolean(queryVector),selectedContextChars:context.length,estimatedContextTokens:Math.ceil(context.length/4)});
    if(!has('no-embeddings')) writeFileSync(cachePath,JSON.stringify(embeddingCache));
    if(!has('retrieval-only')) for(let trial=1;trial<=trials;trial++){
      const order=(fixture.id.charCodeAt(fixture.id.length-1)+trial)%2?[...configs]:[...configs].reverse();
      for(const reviewMode of order) if((mode==='all'||mode===reviewMode)&&!done.has(`${fixture.id}:${trial}:${reviewMode}`)) reviewJobs.push({fixture,trial,reviewMode,context:reviewMode==='baseline'?'':contexts[reviewMode==='rag'?'hybrid':reviewMode==='optimized'?'semantic':reviewMode]||''});
    }
  }
  for(const job of reviewJobs){
    const {fixture,trial,reviewMode,context}=job;
    const prompt=buildReviewPrompt(fixture.diff,context);
    const seed=1000+Number(fixture.id.slice(3))*10+trial;
    const started=performance.now();
    try{
      const response=await fetch(`${(process.env.OLLAMA_BASE_URL||'http://127.0.0.1:11434').replace(/\/$/,'')}/api/chat`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model,stream:false,messages:[{role:'system',content:REVIEW_SYSTEM_PROMPT},{role:'user',content:prompt}],options:{temperature,seed,num_predict:maxOutput}}),signal:AbortSignal.timeout(180000)});
      if(!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
      const result=await response.json() as any;
      record({kind:'review',id:fixture.id,category:fixture.category,split:fixture.split,trial,mode:reviewMode,model,temperature,seed,maxOutput,promptChars:prompt.length,latencyMs:performance.now()-started,promptTokens:result.prompt_eval_count??null,completionTokens:result.eval_count??null,review:result.message?.content||'',doneReason:result.done_reason||null,error:null});
    }catch(error){record({kind:'review',id:fixture.id,category:fixture.category,split:fixture.split,trial,mode:reviewMode,model,temperature,seed,maxOutput,promptChars:prompt.length,latencyMs:performance.now()-started,promptTokens:null,completionTokens:null,review:'',doneReason:null,error:error instanceof Error?error.message:String(error)});}
    console.log(`${fixture.id} trial ${trial} ${reviewMode} complete`);
  }
  console.log(`Recorded ${observations.filter(x=>x.kind==='retrieval').length} retrieval evaluations and ${observations.filter(x=>x.kind==='review').length} new review executions in ${output}`);
}
evaluate().catch(error=>{console.error(error);process.exitCode=1});
