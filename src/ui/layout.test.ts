import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WIDE_MIN_WIDTH_PX, WIDE_QUERY } from './layout';

describe('layout', () => {
  it('WIDE_MIN_WIDTH_PX sama dengan --breakpoint-wide di tokens.css', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/ui/tokens.css'), 'utf8');
    const match = /--breakpoint-wide:\s*(\d+)px;/.exec(css);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBe(WIDE_MIN_WIDTH_PX);
  });

  it('WIDE_QUERY memuat lebar titik pindah', () => {
    expect(WIDE_QUERY).toContain(`${WIDE_MIN_WIDTH_PX}px`);
    expect(WIDE_QUERY).toContain('min-width');
  });
});
