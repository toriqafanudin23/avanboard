import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createVideoElement, fitMediaDimensions, parseVideoLink, resolveVideoSource } from './index';
import { InsertDialog } from '../ui/insert/InsertDialog';

vi.mock('./pdf', () => ({
  loadPdfDocument: vi.fn(async () => ({
    pageCount: 2,
    renderPage: vi.fn(async (pageNum: number) => ({
      dataUrl: `data:image/png;base64,page${pageNum}`,
      width: 600,
      height: 800,
    })),
    destroy: vi.fn(),
  })),
}));

describe('insert helpers', () => {
  it('menskalakan dimensi media secara proporsional sesuai zoom', () => {
    const dim = fitMediaDimensions(1600, 800, 400, 2);
    expect(dim.width).toBeCloseTo(200);
    expect(dim.height).toBeCloseTo(100);
  });

  it('membuat VideoElement terpusat pada koordinat dunia', () => {
    const el = createVideoElement({
      id: 'v-1',
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'YouTube',
      centerWorldX: 500,
      centerWorldY: 300,
      zoom: 1,
    });
    expect(el.kind).toBe('video');
    expect(el.title).toBe('YouTube');
    expect(el.x + el.width / 2).toBeCloseTo(500);
    expect(el.y + el.height / 2).toBeCloseTo(300);
  });
});

describe('parseVideoLink', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1'],
    ['https://youtu.be/dQw4w9WgXcQ?t=1m30s', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&start=90'],
    ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1'],
    ['youtube.com/embed/dQw4w9WgXcQ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1'],
    ['https://vimeo.com/76979871', 'vimeo', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['https://www.dailymotion.com/video/x8abc12', 'dailymotion', 'https://www.dailymotion.com/embed/video/x8abc12'],
    ['https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', 'drive', 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview'],
    ['https://contoh.id/materi/eksperimen.mp4', 'file', 'https://contoh.id/materi/eksperimen.mp4'],
  ])('mengenali %s', (input, provider, embed) => {
    const link = parseVideoLink(input);
    expect(link?.provider).toBe(provider);
    expect(link?.embedUrl).toBe(embed);
  });

  it.each(['', 'bukan tautan', 'https://contoh.id/halaman', 'https://www.youtube.com/', 'javascript:alert(1)', 'https://youtu.be/pendek'])(
    'menolak %s',
    (input) => {
      expect(parseVideoLink(input)).toBeNull();
    },
  );

  it('tetap memutar tautan blob lama sebagai berkas', () => {
    expect(resolveVideoSource('blob:lama').provider).toBe('file');
  });
});

describe('InsertDialog', () => {
  it('berpindah tab PDF, merender halaman, dan menangkap halaman ke papan', async () => {
    const onInsertImage = vi.fn();
    const onInsertVideo = vi.fn();
    const onClose = vi.fn();

    render(
      <InsertDialog
        open
        onClose={onClose}
        onInsertImage={onInsertImage}
        onInsertVideo={onInsertVideo}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'PDF' }));
    const pdfInput = screen.getByLabelText('Pilih berkas PDF');
    const file = new File(['%PDF-1.4'], 'modul.pdf', { type: 'application/pdf' });
    fireEvent.change(pdfInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Hal. 1 / 2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Halaman PDF berikutnya' }));
    await waitFor(() => {
      expect(screen.getByText('Hal. 2 / 2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Tangkap ke papan' }));
    expect(onInsertImage).toHaveBeenCalledWith({
      src: 'data:image/png;base64,page2',
      naturalWidth: 600,
      naturalHeight: 800,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('menyisipkan video lewat tautan dan menolak tautan tak dikenal', () => {
    const onInsertVideo = vi.fn();
    const onClose = vi.fn();
    render(<InsertDialog open onClose={onClose} onInsertImage={vi.fn()} onInsertVideo={onInsertVideo} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Video' }));
    expect(screen.queryByLabelText('Pilih berkas video')).toBeNull();
    const button = screen.getByRole('button', { name: 'Sisipkan video' });
    expect(button).toBeDisabled();

    const input = screen.getByLabelText('Tautan video');
    fireEvent.change(input, { target: { value: 'https://contoh.id/halaman' } });
    expect(screen.getByText(/Tautan belum dikenali/)).toBeInTheDocument();
    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    expect(screen.getByText('Terdeteksi: YouTube')).toBeInTheDocument();
    fireEvent.click(button);

    expect(onInsertVideo).toHaveBeenCalledWith({
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'YouTube',
    });
    expect(onClose).toHaveBeenCalled();
  });
});
