import { Spotlights } from './Spotlights';
import type { GameController } from '../hooks/useGameSync';
import type { ViewMode } from '../types/game';
import { getViewUrl, IMAGES, resolveAssetUrl } from '../utils/assets';

interface TitleScreenProps {
  game: GameController;
  viewMode: ViewMode;
}

export function TitleScreen({ game, viewMode }: TitleScreenProps) {
  const { state, audioStatus } = game;
  const isTvOnly = viewMode === 'tv';
  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const logoOvalUrl = resolveAssetUrl(IMAGES.logoOval);
  const logoWordmarkUrl = resolveAssetUrl(IMAGES.logoWordmark);
  const soundIconUrl = resolveAssetUrl(IMAGES.soundIcon);
  const muteIconUrl = resolveAssetUrl(IMAGES.muteIcon);

  const isMusicPlaying = audioStatus.currentMusic === 'themeFull' && !state.musicMuted;

  const handleOpenWindow = (target: 'tv' | 'host') => {
    const url = getViewUrl(target);
    window.open(url, `friendly-feud-${target}`, 'noopener');
  };

  const handleMusicToggle = () => {
    if (isMusicPlaying) {
      game.playSound('STOP_MUSIC');
    } else {
      game.unlockAudio();
      game.playSound('themeFull');
    }
  };

  return (
    <section
      className="stage-screen title-screen"
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-label="Friendly Feud Title Screen"
    >
      <div className="stage-vignette" aria-hidden="true" />
      <Spotlights />

      {/* Audio status / autoplay unlock pill (non-intrusive, clear feedback) */}
      {!isTvOnly && (
        <button
          id="title-music-toggle"
          type="button"
          className={`title-audio-pill ${isMusicPlaying ? 'is-playing' : ''} ${audioStatus.autoplayBlocked ? 'needs-unlock' : ''}`}
          onClick={handleMusicToggle}
          title={isMusicPlaying ? 'Stop Theme Music (M)' : 'Play Friendly Feud Theme Music'}
        >
          <img
            src={isMusicPlaying ? soundIconUrl : muteIconUrl}
            alt=""
            className="title-audio-icon"
          />
          <span>
            {isMusicPlaying
              ? 'THEME PLAYING — STOP'
              : audioStatus.autoplayBlocked
                ? 'CLICK FOR THEME MUSIC'
                : 'PLAY THEME MUSIC'}
          </span>
        </button>
      )}

      {/* Center Hero Logo Composite matching Slide 3 */}
      <div className="title-hero">
        <div className="title-logo-composite">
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
        <h1 className="sr-only">Friendly Feud — 40-Round Interactive Party Game</h1>
      </div>

      {/* Subtle Team Name Bar (editable in All-in-One mode; clean matchup banner in TV mode) */}
      <div className="title-teams-bar">
        {isTvOnly ? (
          <div className="title-teams-readonly">
            <span className="title-team-badge">{state.team1Name || 'TEAM 1'}</span>
            <span className="title-vs-badge">VS</span>
            <span className="title-team-badge">{state.team2Name || 'TEAM 2'}</span>
          </div>
        ) : (
          <div className="title-teams-inputs">
            <label className="title-team-field">
              <span className="sr-only">Team 1 Name</span>
              <input
                id="title-team1-input"
                type="text"
                value={state.team1Name}
                onChange={(e) => game.setTeamName(1, e.target.value)}
                placeholder="TEAM 1"
                maxLength={22}
                aria-label="Team 1 Name"
              />
            </label>
            <span className="title-vs-badge">VS</span>
            <label className="title-team-field">
              <span className="sr-only">Team 2 Name</span>
              <input
                id="title-team2-input"
                type="text"
                value={state.team2Name}
                onChange={(e) => game.setTeamName(2, e.target.value)}
                placeholder="TEAM 2"
                maxLength={22}
                aria-label="Team 2 Name"
              />
            </label>
          </div>
        )}
      </div>

      {/* Bottom CTA & Dual-Screen Casting Bar */}
      <div className="title-actions">
        {!isTvOnly && (
          <button
            id="start-game-btn"
            type="button"
            className="start-game-btn"
            onClick={game.startGame}
          >
            START GAME
          </button>
        )}

        {!isTvOnly && (
          <div className="title-cast-bar" aria-label="Dual-Screen Party Casting">
            <span className="title-cast-label">PARTY CASTING:</span>
            <button
              id="launch-tv-btn"
              type="button"
              className="title-cast-btn"
              onClick={() => handleOpenWindow('tv')}
            >
              OPEN TV DISPLAY
            </button>
            <button
              id="launch-host-btn"
              type="button"
              className="title-cast-btn title-cast-btn-primary"
              onClick={() => handleOpenWindow('host')}
            >
              OPEN HOST CONSOLE
            </button>
          </div>
        )}

        {isTvOnly && (
          <div className="tv-standby-pill">
            READY FOR GAME NIGHT • 40 SURVEY ROUNDS
          </div>
        )}
      </div>
    </section>
  );
}
