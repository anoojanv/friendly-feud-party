import { useCallback, useEffect, useState } from 'react';
import { FinaleScreen } from './components/FinaleScreen';
import { HostConsole } from './components/HostConsole';
import { HostUtilityBar } from './components/HostUtilityBar';
import {
  HostCheatDrawer,
  ResetConfirmModal,
  RoundPickerModal,
  ShortcutsModal,
} from './components/Modals';
import { RoundScreen } from './components/RoundScreen';
import { TitleScreen } from './components/TitleScreen';
import { useGameSync } from './hooks/useGameSync';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import type { ViewMode } from './types/game';
import { getInitialViewMode } from './utils/assets';

export function App() {
  const [viewMode] = useState<ViewMode>(() => getInitialViewMode());
  const game = useGameSync(viewMode);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showRoundPicker, setShowRoundPicker] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showHostDrawer, setShowHostDrawer] = useState(false);

  // Keep document title informative per view mode
  useEffect(() => {
    if (viewMode === 'tv') {
      document.title = 'Friendly Feud — TV Display';
    } else if (viewMode === 'host') {
      document.title = 'Friendly Feud — Host Console';
    } else {
      document.title = 'Friendly Feud — 40-Round Interactive Party Game';
    }
  }, [viewMode]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Ignore fullscreen rejection
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        // Ignore fullscreen rejection
      });
    }
  }, []);

  const handleEscape = useCallback(() => {
    if (showResetConfirm) {
      setShowResetConfirm(false);
      return;
    }
    if (showRoundPicker) {
      setShowRoundPicker(false);
      return;
    }
    if (showShortcuts) {
      setShowShortcuts(false);
      return;
    }
    if (showHostDrawer) {
      setShowHostDrawer(false);
      return;
    }
    if (game.state.questionVisible) {
      game.toggleQuestion(false);
    }
  }, [showResetConfirm, showRoundPicker, showShortcuts, showHostDrawer, game]);

  useKeyboardShortcuts({
    game,
    viewMode,
    onToggleFullscreen: toggleFullscreen,
    onToggleHostDrawer: () => {
      if (viewMode === 'all' && game.state.screen === 'round') {
        setShowHostDrawer((v) => !v);
      }
    },
    onToggleShortcuts: () => setShowShortcuts((v) => !v),
    onEscape: handleEscape,
  });

  // Close Host Cheat Drawer if leaving round screen
  useEffect(() => {
    if (game.state.screen !== 'round' && showHostDrawer) {
      setShowHostDrawer(false);
    }
  }, [game.state.screen, showHostDrawer]);

  const handleConfirmResetScore = () => {
    game.resetScores();
    setShowResetConfirm(false);
  };

  if (viewMode === 'host') {
    return (
      <>
        <HostConsole
          game={game}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenRoundPicker={() => setShowRoundPicker(true)}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onRequestResetScore={() => setShowResetConfirm(true)}
        />
        <ResetConfirmModal
          open={showResetConfirm}
          team1Name={game.state.team1Name}
          team2Name={game.state.team2Name}
          team1Score={game.state.team1Score}
          team2Score={game.state.team2Score}
          onConfirm={handleConfirmResetScore}
          onCancel={() => setShowResetConfirm(false)}
        />
        <RoundPickerModal
          open={showRoundPicker}
          game={game}
          onClose={() => setShowRoundPicker(false)}
        />
        <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      </>
    );
  }

  return (
    <div className={`stage-viewport ${viewMode === 'tv' ? 'is-tv-viewport' : ''}`}>
      <div className="broadcast-stage">
        {game.state.screen === 'title' && <TitleScreen game={game} viewMode={viewMode} />}

        {game.state.screen === 'round' && (
          <RoundScreen
            game={game}
            viewMode={viewMode}
            onRequestResetScore={() => setShowResetConfirm(true)}
          />
        )}

        {game.state.screen === 'finale' && <FinaleScreen game={game} viewMode={viewMode} />}

        <HostUtilityBar
          game={game}
          viewMode={viewMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenRoundPicker={() => setShowRoundPicker(true)}
          onToggleHostDrawer={() => setShowHostDrawer((v) => !v)}
          onOpenShortcuts={() => setShowShortcuts(true)}
        />
      </div>

      {viewMode === 'all' && (
        <>
          <HostCheatDrawer
            open={showHostDrawer}
            game={game}
            onClose={() => setShowHostDrawer(false)}
          />
          <ResetConfirmModal
            open={showResetConfirm}
            team1Name={game.state.team1Name}
            team2Name={game.state.team2Name}
            team1Score={game.state.team1Score}
            team2Score={game.state.team2Score}
            onConfirm={handleConfirmResetScore}
            onCancel={() => setShowResetConfirm(false)}
          />
          <RoundPickerModal
            open={showRoundPicker}
            game={game}
            onClose={() => setShowRoundPicker(false)}
          />
          <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
        </>
      )}
    </div>
  );
}

export default App;
