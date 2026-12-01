import { performance } from 'node:perf_hooks';
import { rankChunks } from '../src/services/rag.service';

const chunks = [
  {path:'src/auth.ts',startLine:1,endLine:8,symbol:'validateToken',content:'export function validateToken(token: string) { return token.length > 0 }',embedding:JSON.stringify([1,0])},
  {path:'src/auth.test.ts',startLine:1,endLine:5,symbol:null,content:'test("rejects empty token", () => expect(validateToken("")).toBe(false))',embedding:JSON.stringify([0.8,0.2])},
  {path:'src/billing.ts',startLine:1,endLine:5,symbol:'chargeCard',content:'export function chargeCard() { return true }',embedding:JSON.stringify([0,1])}
  ,{path:'src/refundPolicy.ts',startLine:1,endLine:3,symbol:'refundPolicy',content:'export const refundPolicy = { fullRefundDays: 30, restockingFee: 0 }',embedding:JSON.stringify([0.7,0.3])}
  ,{path:'src/refund.test.ts',startLine:1,endLine:3,symbol:null,content:'test("full refund", () => expect(refund(100)).toBe(100))',embedding:JSON.stringify([0.7,0.3])}
  ,{path:'src/refund.ts',startLine:1,endLine:3,symbol:'refund',content:'export function refund(amount: number) { return amount }',embedding:JSON.stringify([0.7,0.3])}
];
const cases = [
  {name:'token validation',diff:'+++ b/src/auth.ts\n+validateToken',paths:['src/auth.ts'],relevant:['src/auth.ts','src/auth.test.ts'],embedding:[1,0]},
  {name:'card charge',diff:'+++ b/src/billing.ts\n+chargeCard',paths:['src/billing.ts'],relevant:['src/billing.ts'],embedding:[0,1]},
  {name:'refund policy contradiction',diff:'+++ b/src/refund.ts\n+return amount * 0.8',paths:['src/refund.ts'],relevant:['src/refund.ts','src/refundPolicy.ts','src/refund.test.ts'],embedding:[0.7,0.3]}
];
let hits = 0, expected = 0, tokens = 0;
const details: {scenario:string;retrieved:string[];missing:string[]}[]=[];
const start = performance.now();
for (const item of cases) {
  const found = rankChunks(chunks,item.diff,item.paths,null,6000);
  hits += found.filter(c => item.relevant.includes(c.path)).length;
  expected += item.relevant.length;
  tokens += found.reduce((n,c) => n + Math.ceil(c.content.length/4),0);
  details.push({scenario:item.name,retrieved:found.map(c=>c.path),missing:item.relevant.filter(path=>!found.some(c=>c.path===path))});
}
console.log(JSON.stringify({cases:cases.length,mode:'keyword fallback',recallAt12:hits/expected,retrievalLatencyMs:Math.round((performance.now()-start)*100)/100,estimatedContextTokens:tokens,details,reviewAccuracy:null,reason:'Model review accuracy is measured separately in the Ollama integration fixture'},null,2));
