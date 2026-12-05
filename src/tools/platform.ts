export type Platform = 'mac' | 'windows' | 'linux' | 'other';

export interface NavigatorLike {
  platform?: string;
  userAgent?: string;
  userAgentData?: { platform?: string };
}

function fromText(text: string | undefined): Platform | null {
  if (!text) return null;
  if (/mac|iphone|ipad|ipod/i.test(text)) return 'mac';
  if (/win/i.test(text)) return 'windows';
  if (/android|cros|linux|x11/i.test(text)) return 'linux';
  return null;
}

/** Platform dari navigator: userAgentData.platform, lalu platform, lalu userAgent. Tidak dikenal: 'other'. */
export function detectPlatform(nav: NavigatorLike | undefined): Platform {
  if (!nav) return 'other';
  return fromText(nav.userAgentData?.platform) ?? fromText(nav.platform) ?? fromText(nav.userAgent) ?? 'other';
}

let cached: Platform | null = null;

/** Platform perangkat ini, dihitung sekali. 'other' bila tidak ada navigator. */
export function currentPlatform(): Platform {
  if (cached === null) cached = detectPlatform((globalThis as { navigator?: NavigatorLike }).navigator);
  return cached;
}
