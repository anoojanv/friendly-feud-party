import { useEffect } from 'react';
import type { GameController, ViewMode } from '../types/game';

interface ShortcutHandlers {
  game: GameController;
  viewMode: ViewMode;
  onToggleFullscreen: () => void;
  onToggleHostDrawer: () => void;
  onToggleShortcuts: () => void;
  onEscape: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return false;
}

export function useKeyboardShortcuts({
  game,
  viewMode,
  onToggleFullscreen,
  onToggleHostDrawer,
  onToggleShortcuts,
  onEscape,
}: ShortcutHandlers): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      const key = e.key;
      const lower = key.toLowerCase();

      // In Pure TV Display mode (either ?view=tv or / while Host Console is live),
      // only allow Fullscreen (F) and Mute/Unmute (M)
      if (viewMode === 'tv' || game.isPureTvDisplay) {
        if (lower === 'f') {
          e.preventDefault();
          onToggleFullscreen();
        } else if (lower === 'm') {
          e.preventDefault();
          game.toggleMute();
        }
        return;
      }

      if (key === 'Escape') {
        e.preventDefault();
        onEscape();
        return;
      }

      if (key === '?') {
        e.preventDefault();
        onToggleShortcuts();
        return;
      }

      if (lower === 'f') {
        e.preventDefault();
        onToggleFullscreen();
        return;
      }

      if (lower === 'h') {
        e.preventDefault();
        onToggleHostDrawer();
        return;
      }

      if (lower === 'i') {
        e.preventDefault();
        game.toggleIntermission();
        return;
      }

      if (lower === 'm') {
        e.preventDefault();
        game.stopMusic();
        return;
      }

      if (lower === 'c') {
        e.preventDefault();
        game.playSound('applause');
        return;
      }

      if (lower === 'b') {
        e.preventDefault();
        game.playSound('themeBumper');
        return;
      }

      if (lower === 'z') {
        e.preventDefault();
        game.undo();
        return;
      }

      // Fast Money hotkeys
      if (game.state.screen === 'fast-money') {
        if (key === ' ') {
          e.preventDefault();
          game.revealNextFastMoneyStep();
          return;
        }
        if (lower === 'd') {
          e.preventDefault();
          game.triggerFastMoneyDuplicate();
          return;
        }
        if (lower === 't') {
          e.preventDefault();
          if (game.state.fastMoney.timerActive) {
            game.stopFastMoneyTimer();
          } else {
            game.startFastMoneyTimer();
          }
          return;
        }
      }

      // Round-specific hotkeys
      if (game.state.screen === 'round') {
        if (key >= '1' && key <= '8') {
          e.preventDefault();
          game.revealTile(Number(key) - 1);
          return;
        }
        if (lower === 'x') {
          e.preventDefault();
          game.addStrike();
          return;
        }
        if (lower === 's') {
          e.preventDefault();
          game.triggerStealMiss();
          return;
        }
        if (key === 'Backspace' || lower === 'k') {
          e.preventDefault();
          game.clearStrikes();
          return;
        }
        if (lower === 't') {
          e.preventDefault();
          if (game.state.stealTimer.active) {
            game.stopStealTimer();
          } else {
            game.startStealTimer(10);
          }
          return;
        }
        if (lower === 'q') {
          e.preventDefault();
          game.cycleQuestionDisplay();
          return;
        }
        if (lower === 'r') {
          e.preventDefault();
          game.revealAllAnswers();
          return;
        }
        if (lower === 'a' || key === 'ArrowLeft') {
          e.preventDefault();
          game.awardRound(1);
          return;
        }
        if (lower === 'l' || key === 'ArrowRight') {
          e.preventDefault();
          game.awardRound(2);
          return;
        }
        if (lower === 'n') {
          e.preventDefault();
          game.nextRound();
          return;
        }
        if (lower === 'p') {
          e.preventDefault();
          game.prevRound();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game, viewMode, onToggleFullscreen, onToggleHostDrawer, onToggleShortcuts, onEscape]);
}
