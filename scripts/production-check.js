/**
 * Production readiness checks aligned with the actual CI pipeline and Vercel deployment.
 * Run with: npm run check:production
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const checks = [
  ['TypeScript', ['run', 'type-check']],
  ['ESLint', ['run', 'lint']],
  ['Dependency audit (high/critical)', ['run', 'security:audit']],
  ['Unit tests', ['run', 'test']],
  ['Integration tests', ['run', 'test:integration']],
  ['Production build', ['run', 'build:prod']],
];

let failed = 0;
for (const [name, args] of checks) {
  console.log(`\n▶ ${name}`);
  const result = spawnSync(npm, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  });
  if (result.error) {
    console.error(`✗ ${name}: ${result.error.message}`);
    failed++;
  } else if (result.status !== 0) {
    console.error(`✗ ${name}: exited with status ${result.status ?? 'unknown'}`);
    failed++;
  } else {
    console.log(`✓ ${name}`);
  }
}

const vercelConfigPath = path.resolve('vercel.json');
let vercelConfigValid = false;
if (existsSync(vercelConfigPath)) {
  try {
    const config = JSON.parse(await (await import('node:fs/promises')).readFile(vercelConfigPath, 'utf8'));
    vercelConfigValid = Array.isArray(config.headers) &&
      config.headers.some(rule => rule.source === '/(.*)' &&
        Array.isArray(rule.headers) &&
        rule.headers.some(header => header.key === 'Content-Security-Policy') &&
        rule.headers.some(header => header.key === 'X-Frame-Options'));
  } catch (error) {
    console.error('✗ Vercel configuration is invalid:', error);
  }
}
if (!vercelConfigValid) {
  console.error('✗ Vercel response security headers are missing or invalid');
  failed++;
} else {
  console.log('✓ Vercel response security headers configured');
}

const distIndex = path.resolve('dist/index.html');
const assetsDir = path.resolve('dist/assets');
if (!existsSync(distIndex) || !existsSync(assetsDir)) {
  console.error('✗ Production output is missing dist/index.html or dist/assets');
  failed++;
} else {
  const jsFiles = readdirSync(assetsDir).filter(file => file.endsWith('.js'));
  const totalJsBytes = jsFiles.reduce((total, file) => total + statSync(path.join(assetsDir, file)).size, 0);
  console.log(`✓ Build output: ${jsFiles.length} JS chunks, ${(totalJsBytes / 1024 / 1024).toFixed(2)} MiB raw JS`);
}

console.log(`\nProduction check: ${failed === 0 ? 'PASS' : 'FAIL'} (${checks.length + 2 - failed}/${checks.length + 2} checks passed)`);
process.exitCode = failed === 0 ? 0 : 1;
