import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';

async function main() {
  if (!process.env.DATABASE_URL?.includes('127.0.0.1:3308/ai_quality_rag_test')) throw new Error('Use the dedicated local RAG test database');
  process.env.GITHUB_TOKEN = 'fixture-only-token';
  process.env.GITHUB_WEBHOOK_SECRET = 'fixture-only-webhook-secret';
  process.env.AI_PROVIDER = 'ollama';
  process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
  process.env.OLLAMA_MODEL = 'qwen2.5-coder:7b';
  process.env.RAG_EMBED_MODEL = 'nomic-embed-text';
  process.env.SMTP_HOST = '';
  process.env.N8N_WEBHOOK_URL = '';
  const repo = `fixture/rag-review-${Date.now()}`;
  const baseSha = 'a'.repeat(40), treeSha = 'b'.repeat(40);
  const sources: Record<string,string> = {
    'src/refund.ts':'export function refund(amount: number) {\n  return amount;\n}',
    'src/refundPolicy.ts':'export const refundPolicy = { fullRefundDays: 30, restockingFee: 0 };\n// Refunds within 30 days must return the full purchase amount.',
    'src/refund.test.ts':'import { refund } from "./refund";\ntest("full refund", () => expect(refund(100)).toBe(100));',
    'docs/refunds.md':'Within 30 days, customers receive a full refund. No restocking fee is charged.'
  };
  const diff = 'diff --git a/src/refund.ts b/src/refund.ts\n--- a/src/refund.ts\n+++ b/src/refund.ts\n@@ -1,3 +1,3 @@\n export function refund(amount: number) {\n-  return amount;\n+  return amount * 0.8;\n }';
  const nativeFetch = global.fetch;
  const comments: {pr:number;body:string}[] = [];
  const prompts: {pr:number;context:boolean;chars:number}[] = [];
  let activePr = 0;
  global.fetch = (async (input: any, init?:any) => {
    const url = String(input);
    if (url.startsWith('https://api.github.com/')) {
      if (url.includes('/pulls/')) return new Response(diff,{status:200});
      if (url.includes('/git/commits/')) return Response.json({tree:{sha:treeSha}});
      if (url.includes('/git/trees/')) return Response.json({tree:Object.keys(sources).map((path,i)=>({path,type:'blob',sha:String(i+1).repeat(40),size:sources[path].length}))});
      if (url.includes('/git/blobs/')) {const index=Number(url.match(/(\d)\1{39}$/)?.[1])-1; return Response.json({encoding:'base64',content:Buffer.from(Object.values(sources)[index]).toString('base64')});}
      if (url.includes('/comments')) {comments.push({pr:activePr,body:JSON.parse(init.body).body}); return Response.json({id:comments.length});}
      throw new Error(`Unexpected mock GitHub endpoint: ${url}`);
    }
    if (url.includes('/api/chat')) {const body=JSON.parse(init.body); prompts.push({pr:activePr,context:body.messages[1].content.includes('refundPolicy.ts'),chars:body.messages[1].content.length});}
    const result=await nativeFetch(input,init);
    if (url.includes('/api/chat')) {const raw=await result.clone().json(); console.log(JSON.stringify({pr:activePr,chatContent:String(raw.message?.content || '').slice(0,1200),doneReason:raw.done_reason,promptTokens:raw.prompt_eval_count??null,completionTokens:raw.eval_count??null}));}
    return result;
  }) as typeof fetch;
  const db = new PrismaClient();
  const app = (await import('../src/app')).default;
  const server = app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.on('listening',resolve));
  const port = (server.address() as {port:number}).port;
  try {
    for (const [pr,enabled] of [[301,false],[302,true]] as const) {
      activePr=pr;
      const started=Date.now();
      process.env.RAG_ENABLED=String(enabled);
      const body=JSON.stringify({action:'opened',repository:{full_name:repo},pull_request:{number:pr,base:{sha:baseSha},head:{sha:'c'.repeat(40),ref:'fixture'}},sender:{login:'fixture'}});
      const signature='sha256='+crypto.createHmac('sha256',process.env.GITHUB_WEBHOOK_SECRET!).update(body).digest('hex');
      const endpoint=`http://127.0.0.1:${port}/webhook/github`;
      const headers={'content-type':'application/json','x-hub-signature-256':signature,'x-github-event':'pull_request','x-github-delivery':`fixture-${repo}-${pr}`};
      if(pr===301){
        const invalid=await nativeFetch(endpoint,{method:'POST',headers:{...headers,'x-hub-signature-256':'sha256=invalid'},body});
        assert.equal(invalid.status,401);
      }
      const response=await nativeFetch(endpoint,{method:'POST',headers,body});
      assert.equal(response.status,202);
      const duplicate=await nativeFetch(endpoint,{method:'POST',headers,body});
      assert.equal(duplicate.status,200);
      let review;
      for (let attempt=0;attempt<180;attempt++) {review=await db.review.findFirst({where:{repoFullName:repo,prNumber:pr}}); if(review) break; await new Promise(resolve=>setTimeout(resolve,2000));}
      assert.equal(review?.status,'SUCCESS');
      assert.ok(review.tnrScript);
      if(enabled) assert.doesNotMatch(review.tnrScript,/toBe\s*\(\s*80\s*\)/);
      assert.ok(comments.find(c=>c.pr===pr));
      assert.equal(await db.review.count({where:{repoFullName:repo,prNumber:pr}}),1);
      console.log(JSON.stringify({pr,rag:enabled,totalMs:Date.now()-started,review:review.aiReview,reviewPrompt:prompts.find(p=>p.pr===pr),jestPrompt:prompts.filter(p=>p.pr===pr)[1],commentPosted:true,tnrStored:true}));
    }
    const project=await db.project.findUnique({where:{repository:repo}});
    const paths=await db.ragChunk.findMany({where:{projectId:project!.id},select:{path:true,symbol:true,startLine:true,endLine:true,embedding:true}});
    console.log(JSON.stringify({retrievedIndex:paths.map(({embedding,...rest})=>{const stored=embedding ? JSON.parse(embedding) : null;return {...rest,embeddingDimensions:Array.isArray(stored)?stored.length:stored?.vector?.length||0};})}));
  } finally {
    server.close(); global.fetch=nativeFetch; await db.$disconnect();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
