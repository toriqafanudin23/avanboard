import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { Penyetel } from './Penyetel';

describe('Penyetel', () => {
  it('menampilkan slider minCutoff, beta, thinning, streamline dan area uji', () => {
    installFakeCanvas();
    render(<Penyetel />);
    expect(screen.getByRole('heading', { name: 'Penyetel Filter Goresan' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Area uji goresan' })).toHaveClass('kanvas');
    expect(screen.getByLabelText(/minCutoff/)).toHaveValue('4');
    expect(screen.getByLabelText(/beta/)).toHaveValue('0.03');
    expect(screen.getByLabelText(/thinning/)).toHaveValue('0.5');
    expect(screen.getByLabelText(/streamline/)).toHaveValue('0.4');
  });

  it('memutar ulang contoh JSON dan memperbarui statistik titik', () => {
    const fake = installFakeCanvas();
    render(<Penyetel />);
    fake.resize(400, 300);

    fireEvent.click(screen.getByRole('button', { name: 'Muat contoh' }));
    fake.flushFrames();

    expect(screen.getByText(/Goresan: 1/)).toBeInTheDocument();
    expect(screen.getByText(/Titik mentah: 12/)).toBeInTheDocument();

    // Mengubah slider memutar ulang rekaman aktif
    fireEvent.change(screen.getByLabelText(/minCutoff/), { target: { value: '8' } });
    expect(screen.getByLabelText(/minCutoff/)).toHaveValue('8');
    fireEvent.click(screen.getByRole('button', { name: 'Kembalikan bawaan' }));
    expect(screen.getByLabelText(/minCutoff/)).toHaveValue('4');
  });

  it('menampilkan pesan kesalahan bila JSON tidak valid', () => {
    installFakeCanvas();
    render(<Penyetel />);
    fireEvent.change(screen.getByLabelText('JSON Rekaman Masukan'), { target: { value: '{rusak' } });
    fireEvent.click(screen.getByRole('button', { name: 'Putar ulang' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('tombol Rekam beralih ke Hentikan rekam lalu mengekspor JSON', () => {
    const fake = installFakeCanvas();
    render(<Penyetel />);
    fake.resize(400, 300);

    fireEvent.click(screen.getByRole('button', { name: 'Rekam' }));
    expect(screen.getByRole('button', { name: 'Hentikan rekam' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hentikan rekam' }));
    expect(screen.getByRole('button', { name: 'Rekam' })).toBeInTheDocument();
    expect(screen.getByLabelText('JSON Rekaman Masukan')).toHaveValue(
      JSON.stringify({ version: 1, camera: { x: -40, y: -40, zoom: 1 }, events: [] }, null, 2),
    );
  });
});
