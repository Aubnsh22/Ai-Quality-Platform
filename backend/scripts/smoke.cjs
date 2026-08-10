require('dotenv').config();

const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const apiUrl = (process.env.SMOKE_API_URL || 'http://localhost:8080').replace(/\/$/, '');

async function expectStatus(path, expected, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, options);
  if (response.status !== expected) {
    const body = await response.text();
    throw new Error(`${path}: expected ${expected}, received ${response.status}: ${body.slice(0, 240)}`);
  }
  return response;
}

async function run() {
  await expectStatus('/health', 200);
  await expectStatus('/api/dashboard/overview', 401);

  const user = await prisma.user.findFirst({ orderBy: [{ role: 'asc' }, { id: 'asc' }] });
  if (!user) throw new Error('No workspace user exists for the authenticated smoke test');
  const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? null : 'local-development-only-secret');
  if (!secret) throw new Error('JWT_SECRET is required for the production smoke test');
  const token = jwt.sign({ userId: user.id, role: user.role, email: user.email }, secret, { expiresIn: '2m' });
  const headers = { Authorization: `Bearer ${token}` };

  const overview = await expectStatus('/api/dashboard/overview', 200, { headers });
  const payload = await overview.json();
  if (!payload.metrics || !Array.isArray(payload.trend) || !Array.isArray(payload.repositoryHealth)) {
    throw new Error('Dashboard overview response does not match the expected contract');
  }

  if (user.role === 'ADMIN') await expectStatus('/api/users', 200, { headers });
  console.log(`Smoke test passed: health, JWT guard, dashboard contract${user.role === 'ADMIN' ? ', admin directory' : ''}.`);
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());

