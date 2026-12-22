import { Spotlights } from './Spotlights';
import type { GameController } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface IntermissionOverlayProps {
  game: GameController;
}

/**
 * Full-stage prime-time commercial break / intermission screen.
 * Smoothly fades over the TV stage when game.state.intermission is true
 * while keeping the active round board state completely untouched underneath.
 */
export function IntermissionOverlay({ game }: IntermissionOverlayProps) {
  const { state } = game;
  const isVisible = state.intermission;

  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const logoOvalUrl = resolveAssetUrl(IMAGES.logoOval);
  const logoWordmarkUrl = resolveAssetUrl(IMAGES.logoWordmark);

  const handleStageClick = () => {
    if (!game.localAudioUnlocked && state.audioTarget === 'tv') {
      game.unlockLocalAudio('themeFull');
    }
  };

  return (
    <aside
      className={`intermission-overlay ${isVisible ? 'is-visible' : ''}`}
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-hidden={!isVisible}
      aria-label="Intermission Break Screen"
      onClick={handleStageClick}
    >
      <div className="stage-vignette" aria-hidden="true" />
      <div className="stage-ambient-shimmer" aria-hidden="true" />
      {isVisible && <Spotlights />}

      <div className="intermission-content">
        <div className="intermission-on-air-badge">
          <span className="intermission-live-dot" aria-hidden="true" />
          <span>INTERMISSION • COMMERCIAL BREAK</span>
        </div>

        <div className="intermission-logo-stage">
          <div className="title-logo-halo" aria-hidden="true" />
          <div className="title-logo-composite intermission-logo-composite">
            <img
              src={logoOvalUrl}
              alt=""
              className="title-logo-oval"
              draggable={false}
            />
            <img
              src={logoWordmarkUrl}
              alt="Friendly Feud"
              className="title-logo-wordmark"
              draggable={false}
            />
          </div>
        </div>

        <div className="intermission-marquee-pill">
          <span className="intermission-marquee-text">WE&apos;LL BE RIGHT BACK</span>
        </div>

        <div className="intermission-score-strip">
          <div className="intermission-team">
            <span className="intermission-team-name">{state.team1Name || 'TEAM 1'}</span>
            <span className="intermission-team-score">{state.team1Score}</span>
          </div>
          <span className="intermission-score-divider" aria-hidden="true">
            VS
          </span>
          <div className="intermission-team">
            <span className="intermission-team-name">{state.team2Name || 'TEAM 2'}</span>
            <span className="intermission-team-score">{state.team2Score}</span>
          </div>
        </div>

        {!game.isPureTvDisplay && isVisible && (
          <button
            id="intermission-resume-btn"
            type="button"
            className="intermission-resume-btn"
            onClick={(e) => {
              e.stopPropagation();
              game.toggleIntermission(false);
            }}
          >
            RETURN TO GAME
          </button>
        )}
      </div>
    </aside>
  );
}
