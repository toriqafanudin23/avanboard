import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../../test/matchMedia';
import { GraphWorkspace } from './GraphWorkspace';

describe('GraphWorkspace (Fase 6)', () => {
  it('menampilkan persamaan awal, contoh, titik penting, garis singgung, luas, dan parameter', () => {
    installMatchMedia(() => false);
    render(<GraphWorkspace onClose={vi.fn()} onPlaceOnBoard={vi.fn()} />);

    expect(screen.getByRole('region', { name: 'Panel Grafik' })).toBeInTheDocument();
    expect(screen.getByLabelText('Persamaan 1')).toHaveValue('y = x^2 - 4');
    expect(screen.getByText('(−2, 0)')).toBeInTheDocument();
    expect(screen.getByText('(2, 0)')).toBeInTheDocument();

    // Tambah persamaan berparameter memunculkan slider a, b, c (K16)
    fireEvent.change(screen.getByLabelText('Persamaan 1'), { target: { value: 'y = ax^2 + bx + c' } });
    expect(screen.getByLabelText('Slider parameter a')).toBeInTheDocument();
    expect(screen.getByLabelText('Slider parameter b')).toBeInTheDocument();
    expect(screen.getByLabelText('Slider parameter c')).toBeInTheDocument();

    // Aktifkan garis singgung dan luas (K15)
    fireEvent.click(screen.getByRole('button', { name: 'Garis singgung' }));
    expect(screen.getByLabelText('Nilai x garis singgung')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Luas' }));
    expect(screen.getByLabelText('Batas bawah luas')).toBeInTheDocument();
  });

  it('mode transformasi mematikan grid bawaan dan mode menulis di atas grafik punya tombol Selesai', () => {
    installMatchMedia(() => true);
    render(<GraphWorkspace onClose={vi.fn()} onPlaceOnBoard={vi.fn()} />);

    const gridBtn = screen.getByRole('button', { name: 'Grid' });
    expect(gridBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Transformasi' }));
    expect(gridBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Putar' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Menulis di atas grafik' }));
    expect(screen.getByRole('button', { name: 'Selesai' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(screen.getByRole('button', { name: 'Menulis di atas grafik' })).toBeInTheDocument();
  });

  it('pratinjau gambar membuka dialog dan Taruh di papan memanggil onPlaceOnBoard', () => {
    installMatchMedia(() => true);
    const onPlace = vi.fn();
    render(<GraphWorkspace onClose={vi.fn()} onPlaceOnBoard={onPlace} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sisipkan ke papan' }));
    expect(screen.getByRole('dialog', { name: 'Pratinjau gambar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unduh SVG' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Taruh di papan' }));
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace.mock.calls[0]?.[0]).toContain('<svg');
  });
});
