// Run against the dedicated, synthetic ai_quality_docs_demo database.
// Install the transient browser tool with:
// npm install --no-save --no-package-lock --prefix docs/.capture-tools playwright
const { chromium } = require('../.capture-tools/node_modules/playwright');
const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

const base = process.env.DOCS_APP_URL || 'http://localhost:3000';
const password = process.env.DOCS_DEMO_PASSWORD;
if (!password) throw new Error('Set DOCS_DEMO_PASSWORD for the synthetic demo account.');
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
    await page.getByLabel('Email').fill('demo@quality.local');
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.locator('.vision-root').waitFor({ timeout: 20000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: resolve(destination, 'dashboard.png'), animations: 'disabled' });

    for (const [path, name] of [
      ['/projects', 'projects.png'],
      ['/tickets', 'tickets.png'],
      ['/logs', 'workflow-logs.png'],
      ['/settings', 'settings.png'],
    ]) {
      await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1400);
      await page.screenshot({ path: resolve(destination, name), animations: 'disabled' });
    }

    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.vision-root').waitFor({ timeout: 20000 });
    const review = page.getByRole('button', { name: 'Open latest AI code review' });
    await review.waitFor({ timeout: 20000 });
    await review.click();
    await page.getByRole('dialog').waitFor({ timeout: 10000 });
    await page.screenshot({ path: resolve(destination, 'review.png'), animations: 'disabled' });
    await page.getByRole('button', { name: 'TNR / Jest Script' }).click();
    await page.screenshot({ path: resolve(destination, 'jest-suggestion.png'), animations: 'disabled' });
    if (failures.length) throw new Error(`Browser page errors: ${failures.join(' | ')}`);
    console.log(JSON.stringify({ captured: ['dashboard.png','projects.png','tickets.png','workflow-logs.png','settings.png','review.png','jest-suggestion.png'], viewport: '1600x1000', deviceScaleFactor: 1.5, data: 'synthetic docs demo', browser: 'Microsoft Edge' }));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
