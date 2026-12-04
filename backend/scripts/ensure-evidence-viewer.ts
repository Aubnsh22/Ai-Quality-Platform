import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

if (!/^mysql:\/\/[^/]+\/ai_quality_docs_demo(?:\?|$)/.test(process.env.DATABASE_URL || '')) {
  throw new Error('Refusing to write outside the ai_quality_docs_demo database.');
}
const password = process.env.EVIDENCE_VIEWER_PASSWORD;
if (!password || password.length < 16) throw new Error('Set EVIDENCE_VIEWER_PASSWORD to at least 16 characters.');

const db = new PrismaClient();
async function main() {
  await db.user.upsert({
    where: { email: 'viewer@quality.local' },
    update: { password: await bcrypt.hash(password!, 12) },
    create: { firstname: 'Evidence', lastname: 'Viewer', email: 'viewer@quality.local', role: 'ADMIN', password: await bcrypt.hash(password!, 12) },
  });
  console.log('Local evidence viewer account is ready.');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
