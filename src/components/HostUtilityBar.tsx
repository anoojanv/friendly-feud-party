import type { GameController } from '../hooks/useGameSync';
import type { ViewMode } from '../types/game';
import { getViewUrl } from '../utils/assets';

interface HostUtilityBarProps {
  game: GameController;
  viewMode: ViewMode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenRoundPicker: () => void;
  onToggleHostDrawer: () => void;
  onOpenShortcuts: () => void;
}

export function HostUtilityBar({
  game,
  viewMode,
  isFullscreen,
  onToggleFullscreen,
  onOpenRoundPicker,
  onToggleHostDrawer,
  onOpenShortcuts,
}: HostUtilityBarProps) {
  const { state, audioStatus, canUndo } = game;
  const isTvOnly = viewMode === 'tv';

  const openWindow = (target: 'tv' | 'host') => {
    window.open(getViewUrl(target), `friendly-feud-${target}`, 'noopener');
  };

  // In pure TV Display mode, keep stage 100% broadcast-clean; only show minimal fullscreen/audio pill on corner hover
  if (isTvOnly) {
    return (
      <>
        {state.audioTarget === 'tv' && audioStatus.autoplayBlocked && !state.musicMuted && (
          <button
            id="tv-audio-unlock-btn"
            type="button"
            className="tv-audio-unlock-pill"
            onClick={() => game.unlockAudio(state.screen === 'round' ? undefined : 'themeFull')}
          >
            Click once to enable TV audio
          </button>
        )}

        <div className="utility-pill-hover-zone is-tv-minimal">
          <div className="utility-pill" role="toolbar" aria-label="TV Display Controls">
            <button
              type="button"
              className="util-btn"
              onClick={onToggleFullscreen}
              title="Toggle Fullscreen (F)"
            >
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </button>
            <button
              type="button"
              className="util-btn"
              onClick={game.toggleMute}
              title="Mute / Unmute TV Audio (M)"
            >
              {state.musicMuted ? 'Unmute' : 'Mute'}
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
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
          title="Jump to any round (1–40), edit teams, or go to Final Scores"
        >
          {state.screen === 'round'
            ? `R${state.roundIndex + 1}/40`
            : state.screen === 'finale'
              ? 'Finale'
              : 'Rounds'}
        </button>

        {state.screen === 'round' && (
          <button
            id="util-multiplier-btn"
            type="button"
            className={`util-btn ${state.multiplier > 1 ? 'is-accent' : ''}`}
            onClick={game.cycleMultiplier}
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

        <span className="util-divider" aria-hidden="true" />

        <button
          id="util-open-host-btn"
          type="button"
          className="util-btn"
          onClick={() => openWindow('host')}
          title="Open Dedicated Laptop Host Console (?view=host)"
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
  );
}
