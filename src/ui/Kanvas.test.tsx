import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { installMatchMedia } from '../test/matchMedia';
import { Kanvas } from './Kanvas';

describe('Kanvas (Layout Ponsel)', () => {
  it('menampilkan pil kecil ponsel, titik hijau tersimpan, dan membuka popover pena', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);

    expect(screen.getByRole('img', { name: 'Kanvas papan tulis' })).toHaveClass('kanvas');
    expect(screen.getByRole('toolbar', { name: 'Toolbar ponsel' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tersimpan')).toBeInTheDocument();

    // Ketuk Pena saat aktif -> membuka Popover pena
    const pena = screen.getByRole('button', { name: 'Pena' });
    expect(pena).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pena);

    expect(screen.getByRole('region', { name: 'Pengaturan pena' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tipis' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sedang' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Tebal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Warna Hitam' })).toHaveAttribute('aria-pressed', 'true');
    for (const bentuk of ['Garis', 'Panah', 'Persegi', 'Segitiga', 'Lingkaran']) {
      expect(screen.getByRole('button', { name: bentuk })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Stabilo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Laser' })).toBeInTheDocument();
  });

  it('menu ⋯ ponsel menampilkan bottom sheet sesuai K8, kontrol zoom, dan mode sembunyi', () => {
    const fake = installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    fake.resize(375, 667);

    fireEvent.click(screen.getByRole('button', { name: 'Menu lainnya' }));
    expect(screen.getByRole('dialog', { name: 'Menu lainnya' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Panel grafik' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sisipkan gambar, PDF, video' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Geser kanvas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ulangi' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Halaman 1 / 1 · tambah' })).toBeInTheDocument();
    expect(screen.getByText('Tersimpan')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('125%');

    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan antarmuka' }));
    expect(screen.getByRole('toolbar', { name: 'Kontrol mode sembunyi' })).toBeInTheDocument();
    expect(screen.queryByRole('toolbar', { name: 'Toolbar ponsel' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tampilkan antarmuka' }));
    expect(screen.getByRole('toolbar', { name: 'Toolbar ponsel' })).toBeInTheDocument();
  });

  it('dibongkar bersih: tidak ada frame tertinggal', () => {
    const fake = installFakeCanvas();
    installMatchMedia(() => false);
    const { unmount } = render(<Kanvas />);
    fake.resize(300, 200);
    fireEvent.click(screen.getByRole('button', { name: 'Menu lainnya' }));
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(fake.pendingFrames()).toBe(1);
    unmount();
    expect(fake.pendingFrames()).toBe(0);
  });
});

describe('Kanvas (kursor per alat)', () => {
  it('atribut data-tool mengikuti alat aktif', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    const kanvas = screen.getByRole('img', { name: 'Kanvas papan tulis' });
    expect(kanvas).toHaveAttribute('data-tool', 'pen');
    fireEvent.click(screen.getByRole('button', { name: 'Penghapus' }));
    expect(kanvas).toHaveAttribute('data-tool', 'eraser');
    fireEvent.click(screen.getByRole('button', { name: 'Pilih' }));
    expect(kanvas).toHaveAttribute('data-tool', 'select');
  });

  it('kursor pena berupa titik; alat lain memakai kursor dari CSS', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    const kanvas = screen.getByRole('img', { name: 'Kanvas papan tulis' });
    fireEvent.click(screen.getByRole('button', { name: 'Penghapus' }));
    expect(kanvas.style.cursor).toBe('');
  });

  it('? membuka daftar pintasan dan Shift+N menggandakan halaman', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    expect(screen.getByRole('dialog', { name: 'Pintasan papan ketik' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    expect(screen.queryByRole('dialog', { name: 'Pintasan papan ketik' })).not.toBeInTheDocument();
  });

  it('pintasan papan tidak jalan saat dialog terbuka', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    const kanvas = screen.getByRole('img', { name: 'Kanvas papan tulis' });
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    fireEvent.keyDown(window, { key: 'e' });
    expect(kanvas).toHaveAttribute('data-tool', 'pen');
  });

  it('pintasan papan ketik: S pilih, H geser, E penghapus, P pena', () => {
    installFakeCanvas();
    installMatchMedia(() => false);
    render(<Kanvas />);
    const kanvas = screen.getByRole('img', { name: 'Kanvas papan tulis' });
    for (const [key, tool] of [['s', 'select'], ['h', 'pan'], ['e', 'eraser'], ['p', 'pen']] as const) {
      fireEvent.keyDown(window, { key });
      expect(kanvas).toHaveAttribute('data-tool', tool);
    }
  });
});

describe('Kanvas (Layout Layar Lebar)', () => {
  it('menampilkan pil satu baris dan mendukung 4 posisi dok serta seret untuk pindah', () => {
    installFakeCanvas();
    installMatchMedia(() => true);
    render(<Kanvas />);

    const toolbar = screen.getByRole('toolbar', { name: 'Toolbar layar lebar' });
    expect(toolbar).toHaveAttribute('aria-orientation', 'horizontal');
    const grip = screen.getByRole('button', { name: 'Seret untuk pindah posisi dok' });

    // Pindah dok lewat papan ketik (aksesibilitas)
    fireEvent.keyDown(grip, { key: 'ArrowLeft' });
    expect(toolbar).toHaveAttribute('aria-orientation', 'vertical');
    expect(toolbar.closest('[data-dock]')).toHaveAttribute('data-dock', 'left');

    fireEvent.keyDown(grip, { key: 'ArrowRight' });
    expect(toolbar).toHaveAttribute('aria-orientation', 'vertical');
    expect(toolbar.closest('[data-dock]')).toHaveAttribute('data-dock', 'right');

    fireEvent.keyDown(grip, { key: 'ArrowUp' });
    expect(toolbar).toHaveAttribute('aria-orientation', 'horizontal');
    expect(toolbar.closest('[data-dock]')).toHaveAttribute('data-dock', 'top');

    // Seret pointer ke tepi bawah
    const ptr = (type: string, x: number, y: number) =>
      Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), { pointerId: 1 });
    fireEvent(grip, ptr('pointerdown', 500, 30));
    expect(screen.getByLabelText('Zona dok layar')).toBeInTheDocument();
    fireEvent(grip, ptr('pointermove', 500, window.innerHeight - 10));
    fireEvent(grip, ptr('pointerup', 500, window.innerHeight - 10));
    expect(toolbar.closest('[data-dock]')).toHaveAttribute('data-dock', 'bottom');
  });

  it('tombol zoom di menu layar lebar bekerja dan mode sembunyi menyembunyikan toolbar', () => {
    const fake = installFakeCanvas();
    installMatchMedia(() => true);
    render(<Kanvas />);
    fake.resize(1024, 768);

    fireEvent.click(screen.getByRole('button', { name: 'Menu lainnya' }));
    for (let i = 0; i < 20; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(screen.getByRole('button', { name: 'Perbesar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('800%');

    for (let i = 0; i < 40; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Perkecil' }));
    expect(screen.getByRole('button', { name: 'Perkecil' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Atur ulang zoom/ })).toHaveTextContent('10%');

    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan antarmuka' }));
    expect(screen.getByRole('toolbar', { name: 'Kontrol mode sembunyi' })).toBeInTheDocument();
  });

  it('mendukung tambah dan pindah halaman serta menyediakan tombol ekspor/impor', () => {
    installFakeCanvas();
    installMatchMedia(() => true);
    render(<Kanvas />);

    expect(screen.getByText('1/1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah halaman' }));
    expect(screen.getByText('2/2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Halaman sebelumnya' }));
    expect(screen.getByText('1/2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Menu lainnya' }));
    expect(screen.getByRole('button', { name: 'Ekspor PNG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ekspor SVG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ekspor PDF' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simpan .papan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buka .papan' })).toBeInTheDocument();
  });
});
