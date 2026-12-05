import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { evaluateBudget } from './bundle-budget.mjs';

const DIST = 'dist';
const manifestPath = join(DIST, '.vite', 'manifest.json');

function fail(message) {
  console.error(`check-bundle: ${message}`);
  process.exit(1);
}

if (!existsSync(manifestPath)) {
  fail(`${manifestPath} tidak ada. Jalankan "npm run build" dulu (vite.config.ts harus build.manifest: true).`);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const budget = JSON.parse(readFileSync('budget.json', 'utf8'));

// Chunk awal = entri + semua `imports` statis (turun berantai). `dynamicImports` tidak dihitung.
const initialKeys = new Set();
function markInitial(key) {
  const chunk = manifest[key];
  if (!chunk || initialKeys.has(key)) return;
  initialKeys.add(key);
  for (const dep of chunk.imports ?? []) markInitial(dep);
}
for (const [key, chunk] of Object.entries(manifest)) {
  if (chunk.isEntry) markInitial(key);
}

const assets = [];
for (const [key, chunk] of Object.entries(manifest)) {
  if (!chunk.file.endsWith('.js')) continue;
  const filePath = join(DIST, chunk.file);
  if (!existsSync(filePath)) fail(`${filePath} ada di manifest tapi tidak ada di disk`);
  assets.push({
    name: chunk.file,
    gzipBytes: gzipSync(readFileSync(filePath)).length,
    initial: initialKeys.has(key),
  });
}

for (const asset of assets) {
  const tag = asset.initial ? 'awal ' : 'malas';
  console.log(`  [${tag}] ${asset.name}: ${(asset.gzipBytes / 1024).toFixed(1)} KB gzip`);
}

const result = evaluateBudget(assets, budget);
if (!result.ok) fail(result.message);
console.log(`check-bundle: ok. ${result.message}`);
