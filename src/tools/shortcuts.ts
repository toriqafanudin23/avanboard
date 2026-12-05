import { currentPlatform, type Platform } from './platform';

export type ToolId = 'pen' | 'highlighter' | 'eraser' | 'select' | 'lasso' | 'shape' | 'pan' | 'laser';

export type ShortcutAction =
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'copy' }
  | { type: 'paste' }
  | { type: 'delete' }
  | { type: 'escape' }
  | { type: 'tool'; tool: ToolId }
  | { type: 'cut' }
  | { type: 'selectAll' }
  | { type: 'duplicate' }
  | { type: 'group' }
  | { type: 'ungroup' }
  /** Putar yang terpilih 90 derajat (Shift = berlawanan arah jarum jam). */
  | { type: 'rotate'; dir: 1 | -1 }
  | { type: 'save' }
  | { type: 'color'; index: number }
  | { type: 'width'; delta: 1 | -1 }
  | { type: 'zoom'; dir: 'in' | 'out' | 'reset' }
  /** Tekan L: ketuk = nyala/mati, tahan = laser sementara. */
  | { type: 'laser' }
  /** Tahan spasi: geser sementara. */
  | { type: 'holdPan' }
  /** Panah: geser yang terpilih (dx, dy dalam -1..1), tanpa seleksi kiri/kanan pindah halaman. */
  | { type: 'arrow'; dx: number; dy: number; far: boolean }
  | { type: 'page'; dir: 1 | -1 }
  | { type: 'newPage'; duplicate: boolean }
  | { type: 'graph' }
  | { type: 'insert' }
  | { type: 'fullscreen' }
  /** Lihat semua: muat seluruh isi papan ke layar. */
  | { type: 'fitAll' }
  | { type: 'help' };

export interface KeyLikeEvent {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  isComposing?: boolean;
  /** Posisi fisik tombol (KeyA, Digit1, BracketLeft), untuk tata letak non-Latin. */
  code?: string;
  getModifierState?: (key: string) => boolean;
  target?: EventTarget | null;
}

function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

const ASCII_ALNUM = /^[a-z0-9]$/i;

/**
 * Nilai tombol huruf kecil. Huruf dan angka ASCII lewat `event.key` (menghormati Dvorak/Colemak);
 * selain itu jatuh ke `event.code` (Cyrillic, Arab, Yunani; AZERTY untuk angka hanya tanpa Shift).
 */
export function resolveKey(event: Pick<KeyLikeEvent, 'key' | 'code' | 'shiftKey'>): string {
  const { key, code = '' } = event;
  if (key.length > 1) return key.toLowerCase();
  if (ASCII_ALNUM.test(key)) return key.toLowerCase();
  if (key === '[' || key === ']') return key;
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1].toLowerCase();
  if (!event.shiftKey) {
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
    if (digit) return digit[1];
  }
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  return key.toLowerCase();
}

/** Modifier utama platform (⌘ di Mac, Ctrl lainnya). Alt dan AltGraph menggugurkan (AltGr dilaporkan sebagai Ctrl+Alt). */
export function hasPrimaryModifier(event: KeyLikeEvent, platform: Platform): boolean {
  if (event.altKey || event.getModifierState?.('AltGraph')) return false;
  return platform === 'mac' ? Boolean(event.metaKey) && !event.ctrlKey : Boolean(event.ctrlKey) && !event.metaKey;
}

/** Tombol, tautan, dan widget lain memakai spasi dan panah sendiri. */
function isWidgetTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { closest?: (selector: string) => unknown };
  if (typeof el.closest !== 'function') return false;
  return (
    el.closest(
      'button, a[href], [role="menuitem"], [role="tab"], [role="slider"], [role="radio"], [role="switch"], [role="dialog"], [role="listbox"]',
    ) !== null
  );
}

