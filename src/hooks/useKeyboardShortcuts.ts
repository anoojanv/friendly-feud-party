import { useEffect } from 'react';
import type { GameController } from './useGameSync';
import type { ViewMode } from '../types/game';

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

      // In TV Display mode, only allow fullscreen (F) and mute/unmute (M)
      if (viewMode === 'tv') {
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

      if (lower === 'm') {
        e.preventDefault();
        game.playSound('STOP_MUSIC');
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

      // Round-specific hotkeys
      if (game.state.screen === 'round') {
        if (key >= '1' && key <= '8') {
          e.preventDefault();
          game.revealTile(Number(key));
          return;
        }
        if (lower === 'x') {
          e.preventDefault();
          game.triggerStrike();
          return;
        }
        if (lower === 's') {
          e.preventDefault();
          game.triggerStealMiss();
          return;
        }
        if (key === 'Backspace') {
          e.preventDefault();
          game.clearStrikes();
          return;
        }
        if (lower === 'q') {
          e.preventDefault();
          game.toggleQuestion();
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
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game, viewMode, onToggleFullscreen, onToggleHostDrawer, onToggleShortcuts, onEscape]);
}
