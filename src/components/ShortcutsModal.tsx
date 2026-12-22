interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Board & Answers',
    items: [
      { keys: '1 – 8', desc: 'Reveal answer tile 1–8 (#1 gets Top Answer chime!)' },
      { keys: 'Q', desc: 'Cycle TV Question: Off → Top Strip → Full Card' },
      { keys: 'R', desc: 'Reveal all remaining answers (unscored)' },
      { keys: 'H', desc: 'Toggle Host Answer Key Drawer (solo mode)' },
    ],
  },
  {
    title: 'Strikes, Steals & Scoring',
    items: [
      { keys: 'X', desc: 'Add Strike 1→2→3 (+ Steal Chance sting at 3!)' },
      { keys: 'S', desc: 'Steal Missed — single giant X + buzzer' },
      { keys: 'K / ⌫', desc: 'Clear all strikes' },
      { keys: 'T', desc: 'Start / Stop 10s Steal Clock (or Fast Money Clock)' },
      { keys: 'A / ←', desc: 'Award Round Pot to Team 1' },
      { keys: 'L / →', desc: 'Award Round Pot to Team 2' },
      { keys: 'N / P', desc: 'Next Round / Previous Round' },
      { keys: 'Z', desc: 'Undo last action (up to 30 steps)' },
    ],
  },
  {
    title: 'Fast Money Bonus',
    items: [
      { keys: 'Space', desc: 'Reveal Next Step (Answer → Points → 200pt Win!)' },
      { keys: 'D', desc: 'Trigger Duplicate "UH-OH!" double-buzzer + TV flash' },
      { keys: 'T', desc: 'Start / Stop 20s (P1) or 25s (P2) Fast Money Clock' },
    ],
  },
  {
    title: 'Broadcast & Soundboard',
    items: [
      { keys: 'I', desc: 'Toggle TV Intermission Break screen + theme' },
      { keys: 'C', desc: 'Play Studio Audience Applause' },
      { keys: 'B', desc: 'Play Theme Bumper clip' },
      { keys: 'M', desc: 'Smoothly fade out & stop music (Mute on TV)' },
      { keys: 'F', desc: 'Toggle Fullscreen' },
      { keys: '? / Esc', desc: 'Toggle Shortcuts / Close modal or Question' },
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
              Active in Host Console &amp; Single-Screen mode (paused while typing in text fields).
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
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
