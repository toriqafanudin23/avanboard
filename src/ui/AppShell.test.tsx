import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installMatchMedia } from '../test/matchMedia';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('merender anak', () => {
    render(
      <AppShell>
        <p>isi halaman</p>
      </AppShell>,
    );
    expect(screen.getByText('isi halaman')).toBeInTheDocument();
  });

  it.each([
    [false, 'phone'],
    [true, 'wide'],
  ])('matches %s memberi data-layout %s', (matches, expected) => {
    installMatchMedia(() => matches);
    const { container } = render(
      <AppShell>
        <p>isi</p>
      </AppShell>,
    );
    expect(container.firstElementChild).toHaveAttribute('data-layout', expected);
  });

  it("jatuh ke 'phone' bila matchMedia tidak ada", () => {
    const { container } = render(
      <AppShell>
        <p>isi</p>
      </AppShell>,
    );
    expect(container.firstElementChild).toHaveAttribute('data-layout', 'phone');
  });
});
