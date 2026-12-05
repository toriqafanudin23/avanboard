import { describe, expect, it } from 'vitest';
import { checkStyleViolations } from './style-rules.mjs';

const tsx = (content, path = 'src/ui/Contoh.tsx') => [{ path, content }];
const rules = (violations) => violations.map((v) => v.rule);

describe('checkStyleViolations', () => {
  it('berkas CSS di luar token adalah css-di-luar-token dan menyebut berkasnya', () => {
    const result = checkStyleViolations([{ path: 'src/ui/flat.css', content: '' }]);
    expect(result).toHaveLength(1);
    expect(result[0].rule).toBe('css-di-luar-token');
    expect(result[0].path).toBe('src/ui/flat.css');
  });

  it('tokens.css dan base.css lolos', () => {
    const result = checkStyleViolations([
      { path: 'src/ui/tokens.css', content: '--color-accent: #6d3fd0;' },
      { path: 'src/ui/base.css', content: 'body { color: #000; }' },
    ]);
    expect(result).toHaveLength(0);
  });

  it('warna literal di className memberi nomor baris', () => {
    const content = 'const a = 1;\nconst b = 2;\n<div className="bg-[#fff]" />';
    const result = checkStyleViolations(tsx(content));
    expect(result).toContainEqual(expect.objectContaining({ rule: 'warna-literal', line: 3 }));
  });

  it.each(['#abc', '#abcd', '#aabbcc', '#aabbccdd', 'rgb(0, 0, 0)', 'rgba(0,0,0,.5)', 'hsl(10 20% 30%)'])(
    '%s adalah warna-literal',
    (literal) => {
      expect(rules(checkStyleViolations(tsx(`const c = "${literal}";`)))).toContain('warna-literal');
    },
  );

  it('hash biasa bukan warna', () => {
    expect(checkStyleViolations(tsx("const h = '#/katalog';"))).toHaveLength(0);
  });

  it.each(['text-[13px]', 'h-[2rem]', 'w-[100vw]', 'wide:h-[44px]'])('%s adalah ukuran-literal', (cls) => {
    expect(rules(checkStyleViolations(tsx(`<div className="${cls}" />`)))).toEqual(['ukuran-literal']);
  });

  it('shadow-md adalah bayangan, shadow-none lolos', () => {
    expect(rules(checkStyleViolations(tsx('<div className="shadow-md" />')))).toEqual(['bayangan']);
    expect(checkStyleViolations(tsx('<div className="shadow-none" />'))).toHaveLength(0);
  });

  it('kelas berbasis token lolos', () => {
    const content = '<div className="bg-accent text-ink wide:h-control-wide h-control-phone rounded-pill" />';
    expect(checkStyleViolations(tsx(content))).toHaveLength(0);
  });

  it('warna dan ukuran di berkas tes diabaikan', () => {
    const content = 'const c = "#fff"; const k = "text-[13px] shadow-md";';
    expect(checkStyleViolations(tsx(content, 'src/ui/Contoh.test.tsx'))).toHaveLength(0);
  });

  it('path Windows dinormalkan', () => {
    const result = checkStyleViolations([{ path: 'src\\ui\\flat.css', content: '' }]);
    expect(rules(result)).toEqual(['css-di-luar-token']);
  });
});
