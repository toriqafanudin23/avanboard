import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installMatchMedia } from '../test/matchMedia';
import { Katalog } from './Katalog';

describe('Katalog', () => {
  it.each(['hitam', 'ungu', 'biru', 'merah', 'hijau', 'oranye'])('menampilkan swatch Pena %s', (nama) => {
    installMatchMedia(() => false);
    render(<Katalog />);
    expect(screen.getByRole('img', { name: `Pena ${nama}` })).toBeInTheDocument();
  });

  it('menampilkan tepat enam swatch pena', () => {
    installMatchMedia(() => false);
    render(<Katalog />);
    expect(screen.getAllByRole('img')).toHaveLength(6);
  });

  it('menampilkan layout aktif', () => {
    installMatchMedia(() => false);
    render(<Katalog />);
    expect(screen.getByText('Layout: phone')).toBeInTheDocument();
  });

  it('menampilkan layout wide bila layar lebar', () => {
    installMatchMedia(() => true);
    render(<Katalog />);
    expect(screen.getByText('Layout: wide')).toBeInTheDocument();
  });

  it('menampilkan satu tombol contoh dan contoh komponen dasar', () => {
    installMatchMedia(() => false);
    render(<Katalog />);
    expect(screen.getByRole('button', { name: 'Tombol contoh' })).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Contoh pil ponsel' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Contoh popover' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Panel contoh' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Contoh bottom sheet' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Buka dialog' }));
    expect(screen.getByRole('dialog', { name: 'Dialog contoh' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog', { name: 'Dialog contoh' })).not.toBeInTheDocument();
  });
});