/** Pemetaan pintasan papan ketik untuk alat dan aksi riwayat/seleksi. */
export function resolveBoardShortcut(event: KeyLikeEvent, platform: Platform = currentPlatform()): ShortcutAction | null {
  if (event.isComposing) return null;

  const key = resolveKey(event);
  const mod = hasPrimaryModifier(event, platform);

  // Ctrl/⌘+S menyimpan juga saat mengetik di kolom isian (rumus, judul).
  if (mod && key === 's') return { type: 'save' };

  if (isEditableTarget(event.target)) return null;

  // Ctrl atau ⌘ ditekan tetapi bukan modifier utama (AltGr, Ctrl di Mac, tombol Windows): bukan pintasan.
  if (!mod && (event.metaKey || event.ctrlKey)) return null;

  if (mod) {
    if (key === 'z') return event.shiftKey ? { type: 'redo' } : { type: 'undo' };
    // ⌘Y di Mac milik Riwayat peramban.
    if (key === 'y') return platform === 'mac' ? null : { type: 'redo' };
    if (key === 'c') return { type: 'copy' };
    if (key === 'x') return { type: 'cut' };
    if (key === 'v') return { type: 'paste' };
    if (key === 'a') return { type: 'selectAll' };
    if (key === 'd') return { type: 'duplicate' };
    if (key === 'g') return event.shiftKey ? { type: 'ungroup' } : { type: 'group' };
    return null;
  }

  if (event.altKey) return null;

  if (key === 'delete' || key === 'backspace') return { type: 'delete' };
  if (key === 'escape') return { type: 'escape' };

  if (key.length === 1 && key >= '1' && key <= '6') return { type: 'color', index: Number(key) - 1 };

  switch (key) {
    case 'p':
      return { type: 'tool', tool: 'pen' };
    case 'e':
      return { type: 'tool', tool: 'eraser' };
    case 's':
      return { type: 'tool', tool: 'select' };
    case 'q':
      return { type: 'tool', tool: 'lasso' };
    case 'r':
      return { type: 'rotate', dir: event.shiftKey ? -1 : 1 };
    case 'h':
      return { type: 'tool', tool: 'pan' };
    case 'l':
      return { type: 'laser' };
    case 'm':
      return { type: 'tool', tool: 'highlighter' };
    case 'b':
      return { type: 'tool', tool: 'shape' };
    case '[':
      return { type: 'width', delta: -1 };
    case ']':
      return { type: 'width', delta: 1 };
    case '+':
    case '=':
      return { type: 'zoom', dir: 'in' };
    case '-':
    case '_':
      return { type: 'zoom', dir: 'out' };
    case '0':
      return { type: 'zoom', dir: 'reset' };
    case 'n':
      return { type: 'newPage', duplicate: Boolean(event.shiftKey) };
    case 'pageup':
      return { type: 'page', dir: -1 };
    case 'pagedown':
      return { type: 'page', dir: 1 };
    case 'g':
      return { type: 'graph' };
    case 'i':
      return { type: 'insert' };
    case 'f':
      return { type: 'fullscreen' };
    case 'a':
      return { type: 'fitAll' };
    case '?':
    case 'f1':
      return { type: 'help' };
    case ' ':
    case 'spacebar':
      return isWidgetTarget(event.target) ? null : { type: 'holdPan' };
    case 'arrowleft':
      return isWidgetTarget(event.target) ? null : { type: 'arrow', dx: -1, dy: 0, far: Boolean(event.shiftKey) };
    case 'arrowright':
      return isWidgetTarget(event.target) ? null : { type: 'arrow', dx: 1, dy: 0, far: Boolean(event.shiftKey) };
    case 'arrowup':
      return isWidgetTarget(event.target) ? null : { type: 'arrow', dx: 0, dy: -1, far: Boolean(event.shiftKey) };
    case 'arrowdown':
      return isWidgetTarget(event.target) ? null : { type: 'arrow', dx: 0, dy: 1, far: Boolean(event.shiftKey) };
    default:
      return null;
  }
}

/** Deteksi apakah PointerEvent berasal dari tombol samping atau ujung penghapus pena. */
export function isPenEraserButton(event: {
  pointerType?: string;
  button?: number;
  buttons?: number;
}): boolean {
  if (event.pointerType !== 'pen') return false;
  const buttons = event.buttons ?? 0;
  return event.button === 5 || event.button === 2 || (buttons & 32) !== 0 || (buttons & 2) !== 0;
}
