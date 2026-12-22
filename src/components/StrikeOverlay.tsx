import type { StrikeFlash } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface StrikeOverlayProps {
  strikeFlash: StrikeFlash | null;
}

export function StrikeOverlay({ strikeFlash }: StrikeOverlayProps) {
  if (!strikeFlash) return null;

  const strikeUrl = resolveAssetUrl(IMAGES.strikeX);
  const items = Array.from({ length: strikeFlash.count }, (_, idx) => idx);

  return (
    <div
      key={strikeFlash.id}
      className="strike-overlay"
      role="alert"
      aria-live="assertive"
      aria-label={
        strikeFlash.isStealMiss
          ? 'Steal attempt missed'
          : `Strike ${strikeFlash.count} of 3`
      }
    >
      <div className="strike-overlay-backdrop" />
      <div className="strike-overlay-content">
        <div className={`strike-overlay-row count-${strikeFlash.count}`}>
          {items.map((idx) => (
            <img
              key={idx}
              src={strikeUrl}
              alt="X"
              className="strike-overlay-x"
              style={{ animationDelay: `${idx * 60}ms` }}
              draggable={false}
            />
          ))}
        </div>
        {strikeFlash.isStealMiss && (
          <div className="strike-overlay-badge">STEAL MISSED!</div>
        )}
      </div>
    </div>
  );
}
