import type { BroadcastBannerEvent } from '../types/game';

interface BroadcastBannerProps {
  banner: BroadcastBannerEvent | null;
  isPureTvDisplay?: boolean;
}

function getBannerBadgeIcon(kind: BroadcastBannerEvent['kind']): string {
  switch (kind) {
    case 'faceoff':
      return '⚡';
    case 'steal':
      return '🔥';
    case 'award':
      return '🏆';
    case 'multiplier':
      return '★';
    case 'cleared':
      return '✨';
    default:
      return '●';
  }
}

/**
 * Non-blocking prime-time TV broadcast lower-third ribbon.
 * Anchored in the bottom stage safe corridor so revealed answer tiles are never obscured.
 * Keyed by banner.id and auto-fades cleanly after ~2.4s via pure GPU animation.
 */
export function BroadcastBanner({ banner, isPureTvDisplay = false }: BroadcastBannerProps) {
  if (!banner) return null;

  return (
    <div
      key={banner.id}
      className={`broadcast-banner-wrap ${isPureTvDisplay ? 'is-pure-tv' : 'is-solo-mode'}`}
      role="status"
      aria-live="polite"
    >
      <div className={`broadcast-banner-ribbon kind-${banner.kind}`}>
        <div className="broadcast-banner-sheen" aria-hidden="true" />
        <span className="broadcast-banner-icon" aria-hidden="true">
          {getBannerBadgeIcon(banner.kind)}
        </span>
        <div className="broadcast-banner-copy">
          <span className="broadcast-banner-title">{banner.title}</span>
          {banner.subtitle && (
            <span className="broadcast-banner-subtitle">{banner.subtitle}</span>
          )}
        </div>
      </div>
    </div>
  );
}
