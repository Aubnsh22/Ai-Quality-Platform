// Run against the isolated ai_quality_docs_demo database populated by
// import-github-history.ts and record-local-verification.ts.
// Install the transient browser tool with:
// npm install --no-save --no-package-lock --prefix docs/.capture-tools playwright
const { chromium } = require('../.capture-tools/node_modules/playwright');
const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

const base = process.env.DOCS_APP_URL || 'http://localhost:3000';
const password = process.env.EVIDENCE_VIEWER_PASSWORD;
if (!password) throw new Error('Set EVIDENCE_VIEWER_PASSWORD for the local evidence viewer.');
const destination = resolve(__dirname, '..', 'assets', 'screenshots');
mkdirSync(destination, { recursive: true });

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').fill('viewer@quality.local');
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.locator('.vision-root').waitFor({ timeout: 20000 });
    await page.getByText('Tracked', { exact: true }).waitFor({ timeout: 20000 });
    const token = await page.evaluate(() => localStorage.getItem('quality_access_token'));
    const overview = await page.request.get('http://127.0.0.1:8080/api/dashboard/overview', { headers: { Authorization: `Bearer ${token}` } });
    if (!overview.ok()) throw new Error(`Dashboard API returned ${overview.status()}`);
    const data = await overview.json();
    if (data.metrics.projects !== 7 || data.metrics.pullRequests < 11 || data.metrics.workflows < 47) {
      throw new Error(`Unexpected evidence counts: ${JSON.stringify(data.metrics)}`);
    }
    await page.waitForTimeout(700);
    await page.screenshot({ path: resolve(destination, 'dashboard.png'), animations: 'disabled' });
    await page.locator('.vision-main').evaluate(element => { element.scrollTop = element.scrollHeight; });
    await page.waitForTimeout(250);
    await page.screenshot({ path: resolve(destination, 'dashboard-repositories.png'), animations: 'disabled' });

    for (const [path, name] of [
      ['/tickets', 'tickets.png'],
      ['/logs', 'workflow-logs.png'],
      ['/settings', 'settings.png'],
      ['/projects', 'projects.png'],
    ]) {
      await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
      if (path === '/projects') await page.locator('.project-select select').selectOption({ label: 'Ai-Quality-Platform' });
      await page.waitForTimeout(1400);
      await page.screenshot({ path: resolve(destination, name), animations: 'disabled' });
    }

    await page.goto(`${base}/projects`, { waitUntil: 'domcontentloaded' });
    await page.locator('.project-select select').selectOption({ label: 'Test' });
    await page.waitForTimeout(700);
    await page.screenshot({ path: resolve(destination, 'projects-integration-test.png'), animations: 'disabled' });

    await page.goto(`${base}/logs`, { waitUntil: 'domcontentloaded' });
    await page.locator('.logs-row').first().click();
    await page.locator('.log-drawer').waitFor();
    await page.screenshot({ path: resolve(destination, 'workflow-detail.png'), animations: 'disabled' });

    await page.evaluate(() => localStorage.removeItem('quality_selected_project'));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.vision-root').waitFor({ timeout: 20000 });
    const review = page.getByRole('button', { name: 'Open AI review for pull request 5' }).first();
    await review.waitFor({ timeout: 20000 });
    await review.click();
    await page.getByRole('dialog').waitFor({ timeout: 10000 });
    await page.screenshot({ path: resolve(destination, 'review.png'), animations: 'disabled' });
    if (failures.length) throw new Error(`Browser page errors: ${failures.join(' | ')}`);
    console.log(JSON.stringify({ captured: ['dashboard.png','dashboard-repositories.png','projects.png','projects-integration-test.png','tickets.png','workflow-logs.png','workflow-detail.png','settings.png','review.png'], viewport: '1600x1000', deviceScaleFactor: 1.5, source: 'real GitHub archive and executed local checks', metrics: data.metrics, browser: 'Microsoft Edge' }));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
