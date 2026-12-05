import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
});
