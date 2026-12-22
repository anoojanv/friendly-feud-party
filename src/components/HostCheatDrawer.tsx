import type { GameController } from '../types/game';

interface HostCheatDrawerProps {
  open: boolean;
  game: GameController;
  onClose: () => void;
}

export function HostCheatDrawer({ open, game, onClose }: HostCheatDrawerProps) {
  if (!open) return null;
  const { state, currentRound } = game;
  const isAwarded = state.roundAwardedTo !== null;

  return (
    <aside className="host-cheat-drawer" aria-label="Host Answer Key Drawer">
      <div className="drawer-header">
        <div>
          <span className="drawer-warning-pill">HOST KEY • VISIBLE ON THIS SCREEN</span>
          <h2 className="drawer-title">Round {currentRound.id} Answer Key</h2>
        </div>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close drawer"
        >
          ✕
        </button>
      </div>

      <p className="drawer-question">{currentRound.question}</p>

      <div className="drawer-answers-list">
        {currentRound.answers.map((ans, idx) => {
          const revealed = state.revealedIndices.includes(idx);
          const scored = state.scoredIndices.includes(idx);
          const effectivePts = ans.points * state.multiplier;

          return (
            <div
              key={ans.rank}
              className={`drawer-answer-row-wrap ${revealed ? 'is-revealed' : ''}`}
            >
              <button
                type="button"
                className={`drawer-answer-row ${scored ? 'is-scored' : revealed ? 'is-unscored' : ''}`}
                onClick={() => !revealed && game.revealTile(idx)}
                disabled={revealed}
                title={
                  revealed
                    ? 'Already revealed on board'
                    : isAwarded
                      ? `Reveal #${ans.rank} unscored`
                      : `Reveal #${ans.rank} (+${effectivePts} pts)`
                }
              >
                <span className="drawer-rank">{ans.rank}</span>
                <span className="drawer-text">{ans.text}</span>
                <span className="drawer-pts">
                  {state.multiplier > 1 ? `${ans.points}→${effectivePts}` : ans.points}
                </span>
              </button>
              {revealed && (
                <button
                  type="button"
                  className="drawer-unreveal-btn"
                  onClick={() => game.unrevealTile(idx)}
                  title={`Hide #${ans.rank} again (undo accidental reveal)`}
                  aria-label={`Hide answer ${ans.rank}`}
                >
                  ↩
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="drawer-actions">
        <button
          type="button"
          className="modal-btn modal-btn-danger"
          onClick={game.triggerStealMiss}
        >
          Steal Miss (1 X)
        </button>
        <button
          type="button"
          className="modal-btn modal-btn-ghost"
          onClick={game.clearStrikes}
        >
          Clear Strikes
        </button>
      </div>

      <p className="drawer-tip">
        Casting to a TV? Open <strong>Host Console</strong> (<code>?view=host</code>) on your
        laptop — this main window automatically switches to spotless TV Broadcast Mode!
      </p>
    </aside>
  );
}
