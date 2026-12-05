import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FormulaWorkspace } from './FormulaWorkspace';
import { renderLatexToHtml } from './katexRenderer';
import { insertTemplateAtCursor } from './templates';

describe('formula templates & KaTeX renderer', () => {
  it('menyisipkan templat pada posisi kursor', () => {
    const res = insertTemplateAtCursor('y =  + 1', 4, 4, '\\frac{a}{b}');
    expect(res.nextValue).toBe('y = \\frac{a}{b} + 1');
    expect(res.nextCursor).toBe(15);
  });

  it('merender LaTeX dengan KaTeX tanpa error dan menangani sintaks salah secara aman', () => {
    const ok = renderLatexToHtml('x^2 + y^2 = r^2');
    expect(ok.error).toBeNull();
    expect(ok.html).toContain('katex');

    const bad = renderLatexToHtml('\\frac{1}{');
    expect(bad.error).not.toBeNull();
    expect(bad.html).toContain('katex');
  });
});

describe('FormulaWorkspace', () => {
  it('memilih templat, mengubah warna/ukuran, dan mengirim rumus ke papan', () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    render(<FormulaWorkspace open onClose={onClose} onSubmit={onSubmit} />);

    const textarea = screen.getByLabelText('Ekspresi LaTeX') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Integral' }));
    expect(textarea.value).toContain('\\int_{a}^{b}');

    fireEvent.click(screen.getByRole('button', { name: 'Warna Biru' }));
    fireEvent.click(screen.getByRole('button', { name: 'Besar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Taruh di papan' }));

    expect(onSubmit).toHaveBeenCalledWith({
      latex: '\\int_{a}^{b} f(x)\\,dx',
      color: 'biru',
      fontSize: 38,
    });
  });
});

describe('ikon templat rumus', () => {
  it('setiap tombol templat memiliki ikon', () => {
    render(<FormulaWorkspace open onClose={vi.fn()} onSubmit={vi.fn()} />);
    for (const name of ['Pecahan', 'Pangkat', 'Akar', 'Akar-n', 'Rumus ABC', 'Integral', 'Sigma', 'Limit', 'Turunan', 'Matriks 2x2', 'Trigonometri', 'Logaritma']) {
      expect(screen.getByRole('button', { name }).querySelector('svg')).not.toBeNull();
    }
  });
});
