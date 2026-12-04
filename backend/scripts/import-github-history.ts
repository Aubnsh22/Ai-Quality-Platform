import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';

// This imports public, verifiable GitHub history into an isolated local showcase.
// A commit is recorded as a commit, never inferred to be a push or review.
const databaseUrl = process.env.DATABASE_URL || '';
if (!/^mysql:\/\/[^/]+\/ai_quality_docs_demo(?:\?|$)/.test(databaseUrl)) {
  throw new Error('Refusing to import outside the ai_quality_docs_demo database.');
}

const repositories = [
  'Aubnsh22/Ai-Quality-Platform',
  'Aubnsh22/Test',
  'Aubnsh22/FindUrWayV3',
  'Aubnsh22/a4-paper-detector',
  'Aubnsh22/FindUrWayV2',
  'Aubnsh22/AloDoctor',
  'Aubnsh22/CRM-ODOO-N8N',
];

type ApiRecord = Record<string, any>;
const db = new PrismaClient();
// The backend .env may contain an old webhook token. gh uses its own authenticated
// account, so do not let that application token override the CLI credential.
const ghEnv = { ...process.env };
delete ghEnv.GITHUB_TOKEN;
const api = (path: string): any => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, env: ghEnv }));
const paged = (path: string, key?: string): ApiRecord[] => {
  const records: ApiRecord[] = [];
  for (let page = 1; page <= 10; page++) {
    const response = api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    const batch: ApiRecord[] = key ? response[key] : response;
    records.push(...batch);
    if (batch.length < 100) break;
  }
  return records;
};

