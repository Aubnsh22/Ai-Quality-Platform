import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const url=process.env.DATABASE_URL||'';
if(!url.includes('/ai_quality_docs_demo')) throw new Error('Use only the dedicated ai_quality_docs_demo database.');
if(!process.env.DOCS_DEMO_PASSWORD || process.env.DOCS_DEMO_PASSWORD.length<12) throw new Error('Set DOCS_DEMO_PASSWORD to at least 12 characters.');

const db=new PrismaClient();
const ago=(days:number)=>new Date(Date.now()-days*86400000);
async function main(){
  await db.user.upsert({where:{email:'demo@quality.local'},update:{},create:{firstname:'Demo',lastname:'Operator',email:'demo@quality.local',role:'ADMIN',password:await bcrypt.hash(process.env.DOCS_DEMO_PASSWORD!,12)}});
  const checkout=await db.project.upsert({where:{repository:'demo/checkout-api'},update:{name:'DEMO · Checkout API',pushCount:42},create:{name:'DEMO · Checkout API',repository:'demo/checkout-api',pushCount:42,notifyOnReview:false,notifyOnFailure:false}});
  const identity=await db.project.upsert({where:{repository:'demo/identity-service'},update:{name:'DEMO · Identity Service',pushCount:18},create:{name:'DEMO · Identity Service',repository:'demo/identity-service',pushCount:18,notifyOnReview:false,notifyOnFailure:false}});
  const reviews=[
    {project:checkout,pr:184,days:1,title:'Refund policy regression',body:'## Summary\nThe refund calculation now returns 80% of the purchase amount.\n\n## Findings\n- **Policy contradiction — `src/refund.ts:2`:** The changed expression returns 80 for an amount of 100. `src/refundPolicy.ts:1-2` and `tests/refund.test.ts:2` establish a full refund within 30 days.\n\n## Recommendation\nRestore the established refund amount or obtain an approved policy change before changing the test.\n\n## Verdict\nManual review required before merge.',jest:"import { refund } from '../src/refund';\n\ntest('full refund within 30 days', () => {\n  expect(refund(100)).toBe(100);\n});"},
    {project:checkout,pr:181,days:4,title:'Idempotent webhook handling',body:'## Summary\nWebhook delivery processing remains idempotent.\n\n## Findings\nNo actionable findings. The new branch preserves the existing delivery-ID check.',jest:"test.todo('Verify duplicate delivery IDs are processed once');"},
    {project:checkout,pr:176,days:8,title:'Checkout validation',body:'## Summary\nThe API rejects negative quantities before creating an order.\n\n## Findings\nNo actionable findings in the changed validation path.',jest:"test.todo('Exercise boundary quantities against the order API');"},
    {project:identity,pr:92,days:2,title:'Session authorization',body:'## Summary\nThe route now checks active membership before returning an organization report.\n\n## Findings\nNo actionable findings. The organization match remains in `src/session.ts:12`.',jest:"test.todo('Reject users from a different organization');"},
    {project:identity,pr:88,days:6,title:'Token expiry handling',body:'## Summary\nExpired sessions return 401 as required by the route contract.\n\n## Findings\nNo actionable findings in the modified branch.',jest:"test.todo('Return 401 for an expired session');"}
  ];
  for(const item of reviews){
    const existing=await db.review.findFirst({where:{projectId:item.project.id,prNumber:item.pr}});
    if(!existing) await db.review.create({data:{projectId:item.project.id,prNumber:item.pr,repoFullName:item.project.repository,senderName:'demo-contributor',aiReview:`DEMONSTRATION RECORD — synthetic fixture, not a live GitHub review.\n\n${item.body}`,tnrScript:item.jest,status:'SUCCESS',createdAt:ago(item.days)}});
  }
  const tickets=[
    {project:checkout,title:'Checkout workflow fails on Node 22',severity:'HIGH',status:'OPEN',days:1,category:'CI_CD',summary:'The CI job fails during the package install step.',description:'Synthetic demonstration ticket. The checkout workflow reports an unsupported lockfile format on Node 22.',rootCause:'CI runtime and lockfile version are inconsistent.',solution:'Align the workflow runtime with the lockfile toolchain, then rerun CI.'},
    {project:checkout,title:'Refund edge-case coverage',severity:'MEDIUM',status:'IN_PROGRESS',days:4,category:'BUG',summary:'Add a regression test for the documented full-refund window.',description:'Synthetic demonstration ticket. Existing tests cover the main refund path but not the day-30 boundary.',rootCause:'Boundary behavior was not asserted.',solution:'Add day-29, day-30, and day-31 assertions against the approved policy.'},
    {project:identity,title:'Session retry telemetry',severity:'LOW',status:'RESOLVED',days:10,category:'PERFORMANCE',summary:'Record retry outcomes for session refresh.',description:'Synthetic demonstration ticket. Retry visibility was limited during development.',rootCause:'The refresh path lacked a workflow metric.',solution:'Add structured success and failure counters.'}
  ];
  for(const item of tickets){
    const existing=await db.ticket.findFirst({where:{projectId:item.project.id,title:item.title}});
    if(!existing) await db.ticket.create({data:{projectId:item.project.id,title:item.title,severity:item.severity,status:item.status,category:item.category,summary:item.summary,description:item.description,rootCause:item.rootCause,solution:item.solution,createdAt:ago(item.days),updatedAt:ago(item.days)}});
  }
  const activities=[
    {project:checkout,name:'checkout-ci / Node 22',status:'FAILED',days:1,source:'GITHUB'},
    {project:checkout,name:'checkout-ci / regression tests',status:'SUCCESS',days:4,source:'GITHUB'},
    {project:checkout,name:'AI review · PR #184',status:'SUCCESS',days:1,source:'AI_REVIEW'},
    {project:identity,name:'identity-ci / integration',status:'SUCCESS',days:2,source:'GITHUB'},
    {project:identity,name:'AI review · PR #92',status:'SUCCESS',days:2,source:'AI_REVIEW'}
  ];
  for(const item of activities){
    const existing=await db.workflowLog.findFirst({where:{projectId:item.project.id,workflowName:item.name}});
    if(!existing) await db.workflowLog.create({data:{projectId:item.project.id,workflowName:item.name,status:item.status,source:item.source,log:`Synthetic demonstration activity: ${item.name}`,createdAt:ago(item.days)}});
  }
  const events=[{project:checkout,id:'docs-checkout-184',type:'pull_request',action:'opened',days:1,pr:184},{project:checkout,id:'docs-checkout-push',type:'push',action:'',days:3,pr:null},{project:identity,id:'docs-identity-92',type:'pull_request',action:'opened',days:2,pr:92}];
  for(const item of events)await db.githubEvent.upsert({where:{deliveryId:item.id},update:{},create:{deliveryId:item.id,projectId:item.project.id,eventType:item.type,action:item.action,prNumber:item.pr,payload:'{"demo":true}',createdAt:ago(item.days)}});
  console.log(JSON.stringify({database:'ai_quality_docs_demo',projects:2,reviews:reviews.length,tickets:tickets.length,activities:activities.length,events:events.length,synthetic:true}));
}
main().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>db.$disconnect());
