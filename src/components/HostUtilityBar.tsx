import type { GameController, Multiplier, ViewMode } from '../types/game';
import { getViewUrl } from '../utils/assets';

interface HostUtilityBarProps {
  game: GameController;
  viewMode: ViewMode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenRoundPicker: () => void;
  onToggleHostDrawer: () => void;
  onOpenShortcuts: () => void;
  onRequestHomeReset?: () => void;
}

export function HostUtilityBar({
  game,
  isFullscreen,
  onToggleFullscreen,
  onOpenRoundPicker,
  onToggleHostDrawer,
  onOpenShortcuts,
  onRequestHomeReset,
}: HostUtilityBarProps) {
  const { state, canUndo, isPureTvDisplay, allRounds } = game;

  const needsTvAudioUnlock = !game.localAudioUnlocked && state.audioTarget === 'tv';

  const openWindow = (target: 'tv' | 'host') => {
    window.open(getViewUrl(target), `friendly-feud-${target}`, 'noopener');
  };

  const handleCycleMultiplier = () => {
    const next: Multiplier = state.multiplier === 1 ? 2 : state.multiplier === 2 ? 3 : 1;
    game.setMultiplier(next);
  };

  const handleUnlockClick = () => {
    const autoPlay =
      state.screen === 'title' || state.screen === 'finale' || state.intermission
        ? 'themeFull'
        : undefined;
    game.unlockLocalAudio(autoPlay);
  };

  const isSoloTitle = !isPureTvDisplay && state.screen === 'title' && !state.intermission;
  const isTvTitle = isPureTvDisplay && state.screen === 'title' && !state.intermission;
  const isSoloRound = !isPureTvDisplay && state.screen === 'round' && !state.intermission;

  const audioUnlockPill =
    needsTvAudioUnlock && !isSoloTitle ? (
      <button
        id="tv-audio-unlock-btn"
        type="button"
        className={[
          'tv-audio-unlock-pill',
          isSoloRound ? 'is-solo-round' : '',
          isTvTitle ? 'is-tv-title-top' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={handleUnlockClick}
      >
        <span className="tv-audio-unlock-icon" aria-hidden="true">
          🔊
        </span>
        <span>Click anywhere on this TV screen to enable TV sound</span>
      </button>
    ) : null;

  // Auto-Clean TV Cast Mode: completely hide top hover utility bar so the TV is 100% broadcast-pure!
  if (isPureTvDisplay) {
    return audioUnlockPill;
  }

  return (
    <>
      {audioUnlockPill}

      <div className="utility-pill-hover-zone">
        <div className="utility-pill-handle" aria-hidden="true">
          HOST ▾
        </div>
        <div className="utility-pill" role="toolbar" aria-label="Host Utilities">
          <button
            id="util-rounds-btn"
            type="button"
            className="util-btn"
            onClick={onOpenRoundPicker}
            title="Jump to any round, add custom rounds, or go to Final Scores"
          >
            {state.screen === 'round'
              ? `R${state.roundIndex + 1}/${allRounds.length}`
              : state.screen === 'fast-money'
                ? 'Rounds'
                : state.screen === 'finale'
                  ? 'Finale'
                  : 'Rounds'}
          </button>

          <button
            id="util-fast-money-btn"
            type="button"
            className={`util-btn ${state.screen === 'fast-money' ? 'is-accent' : ''}`}
            onClick={() =>
              state.screen === 'fast-money' ? game.resumeGame() : game.openFastMoney()
            }
            title="Launch or exit the Fast Money bonus round"
          >
            ⚡ Fast Money
          </button>

          {state.screen === 'round' && (
            <button
              id="util-multiplier-btn"
              type="button"
              className={`util-btn ${state.multiplier > 1 ? 'is-accent' : ''}`}
              onClick={handleCycleMultiplier}
              title="Cycle Point Multiplier (1× / 2× / 3×)"
            >
              {state.multiplier}×
            </button>
          )}

          <button
            id="util-undo-btn"
            type="button"
            className="util-btn"
            onClick={game.undo}
            disabled={!canUndo}
            title="Undo last action (Z)"
          >
            Undo
          </button>

          {state.screen === 'round' && (
            <button
              id="util-drawer-btn"
              type="button"
              className="util-btn"
              onClick={onToggleHostDrawer}
              title="Toggle Host Cheat-Sheet Drawer (H)"
            >
              Answers
            </button>
          )}

          <button
            id="util-intermission-btn"
            type="button"
            className={`util-btn ${state.intermission ? 'is-accent' : ''}`}
            onClick={() => game.toggleIntermission()}
            title="Toggle Commercial Break / Intermission Screen (I)"
          >
            {state.intermission ? 'Live' : 'Break'}
          </button>

          <button
            id="util-home-btn"
            type="button"
            className="util-btn"
            onClick={onRequestHomeReset ?? game.goToTitle}
            title="Return to Title Screen / New Game Reset"
          >
            Home
          </button>

          <span className="util-divider" aria-hidden="true" />

          <button
            id="util-open-host-btn"
            type="button"
            className="util-btn is-accent"
            onClick={() => openWindow('host')}
            title="Open Laptop Host Console (?view=host) — turns this tab into pure TV Broadcast Mode"
          >
            Host Console
          </button>

          <button
            id="util-open-tv-btn"
            type="button"
            className="util-btn"
            onClick={() => openWindow('tv')}
            title="Open Clean TV Cast Display (?view=tv)"
          >
            TV View
          </button>

          <span className="util-divider" aria-hidden="true" />

          <button
            id="util-fullscreen-btn"
            type="button"
            className="util-btn"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? 'Exit FS' : 'FS'}
          </button>

          <button
            id="util-shortcuts-btn"
            type="button"
            className="util-btn"
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts (?)"
          >
            ?
          </button>
        </div>
      </div>
    </>
  );
}
