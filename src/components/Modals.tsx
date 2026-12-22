import { useMemo, useState } from 'react';
import { ROUNDS } from '../data/rounds';
import type { GameController } from '../hooks/useGameSync';

interface ResetConfirmModalProps {
  open: boolean;
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetConfirmModal({
  open,
  team1Name,
  team2Name,
  team1Score,
  team2Score,
  onConfirm,
  onCancel,
}: ResetConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reset-modal-title">
      <div className="modal-card modal-card-sm">
        <h2 id="reset-modal-title" className="modal-title">
          Reset All Scores?
        </h2>
        <p className="modal-body">
          This will reset <strong>{team1Name || 'TEAM 1'}</strong> ({team1Score}),{' '}
          <strong>{team2Name || 'TEAM 2'}</strong> ({team2Score}), and the current round pot back to{' '}
          <strong>0</strong>. You can still press <strong>Undo (Z)</strong> if needed.
        </p>
        <div className="modal-footer">
          <button type="button" className="modal-btn modal-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            id="confirm-reset-score-btn"
            type="button"
            className="modal-btn modal-btn-danger"
            onClick={onConfirm}
          >
            Reset Scores to 0
          </button>
        </div>
      </div>
    </div>
  );
}

interface RoundPickerModalProps {
  open: boolean;
  game: GameController;
  onClose: () => void;
}

