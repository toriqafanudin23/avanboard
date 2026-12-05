import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { Kanvas } from './Kanvas';

describe('Kanvas', () => {
  it('menampilkan kanvas berlabel dan zoom 100%', () => {
    installFakeCanvas();
    render(<Kanvas />);
    expect(screen.getByRole('img', { name: 'Kanvas papan tulis' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atur ulang zoom, sekarang 100%' })).toHaveTextContent('100%');
  });

  it('kanvas memakai kelas .kanvas (touch-action: none)', () => {
    installFakeCanvas();
    render(<Kanvas />);
    expect(screen.getByRole('img', { name: 'Kanvas papan tulis' })).toHaveClass('kanvas');
  });

  it('Perbesar menaikkan zoom, Atur ulang mengembalikannya', () => {
    const fake = installFakeCanvas();
    render(<Kanvas />);
    fake.resize(300, 200);
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('125%');
    fireEvent.click(screen.getByRole('button', { name: 'Perkecil' }));
    fireEvent.click(screen.getByRole('button', { name: 'Perkecil' }));
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('80%');
    fireEvent.click(screen.getByRole('button', { name: /Atur ulang zoom/ }));
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('100%');
  });

  it('tombol dimatikan di batas zoom', () => {
    const fake = installFakeCanvas();
    render(<Kanvas />);
    fake.resize(300, 200);
    for (let i = 0; i < 20; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(screen.getByRole('button', { name: 'Perbesar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('800%');
    for (let i = 0; i < 40; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Perkecil' }));
    expect(screen.getByRole('button', { name: 'Perkecil' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('10%');
  });

  it('dibongkar bersih: tidak ada frame tertinggal', () => {
    const fake = installFakeCanvas();
    const { unmount } = render(<Kanvas />);
    fake.resize(300, 200);
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(fake.pendingFrames()).toBe(1);
    unmount();
    expect(fake.pendingFrames()).toBe(0);
  });
});
