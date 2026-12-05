import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(resolve(process.cwd(), 'src/ui', name), 'utf8');

const TOKENS: [string, string][] = [
  ['--color-accent', '#6d3fd0'],
  ['--color-accent-soft', '#efe9fc'],
  ['--color-ink', '#2a2933'],
  ['--color-ink-muted', '#4b4a57'],
  ['--color-placeholder', '#c9c7d4'],
  ['--color-surface', '#ffffff'],
  ['--color-chip', '#f4f3f8'],
  ['--color-line', '#e4e2ec'],
  ['--color-grid', '#eceaf2'],
  ['--color-saved', '#16a34a'],
  ['--color-pen-hitam', '#1c1c28'],
  ['--color-pen-ungu', '#7c3aed'],
  ['--color-pen-biru', '#2563eb'],
  ['--color-pen-merah', '#dc2626'],
  ['--color-pen-hijau', '#16a34a'],
  ['--color-pen-oranye', '#ea580c'],
  ['--breakpoint-wide', '768px'],
  ['--spacing-control-phone', '40px'],
  ['--spacing-control-wide', '44px'],
  ['--radius-pill', '9999px'],
  ['--radius-panel', '16px'],
];

describe('tokens.css', () => {
  const css = read('tokens.css');

  it.each(TOKENS)('mendefinisikan %s: %s', (name, value) => {
    expect(css).toContain(`${name}: ${value};`);
  });

  it('memuat tailwindcss dan blok @theme static (agar token terbaca dari JS)', () => {
    expect(css).toContain('@import "tailwindcss";');
    expect(css).toMatch(/@theme static \{/);
  });
});

describe('tanpa bayangan', () => {
  it.each(['tokens.css', 'base.css'])('%s tidak memuat box-shadow', (name) => {
    expect(read(name)).not.toMatch(/box-shadow/);
  });
});
