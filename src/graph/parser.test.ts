import { describe, expect, it } from 'vitest';
import { normalizeMathExpression, parseEquation } from './parser';

describe('normalizeMathExpression & parseEquation', () => {
  it('mengonversi unicode pangkat, minus, perkalian tersirat, dan LaTeX', () => {
    expect(normalizeMathExpression('x² − 4')).toBe('x^2 - 4');
    expect(normalizeMathExpression('ax^2 + bx + c')).toBe('a*x^2 + b*x + c');
    expect(normalizeMathExpression('\\sin x + \\sqrt{x}')).toBe('sin(x) + sqrt(x)');
    expect(normalizeMathExpression('\\frac{1}{2}x')).toBe('((1)/(2))*x');
  });

  it('mem-parse fungsi eksplisit y = f(x) dan mendeteksi parameter a, b, c', () => {
    const res = parseEquation('eq1', 'y = ax^2 + bx + c');
    expect(res.ok).toBe(true);
    if (!res.ok || res.curve.kind !== 'function') return;
    expect(res.curve.params).toEqual(['a', 'b', 'c']);
    expect(res.curve.fn(2, { a: 1, b: -2, c: -3 })).toBe(-3);
  });

  it('mem-parse garis vertikal x = 3 dan persamaan implisit x^2 + y^2 = 9', () => {
    const vert = parseEquation('eq2', 'x = 3');
    expect(vert.ok).toBe(true);
    if (vert.ok && vert.curve.kind === 'vertical') {
      expect(vert.curve.xValue()).toBe(3);
    }

    const circle = parseEquation('eq3', 'x^2 + y^2 = 9');
    expect(circle.ok).toBe(true);
    if (circle.ok && circle.curve.kind === 'implicit') {
      expect(circle.curve.fn(3, 0)).toBe(0);
      expect(circle.curve.fn(0, 3)).toBe(0);
      expect(circle.curve.fn(0, 0)).toBe(-9);
    }
  });

  it('mengembalikan error untuk persamaan tidak lengkap atau kosong', () => {
    expect(parseEquation('e1', '').ok).toBe(false);
    expect(parseEquation('e2', 'y = ').ok).toBe(false);
    expect(parseEquation('e3', 'y = x = 1').ok).toBe(false);
  });
});
