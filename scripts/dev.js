#!/usr/bin/env node
/**
 * Dev launcher — loads .env.local into process.env before spawning Next.js
 * This ensures env vars are available even when Next.js worker processes
 * don't inherit them properly in certain environments.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync, spawn } = require('child_process');

const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

// Run setup first (it's async so we use spawn + wait for exit)
const setup = spawnSync(process.execPath, [path.join(__dirname, 'setup.js')], {
  stdio: 'inherit',
  env: process.env,
});
if (setup.status !== 0) process.exit(setup.status ?? 1);

// Then start Next.js dev server
const next = spawn(
  path.join(__dirname, '..', 'node_modules', '.bin', 'next'),
  ['dev'],
  { stdio: 'inherit', env: process.env, cwd: path.join(__dirname, '..') }
);
next.on('exit', code => process.exit(code ?? 0));
