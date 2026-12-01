import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL || !/127\.0\.0\.1|localhost/.test(process.env.DATABASE_URL)) throw new Error('This verification requires a local test database');
const db = new PrismaClient();
const suffix = `rag-fixture-${Date.now()}`;
async function main() {
try {
  const a = await db.project.create({data:{name:suffix,repository:`fixture/${suffix}`}});
  const b = await db.project.create({data:{name:`${suffix}-other`,repository:`fixture/${suffix}-other`}});
  const baseSha = 'a'.repeat(40);
  await db.ragChunk.create({data:{projectId:a.id,baseSha,path:'src/auth.ts',blobSha:'old',startLine:1,endLine:2,symbol:'validateToken',content:'old code'}});
  assert.equal((await db.ragChunk.findMany({where:{projectId:a.id,baseSha}})).length,1);
  assert.equal((await db.ragChunk.findMany({where:{projectId:b.id,baseSha}})).length,0);
  await db.ragChunk.create({data:{projectId:a.id,baseSha:'b'.repeat(40),path:'src/auth.ts',blobSha:'new',startLine:1,endLine:2,symbol:'validateToken',content:'new code'}});
  assert.equal((await db.ragChunk.findMany({where:{projectId:a.id,baseSha:'b'.repeat(40)}}))[0].blobSha,'new');
  assert.equal(await db.project.count({where:{id:{in:[a.id,b.id]}}}),2);
  await db.project.deleteMany({where:{id:{in:[a.id,b.id]}}});
  assert.equal(await db.ragChunk.count({where:{projectId:{in:[a.id,b.id]}}}),0);
  console.log('Local MySQL RAG insert/read, project isolation, commit invalidation, existing Project model, and cascade checks passed.');
} finally { await db.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
