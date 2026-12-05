import katex from 'katex';
import 'katex/dist/katex.min.css';

export interface KatexRenderResult {
  html: string;
  error: string | null;
}

/** Render ekspresi LaTeX ke HTML memakai KaTeX (offline, tanpa jaringan). */
export function renderLatexToHtml(latex: string): KatexRenderResult {
  const trimmed = latex.trim();
  if (!trimmed) {
    return { html: '', error: null };
  }
  try {
    const html = katex.renderToString(trimmed, {
      displayMode: true,
      throwOnError: true,
      strict: false,
    });
    return { html, error: null };
  } catch (err) {
    const html = katex.renderToString(trimmed, {
      displayMode: true,
      throwOnError: false,
      strict: false,
    });
    const message = err instanceof Error ? err.message : 'Sintaks LaTeX tidak valid';
    return { html, error: message };
  }
}

/**
 * Ukur ukuran asli rumus (piksel layar) dengan merender KaTeX di luar layar.
 * Mengembalikan null bila ukuran tidak bisa diukur (mis. lingkungan uji tanpa tata letak).
 */
export function measureFormulaSize(latex: string, fontSize: number): { width: number; height: number } | null {
  if (typeof document === 'undefined') return null;
  const { html } = renderLatexToHtml(latex);
  if (!html) return null;
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position:fixed;left:-10000px;top:0;visibility:hidden;display:inline-block;width:max-content;font-size:${fontSize}px;`;
  probe.innerHTML = html;
  document.body.appendChild(probe);
  try {
    const target = probe.querySelector('.katex') ?? probe;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { width: rect.width, height: rect.height };
  } finally {
    probe.remove();
  }
}
