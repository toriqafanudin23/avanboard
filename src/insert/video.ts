import type { VideoElement } from '../doc/types';
import { fitMediaDimensions } from './image';

export type VideoProvider = 'youtube' | 'vimeo' | 'dailymotion' | 'drive' | 'file';

export interface VideoLink {
  provider: VideoProvider;
  /** Tautan asli yang sudah dirapikan (disimpan di elemen papan). */
  url: string;
  /** Alamat yang dipasang pada iframe atau elemen video. */
  embedUrl: string;
  /** Nama penyedia yang tampil di antarmuka. */
  label: string;
}

export const VIDEO_PROVIDER_LABEL: Record<VideoProvider, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  dailymotion: 'Dailymotion',
  drive: 'Google Drive',
  file: 'Berkas video',
};

const YOUTUBE_ID = /^[\w-]{11}$/;
const NUMERIC_ID = /^\d+$/;
const DAILYMOTION_ID = /^[a-zA-Z0-9]+$/;
const DRIVE_ID = /^[\w-]{10,}$/;
const FILE_EXT = /\.(mp4|m4v|webm|ogv|ogg|mov)$/i;

/** Ubah "90", "1m30s", "1h2m3s" menjadi detik. */
export function parseTimeOffset(raw: string | null): number {
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(raw);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

function make(provider: VideoProvider, url: string, embedUrl: string): VideoLink {
  return { provider, url, embedUrl, label: VIDEO_PROVIDER_LABEL[provider] };
}

function toUrl(raw: string): URL | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/**
 * Kenali tautan video. Mendukung YouTube, Vimeo, Dailymotion, Google Drive, dan
 * tautan langsung ke berkas video (.mp4, .webm, dst). Mengembalikan null bila tidak dikenali.
 */
export function parseVideoLink(raw: string): VideoLink | null {
  const url = toUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let id: string | undefined;
    if (host === 'youtu.be') id = parts[0];
    else if (parts[0] === 'watch') id = url.searchParams.get('v') ?? undefined;
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0] ?? '')) id = parts[1];

    const start = parseTimeOffset(url.searchParams.get('t') ?? url.searchParams.get('start'));
    const startQuery = start > 0 ? `&start=${start}` : '';
    if (id && YOUTUBE_ID.test(id)) {
      return make(
        'youtube',
        `https://www.youtube.com/watch?v=${id}${start > 0 ? `&t=${start}s` : ''}`,
        `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1${startQuery}`,
      );
    }
    const list = url.searchParams.get('list');
    if ((parts[0] === 'playlist' || parts[0] === 'watch') && list && /^[\w-]+$/.test(list)) {
      return make(
        'youtube',
        `https://www.youtube.com/playlist?list=${list}`,
        `https://www.youtube-nocookie.com/embed/videoseries?list=${list}&rel=0&playsinline=1`,
      );
    }
    return null;
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const idPart = host === 'player.vimeo.com' ? parts[1] : parts[0];
    if (!idPart || !NUMERIC_ID.test(idPart)) return null;
    const hash = host === 'player.vimeo.com' ? url.searchParams.get('h') : parts[1];
    const h = hash && /^[a-z0-9]+$/i.test(hash) ? `&h=${hash}` : '';
    return make('vimeo', `https://vimeo.com/${idPart}`, `https://player.vimeo.com/video/${idPart}?dnt=1${h}`);
  }

  if (host === 'dailymotion.com' || host === 'dai.ly') {
    const idPart = host === 'dai.ly' ? parts[0] : parts[0] === 'video' ? parts[1] : parts[0] === 'embed' ? parts[2] : undefined;
    const id = idPart?.split('_')[0];
    if (!id || !DAILYMOTION_ID.test(id)) return null;
    return make('dailymotion', `https://www.dailymotion.com/video/${id}`, `https://www.dailymotion.com/embed/video/${id}`);
  }

  if (host === 'drive.google.com') {
    const idx = parts.indexOf('d');
    const id = parts[0] === 'file' && idx >= 0 ? parts[idx + 1] : (url.searchParams.get('id') ?? undefined);
    if (!id || !DRIVE_ID.test(id)) return null;
    return make('drive', `https://drive.google.com/file/d/${id}/view`, `https://drive.google.com/file/d/${id}/preview`);
  }

  if (FILE_EXT.test(url.pathname)) {
    return make('file', url.toString(), url.toString());
  }
  return null;
}

/**
 * Tentukan sumber putar sebuah elemen video. Papan lama menyimpan tautan blob: dari berkas lokal;
 * tautan itu tidak bertahan setelah dimuat ulang, tetapi tetap diperlakukan sebagai berkas.
 */
export function resolveVideoSource(src: string): VideoLink {
  const parsed = parseVideoLink(src);
  if (parsed) return parsed;
  return make('file', src, src);
}

export interface CreateVideoParams {
  id: string;
  src: string;
  title: string;
  centerWorldX: number;
  centerWorldY: number;
  zoom: number;
  naturalWidth?: number;
  naturalHeight?: number;
}

export function createVideoElement(params: CreateVideoParams): VideoElement {
  const { width, height } = fitMediaDimensions(
    params.naturalWidth ?? 480,
    params.naturalHeight ?? 270,
    440,
    params.zoom,
  );
  const x = params.centerWorldX - width / 2;
  const y = params.centerWorldY - height / 2;
  return {
    kind: 'video',
    id: params.id,
    version: 1,
    anchor: null,
    src: params.src,
    title: params.title,
    x,
    y,
    width,
    height,
    rotation: 0,
    bounds: { left: x, top: y, right: x + width, bottom: y + height },
  };
}
