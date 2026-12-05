import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installMatchMedia } from '../test/matchMedia';
import { WIDE_MIN_WIDTH_PX } from './layout';
import { useLayout } from './useLayout';

describe('useLayout', () => {
  it("mengembalikan 'wide' bila matches true", () => {
    installMatchMedia(() => true);
    const { result } = renderHook(() => useLayout());
    expect(result.current).toBe('wide');
  });

  it("mengembalikan 'phone' bila matches false", () => {
    installMatchMedia(() => false);
    const { result } = renderHook(() => useLayout());
    expect(result.current).toBe('phone');
  });

  it("jatuh ke 'phone' tanpa melempar bila matchMedia tidak ada", () => {
    expect(typeof window.matchMedia).not.toBe('function');
    const { result } = renderHook(() => useLayout());
    expect(result.current).toBe('phone');
  });

  it("render ulang menjadi 'wide' saat event change memberi true", () => {
    let matches = false;
    const { fire } = installMatchMedia(() => matches);
    const { result } = renderHook(() => useLayout());
    expect(result.current).toBe('phone');
    act(() => {
      matches = true;
      fire();
    });
    expect(result.current).toBe('wide');
  });

  it.each([
    [WIDE_MIN_WIDTH_PX, 'wide'],
    [WIDE_MIN_WIDTH_PX - 1, 'phone'],
  ])('lebar %i px menghasilkan %s (batas bawah inklusif)', (width, expected) => {
    installMatchMedia(() => width >= WIDE_MIN_WIDTH_PX);
    const { result } = renderHook(() => useLayout());
    expect(result.current).toBe(expected);
  });
});
