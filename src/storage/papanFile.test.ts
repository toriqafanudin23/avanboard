import { describe, expect, it } from 'vitest';
import { createInitialDocument } from '../doc/pages';
import { parsePapanFile, serializePapanFile } from './papanFile';

describe('papanFile', () => {
  it('bolak-balik serializePapanFile dan parsePapanFile menjaga keutuhan dokumen', () => {
    const doc = createInitialDocument('papan-uji', 12345);
    const raw = serializePapanFile(doc, 99999);
    const parsed = parsePapanFile(raw);
    expect(parsed).toEqual(doc);
  });

  it('menolak berkas .papan yang bukan JSON atau format salah', () => {
    expect(() => parsePapanFile('{rusak')).toThrow(/JSON/);
    expect(() => parsePapanFile('{"format":"lain","version":1}')).toThrow(/tidak dikenali/);
    expect(() =>
      parsePapanFile(
        JSON.stringify({
          format: 'papan-tulis',
          version: 1,
          document: { id: 'x', version: 1, pages: [] },
        }),
      ),
    ).toThrow(/kosong/);
  });
});
