/**
 * Safely resolves a relative public asset path against document.baseURI
 * so the same static build works identically on GitHub Pages ("/<repo>/"),
 * root domains ("/"), and localhost without leading-slash 404s.
 */
export function resolveAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\.?\//, '');
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(clean, document.baseURI).href;
  }
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}

export const IMAGES = {
  stageBg: 'assets/images/stage-bg.jpg',
  finaleBg: 'assets/images/finale-bg.jpg',
  logoOval: 'assets/images/logo-oval.png',
  logoWordmark: 'assets/images/logo-wordmark.png',
  strikeX: 'assets/images/strike-x.png',
  clapIcon: 'assets/images/clap-icon.png',
  muteIcon: 'assets/images/mute-icon.svg',
  soundIcon: 'assets/images/sound-icon.svg',
} as const;

export function getViewUrl(view: 'all' | 'tv' | 'host'): string {
  const url = new URL(window.location.href);
  if (view === 'all') {
    url.searchParams.delete('view');
  } else {
    url.searchParams.set('view', view);
  }
  return url.toString();
}

export function getInitialViewMode(): 'all' | 'tv' | 'host' {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view')?.toLowerCase();
  if (view === 'tv') return 'tv';
  if (view === 'host') return 'host';
  return 'all';
}
