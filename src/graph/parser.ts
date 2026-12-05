import { compile, parse } from 'mathjs';
import type { ParsedCurve } from './types';

export interface GraphExample {
  label: string;
  source: string;
}

export const GRAPH_EXAMPLES: readonly GraphExample[] = [
  { label: 'Parabola', source: 'y = x^2 - 4' },
  { label: 'Garis lurus', source: 'y = 2x + 1' },
  { label: 'Sinus', source: 'y = sin(x)' },
  { label: 'Lingkaran', source: 'x^2 + y^2 = 9' },
  { label: 'Eksponen', source: 'y = 2^x' },
  { label: 'Akar', source: 'y = sqrt(x)' },
];

const FUNCS: Record<string, string> = {
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  sec: 'sec',
  csc: 'csc',
  ln: 'log',
  log: 'log10',
  exp: 'exp',
};

const KNOWN_FUNCTIONS = new Set([...Object.values(FUNCS), 'sqrt', 'abs', 'nthRoot']);
const RESERVED_SYMBOLS = new Set([...KNOWN_FUNCTIONS, 'x', 'y', 'pi', 'e', 'i', 'tau', 'phi']);

const SUPERSCRIPTS: Record<string, string> = {
  '⁰': '^0',
  '¹': '^1',
  '²': '^2',
  '³': '^3',
  '⁴': '^4',
  '⁵': '^5',
  '⁶': '^6',
  '⁷': '^7',
  '⁸': '^8',
  '⁹': '^9',
};

function readGroup(s: string, start: number): { content: string; end: number } {
  if (s[start] !== '{') throw new Error('Kurung kurawal { } diharapkan');
  let depth = 0;
  for (let i = start; i < s.length; i += 1) {
    if (s[i] === '{') depth += 1;
    else if (s[i] === '}' && --depth === 0) return { content: s.slice(start + 1, i), end: i + 1 };
  }
  throw new Error('Kurung kurawal tidak seimbang');
}

const skip = (s: string, i: number) => {
  while (s[i] === ' ') i += 1;
  return i;
};

function replaceFrac(input: string): string {
  let s = input;
  for (let guard = 0; guard < 100; guard += 1) {
    const idx = s.indexOf('\\frac');
    if (idx === -1) return s;
    const a = readGroup(s, skip(s, idx + 5));
    const b = readGroup(s, skip(s, a.end));
    s = `${s.slice(0, idx)}((${a.content})/(${b.content}))${s.slice(b.end)}`;
  }
  throw new Error('Pecahan terlalu bersarang');
}

function replaceSqrt(input: string): string {
  let s = input;
  for (let guard = 0; guard < 100; guard += 1) {
    const idx = s.indexOf('\\sqrt');
    if (idx === -1) return s;
    let i = skip(s, idx + 5);
    let n: string | null = null;
    if (s[i] === '[') {
      const close = s.indexOf(']', i);
      if (close === -1) throw new Error('Kurung siku akar tidak ditutup');
      n = s.slice(i + 1, close);
      i = skip(s, close + 1);
    }
    const g = readGroup(s, i);
    const rep = n === null ? `sqrt(${g.content})` : `nthRoot(${g.content},${n})`;
    s = s.slice(0, idx) + rep + s.slice(g.end);
  }
  throw new Error('Akar terlalu bersarang');
}

/** Ubah masukan LaTeX atau matematika biasa menjadi ekspresi mathjs. */
export function normalizeMathExpression(raw: string): string {
  let s = raw
    .replace(/\$/g, '')
    .replace(/[²³⁰¹⁴⁵⁶⁷⁸⁹]/g, (ch) => SUPERSCRIPTS[ch] ?? ch)
    .replace(/−|–/g, '-')
    .replace(/\\(left|right|displaystyle|quad|qquad|,|;|!|:)/g, '')
    .replace(/\\ /g, ' ')
    .replace(/\\[dt]frac/g, '\\frac')
    .replace(/\\cdot|\\times|×/g, '*')
    .replace(/\\div|÷/g, '/')
    .replace(/\\pi(?![a-zA-Z])|π/g, 'pi');

  s = replaceSqrt(replaceFrac(s));

  s = s.replace(
    /([A-Za-z0-9.)])?\\(arcsin|arccos|arctan|sin|cos|tan|cot|sec|csc|ln|log|exp)(?![a-zA-Z])/g,
    (_, pre: string | undefined, n: string) => `${pre ? `${pre}*` : ''}${FUNCS[n]}`,
  );
  s = s.replace(/\b(asin|acos|atan|sin|cos|tan|cot|sec|csc|log10|log|exp)\s+([A-Za-z0-9.]+)/g, '$1($2)');

  let open = false;
  s = s.replace(/\|/g, () => {
    open = !open;
    return open ? 'abs(' : ')';
  });
  s = s.replace(/\{/g, '(').replace(/\}/g, ')');

  const leftover = s.match(/\\([A-Za-z]*)/);
  if (leftover) throw new Error(`Perintah belum didukung: \\${leftover[1]}`);

  // Perkalian tersirat antar huruf: ax -> a*x, kecuali nama fungsi & pi
  s = s.replace(/[A-Za-z]+/g, (tok) => (tok === 'pi' || KNOWN_FUNCTIONS.has(tok) ? tok : tok.split('').join('*')));
  // 2x -> 2*x, 2(x) -> 2*(x), x(x+1) -> x*(x+1), )( -> )*(; nama fungsi dibiarkan
  s = s.replace(/(\d)([A-Za-z(])/g, '$1*$2');
  s = s.replace(/([A-Za-z_][A-Za-z0-9_]*|[0-9.]+|\))\s*\(/g, (m, head: string) =>
    head === ')' || !KNOWN_FUNCTIONS.has(head) ? `${head}*(` : m,
  );
  // x^2y -> x^2*y
  s = s.replace(/(\))\s*([A-Za-z0-9])/g, '$1*$2');

  s = s.trim();
  if (!s) throw new Error('Ekspresi kosong');
  return s;
}

