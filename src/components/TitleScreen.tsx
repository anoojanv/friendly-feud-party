import { Spotlights } from './Spotlights';
import type { GameController, ViewMode } from '../types/game';
import { getViewUrl, IMAGES, resolveAssetUrl } from '../utils/assets';

interface TitleScreenProps {
  game: GameController;
  viewMode: ViewMode;
}

export function TitleScreen({ game }: TitleScreenProps) {
  const { state, isPureTvDisplay, hasActiveProgress, allRounds } = game;
  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const logoOvalUrl = resolveAssetUrl(IMAGES.logoOval);
  const logoWordmarkUrl = resolveAssetUrl(IMAGES.logoWordmark);
  const soundIconUrl = resolveAssetUrl(IMAGES.soundIcon);
  const muteIconUrl = resolveAssetUrl(IMAGES.muteIcon);

  const isThemePlaying = game.isMusicPlaying && game.currentMusicId === 'themeFull' && !game.isMuted;

  const handleOpenWindow = (target: 'tv' | 'host') => {
    const url = getViewUrl(target);
    window.open(url, `friendly-feud-${target}`, 'noopener');
  };

  const handleMusicToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isThemePlaying) {
      game.stopMusic(450);
    } else {
      game.unlockLocalAudio('themeFull');
      game.playSound('themeFull');
    }
  };

  const handleStageClick = () => {
    if (!game.localAudioUnlocked && state.audioTarget === 'tv') {
      game.unlockLocalAudio('themeFull');
    }
  };

  return (
    <section
      className={`stage-screen stage-transition-in title-screen ${
        isPureTvDisplay ? 'is-tv-pure' : 'is-solo-mode'
      }`}
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-label="Friendly Feud Title Screen"
      onClick={handleStageClick}
    >
      <div className="stage-vignette" aria-hidden="true" />
      <div className="stage-ambient-shimmer" aria-hidden="true" />
      <Spotlights />

      {/* Theme music pill — solo mode only */}
      {!isPureTvDisplay && (
        <button
          id="title-music-toggle"
          type="button"
          className={`title-audio-pill ${isThemePlaying ? 'is-playing' : ''} ${
            !game.localAudioUnlocked ? 'needs-unlock' : ''
          }`}
          onClick={handleMusicToggle}
          title={isThemePlaying ? 'Stop Theme Music (M)' : 'Play Friendly Feud Theme Music'}
        >
          <img
            src={isThemePlaying ? soundIconUrl : muteIconUrl}
            alt=""
            className="title-audio-icon"
          />
          <span>
            {isThemePlaying
              ? 'THEME PLAYING — STOP'
              : !game.localAudioUnlocked
                ? 'CLICK FOR THEME MUSIC'
                : 'PLAY THEME MUSIC'}
          </span>
        </button>
      )}

      {/* Center Hero Logo Composite with Warm Studio Halo */}
      <div className="title-hero">
        <div className="title-logo-halo" aria-hidden="true" />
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
        <h1 className="sr-only">
          Friendly Feud — {allRounds.length}-Round Interactive Party Game
        </h1>
      </div>

      {/* Matchup Bar — Cinematic Read-Only Marquee on TV; Editable Team Inputs in Solo Mode */}
      <div className="title-teams-bar">
        {isPureTvDisplay ? (
          <div className="title-teams-readonly" aria-label="Team Matchup">
            <div className="title-tv-team">
              <span className="title-team-badge">{state.team1Name || 'TEAM 1'}</span>
              {hasActiveProgress && (
                <span className="title-tv-score-chip">{state.team1Score}</span>
              )}
            </div>
            <span className="title-vs-badge">VS</span>
            <div className="title-tv-team">
              <span className="title-team-badge">{state.team2Name || 'TEAM 2'}</span>
              {hasActiveProgress && (
                <span className="title-tv-score-chip">{state.team2Score}</span>
              )}
            </div>
          </div>
        ) : (
          <div className="title-teams-inputs" onClick={(e) => e.stopPropagation()}>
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

      {/* Bottom Broadcast Actions (Hidden in Pure TV Cast Mode!) */}
      <div className="title-actions">
        {!isPureTvDisplay ? (
          <>
            <div className="title-primary-cta-row">
              {hasActiveProgress ? (
                <>
                  <button
                    id="resume-game-btn"
                    type="button"
                    className="start-game-btn start-game-btn-gold"
                    onClick={(e) => {
                      e.stopPropagation();
                      game.resumeGame();
                    }}
                  >
                    RESUME GAME • R{state.roundIndex + 1}
                  </button>
                  <button
                    id="start-fresh-btn"
                    type="button"
                    className="start-fresh-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      game.startGame();
                    }}
                  >
                    NEW GAME
                  </button>
                </>
              ) : (
                <button
                  id="start-game-btn"
                  type="button"
                  className="start-game-btn start-game-btn-gold"
                  onClick={(e) => {
                    e.stopPropagation();
                    game.startGame();
                  }}
                >
                  START GAME
                </button>
              )}
            </div>

            <div
              className="title-cast-bar"
              aria-label="Host on Laptop and Cast to TV"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="title-cast-label">HOST ON LAPTOP + CAST TO TV:</span>
              <button
                id="launch-host-btn"
                type="button"
                className="title-cast-btn title-cast-btn-primary"
                onClick={() => handleOpenWindow('host')}
                title="Opens Host Console in a new window and turns this screen into a clean TV broadcast"
              >
                OPEN HOST CONSOLE
              </button>
              <button
                id="launch-tv-btn"
                type="button"
                className="title-cast-btn"
                onClick={() => handleOpenWindow('tv')}
                title="Open a dedicated TV Display window (?view=tv)"
              >
                OPEN TV VIEW
              </button>
            </div>
          </>
        ) : (
          <div className="tv-standby-pill">
            LIVE FROM THE STUDIO • {allRounds.length} SURVEY ROUNDS
          </div>
        )}
      </div>
    </section>
  );
}
