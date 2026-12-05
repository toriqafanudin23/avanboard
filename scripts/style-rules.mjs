// Aturan "tanpa CSS tambalan". Murni: tidak membaca disk, supaya mudah diuji.

const CSS_ALLOWED = new Set(['src/ui/tokens.css', 'src/ui/base.css']);
const CSS_FILE = /\.(css|scss|sass|less)$/;
const CODE_FILE = /\.(ts|tsx)$/;
const TEST_FILE = /\.test\.[^/]+$/;

// #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(, rgba(, hsl(, hsla(
const COLOR_RE =
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])|\b(?:rgb|hsl)a?\(/;
// Kelas bernilai sembarang bersatuan: text-[13px], h-[2rem], w-[100vw]
const SIZE_RE = /-\[[^\]]*(?:px|rem|em|vh|vw)\]/;
// shadow-md, drop-shadow-lg, ... kecuali shadow-none
const SHADOW_RE = /\bshadow-(?!none\b)/;

/**
 * @typedef {{ path: string, line: number, rule: 'css-di-luar-token' | 'warna-literal' | 'ukuran-literal' | 'bayangan', text: string }} Violation
 * @param {{ path: string, content: string }[]} files
 * @returns {Violation[]}
 */
export function checkStyleViolations(files) {
  /** @type {Violation[]} */
  const violations = [];

  for (const file of files) {
    const path = file.path.replaceAll('\\', '/');

    if (CSS_FILE.test(path)) {
      if (path.startsWith('src/') && !CSS_ALLOWED.has(path)) {
        violations.push({
          path,
          line: 1,
          rule: 'css-di-luar-token',
          text: 'berkas CSS hanya boleh src/ui/tokens.css dan src/ui/base.css',
        });
      }
      continue;
    }

    if (!CODE_FILE.test(path) || TEST_FILE.test(path)) continue;

    file.content.split(/\r?\n/).forEach((raw, index) => {
      const text = raw.trim();
      const line = index + 1;
      if (COLOR_RE.test(raw)) violations.push({ path, line, rule: 'warna-literal', text });
      if (SIZE_RE.test(raw)) violations.push({ path, line, rule: 'ukuran-literal', text });
      if (SHADOW_RE.test(raw)) violations.push({ path, line, rule: 'bayangan', text });
    });
  }

  return violations;
}
