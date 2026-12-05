/** Titik pindah ponsel -> layar lebar. Harus sama dengan `--breakpoint-wide` di tokens.css. */
export const WIDE_MIN_WIDTH_PX = 768;
export const WIDE_QUERY = `(min-width: ${WIDE_MIN_WIDTH_PX}px)`;
export type Layout = 'phone' | 'wide';
