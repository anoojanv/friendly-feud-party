import { ROUNDS } from '../data/rounds';
import { AnswerTile } from './AnswerTile';
import { StrikeOverlay } from './StrikeOverlay';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import type { GameController } from '../hooks/useGameSync';
import type { ViewMode } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface RoundScreenProps {
  game: GameController;
  viewMode: ViewMode;
  onRequestResetScore: () => void;
}

export function RoundScreen({ game, viewMode, onRequestResetScore }: RoundScreenProps) {
  const { state } = game;
  const isTvOnly = viewMode === 'tv';
  const round = ROUNDS[state.roundIndex] ?? ROUNDS[0];
  const isFinalRound = state.roundIndex === ROUNDS.length - 1;

  const animatedTeam1 = useAnimatedNumber(state.team1Score, 450);
  const animatedTeam2 = useAnimatedNumber(state.team2Score, 450);
  const animatedPot = useAnimatedNumber(state.roundPot, 380);

  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const strikeXUrl = resolveAssetUrl(IMAGES.strikeX);
  const clapIconUrl = resolveAssetUrl(IMAGES.clapIcon);
  const soundIconUrl = resolveAssetUrl(IMAGES.soundIcon);
  const muteIconUrl = resolveAssetUrl(IMAGES.muteIcon);

  const leftCol = round.answers.slice(0, 4); // Ranks 1–4 top-to-bottom
  const rightCol = round.answers.slice(4, 8); // Ranks 5–8 top-to-bottom

  const isAwarded = state.roundAwardedTo !== null;
  const allRevealed =
    state.revealedRanks.length + state.unscoredRevealedRanks.length >= round.answers.length;

  return (
    <section
      className={`stage-screen round-screen ${isTvOnly ? 'mode-tv-pure' : 'mode-all-in-one'}`}
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-label={`Round ${round.id} Game Board`}
    >
      <div className="stage-vignette stage-vignette-soft" aria-hidden="true" />
      <h1 className="sr-only">
        Friendly Feud — Round {round.id} of {ROUNDS.length}
      </h1>

      {/* TOP HUD BAR: Team 1 | Left Arrow | Center Round Pot | Right Arrow | Team 2 */}
      <header className="round-top-hud">
        {/* Team 1 Scoreboard */}
        <div
          className={`team-scoreboard team-scoreboard-left ${
            state.roundAwardedTo === 1 ? 'is-awarded-winner' : ''
          }`}
        >
          <div className="team-scoreboard-label">{state.team1Name || 'TEAM 1'}</div>
          <div className="team-scoreboard-score" aria-live="polite">
            {animatedTeam1}
          </div>
        </div>

        {/* Left Gold Award Arrow — transitions to Awarded Chip once pot is banked */}
        {isAwarded ? (
          <div className="top-awarded-slot top-awarded-left" role="status">
            <span className="awarded-banner-chip">
              +{state.awardedAmount} PTS →{' '}
              {state.roundAwardedTo === 1
                ? state.team1Name || 'TEAM 1'
                : state.team2Name || 'TEAM 2'}
            </span>
          </div>
        ) : (
          <button
            id="award-team1-btn"
            type="button"
            className={`award-arrow-btn award-arrow-left ${
              isTvOnly ? 'is-non-interactive' : ''
            }`}
            onClick={() => !isTvOnly && game.awardRound(1)}
            disabled={isTvOnly}
            title={`Award ${state.roundPot} pts to ${state.team1Name || 'TEAM 1'} (A or ←)`}
            aria-label={`Award round pot to ${state.team1Name || 'Team 1'}`}
          >
            <svg viewBox="0 0 120 62" className="award-arrow-svg" aria-hidden="true">
              <path
                d="M114 19 H52 V5 L6 31 L52 57 V43 H114 Z"
                fill="#FFC000"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}

        {/* Center Round Pot */}
        <div className="center-pot-box">
          <div className="center-pot-header">
            <span className="round-number-label">ROUND {round.id}</span>
            {state.multiplier > 1 && (
              <span className="multiplier-pill" title="Point Multiplier Active">
                {state.multiplier}×
              </span>
            )}
          </div>
          <div className="center-pot-score" aria-live="polite">
            {animatedPot}
          </div>
        </div>

        {/* Right Gold Award Arrow — transitions to NEXT ROUND CTA once pot is banked */}
        {isAwarded ? (
          <div className="top-awarded-slot top-awarded-right">
            {!isTvOnly ? (
              <button
                id="next-round-btn"
                type="button"
                className="next-round-btn"
                onClick={game.nextRound}
              >
                {isFinalRound ? 'FINAL SCORES →' : 'NEXT ROUND →'}
              </button>
            ) : (
              <span className="awarded-tv-tag">ROUND COMPLETE</span>
            )}
          </div>
        ) : (
          <button
            id="award-team2-btn"
            type="button"
            className={`award-arrow-btn award-arrow-right ${
              isTvOnly ? 'is-non-interactive' : ''
            }`}
            onClick={() => !isTvOnly && game.awardRound(2)}
            disabled={isTvOnly}
            title={`Award ${state.roundPot} pts to ${state.team2Name || 'TEAM 2'} (L or →)`}
            aria-label={`Award round pot to ${state.team2Name || 'Team 2'}`}
          >
            <svg viewBox="0 0 120 62" className="award-arrow-svg" aria-hidden="true">
              <path
                d="M6 19 H68 V5 L114 31 L68 57 V43 H6 Z"
                fill="#FFC000"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}

        {/* Team 2 Scoreboard */}
        <div
          className={`team-scoreboard team-scoreboard-right ${
            state.roundAwardedTo === 2 ? 'is-awarded-winner' : ''
          }`}
        >
          <div className="team-scoreboard-label">{state.team2Name || 'TEAM 2'}</div>
          <div className="team-scoreboard-score" aria-live="polite">
            {animatedTeam2}
          </div>
        </div>
      </header>

      {/* 3 PERSISTENT STRIKE X INDICATORS DIRECTLY UNDER ROUND POT */}
      <div
        className="persistent-strikes-row"
        aria-label={`${state.strikes} of 3 strikes`}
      >
        {[1, 2, 3].map((slot) => {
          const active = state.strikes >= slot;
          return (
            <div
              key={slot}
              className={`persistent-strike-slot ${active ? 'is-active' : ''}`}
              onClick={() => !isTvOnly && active && game.clearStrikes()}
              title={!isTvOnly && active ? 'Click or press Backspace to clear strikes' : undefined}
            >
              {active && (
                <img
                  src={strikeXUrl}
                  alt={`Strike ${slot}`}
                  className="persistent-strike-img"
                  draggable={false}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* MAIN NEON-YELLOW MARQUEE BOARD FRAME + 2x4 ANSWER GRID */}
      <main className="board-stage-center">
        <div className="marquee-board-outer">
          <div className="marquee-board-recess">
            <div className="board-columns-grid">
              {/* Column 1: Ranks 1..4 top-to-bottom */}
              <div className="board-column">
                {leftCol.map((answer, idx) => {
                  const scored = state.revealedRanks.includes(answer.rank);
                  const unscored = state.unscoredRevealedRanks.includes(answer.rank);
                  return (
                    <AnswerTile
                      key={answer.rank}
                      answer={answer}
                      isRevealed={scored || unscored}
                      isUnscored={unscored && !scored}
                      interactive={!isTvOnly}
                      entranceIndex={idx}
                      visitKey={state.roundVisitKey}
                      onReveal={game.revealTile}
                    />
                  );
                })}
              </div>

              {/* Column 2: Ranks 5..8 top-to-bottom */}
              <div className="board-column">
                {rightCol.map((answer, idx) => {
                  const scored = state.revealedRanks.includes(answer.rank);
                  const unscored = state.unscoredRevealedRanks.includes(answer.rank);
                  return (
                    <AnswerTile
                      key={answer.rank}
                      answer={answer}
                      isRevealed={scored || unscored}
                      isUnscored={unscored && !scored}
                      interactive={!isTvOnly}
                      entranceIndex={idx + 4}
                      visitKey={state.roundVisitKey}
                      onReveal={game.revealTile}
                    />
                  );
                })}
              </div>
            </div>

            {/* QUESTION BARN-DOOR BANNER OVERLAY (Pinned until toggled/clicked closed) */}
            <div
              className={`question-banner-overlay ${state.questionVisible ? 'is-open' : ''}`}
              aria-hidden={!state.questionVisible}
              onClick={() => !isTvOnly && state.questionVisible && game.toggleQuestion(false)}
            >
              <div className="question-banner-panel">
                <div className="question-banner-kicker">SURVEY SAYS — ROUND {round.id}</div>
                <p className="question-banner-text">{round.question}</p>
                {!isTvOnly && (
                  <span className="question-banner-hint">
                    {state.questionAutoHide
                      ? 'Auto-hiding in 4s • Click or press Q to hide now'
                      : 'Click anywhere on banner or press Q to hide'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* LEFT AUDIO DOCK (Hidden in pure ?view=tv cast mode) */}
      {!isTvOnly && (
        <aside className="side-dock side-dock-left" aria-label="Audio Controls">
          <button
            id="dock-theme-bumper-btn"
            type="button"
            className="dock-icon-btn dock-btn-sound"
            onClick={() => game.playSound('themeBumper')}
            title="Play Theme Bumper (B)"
            aria-label="Play Theme Bumper"
          >
            <img src={soundIconUrl} alt="" draggable={false} />
          </button>
          <button
            id="dock-mute-stop-btn"
            type="button"
            className={`dock-icon-btn dock-btn-mute ${state.musicMuted ? 'is-muted' : ''}`}
            onClick={() => game.playSound('STOP_MUSIC')}
            title="Stop Music (M)"
            aria-label="Stop Music"
          >
            <img src={muteIconUrl} alt="" draggable={false} />
          </button>
        </aside>
      )}

      {/* RIGHT FX DOCK (Hidden in pure ?view=tv cast mode) */}
      {!isTvOnly && (
        <aside className="side-dock side-dock-right" aria-label="Sound Effect Triggers">
          <button
            id="dock-applause-btn"
            type="button"
            className="dock-icon-btn dock-btn-clap"
            onClick={() => game.playSound('applause')}
            title="Audience Applause (C)"
            aria-label="Play Audience Applause"
          >
            <img src={clapIconUrl} alt="" draggable={false} />
          </button>
          <button
            id="dock-strike-btn"
            type="button"
            className="dock-icon-btn dock-btn-strike"
            onClick={game.triggerStrike}
            title={
              state.strikes >= 3
                ? 'Steal Miss Single X Buzzer (X or S)'
                : `Add Strike ${state.strikes + 1}/3 + Buzzer (X)`
            }
            aria-label={state.strikes >= 3 ? 'Trigger Steal Miss Buzzer' : 'Add Strike'}
          >
            <img src={strikeXUrl} alt="" draggable={false} />
          </button>
        </aside>
      )}

      {/* BOTTOM 5-BUTTON HOST CONTROL BAR (Exact PPTM Palette, Single-Line Text, Zero Accidental-Skip Bug!) */}
      {!isTvOnly && (
        <footer className="bottom-host-bar" aria-label="Round Host Controls">
          <button
            id="ctrl-reveal-all-btn"
            type="button"
            className="host-bar-btn host-btn-orange"
            onClick={game.revealAllAnswers}
            disabled={allRevealed}
            title="Reveal all remaining answers without changing score (R)"
          >
            REVEAL ALL ANSWERS
          </button>

          <button
            id="ctrl-restart-round-btn"
            type="button"
            className="host-bar-btn host-btn-cyan"
            onClick={game.restartRound}
            title="Reset current round tiles, pot, and strikes"
          >
            RESTART ROUND
          </button>

          <button
            id="ctrl-reset-score-btn"
            type="button"
            className="host-bar-btn host-btn-navy"
            onClick={onRequestResetScore}
            title="Reset Team 1, Team 2, and Round scores to 0"
          >
            RESET SCORE
          </button>

          <button
            id="ctrl-skip-question-btn"
            type="button"
            className="host-bar-btn host-btn-gold"
            onClick={game.skipRound}
            title="Skip to next round without awarding pot"
          >
            SKIP QUESTION
          </button>

          <button
            id="ctrl-reveal-question-btn"
            type="button"
            className={`host-bar-btn host-btn-red ${state.questionVisible ? 'is-toggled' : ''}`}
            onClick={() => game.toggleQuestion()}
            title="Toggle survey question banner over board (Q)"
          >
            {state.questionVisible ? 'HIDE QUESTION' : 'REVEAL QUESTION'}
          </button>
        </footer>
      )}

      {/* FULL-SCREEN BROADCAST STRIKE OVERLAY */}
      <StrikeOverlay strikeFlash={state.strikeFlash} />
    </section>
  );
}
