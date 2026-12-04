import { PrismaClient } from '@prisma/client';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

if (!/^mysql:\/\/[^/]+\/ai_quality_docs_demo(?:\?|$)/.test(process.env.DATABASE_URL || '')) {
  throw new Error('Refusing to write outside the ai_quality_docs_demo database.');
}

const root = resolve(__dirname, '../..');
const checks = [
  { name: 'Backend TypeScript build', cwd: 'backend', command: ['npm.cmd', 'run', 'build'] },
  { name: 'RAG service tests', cwd: 'backend', command: ['npm.cmd', 'run', 'test:rag'] },
  { name: 'V4 benchmark fixture validation', cwd: 'backend', command: ['npx.cmd', 'tsx', 'scripts/validate-v4.ts'] },
  { name: 'Frontend ESLint check', cwd: 'frontend', command: ['npm.cmd', 'run', 'lint'] },
  { name: 'Frontend production build', cwd: 'frontend', command: ['npm.cmd', 'run', 'build'] },
  { name: 'Documentation validation', cwd: '.', command: ['python', 'docs/scripts/validate-docs.py'] },
];
const selected = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : undefined;

const db = new PrismaClient();
async function main() {
  const project = await db.project.findUnique({ where: { repository: 'Aubnsh22/Ai-Quality-Platform' } });
  if (!project) throw new Error('Import GitHub history before recording local checks.');
  for (const check of checks.filter(item => !selected || item.name === selected)) {
    const started = new Date();
    // Do not pass the demo DB override or the application's other secrets to
    // build and test processes. None of these checks needs database access.
    const childEnv = { ...process.env };
    delete childEnv.DATABASE_URL;
    delete childEnv.GITHUB_TOKEN;
    delete childEnv.GROQ_API_KEY;
    if (check.name === 'Frontend production build') childEnv.NODE_ENV = 'production';
    const result = spawnSync(check.command[0], check.command.slice(1), {
      cwd: resolve(root, check.cwd), env: childEnv, encoding: 'utf8', timeout: 180000,
      maxBuffer: 4 * 1024 * 1024, shell: process.platform === 'win32',
    });
    const status = result.status === 0 ? 'SUCCESS' : 'FAILED';
    const output = [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n').slice(-30000);
    await db.workflowLog.create({ data: {
      projectId: project.id,
      workflowName: check.name,
      status,
      source: 'LOCAL_VERIFICATION',
      log: `Executed: ${check.command.join(' ')}\nStarted: ${started.toISOString()}\nFinished: ${new Date().toISOString()}\nExit code: ${result.status ?? 'unknown'}\n\n${output}`,
      createdAt: started,
    } });
    console.log(`${status}: ${check.name} (${result.status ?? result.error?.message})`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
