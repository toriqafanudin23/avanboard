export interface FormulaTemplate {
  id: string;
  label: string;
  snippet: string;
}

export const FORMULA_TEMPLATES: readonly FormulaTemplate[] = [
  { id: 'frac', label: 'Pecahan', snippet: '\\frac{a}{b}' },
  { id: 'pow', label: 'Pangkat', snippet: 'x^{n}' },
  { id: 'sqrt', label: 'Akar', snippet: '\\sqrt{x}' },
  { id: 'nroot', label: 'Akar-n', snippet: '\\sqrt[n]{x}' },
  { id: 'abc', label: 'Rumus ABC', snippet: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { id: 'integral', label: 'Integral', snippet: '\\int_{a}^{b} f(x)\\,dx' },
  { id: 'sigma', label: 'Sigma', snippet: '\\sum_{i=1}^{n} a_i' },
  { id: 'limit', label: 'Limit', snippet: '\\lim_{x \\to a} f(x)' },
  { id: 'deriv', label: 'Turunan', snippet: '\\frac{dy}{dx}' },
  { id: 'matrix', label: 'Matriks 2x2', snippet: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { id: 'trig', label: 'Trigonometri', snippet: '\\sin^2\\theta + \\cos^2\\theta = 1' },
  { id: 'log', label: 'Logaritma', snippet: '\\log_{a}(b)' },
];

export function insertTemplateAtCursor(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string,
): { nextValue: string; nextCursor: number } {
  const start = Math.max(0, Math.min(value.length, selectionStart));
  const end = Math.max(start, Math.min(value.length, selectionEnd));
  const nextValue = value.slice(0, start) + snippet + value.slice(end);
  return {
    nextValue,
    nextCursor: start + snippet.length,
  };
}
