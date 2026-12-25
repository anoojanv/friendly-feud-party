import { useCallback, useEffect, useState } from 'react';
import { BroadcastBanner } from './components/BroadcastBanner';
import { CustomRoundModal } from './components/CustomRoundModal';
import { FastMoneyScreen } from './components/FastMoneyScreen';
import { FinaleScreen } from './components/FinaleScreen';
import { HostCheatDrawer } from './components/HostCheatDrawer';
import { HomeResetModal, HostConsole, ResetScoresModal } from './components/HostConsole';
import { HostUtilityBar } from './components/HostUtilityBar';
import { IntermissionOverlay } from './components/IntermissionOverlay';
import { RoundPickerModal } from './components/RoundPickerModal';
import { RoundScreen } from './components/RoundScreen';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TitleScreen } from './components/TitleScreen';
import { useGameSync } from './hooks/useGameSync';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useWakeLock } from './hooks/useWakeLock';
import type { ViewMode } from './types/game';
import { getInitialViewMode } from './utils/assets';

export function App() {
  const [viewMode] = useState<ViewMode>(() => getInitialViewMode());
  const game = useGameSync(viewMode);
  // Keep laptop / cast TV screen awake during the party (graceful no-op if unsupported)
  const wakeLock = useWakeLock(true);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showHomeReset, setShowHomeReset] = useState(false);
  const [showRoundPicker, setShowRoundPicker] = useState(false);
  const [showCustomRound, setShowCustomRound] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showHostDrawer, setShowHostDrawer] = useState(false);

  // Keep document title informative per active display role & dynamic round count
  useEffect(() => {
    if (viewMode === 'host') {
      document.title = 'Friendly Feud — Host Console';
    } else if (game.isPureTvDisplay) {
      document.title = 'Friendly Feud — TV Broadcast Stage';
    } else {
      document.title = `Friendly Feud — ${game.allRounds.length}-Round Interactive Party Game`;
    }
  }, [viewMode, game.isPureTvDisplay, game.allRounds.length]);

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
    if (showHomeReset) {
      setShowHomeReset(false);
      return;
    }
    if (showCustomRound) {
      setShowCustomRound(false);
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
    if (game.state.questionDisplayMode === 'full') {
      game.setQuestionDisplayMode('strip');
      return;
    }
    if (game.state.questionDisplayMode !== 'off') {
      game.setQuestionDisplayMode('off');
    }
  }, [
    showResetConfirm,
    showHomeReset,
    showCustomRound,
    showRoundPicker,
    showShortcuts,
    showHostDrawer,
    game,
  ]);

  useKeyboardShortcuts({
    game,
    viewMode,
    onToggleFullscreen: toggleFullscreen,
    onToggleHostDrawer: () => {
      if (!game.isPureTvDisplay && viewMode === 'all' && game.state.screen === 'round') {
        setShowHostDrawer((v) => !v);
      }
    },
    onToggleShortcuts: () => setShowShortcuts((v) => !v),
    onEscape: handleEscape,
  });

  // Immediately close solo overlays when leaving round screen or switching to Pure TV Broadcast Mode
  useEffect(() => {
    if ((game.state.screen !== 'round' || game.isPureTvDisplay) && showHostDrawer) {
      setShowHostDrawer(false);
    }
  }, [game.state.screen, game.isPureTvDisplay, showHostDrawer]);

  const handleConfirmResetScore = () => {
    game.resetScoresOnly();
    setShowResetConfirm(false);
  };

  const handleReturnToTitleKeepScores = () => {
    game.goToTitle();
    setShowHomeReset(false);
  };

  const handleFullResetToHome = () => {
    game.resetToHome();
    setShowHomeReset(false);
  };

  const handleStageAudioUnlock = () => {
    if (!game.localAudioUnlocked && game.state.audioTarget === 'tv') {
      const shouldStartTheme =
        (game.state.screen === 'title' || game.state.intermission) && !game.isMuted;
      game.unlockLocalAudio(shouldStartTheme ? 'themeFull' : undefined);
    }
  };

  if (viewMode === 'host') {
    return (
      <>
        <HostConsole
          game={game}
          isFullscreen={isFullscreen}
          wakeLockActive={wakeLock.isActive}
          onToggleFullscreen={toggleFullscreen}
          onOpenRoundPicker={() => setShowRoundPicker(true)}
          onOpenCustomRound={() => setShowCustomRound(true)}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onRequestResetScore={() => setShowResetConfirm(true)}
          onRequestHomeReset={() => setShowHomeReset(true)}
        />
        <ResetScoresModal
          open={showResetConfirm}
          team1Name={game.state.team1Name}
          team2Name={game.state.team2Name}
          team1Score={game.state.team1Score}
          team2Score={game.state.team2Score}
          onConfirm={handleConfirmResetScore}
          onCancel={() => setShowResetConfirm(false)}
        />
        <HomeResetModal
          open={showHomeReset}
          team1Name={game.state.team1Name}
          team2Name={game.state.team2Name}
          team1Score={game.state.team1Score}
          team2Score={game.state.team2Score}
          playedCount={game.state.playedRounds.length}
          onReturnToTitle={handleReturnToTitleKeepScores}
          onFullResetToHome={handleFullResetToHome}
          onCancel={() => setShowHomeReset(false)}
        />
        <RoundPickerModal
          open={showRoundPicker}
          game={game}
          onClose={() => setShowRoundPicker(false)}
          onOpenCustomRound={() => setShowCustomRound(true)}
        />
        <CustomRoundModal
          open={showCustomRound}
          game={game}
          onClose={() => setShowCustomRound(false)}
        />
        <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      </>
    );
  }

  return (
    <div
      className={`stage-viewport ${game.isPureTvDisplay ? 'is-tv-viewport' : ''}`}
      onPointerDown={handleStageAudioUnlock}
    >
      <div className={`broadcast-stage ${game.isPureTvDisplay ? 'is-pure-tv-stage' : ''}`}>
        {game.state.screen === 'title' && <TitleScreen game={game} viewMode={viewMode} />}

        {game.state.screen === 'round' && (
          <RoundScreen
            game={game}
            viewMode={viewMode}
            onRequestResetScore={() => setShowResetConfirm(true)}
          />
        )}

        {game.state.screen === 'fast-money' && (
          <FastMoneyScreen game={game} viewMode={viewMode} />
        )}

        {game.state.screen === 'finale' && <FinaleScreen game={game} viewMode={viewMode} />}

        <BroadcastBanner banner={game.state.banner} isPureTvDisplay={game.isPureTvDisplay} />
        <IntermissionOverlay game={game} />

        <HostUtilityBar
          game={game}
          viewMode={viewMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenRoundPicker={() => setShowRoundPicker(true)}
          onToggleHostDrawer={() => setShowHostDrawer((v) => !v)}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onRequestHomeReset={() => setShowHomeReset(true)}
        />
      </div>

      {!game.isPureTvDisplay && (
        <>
          <HostCheatDrawer
            open={showHostDrawer}
            game={game}
            onClose={() => setShowHostDrawer(false)}
          />
          <ResetScoresModal
            open={showResetConfirm}
            team1Name={game.state.team1Name}
            team2Name={game.state.team2Name}
            team1Score={game.state.team1Score}
            team2Score={game.state.team2Score}
            onConfirm={handleConfirmResetScore}
            onCancel={() => setShowResetConfirm(false)}
          />
          <HomeResetModal
            open={showHomeReset}
            team1Name={game.state.team1Name}
            team2Name={game.state.team2Name}
            team1Score={game.state.team1Score}
            team2Score={game.state.team2Score}
            playedCount={game.state.playedRounds.length}
            onReturnToTitle={handleReturnToTitleKeepScores}
            onFullResetToHome={handleFullResetToHome}
            onCancel={() => setShowHomeReset(false)}
          />
          <RoundPickerModal
            open={showRoundPicker}
            game={game}
            onClose={() => setShowRoundPicker(false)}
            onOpenCustomRound={() => setShowCustomRound(true)}
          />
          <CustomRoundModal
            open={showCustomRound}
            game={game}
            onClose={() => setShowCustomRound(false)}
          />
          <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
        </>
      )}
    </div>
  );
}

export default App;
