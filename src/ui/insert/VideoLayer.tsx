import { useEffect, useState } from 'react';
import type { Camera } from '../../canvas/camera';
import type { VideoElement } from '../../doc/types';
import { resolveVideoSource } from '../../insert/video';
import { ExternalLinkIcon, VideoIcon, WifiOffIcon } from '../icons';

export interface VideoLayerProps {
  videos: readonly VideoElement[];
  camera: Camera;
  interactive: boolean;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Lapisan DOM untuk merender objek video (tautan YouTube dkk.) mengikuti posisi dan zoom kamera. */
export function VideoLayer({ videos, camera, interactive }: VideoLayerProps) {
  const online = useOnline();
  if (videos.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {videos.map((el) => {
        const left = (el.x - camera.x) * camera.zoom;
        const top = (el.y - camera.y) * camera.zoom;
        const width = el.width * camera.zoom;
        const height = el.height * camera.zoom;
        const source = resolveVideoSource(el.src);
        const isLocalBlob = el.src.startsWith('blob:');
        const needsInternet = !isLocalBlob;

        return (
          <div
            key={`${el.id}-${el.version}`}
            className="absolute overflow-hidden rounded-panel border border-line bg-chip"
            style={{
              left: `${left}px`,
              top: `${top}px`,
              width: `${width}px`,
              height: `${height}px`,
              transform: el.rotation !== 0 ? `rotate(${el.rotation}rad)` : undefined,
              transformOrigin: 'center center',
              pointerEvents: interactive ? 'auto' : 'none',
            }}
          >
            {needsInternet && !online ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-ink-muted">
                <WifiOffIcon className="size-6" />
                <p className="text-xs font-medium">Video butuh internet</p>
                <p className="line-clamp-1 text-xs text-placeholder">{el.title}</p>
              </div>
            ) : source.provider === 'file' ? (
              <video src={source.embedUrl} title={el.title} controls playsInline className="h-full w-full object-contain" />
            ) : (
              <iframe
                src={source.embedUrl}
                title={el.title || source.label}
                loading="lazy"
                allow="fullscreen; picture-in-picture; encrypted-media; autoplay"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
                className="h-full w-full border-0"
              />
            )}
            {interactive && source.provider !== 'file' ? (
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Buka ${source.label} di tab baru`}
                className="absolute top-1.5 right-1.5 inline-flex size-7 items-center justify-center rounded-pill border border-line bg-surface text-ink-muted hover:text-accent"
              >
                <ExternalLinkIcon className="size-4" />
              </a>
            ) : null}
            {!interactive && !(needsInternet && !online) ? (
              <span
                aria-hidden="true"
                className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-pill border border-line bg-surface px-2 py-0.5 text-xs text-ink-muted"
              >
                <VideoIcon className="size-3.5" />
                Alat Geser untuk memutar
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
