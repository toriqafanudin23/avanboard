import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  loadPdfDocument,
  measureImageSize,
  parseVideoLink,
  readFileAsDataUrl,
  type LoadedPdfDocument,
} from '../../insert';
import { Dialog } from '../components/Dialog';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  ImageFileIcon,
  InsertIcon,
  LinkIcon,
  PasteIcon,
  PdfFileIcon,
  UploadIcon,
  VideoIcon,
  WarningIcon,
} from '../icons';
import { cx, iconButtonVariants } from '../variants';

export type InsertTab = 'image' | 'pdf' | 'video';

export interface InsertImagePayload {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface InsertVideoPayload {
  src: string;
  title: string;
}

export interface InsertDialogProps {
  open: boolean;
  onClose: () => void;
  onInsertImage: (payload: InsertImagePayload) => void;
  onInsertVideo: (payload: InsertVideoPayload) => void;
}

const TABS: readonly { id: InsertTab; label: string; icon: typeof ImageFileIcon }[] = [
  { id: 'image', label: 'Gambar', icon: ImageFileIcon },
  { id: 'pdf', label: 'PDF', icon: PdfFileIcon },
  { id: 'video', label: 'Video', icon: VideoIcon },
];

export function InsertDialog({ open, onClose, onInsertImage, onInsertVideo }: InsertDialogProps) {
  const [tab, setTab] = useState<InsertTab>('image');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [videoUrl, setVideoUrl] = useState('');
  const videoLink = useMemo(() => parseVideoLink(videoUrl), [videoUrl]);
  const videoInvalid = videoUrl.trim().length > 0 && !videoLink;

  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<LoadedPdfDocument | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [pdfPreview, setPdfPreview] = useState<{ dataUrl: string; width: number; height: number } | null>(null);

  useEffect(() => {
    return () => {
      pdfRef.current?.destroy();
      pdfRef.current = null;
    };
  }, []);

  const renderPdfPage = async (doc: LoadedPdfDocument, pageNum: number) => {
    setBusy(true);
    setError(null);
    try {
      const rendered = await doc.renderPage(pageNum, 1.5);
      setPdfPage(pageNum);
      setPdfPreview(rendered);
    } catch {
      setError('Gagal merender halaman PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const src = await readFileAsDataUrl(file);
      const { width, height } = await measureImageSize(src);
      onInsertImage({ src, naturalWidth: width, naturalHeight: height });
      onClose();
    } catch {
      setError('Gagal membaca berkas gambar.');
    } finally {
      setBusy(false);
    }
  };

  const handlePdfFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    pdfRef.current?.destroy();
    pdfRef.current = null;
    setPdfPreview(null);
    setPdfTotalPages(0);
    try {
      const doc = await loadPdfDocument(file);
      pdfRef.current = doc;
      setPdfTotalPages(doc.pageCount);
      await renderPdfPage(doc, 1);
    } catch {
      setError('Gagal membuka berkas PDF.');
      setBusy(false);
    }
  };

  const handleCapturePdfPage = () => {
    if (!pdfPreview) return;
    onInsertImage({
      src: pdfPreview.dataUrl,
      naturalWidth: pdfPreview.width,
      naturalHeight: pdfPreview.height,
    });
    onClose();
  };

  const handleInsertVideo = () => {
    if (!videoLink) return;
    onInsertVideo({ src: videoLink.url, title: videoLink.label });
    setVideoUrl('');
    onClose();
  };

  const handlePasteVideoUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setVideoUrl(text.trim());
      setError(null);
    } catch {
      setError('Tidak bisa membaca papan klip. Tempel tautan secara manual pada kolom.');
    }
  };

  return (
    <Dialog
      open={open}
      title="Sisipkan ke papan"
      onClose={onClose}
      className="max-w-md wide:max-w-lg"
      icon={<InsertIcon />}
    >
      <div className="flex flex-col gap-3">
        <div role="tablist" aria-label="Jenis sisipan" className="flex gap-1.5 rounded-pill border border-line bg-chip p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={iconButtonVariants(
                { tone: tab === t.id ? 'active' : 'default', size: 'compact' },
                'flex-1 gap-1.5',
              )}
            >
              <t.icon className="size-4" />
              {t.label}
            </button>
          ))}
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-panel border border-pen-merah bg-surface px-3 py-2 text-xs text-pen-merah"
          >
            <WarningIcon className="size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        {tab === 'image' ? (
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-chip p-4">
            <div className="flex items-center gap-2 text-sm text-ink">
              <ImageFileIcon className="size-5 shrink-0 text-accent" />
              <span>Pilih berkas gambar (PNG, JPG, WebP, SVG) untuk ditaruh di papan.</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => imageInputRef.current?.click()}
              className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5 self-start whitespace-nowrap')}
            >
              <UploadIcon className="size-4 shrink-0" />
              {busy ? 'Memuat...' : 'Pilih gambar'}
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              aria-label="Pilih berkas gambar"
              hidden
              tabIndex={-1}
              disabled={busy}
              onChange={(e) => void handleImageFile(e)}
            />
          </div>
        ) : null}

        {tab === 'pdf' ? (
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-chip p-4">
            <div className="flex items-center gap-2 text-sm text-ink">
              <PdfFileIcon className="size-5 shrink-0 text-accent" />
              <span>Tangkap halaman PDF sebagai gambar bersih di papan.</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => pdfInputRef.current?.click()}
              className={iconButtonVariants(
                { tone: pdfPreview ? 'default' : 'primary', size: 'compact' },
                cx('gap-1.5 self-start whitespace-nowrap', pdfPreview && 'border border-line bg-surface'),
              )}
            >
              <UploadIcon className="size-4 shrink-0" />
              {busy ? 'Memuat...' : pdfPreview ? 'Ganti PDF' : 'Pilih PDF'}
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Pilih berkas PDF"
              hidden
              tabIndex={-1}
              disabled={busy}
              onChange={(e) => void handlePdfFile(e)}
            />

            {pdfPreview && pdfTotalPages > 0 ? (
              <div className="flex flex-col gap-2">
                <div className="flex max-h-60 items-center justify-center overflow-hidden rounded-panel border border-line bg-surface p-2">
                  <img
                    src={pdfPreview.dataUrl}
                    alt={`Pratinjau halaman ${pdfPage}`}
                    className="max-h-56 w-auto object-contain"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Halaman PDF sebelumnya"
                      disabled={busy || pdfPage <= 1}
                      onClick={() => {
                        if (pdfRef.current) void renderPdfPage(pdfRef.current, pdfPage - 1);
                      }}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <ChevronLeftIcon />
                    </button>
                    <span className="px-2 text-xs font-medium text-ink-muted">
                      Hal. {pdfPage} / {pdfTotalPages}
                    </span>
                    <button
                      type="button"
                      aria-label="Halaman PDF berikutnya"
                      disabled={busy || pdfPage >= pdfTotalPages}
                      onClick={() => {
                        if (pdfRef.current) void renderPdfPage(pdfRef.current, pdfPage + 1);
                      }}
                      className={iconButtonVariants({ tone: 'default', size: 'control' })}
                    >
                      <ChevronRightIcon />
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCapturePdfPage}
                    className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5')}
                  >
                    <CheckIcon className="size-4" />
                    Tangkap ke papan
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'video' ? (
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-chip p-4">
            <div className="flex items-center gap-2 text-sm text-ink">
              <VideoIcon className="size-5 shrink-0 text-accent" />
              <span>Tempel tautan video (YouTube, Vimeo, Dailymotion, Google Drive, atau berkas .mp4/.webm).</span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-muted">Tautan video</span>
              <div className="flex items-center gap-2">
                <div
                  className={`flex h-control-phone min-w-0 flex-1 items-center gap-2 rounded-pill border bg-surface px-3 wide:h-control-wide ${
                    videoInvalid ? 'border-pen-merah' : 'border-line focus-within:border-accent'
                  }`}
                >
                  <LinkIcon className="size-4 shrink-0 text-ink-muted" />
                  <input
                    type="url"
                    inputMode="url"
                    value={videoUrl}
                    aria-label="Tautan video"
                    aria-invalid={videoInvalid}
                    placeholder="https://www.youtube.com/watch?v=..."
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleInsertVideo();
                    }}
                    className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-placeholder focus:outline-none"
                  />
                  {videoUrl ? (
                    <button
                      type="button"
                      aria-label="Hapus tautan"
                      onClick={() => setVideoUrl('')}
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:bg-chip"
                    >
                      <CloseIcon className="size-4" />
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label="Tempel dari papan klip"
                  onClick={() => void handlePasteVideoUrl()}
                  className={iconButtonVariants({ tone: 'default', size: 'control' }, 'shrink-0 border border-line bg-surface')}
                >
                  <PasteIcon />
                </button>
              </div>
            </label>

            {videoLink ? (
              <p className="flex items-center gap-1.5 text-xs font-medium text-saved">
                <CheckIcon className="size-4" />
                Terdeteksi: {videoLink.label}
              </p>
            ) : null}
            {videoInvalid ? (
              <p className="flex items-center gap-1.5 text-xs text-pen-merah">
                <WarningIcon className="size-4 shrink-0" />
                Tautan belum dikenali. Pastikan tautan YouTube, Vimeo, Dailymotion, Google Drive, atau berkas video.
              </p>
            ) : null}

            <p className="text-xs text-ink-muted">
              Video diputar lewat internet. Papan tetap tersimpan offline, tetapi video baru tampil saat ada koneksi.
            </p>

            <button
              type="button"
              disabled={!videoLink}
              onClick={handleInsertVideo}
              className={iconButtonVariants({ tone: 'primary', size: 'compact' }, 'gap-1.5 self-end')}
            >
              <VideoIcon className="size-4" />
              Sisipkan video
            </button>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
