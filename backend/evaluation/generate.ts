import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { groups, finalHoldout, Category } from './seed';

const root = __dirname;
mkdirSync(join(root,'fixtures'),{recursive:true});
mkdirSync(join(root,'labels'),{recursive:true});
const fixtures:any[]=[];
const labels:any[]=[];
const variables='amount, plan, subtotal, tax, startedAt, day, spend, total, gross, fee, user, report, path, expected, received, timingSafeEqual, value, secretPattern, origin, allowedOrigins, review, tickets, cursor, date, db, data, projectId, deliveryId, event, id, now, repository, queue, jobId, base, attempt, maxDelay, store, userId, available, ledger, payload, account, delta, email, size, repo, name, status, a, b, items, role, issuedAt, discount, dataset, worker, port';
const behavioral:Record<string,[string,string]>={
  refund:['{amount:100}','100'],seatLimit:['{plan:{maxSeats:10}}','10'],invoiceTotal:['{subtotal:100,tax:20}','120'],trialEnd:['{startedAt:0,day:86400000}','1209600000'],loyaltyPoints:['{spend:15}','1'],shippingCost:['{total:45}','8'],payout:['{gross:100,fee:5}','95'],retentionDays:['{}','90'],
  canReadReport:['{user:{orgId:1},report:{orgId:2}}','false'],canDeleteTicket:['{user:{role:"MEMBER"}}','false'],sanitizePath:['{path:"../secret"}','"/secret"'],verifySignature:['{expected:"a",received:"b",timingSafeEqual:(a:any,b:any)=>a===b}','false'],redactToken:['{value:"token=abc",secretPattern:new RegExp("token=[a-z]+")}', '"[REDACTED]"'],allowOrigin:['{origin:"evil",allowedOrigins:["dashboard"]}','false'],
  getReview:['{review:{id:1,status:"SUCCESS"}}','{id:1,status:"SUCCESS"}'],listTickets:['{tickets:[1]}','{tickets:[1],total:undefined}'],parseCursor:['{cursor:"42"}','42'],notFound:['{}','{status:404,message:"Not found"}'],serializeDate:['{date:new Date("2025-01-01T00:00:00.000Z")}','"2025-01-01T00:00:00.000Z"'],
  isValidEmail:['{email:"person@localhost"}','false'],pageSize:['{size:500}','100'],positiveAmount:['{amount:0}','false'],normalizeRepo:['{repo:" Owner/Repo "}','"owner/repo"'],safeFileName:['{name:"../etc"}','false'],
  formatStatus:['{status:"open"}','"OPEN"'],sum:['{a:2,b:3}','5'],isEmpty:['{items:[]}','true'],copyList:['{items:[1,2]}','[1,2]'],isAdmin:['{role:"ADMIN"}','true'],clampZero:['{value:-3}','0'],buildLabel:['{name:"A"}','"A"'],hasItems:['{items:[1]}','true'],
  creditExpiry:['{issuedAt:0,day:86400000}','31536000000'],discountFloor:['{total:10,discount:20}','0'],canExportData:['{user:{orgId:1,role:"MEMBER"},dataset:{orgId:1}}','false'],errorCode:['{}','{code:"NOT_FOUND",status:404}'],validPort:['{port:1.5}','false'],sameIdentity:['{value:"ok"}','"ok"']
};
const distractors:Record<string,string>={
  'src/logger.ts':'export function auditEvent(event: unknown) { return JSON.stringify(event); }',
  'src/cache.ts':'export function cacheKey(projectId: number, id: string) { return `${projectId}:${id}`; }',
  'src/retry.ts':'export function nextDelay(attempt: number) { return Math.min(1000 * attempt, 5000); }',
  'src/permissions.ts':'export function hasAccess(role: string) { return role === "ADMIN"; }',
  'src/validators.ts':'export function nonEmpty(value: string) { return value.length > 0; }',
  'src/database.ts':'export async function loadRecord(db: any, id: number) { return db.record.findUnique({where:{id}}); }',
  'src/format.ts':'export function formatAmount(amount: number) { return amount.toFixed(2); }',
  'src/webhook.ts':'export function deliveryKey(deliveryId: string) { return `event:${deliveryId}`; }',
  'src/client.ts':'export async function getStatus(response: Response) { return response.status; }',
  'tests/shared.test.ts':'test("shared helpers", () => expect(true).toBe(true));',
  'docs/architecture.md':'Services use project scoped database records, clear API contracts, bounded retries and access checks.'
};
let number=0;
const allGroups:[Category,typeof groups[Category]][]=[...(Object.entries(groups) as [Category,typeof groups[Category]][]),...finalHoldout.map(([category,row])=>[category,[row]] as [Category,typeof groups[Category]])];
for(const [category,rows] of allGroups){
  for(const [name,oldLine,newLine,contract,issueType,severity,requiresContext] of rows){
    number++;
    const id=`PR-${String(number).padStart(3,'0')}`;
    const file=`src/${name}.ts`, contractPath=`contracts/${name}.ts`, testPath=`tests/${name}.test.ts`;
    const used=variables.split(', ').filter(v=>new RegExp(`\\b${v}\\b`).test(`${oldLine} ${newLine}`));
    const destructure=`  const { ${used.join(', ')} } = input;`;
    const source=`export function ${name}(input: any) {\n${destructure}\n  ${oldLine}\n}`;
    const support=`export const ${name}Contract = ${JSON.stringify(contract)};`;
    const behavior=behavioral[name];
    const test=`import { ${name}Contract } from '../contracts/${name}';\nimport { ${name} } from '../src/${name}';\ntest('${name} contract is documented', () => { expect(${name}Contract).toContain(${JSON.stringify(contract.slice(0,Math.min(18,contract.length)))}); });${behavior?`\ntest('${name} behavior', () => { expect(${name}(${behavior[0]})).toEqual(${behavior[1]}); });`:''}`;
    const diff=`diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1,4 +1,4 @@\n export function ${name}(input: any) {\n${destructure}\n-  ${oldLine}\n+  ${newLine}\n }`;
    const snapshot:{[path:string]:string}={...distractors,[file]:source,[contractPath]:support,[testPath]:test,'README.md':`# Fixture ${id}\nThis repository contains the ${name} service and its contract.`};
    const split=number>42?'final_holdout':number%4===0?'exploratory_holdout':'development';
    fixtures.push({id,category,split,kind:'synthetic',baseSha:String(number).padStart(40,'0'),changedFiles:[file],diff,snapshot});
    labels.push({id,category,split,expectedFindings:issueType==='none'?[]:[{issueType,severity,changedFile:file,changedLine:3,supportingFile:contractPath,supportingLine:1,explanation:`The changed statement conflicts with the contract: ${contract}`}],supportingFiles:issueType==='none'?[]:[contractPath,testPath],supportingSymbols:issueType==='none'?[]:[`${name}Contract`],requiresContext,expectedOutcome:issueType==='none'?'No actionable finding':`Identify the ${issueType} regression`,construction:`Base line: ${oldLine} Changed line: ${newLine} Contract: ${contract}`,hasExecutableBehaviorTest:Boolean(behavior)});
  }
}
if(fixtures.length!==50) throw new Error(`Expected 50 scenarios, got ${fixtures.length}`);
writeFileSync(join(root,'fixtures','v3.json'),JSON.stringify({version:3,fixtures},null,2)+'\n');
writeFileSync(join(root,'labels','v3.json'),JSON.stringify({version:3,labels},null,2)+'\n');
console.log(`Generated ${fixtures.length} synthetic fixtures and labels (8 fresh final holdout).`);
