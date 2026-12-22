import { FAST_MONEY_SETS } from '../data/fastMoney';
import type { GameController } from '../types/game';

interface FastMoneyHostPanelProps {
  game: GameController;
}

function normalizeAnswer(text: string): string {
  return text.trim().toUpperCase();
}

export function FastMoneyHostPanel({ game }: FastMoneyHostPanelProps) {
  const { state } = game;
  const fm = state.fastMoney;
  const activeSet = FAST_MONEY_SETS[fm.setIndex] ?? FAST_MONEY_SETS[0];
  const activePlayer = fm.activePlayer;
  const activeEntries = activePlayer === 1 ? fm.player1 : fm.player2;

  const p1RevealedTotal = fm.player1.reduce(
    (sum, e) => sum + (e.pointsRevealed && typeof e.points === 'number' ? e.points : 0),
    0
  );
  const p2RevealedTotal = fm.player2.reduce(
    (sum, e) => sum + (e.pointsRevealed && typeof e.points === 'number' ? e.points : 0),
    0
  );
  const revealedTotal = p1RevealedTotal + p2RevealedTotal;
  const neededToWin = Math.max(0, 200 - revealedTotal);
  const isWinner = revealedTotal >= 200;

  // Determine next reveal step label for the giant Reveal Next button
  let nextRevealLabel = 'All 10 Revealed ✓';
  let hasNextReveal = false;
  const playerOrder: (1 | 2)[] = activePlayer === 1 ? [1, 2] : [2, 1];
  for (const p of playerOrder) {
    const list = p === 1 ? fm.player1 : fm.player2;
    for (let i = 0; i < 5; i++) {
      const e = list[i];
      if (!e.answerRevealed) {
        nextRevealLabel = `Reveal P${p} Q${i + 1} Answer (Space)`;
        hasNextReveal = true;
        break;
      }
      if (!e.pointsRevealed) {
        nextRevealLabel = `Reveal P${p} Q${i + 1} Points (Space)`;
        hasNextReveal = true;
        break;
      }
    }
    if (hasNextReveal) break;
  }

  const defaultClockSecs = activePlayer === 1 ? 20 : 25;

  return (
    <section className="fm-host-panel" aria-label="Fast Money Host Control Panel">
      {/* HEADER: Set Picker + Player Switch + TV Privacy Toggle */}
      <div className="fm-host-top">
        <div className="fm-host-title-row">
          <div className="fm-host-badge-group">
            <span className="fm-kicker-badge">⚡ FAST MONEY BONUS</span>
            <span className="fm-set-title">{activeSet.title}</span>
          </div>

          <div className="fm-set-pills" role="tablist" aria-label="Fast Money Sets">
            {FAST_MONEY_SETS.map((set, idx) => (
              <button
                key={set.id}
                type="button"
                role="tab"
                aria-selected={fm.setIndex === idx}
                className={`fm-set-pill ${fm.setIndex === idx ? 'is-active' : ''}`}
                onClick={() => game.selectFastMoneySet(idx)}
                title={`Set ${set.id}: ${set.title}`}
              >
                Set {set.id}
              </button>
            ))}
            <button
              type="button"
              className="hc-btn hc-btn-ghost hc-btn-xs"
              onClick={game.resetFastMoney}
              title="Clear all answers & points in this Fast Money set"
            >
              ↺ Reset
            </button>
            <button
              type="button"
              className="hc-btn hc-btn-subtle hc-btn-xs"
              onClick={game.resumeGame}
              title="Return to main survey rounds"
            >
              ← Rounds
            </button>
          </div>
        </div>

        {/* PLAYER SWITCH + NAMES + HIDE P1 + LIVE SCORE */}
        <div className="fm-host-meta-row">
          <div className="hc-segmented" role="radiogroup" aria-label="Active Fast Money Player">
            <button
              id="fm-select-p1-btn"
              type="button"
              role="radio"
              aria-checked={activePlayer === 1}
              className={activePlayer === 1 ? 'is-selected' : ''}
              onClick={() => game.setFastMoneyPlayer(1)}
            >
              Player 1 (20s)
            </button>
            <button
              id="fm-select-p2-btn"
              type="button"
              role="radio"
              aria-checked={activePlayer === 2}
              className={activePlayer === 2 ? 'is-selected' : ''}
              onClick={() => game.setFastMoneyPlayer(2)}
            >
              Player 2 (25s)
            </button>
          </div>

          <div className="fm-name-inputs">
            <input
              type="text"
              className="fm-name-input"
              value={fm.player1Name}
              onChange={(e) => game.setFastMoneyPlayerNames(e.target.value, fm.player2Name)}
              placeholder="PLAYER 1"
              maxLength={20}
              aria-label="Player 1 Name"
            />
            <span className="fm-name-sep">&amp;</span>
            <input
              type="text"
              className="fm-name-input"
              value={fm.player2Name}
              onChange={(e) => game.setFastMoneyPlayerNames(fm.player1Name, e.target.value)}
              placeholder="PLAYER 2"
              maxLength={20}
              aria-label="Player 2 Name"
            />
          </div>

          <button
            id="fm-hide-p1-btn"
            type="button"
            className={`hc-btn hc-btn-sm ${
              fm.hidePlayer1OnTv ? 'hc-btn-amber-solid' : 'hc-btn-ghost'
            }`}
            onClick={() => game.setFastMoneyHideP1(!fm.hidePlayer1OnTv)}
            title="Mask Player 1 column on the TV while Player 2 answers"
          >
            {fm.hidePlayer1OnTv ? '🙈 P1 Hidden on TV' : '👁 Hide P1 on TV'}
          </button>

          <div className={`fm-score-pill ${isWinner ? 'is-winner' : ''}`} aria-live="polite">
            <span className="fm-score-num">{revealedTotal}</span>
            <span className="fm-score-target">/ 200</span>
            <span className="fm-score-sub">
              {isWinner ? '🏆 WINNER!' : `Need ${neededToWin}`}
            </span>
          </div>
        </div>

        {/* BIG PANIC-FREE BROADCAST ACTION BAR */}
        <div className="fm-action-bar">
          <button
            id="fm-timer-toggle-btn"
            type="button"
            className={`hc-btn fm-btn-clock ${
              fm.timerActive
                ? fm.timerSecondsLeft <= 5
                  ? 'hc-btn-danger is-urgent'
                  : 'hc-btn-amber-solid'
                : 'hc-btn-primary'
            }`}
            onClick={() =>
              fm.timerActive ? game.stopFastMoneyTimer() : game.startFastMoneyTimer(defaultClockSecs)
            }
            title="Start or stop the Fast Money countdown clock (T)"
          >
            {fm.timerActive
              ? `⏹ Stop Clock (${fm.timerSecondsLeft}s)`
              : `⏱ Start ${defaultClockSecs}s Clock (T)`}
          </button>

          <button
            id="fm-duplicate-btn"
            type="button"
            className="hc-btn hc-btn-strike fm-btn-dup"
            onClick={game.triggerFastMoneyDuplicate}
            title='Play iconic "UH-OH!" double-buzzer + red TV flash (D)'
          >
            🚨 DUPLICATE &ldquo;UH-OH!&rdquo; (D)
          </button>

          <button
            id="fm-reveal-next-btn"
            type="button"
            className="hc-btn hc-btn-gold fm-btn-reveal"
            onClick={game.revealNextFastMoneyStep}
            disabled={!hasNextReveal}
            title="Step-by-step reveal: Answer → Points → 200pt Win (Space)"
          >
            ▶ {nextRevealLabel}
          </button>
        </div>
      </div>

      {/* 5 QUESTION ROWS WITH 1-CLICK SURVEY CHIPS */}
      <div className="fm-questions-list">
        {activeSet.questions.map((q, qIdx) => {
          const entry = activeEntries[qIdx] ?? {
            answer: '',
            points: null,
            answerRevealed: false,
            pointsRevealed: false,
          };
          const p1Entry = fm.player1[qIdx];
          const p1Norm = normalizeAnswer(p1Entry?.answer ?? '');
          const curNorm = normalizeAnswer(entry.answer);

          return (
            <div
              key={q.id}
              className={`fm-q-card ${
                entry.pointsRevealed ? 'is-complete' : entry.answerRevealed ? 'is-ans-shown' : ''
              }`}
            >
              <div className="fm-q-head">
                <div className="fm-q-prompt-wrap">
                  <span className="fm-q-num">Q{qIdx + 1}</span>
                  <span className="fm-q-prompt">{q.prompt}</span>
                </div>

                {activePlayer === 2 && p1Norm && (
                  <span
                    className="fm-p1-reminder"
                    title="Player 1's answer for this question — flag duplicate if P2 says it!"
                  >
                    P1: {p1Entry.answer} ({p1Entry.points ?? 0})
                  </span>
                )}
              </div>

              {/* 1-CLICK SURVEY CHIPS */}
              <div className="fm-chips-row">
                {q.answers.map((ans) => {
                  const ansNorm = normalizeAnswer(ans.text);
                  const isPicked = curNorm === ansNorm && entry.points === ans.points;
                  const isP1Dup = activePlayer === 2 && p1Norm !== '' && p1Norm === ansNorm;

                  return (
                    <button
                      key={ans.text}
                      type="button"
                      className={`fm-chip ${isPicked ? 'is-picked' : ''} ${
                        isP1Dup ? 'is-p1-dup' : ''
                      }`}
                      onClick={() => {
                        if (isP1Dup) {
                          game.triggerFastMoneyDuplicate();
                          return;
                        }
                        game.setFastMoneyEntry(activePlayer, qIdx, ans.text, ans.points);
                      }}
                      title={
                        isP1Dup
                          ? 'DUPLICATE! Player 1 already picked this — click to fire "UH-OH!" buzzer'
                          : `Fill ${ans.text} (${ans.points} pts)`
                      }
                    >
                      <span className="fm-chip-text">{ans.text}</span>
                      <span className="fm-chip-pts">{ans.points}</span>
                      {isP1Dup && <span className="fm-chip-p1-tag">P1 PICK</span>}
                    </button>
                  );
                })}
              </div>

              {/* MANUAL CUSTOM ENTRY + 0 PTS + PER-CELL REVEAL BUTTONS */}
              <div className="fm-entry-controls">
                <input
                  type="text"
                  className="fm-entry-text-input"
                  value={entry.answer}
                  onChange={(e) =>
                    game.setFastMoneyEntry(activePlayer, qIdx, e.target.value, entry.points)
                  }
                  placeholder={`P${activePlayer} custom answer...`}
                  maxLength={32}
                  aria-label={`Player ${activePlayer} Question ${qIdx + 1} Answer`}
                />
                <input
                  type="number"
                  className="fm-entry-pts-input"
                  value={entry.points === null ? '' : entry.points}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    game.setFastMoneyEntry(
                      activePlayer,
                      qIdx,
                      entry.answer,
                      val === '' ? null : Number(val)
                    );
                  }}
                  placeholder="Pts"
                  min={0}
                  max={100}
                  aria-label={`Player ${activePlayer} Question ${qIdx + 1} Points`}
                />
                <button
                  type="button"
                  className="hc-btn hc-btn-ghost hc-btn-xs"
                  onClick={() =>
                    game.setFastMoneyEntry(
                      activePlayer,
                      qIdx,
                      entry.answer.trim() ? entry.answer : '—',
                      0
                    )
                  }
                  title="Mark as 0-point off-board answer"
                >
                  0 pts
                </button>

                <div className="fm-cell-reveals">
                  <button
                    type="button"
                    className={`hc-btn hc-btn-xs ${
                      entry.answerRevealed ? 'fm-btn-done' : 'hc-btn-subtle'
                    }`}
                    onClick={() => game.revealFastMoneyCell(activePlayer, qIdx, 'answer')}
                    disabled={entry.answerRevealed}
                    title={`Reveal P${activePlayer} Q${qIdx + 1} Answer on TV`}
                  >
                    {entry.answerRevealed ? '✓ Ans' : 'Show Ans'}
                  </button>
                  <button
                    type="button"
                    className={`hc-btn hc-btn-xs ${
                      entry.pointsRevealed ? 'fm-btn-done' : 'hc-btn-gold'
                    }`}
                    onClick={() => game.revealFastMoneyCell(activePlayer, qIdx, 'points')}
                    disabled={entry.pointsRevealed}
                    title={`Reveal P${activePlayer} Q${qIdx + 1} Points on TV`}
                  >
                    {entry.pointsRevealed ? `✓ ${entry.points ?? 0}` : 'Show Pts'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