export function extractSymbolParams(expr: string): string[] {
  const node = parse(expr);
  const found = new Set<string>();
  node.traverse((n) => {
    if (n.type === 'SymbolNode' && 'name' in n && typeof n.name === 'string') {
      if (!RESERVED_SYMBOLS.has(n.name) && /^[A-Za-z]$/.test(n.name)) {
        found.add(n.name);
      }
    }
  });
  return [...found].sort();
}

export type ParseEquationResult =
  | { ok: true; curve: ParsedCurve }
  | { ok: false; error: string };

/** Parse satu baris persamaan (`y = ...`, `x = ...`, `F(x,y) = G(x,y)`, atau ekspresi langsung). */
export function parseEquation(id: string, source: string): ParseEquationResult {
  const trimmed = source.trim();
  if (!trimmed) return { ok: false, error: 'Persamaan kosong' };

  try {
    const eqParts = trimmed.split('=');
    if (eqParts.length > 2) {
      return { ok: false, error: 'Terlalu banyak tanda sama dengan' };
    }

    if (eqParts.length === 1) {
      const rhs = normalizeMathExpression(eqParts[0]);
      const params = extractSymbolParams(rhs);
      const compiled = compile(rhs);
      return {
        ok: true,
        curve: {
          kind: 'function',
          id,
          source,
          params,
          fn: (x, paramValues) => {
            const val: unknown = compiled.evaluate({ ...paramValues, x });
            return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
          },
        },
      };
    }

    const lhsRaw = eqParts[0].trim();
    const rhsRaw = eqParts[1].trim();
    if (!lhsRaw || !rhsRaw) return { ok: false, error: 'Persamaan belum lengkap' };

    const lhs = normalizeMathExpression(lhsRaw);
    const rhs = normalizeMathExpression(rhsRaw);

    if (lhs === 'y' && !extractAllSymbols(rhs).has('y')) {
      const params = extractSymbolParams(rhs);
      const compiled = compile(rhs);
      return {
        ok: true,
        curve: {
          kind: 'function',
          id,
          source,
          params,
          fn: (x, paramValues) => {
            const val: unknown = compiled.evaluate({ ...paramValues, x });
            return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
          },
        },
      };
    }

    if (lhs === 'x' && !extractAllSymbols(rhs).has('x')) {
      const params = extractSymbolParams(rhs);
      const compiled = compile(rhs);
      return {
        ok: true,
        curve: {
          kind: 'vertical',
          id,
          source,
          params,
          xValue: (paramValues) => {
            const val: unknown = compiled.evaluate({ ...paramValues });
            return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
          },
        },
      };
    }

    const implicitExpr = `(${lhs}) - (${rhs})`;
    const params = extractSymbolParams(implicitExpr);
    const compiled = compile(implicitExpr);
    return {
      ok: true,
      curve: {
        kind: 'implicit',
        id,
        source,
        params,
        fn: (x, y, paramValues) => {
          const val: unknown = compiled.evaluate({ ...paramValues, x, y });
          return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
        },
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Persamaan tidak valid' };
  }
}

function extractAllSymbols(expr: string): Set<string> {
  const node = parse(expr);
  const out = new Set<string>();
  node.traverse((n) => {
    if (n.type === 'SymbolNode' && 'name' in n && typeof n.name === 'string') {
      out.add(n.name);
    }
  });
  return out;
}
