import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { App } from './App';

afterEach(() => {
  window.location.hash = '';
});

describe('App', () => {
  it('menampilkan judul Papan Tulis', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Papan Tulis' })).toBeInTheDocument();
  });

  it('menampilkan Katalog bila hash #/katalog', () => {
    window.location.hash = '#/katalog';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Katalog' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Papan Tulis' })).not.toBeInTheDocument();
  });

  it('menampilkan Kanvas bila hash #/kanvas', () => {
    installFakeCanvas();
    window.location.hash = '#/kanvas';
    render(<App />);
    expect(screen.getByRole('img', { name: 'Kanvas papan tulis' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Papan Tulis' })).not.toBeInTheDocument();
  });

  it('halaman awal punya tautan ke kanvas dan katalog', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Buka kanvas' })).toHaveAttribute('href', '#/kanvas');
    expect(screen.getByRole('link', { name: 'Katalog' })).toHaveAttribute('href', '#/katalog');
  });
});