async function main() {
  const totals = { projects: 0, commits: 0, pullRequests: 0, merges: 0, workflowRuns: 0, reviews: 0, tickets: 0 };
  for (const repository of repositories) {
    const info = api(`repos/${repository}`);
    if (info.private || info.full_name !== repository) throw new Error(`Unexpected repository identity: ${repository}`);
    const project = await db.project.upsert({
      where: { repository },
      update: { name: info.name, notifyOnReview: false, notifyOnFailure: false },
      create: { repository, name: info.name, createdAt: new Date(info.created_at), notifyOnReview: false, notifyOnFailure: false },
    });
    totals.projects++;

    const commits = paged(`repos/${repository}/commits`);
    for (const commit of commits) {
      const sha = commit.sha as string;
      const createdAt = new Date(commit.commit.committer.date || commit.commit.author.date);
      await db.githubEvent.upsert({
        where: { deliveryId: `archive:commit:${repository}:${sha}` }, update: {},
        create: {
          deliveryId: `archive:commit:${repository}:${sha}`, projectId: project.id,
          eventType: 'commit', author: commit.author?.login || commit.commit.author.name,
          commitSha: sha, createdAt,
          payload: JSON.stringify({ source: 'GitHub REST API', url: commit.html_url, message: commit.commit.message }),
        },
      });
      totals.commits++;
    }

    const pullRequests = paged(`repos/${repository}/pulls?state=all`);
    for (const pr of pullRequests) {
      const base = `archive:pr:${repository}:${pr.number}`;
      const common = { projectId: project.id, eventType: 'pull_request', branch: pr.head?.ref || null, author: pr.user?.login || null, commitSha: pr.head?.sha || null, prNumber: pr.number };
      await db.githubEvent.upsert({
        where: { deliveryId: `${base}:opened` }, update: {},
        create: { ...common, deliveryId: `${base}:opened`, action: 'opened', createdAt: new Date(pr.created_at), payload: JSON.stringify({ source: 'GitHub REST API', url: pr.html_url, title: pr.title }) },
      });
      if (pr.closed_at) {
        await db.githubEvent.upsert({
          where: { deliveryId: `${base}:closed` }, update: {},
          create: { ...common, deliveryId: `${base}:closed`, action: 'closed', createdAt: new Date(pr.closed_at), payload: JSON.stringify({ source: 'GitHub REST API', url: pr.html_url, pull_request: { merged: Boolean(pr.merged_at) } }) },
        });
      }
      totals.pullRequests++;
      if (pr.merged_at) totals.merges++;

      // Import only actual AI review comments, preserving the GitHub source link.
      if (repository !== 'Aubnsh22/Ai-Quality-Platform') continue;
      for (const comment of paged(`repos/${repository}/issues/${pr.number}/comments`)) {
        let reviewText = '';
        if (comment.body.startsWith('**Code Review Feedback**')) reviewText = comment.body;
        else {
          try {
            const parsed = JSON.parse(comment.body);
            reviewText = typeof parsed.response === 'string' ? parsed.response : typeof parsed.markdown === 'string' ? parsed.markdown : '';
          } catch { /* Other discussion comments are not AI reviews. */ }
        }
        if (reviewText.length < 120 || /I(?:'| a)m sorry, but I can(?:'|no)t assist/i.test(reviewText)) continue;
        const source = comment.html_url as string;
        const existing = await db.review.findFirst({ where: { projectId: project.id, aiReview: { contains: source } }, select: { id: true } });
        const aiReview = `${reviewText}\n\nGitHub source: ${source}`;
        if (existing) await db.review.update({ where: { id: existing.id }, data: { aiReview } });
        else await db.review.create({ data: {
          projectId: project.id, prNumber: pr.number, repoFullName: repository,
          senderName: comment.user?.login || 'GitHub', status: 'SUCCESS',
          aiReview,
          createdAt: new Date(comment.created_at),
        } });
        totals.reviews++;
      }
    }

    for (const issue of paged(`repos/${repository}/issues?state=all`).filter(item => !item.pull_request)) {
      const url = issue.html_url as string;
      const data = {
        title: `GitHub #${issue.number}: ${issue.title}`,
        summary: String(issue.title).slice(0, 500),
        description: `${issue.body || 'No issue description supplied.'}\n\nSource: ${url}`,
        category: issue.labels?.some((label: ApiRecord) => label.name === 'bug') ? 'BUG' : 'QUALITY',
        status: issue.state === 'closed' ? 'RESOLVED' : 'OPEN',
        githubUrl: url,
        resolvedAt: issue.closed_at ? new Date(issue.closed_at) : null,
      };
      const existing = await db.ticket.findFirst({ where: { projectId: project.id, githubUrl: url }, select: { id: true } });
      if (existing) await db.ticket.update({ where: { id: existing.id }, data });
      else await db.ticket.create({ data: { ...data, projectId: project.id, createdAt: new Date(issue.created_at) } });
      totals.tickets++;
    }

    const runs = paged(`repos/${repository}/actions/runs`, 'workflow_runs');
    let recordedPushes = 0;
    for (const run of runs) {
      if (run.status !== 'completed' || !run.conclusion) continue;
      const deliveryId = `archive:run:${repository}:${run.id}`;
      const event = await db.githubEvent.upsert({
        where: { deliveryId }, update: {},
        create: {
          deliveryId, projectId: project.id, eventType: run.event === 'push' ? 'push' : 'workflow_run', action: 'completed',
          branch: run.head_branch, commitSha: run.head_sha, author: run.actor?.login || null,
          createdAt: new Date(run.created_at),
          payload: JSON.stringify({ source: 'GitHub REST API', url: run.html_url, runId: run.id, conclusion: run.conclusion }),
        },
      });
      const exists = await db.workflowLog.findFirst({ where: { githubEventId: event.id }, select: { id: true } });
      if (!exists) await db.workflowLog.create({ data: {
        projectId: project.id, githubEventId: event.id,
        workflowName: `${run.name} · run #${run.run_number}`,
        status: String(run.conclusion).toUpperCase(), source: 'GITHUB_ARCHIVE',
        log: `GitHub Actions run record\nRepository: ${repository}\nSource: ${run.html_url}\nEvent: ${run.event}\nConclusion: ${run.conclusion}\nCommit: ${run.head_sha}\nStarted: ${run.created_at}\nCompleted: ${run.updated_at}\n\nRaw job logs are not stored in this archive.`,
        createdAt: new Date(run.created_at),
      } });
      if (run.event === 'push') recordedPushes++;
      totals.workflowRuns++;
    }
    await db.project.update({ where: { id: project.id }, data: { pushCount: recordedPushes } });
    console.log(`${repository}: ${commits.length} commits, ${pullRequests.length} PRs, ${runs.length} Actions runs`);
  }
  console.log(JSON.stringify({ source: 'GitHub REST API', database: 'ai_quality_docs_demo', ...totals }));
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
