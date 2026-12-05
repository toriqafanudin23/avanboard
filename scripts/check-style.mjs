import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { checkStyleViolations } from './style-rules.mjs';

const SCAN = /\.(css|scss|sass|less|ts|tsx)$/;

function walk(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full));
    else if (SCAN.test(entry.name)) found.push(full);
  }
  return found;
}

const root = process.cwd();
const files = walk(join(root, 'src')).map((full) => ({
  path: relative(root, full).split(sep).join('/'),
  content: readFileSync(full, 'utf8'),
}));

const violations = checkStyleViolations(files);

if (violations.length > 0) {
  for (const v of violations) console.error(`${v.path}:${v.line} [${v.rule}] ${v.text}`);
  console.error(`\ncheck-style: ${violations.length} pelanggaran`);
  process.exit(1);
}
console.log(`check-style: ok (${files.length} berkas diperiksa)`);
