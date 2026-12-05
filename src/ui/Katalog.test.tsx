import { render, screen } from '@testing-library/react';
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

  it('menampilkan satu tombol contoh', () => {
    installMatchMedia(() => false);
    render(<Katalog />);
    expect(screen.getByRole('button', { name: 'Tombol contoh' })).toBeInTheDocument();
  });
});