export function RoundPickerModal({ open, game, onClose }: RoundPickerModalProps) {
  const [query, setQuery] = useState('');
  const { state } = game;

  const filteredRounds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ROUNDS;
    return ROUNDS.filter(
      (r) =>
        String(r.id).includes(q) ||
        r.question.toLowerCase().includes(q) ||
        r.answers.some((a) => a.text.toLowerCase().includes(q))
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-picker-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 id="round-picker-title" className="modal-title">
              Round Picker &amp; Game Settings
            </h2>
            <p className="modal-subtitle">
              Jump directly to any of the 40 survey rounds, rename teams, or switch screens.
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Quick Team Names & Behavior Settings */}
        <div className="picker-settings-strip">
          <label className="picker-field">
            <span>Team 1 Name</span>
            <input
              type="text"
              value={state.team1Name}
              onChange={(e) => game.setTeamName(1, e.target.value)}
              maxLength={22}
            />
          </label>
          <label className="picker-field">
            <span>Team 2 Name</span>
            <input
              type="text"
              value={state.team2Name}
              onChange={(e) => game.setTeamName(2, e.target.value)}
              maxLength={22}
            />
          </label>
          <label className="picker-checkbox">
            <input
              type="checkbox"
              checked={state.questionAutoHide}
              onChange={(e) => game.setQuestionAutoHide(e.target.checked)}
            />
            <span>Auto-hide question banner after 4s</span>
          </label>
        </div>

        {/* Screen Navigation & Search */}
        <div className="picker-toolbar">
          <input
            type="search"
            className="picker-search-input"
            placeholder="Search by round #, question, or answer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button
            type="button"
            className="modal-btn modal-btn-ghost"
            onClick={() => {
              game.goToTitle();
              onClose();
            }}
          >
            Title Screen
          </button>
          <button
            type="button"
            className="modal-btn modal-btn-gold"
            onClick={() => {
              game.goToFinale();
              onClose();
            }}
          >
            Go to Final Scores
          </button>
        </div>

        {/* 40-Round Scrollable List */}
        <div className="picker-rounds-list">
          {filteredRounds.map((round) => {
            const isCurrent = state.screen === 'round' && state.roundIndex === round.id - 1;
            return (
              <button
                key={round.id}
                type="button"
                className={`picker-round-item ${isCurrent ? 'is-current' : ''}`}
                onClick={() => {
                  game.jumpToRound(round.id - 1);
                  onClose();
                }}
              >
                <span className="picker-round-num">R{round.id}</span>
                <span className="picker-round-question">{round.question}</span>
                <span className="picker-round-meta">
                  #1 {round.answers[0]?.text} ({round.answers[0]?.points})
                </span>
              </button>
            );
          })}
          {filteredRounds.length === 0 && (
            <div className="picker-empty">No rounds match "{query}".</div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Board & Answers',
    items: [
      { keys: '1 – 8', desc: 'Reveal answer tile 1 through 8 (+ ding & score)' },
      { keys: 'Q', desc: 'Toggle Question Banner over board' },
      { keys: 'R', desc: 'Reveal all remaining answers (unscored)' },
      { keys: 'H', desc: 'Toggle Host Answer Key Drawer' },
    ],
  },
  {
    title: 'Strikes & Scoring',
    items: [
      { keys: 'X', desc: 'Add Strike (1→2→3) + Buzzer (after 3: Steal Miss)' },
      { keys: 'S', desc: 'Steal Miss single X flash + Buzzer' },
      { keys: 'Backspace', desc: 'Clear all strikes' },
      { keys: 'A / ←', desc: 'Award Round Pot to Team 1' },
      { keys: 'L / →', desc: 'Award Round Pot to Team 2' },
      { keys: 'N', desc: 'Advance to Next Round' },
      { keys: 'Z', desc: 'Undo last action' },
    ],
  },
  {
    title: 'Soundboard & Display',
    items: [
      { keys: 'C', desc: 'Play Audience Applause' },
      { keys: 'B', desc: 'Play Theme Bumper clip' },
      { keys: 'M', desc: 'Stop Music cleanly' },
      { keys: 'F', desc: 'Toggle Fullscreen' },
      { keys: '?', desc: 'Open / Close this Shortcuts guide' },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-card modal-card-md">
        <div className="modal-header">
          <div>
            <h2 id="shortcuts-modal-title" className="modal-title">
              Host Keyboard Shortcuts
            </h2>
            <p className="modal-subtitle">
              Active in All-in-One &amp; Host Console modes (paused while typing in text boxes).
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="shortcuts-grid">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="shortcuts-group">
              <h3 className="shortcuts-group-title">{group.title}</h3>
              <ul className="shortcuts-list">
                {group.items.map((item) => (
                  <li key={item.keys} className="shortcut-row">
                    <kbd className="shortcut-kbd">{item.keys}</kbd>
                    <span className="shortcut-desc">{item.desc}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface HostCheatDrawerProps {
  open: boolean;
  game: GameController;
  onClose: () => void;
}

export function HostCheatDrawer({ open, game, onClose }: HostCheatDrawerProps) {
  if (!open) return null;
  const { state } = game;
  const round = ROUNDS[state.roundIndex] ?? ROUNDS[0];

  return (
    <aside className="host-cheat-drawer" aria-label="Host Answer Key Drawer">
      <div className="drawer-header">
        <div>
          <span className="drawer-warning-pill">HOST VIEW • VISIBLE ON THIS SCREEN</span>
          <h2 className="drawer-title">Round {round.id} Answer Key</h2>
        </div>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close drawer">
          ✕
        </button>
      </div>

      <p className="drawer-question">{round.question}</p>

      <div className="drawer-answers-list">
        {round.answers.map((ans) => {
          const scored = state.revealedRanks.includes(ans.rank);
          const unscored = state.unscoredRevealedRanks.includes(ans.rank);
          const revealed = scored || unscored;
          return (
            <button
              key={ans.rank}
              type="button"
              className={`drawer-answer-row ${revealed ? 'is-revealed' : ''}`}
              onClick={() => !revealed && game.revealTile(ans.rank)}
              disabled={revealed}
            >
              <span className="drawer-rank">{ans.rank}</span>
              <span className="drawer-text">{ans.text}</span>
              <span className="drawer-pts">{ans.points}</span>
            </button>
          );
        })}
      </div>

      <div className="drawer-actions">
        <button type="button" className="modal-btn modal-btn-danger" onClick={game.triggerStealMiss}>
          Steal Miss (1 X)
        </button>
        <button type="button" className="modal-btn modal-btn-ghost" onClick={game.clearStrikes}>
          Clear Strikes
        </button>
      </div>
      <p className="drawer-tip">
        Casting to a TV? Use <strong>Host Console</strong> on your laptop and <strong>TV View</strong> on the TV so players never see this key!
      </p>
    </aside>
  );
}
