import type { StealTimerState, StrikeOverlayState } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface StrikeOverlayProps {
  strikeOverlay: StrikeOverlayState | null;
  stealTimer?: StealTimerState;
}

const CLOCK_RADIUS = 22;
const CLOCK_CIRCUMFERENCE = 2 * Math.PI * CLOCK_RADIUS;

export function StrikeOverlay({ strikeOverlay, stealTimer }: StrikeOverlayProps) {
  const strikeUrl = resolveAssetUrl(IMAGES.strikeX);
  const timerActive = Boolean(stealTimer?.active);

  const duration = Math.max(1, stealTimer?.duration ?? 10);
  const secondsLeft = Math.max(0, stealTimer?.secondsLeft ?? 0);
  const progress = Math.min(1, Math.max(0, secondsLeft / duration));
  const strokeDashoffset = CLOCK_CIRCUMFERENCE * (1 - progress);
  const isUrgent = timerActive && secondsLeft <= 5;

  return (
    <>
      {/* SLEEK TOP-CENTER BROADCAST STEAL COUNTDOWN CLOCK (Never obscures tiles!) */}
      {timerActive && (
        <div
          className={`steal-clock-badge ${isUrgent ? 'is-urgent' : ''}`}
          role="timer"
          aria-live="polite"
          aria-label={`Steal countdown: ${secondsLeft} seconds remaining`}
        >
          <div className="steal-clock-ring-wrap" aria-hidden="true">
            <svg viewBox="0 0 54 54" className="steal-clock-svg">
              <circle
                cx="27"
                cy="27"
                r={CLOCK_RADIUS}
                className="steal-clock-track"
              />
              <circle
                cx="27"
                cy="27"
                r={CLOCK_RADIUS}
                className="steal-clock-progress"
                strokeDasharray={CLOCK_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <span className="steal-clock-digits">{secondsLeft}</span>
          </div>
          <div className="steal-clock-meta">
            <span className="steal-clock-kicker">STEAL CLOCK</span>
            <span className="steal-clock-status">
              {secondsLeft === 0 ? "TIME'S UP!" : isUrgent ? 'HURRY!' : 'HUDDLE'}
            </span>
          </div>
        </div>
      )}

      {/* FULL-SCREEN DRAMATIC STRIKE X SLAM OVERLAY */}
      {strikeOverlay && (
        <div
          key={strikeOverlay.id}
          className="strike-overlay"
          role="alert"
          aria-live="assertive"
          aria-label={
            strikeOverlay.isStealMiss
              ? 'Steal attempt missed'
              : `Strike ${strikeOverlay.count} of 3`
          }
        >
          <div className="strike-overlay-backdrop" />
          <div className="strike-overlay-vignette" aria-hidden="true" />
          <div className="strike-overlay-content">
            <div className={`strike-overlay-row count-${strikeOverlay.count}`}>
              {Array.from({ length: strikeOverlay.count }, (_, idx) => (
                <img
                  key={idx}
                  src={strikeUrl}
                  alt="X"
                  className="strike-overlay-x"
                  style={{ animationDelay: `${idx * 65}ms` }}
                  draggable={false}
                />
              ))}
            </div>
            {strikeOverlay.isStealMiss && (
              <div className="strike-overlay-badge">STEAL MISSED!</div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
