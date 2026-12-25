import { useEffect, useRef, useState } from 'react';
import { AnswerTile } from './AnswerTile';
import { StrikeOverlay } from './StrikeOverlay';
import { ROUND_CATEGORY_MAP } from '../data/rounds';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import type { GameController, ViewMode } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface RoundScreenProps {
  game: GameController;
  viewMode: ViewMode;
  onRequestResetScore: () => void;
}

type FrameAura = 'idle' | 'gold-flash' | 'top-answer' | 'strike-flash';

const TOP_BULBS = Array.from({ length: 26 }, (_, i) => i);
const SIDE_BULBS = Array.from({ length: 10 }, (_, i) => i);

function getStripQuestionSizeClass(text: string): string {
  const len = text.trim().length;
  if (len <= 36) return 'strip-q-hero';
  if (len <= 50) return 'strip-q-short';
  if (len <= 63) return 'strip-q-medium';
  if (len <= 84) return 'strip-q-long';
  return 'strip-q-xlong';
}

export function RoundScreen({ game, onRequestResetScore }: RoundScreenProps) {
  const { state, isPureTvDisplay, currentRound: round, allRounds } = game;
  const isFinalRound = state.roundIndex >= allRounds.length - 1;

  const animatedTeam1 = useAnimatedNumber(state.team1Score, 460);
  const animatedTeam2 = useAnimatedNumber(state.team2Score, 460);
  const animatedPot = useAnimatedNumber(state.roundPot, 380);

  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const strikeXUrl = resolveAssetUrl(IMAGES.strikeX);
  const clapIconUrl = resolveAssetUrl(IMAGES.clapIcon);
  const soundIconUrl = resolveAssetUrl(IMAGES.soundIcon);
  const muteIconUrl = resolveAssetUrl(IMAGES.muteIcon);

  const leftCol = round.answers.slice(0, 4); // Indices 0..3 (Ranks 1–4)
  const rightCol = round.answers.slice(4, 8); // Indices 4..7 (Ranks 5–8)

  const isAwarded = state.roundAwardedTo !== null;
  const allRevealed = state.revealedIndices.length >= round.answers.length;
  const canAwardPot = state.roundPot > 0;

  // 3-way TV question presentation ('off' | 'strip' | 'full') — default 'strip'
  const qMode = state.questionDisplayMode ?? (state.questionVisible ? 'full' : 'strip');
  const isQuestionStrip = qMode === 'strip';
  const isQuestionFull = qMode === 'full';

  // Category pill metadata
  const categoryMeta = round.category ? ROUND_CATEGORY_MAP[round.category] : null;

  // Steal Zone Spotlight: when controlling team hits 3 strikes before round is awarded,
  // illuminate the opposing team's scoreboard with a pulsing crimson-gold STEAL CHANCE badge!
  const isStealZone = state.strikes >= 3 && !isAwarded;
  const stealingTeam: 1 | 2 | null =
    isStealZone && state.activeTeam !== null ? (state.activeTeam === 1 ? 2 : 1) : null;

  // Reactive Marquee Frame Aura & Stage Impact Micro-Shake
  const [frameAura, setFrameAura] = useState<FrameAura>('idle');
  const [isStrikeShaking, setIsStrikeShaking] = useState(false);

  const prevRevealedRef = useRef<number[]>(state.revealedIndices);
  const prevVisitKeyRef = useRef<number>(state.roundVisitKey);
  const prevStrikeIdRef = useRef<number | null>(state.strikeOverlay?.id ?? null);
  const auraTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevVisitKeyRef.current !== state.roundVisitKey) {
      prevVisitKeyRef.current = state.roundVisitKey;
      prevRevealedRef.current = state.revealedIndices;
      setFrameAura('idle');
      return;
    }

    const prev = prevRevealedRef.current;
    const newlyRevealed = state.revealedIndices.filter((idx) => !prev.includes(idx));
    prevRevealedRef.current = state.revealedIndices;

    if (newlyRevealed.length > 0) {
      const hitTopAnswer = newlyRevealed.includes(0) && state.scoredIndices.includes(0);
      setFrameAura(hitTopAnswer ? 'top-answer' : 'gold-flash');
      if (auraTimerRef.current !== null) window.clearTimeout(auraTimerRef.current);
      auraTimerRef.current = window.setTimeout(
        () => setFrameAura('idle'),
        hitTopAnswer ? 980 : 720,
      );
    }
  }, [state.revealedIndices, state.scoredIndices, state.roundVisitKey]);

  useEffect(() => {
    const strikeId = state.strikeOverlay?.id ?? null;
    if (strikeId !== null && strikeId !== prevStrikeIdRef.current) {
      prevStrikeIdRef.current = strikeId;
      setFrameAura('strike-flash');
      setIsStrikeShaking(true);

      if (auraTimerRef.current !== null) window.clearTimeout(auraTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);

      shakeTimerRef.current = window.setTimeout(() => setIsStrikeShaking(false), 300);
      auraTimerRef.current = window.setTimeout(() => setFrameAura('idle'), 720);
    } else if (strikeId === null) {
      prevStrikeIdRef.current = null;
    }
  }, [state.strikeOverlay]);

  useEffect(() => {
    return () => {
      if (auraTimerRef.current !== null) window.clearTimeout(auraTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const handleStageClick = () => {
    if (!game.localAudioUnlocked && state.audioTarget === 'tv') {
      game.unlockLocalAudio();
    }
  };

  const multiplierLabel =
    state.multiplier === 3 ? 'TRIPLE 3×' : state.multiplier === 2 ? 'DOUBLE 2×' : null;

  const winnerName =
    state.roundAwardedTo === 1
      ? state.team1Name || 'TEAM 1'
      : state.team2Name || 'TEAM 2';

  const questionBtnLabel =
    qMode === 'off' ? 'SHOW TITLE' : qMode === 'strip' ? 'FULL CARD' : 'HIDE TITLE';

  const questionBtnTitle =
    qMode === 'off'
      ? 'Show Survey Question Hero Title above board (Q)'
      : qMode === 'strip'
        ? 'Expand Full-Board Question Card (Q)'
        : 'Hide Question Title (Q)';

  const renderStrikeSlot = (slot: number, compact: boolean) => {
    const active = state.strikes >= slot;
    const isInteractive = !isPureTvDisplay && active;
    const slotClass = compact
      ? `strip-strike-slot ${active ? 'has-strike' : ''} ${isInteractive ? 'is-active' : ''}`
      : `persistent-strike-slot ${isInteractive ? 'is-active' : ''}`;

    const content = active ? (
      <img
        src={strikeXUrl}
        alt={`Strike ${slot}`}
        className={compact ? 'strip-strike-img' : 'persistent-strike-img'}
        draggable={false}
      />
    ) : null;

    if (isInteractive) {
      return (
        <button
          key={slot}
          type="button"
          className={slotClass}
          onClick={() => game.clearStrikes()}
          title="Click or press K / Backspace to clear strikes"
          aria-label={`Clear strikes (${state.strikes} of 3 active)`}
        >
          {content}
        </button>
      );
    }

    return (
      <div key={slot} className={slotClass} aria-hidden={!active}>
        {content}
      </div>
    );
  };

  return (
    <section
      className={[
        'stage-screen',
        'stage-transition-in',
        'round-screen',
        isPureTvDisplay ? 'mode-tv-pure' : 'mode-all-in-one',
        isQuestionStrip ? 'has-question-strip' : '',
        isStrikeShaking ? 'is-strike-shaking' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-label={`Survey Question: ${round.question}`}
      onClick={handleStageClick}
    >
      <div className="stage-vignette stage-vignette-soft" aria-hidden="true" />
      <div className="stage-ambient-shimmer" aria-hidden="true" />
      <h1 className="sr-only">Friendly Feud — {round.question}</h1>

      {/* TOP HUD BAR: Team 1 | Award Left | Center Round Pot | Award Right | Team 2 */}
      <header className="round-top-hud">
        {/* Team 1 Metallic Studio Scoreboard */}
        <div
          className={[
            'team-scoreboard',
            'team-scoreboard-left',
            state.activeTeam === 1 && !isAwarded && !isStealZone ? 'is-active-turn' : '',
            state.activeTeam === 1 && isStealZone ? 'is-struck-out' : '',
            stealingTeam === 1 ? 'is-steal-chance' : '',
            state.roundAwardedTo === 1 ? 'is-awarded-winner' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          {stealingTeam === 1 ? (
            <span className="team-steal-pill" role="status">
              STEAL CHANCE
            </span>
          ) : state.activeTeam === 1 && isStealZone ? (
            <span className="team-struck-pill">3 STRIKES</span>
          ) : state.activeTeam === 1 && !isAwarded ? (
            <span className="team-playing-pill">PLAYING</span>
          ) : null}
          <div className="team-scoreboard-label">{state.team1Name || 'TEAM 1'}</div>
          <div className="team-scoreboard-score" aria-live="polite">
            {animatedTeam1}
          </div>
        </div>

        {/* Left HUD Corridor: Awarded Chip OR 3D Gold Award Arrow (Solo Mode Only) */}
        {isAwarded ? (
          <div className="top-awarded-slot top-awarded-left" role="status">
            <span className="awarded-banner-chip">
              +{state.lastAwardedPoints} → {winnerName}
            </span>
          </div>
        ) : !isPureTvDisplay ? (
          <button
            id="award-team1-btn"
            type="button"
            className={`award-arrow-btn award-arrow-left ${!canAwardPot ? 'is-disabled' : ''}`}
            onClick={() => canAwardPot && game.awardRound(1)}
            disabled={!canAwardPot}
            title={
              canAwardPot
                ? `Award ${state.roundPot} pts to ${state.team1Name || 'TEAM 1'} (A or ←)`
                : 'Reveal at least one answer before awarding'
            }
            aria-label={`Award round pot to ${state.team1Name || 'Team 1'}`}
          >
            <svg viewBox="0 0 120 62" className="award-arrow-svg" aria-hidden="true">
              <defs>
                <linearGradient id="goldArrowLeft" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFF475" />
                  <stop offset="48%" stopColor="#FFC000" />
                  <stop offset="100%" stopColor="#D68300" />
                </linearGradient>
              </defs>
              <path
                d="M114 19 H52 V5 L6 31 L52 57 V43 H114 Z"
                fill="url(#goldArrowLeft)"
                stroke="#FFFFFF"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}

        {/* Center Illuminated Round Pot */}
        <div
          className={`center-pot-box ${state.multiplier > 1 ? 'has-multiplier' : ''}`}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          <div className="center-pot-header">
            {multiplierLabel ? (
              <span className="multiplier-pill" title="Point Multiplier Active">
                {multiplierLabel}
              </span>
            ) : (
              <span className="pot-eyebrow-label">POT</span>
            )}
          </div>
          <div className="center-pot-score" aria-live="polite">
            {animatedPot}
          </div>
        </div>

        {/* Right HUD Corridor: Next Round CTA / Round Complete OR 3D Gold Award Arrow (Solo Only) */}
        {isAwarded ? (
          <div className="top-awarded-slot top-awarded-right">
            {!isPureTvDisplay ? (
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
        ) : !isPureTvDisplay ? (
          <button
            id="award-team2-btn"
            type="button"
            className={`award-arrow-btn award-arrow-right ${!canAwardPot ? 'is-disabled' : ''}`}
            onClick={() => canAwardPot && game.awardRound(2)}
            disabled={!canAwardPot}
            title={
              canAwardPot
                ? `Award ${state.roundPot} pts to ${state.team2Name || 'TEAM 2'} (L or →)`
                : 'Reveal at least one answer before awarding'
            }
            aria-label={`Award round pot to ${state.team2Name || 'Team 2'}`}
          >
            <svg viewBox="0 0 120 62" className="award-arrow-svg" aria-hidden="true">
              <defs>
                <linearGradient id="goldArrowRight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFF475" />
                  <stop offset="48%" stopColor="#FFC000" />
                  <stop offset="100%" stopColor="#D68300" />
                </linearGradient>
              </defs>
              <path
                d="M6 19 H68 V5 L114 31 L68 57 V43 H6 Z"
                fill="url(#goldArrowRight)"
                stroke="#FFFFFF"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}

        {/* Team 2 Metallic Studio Scoreboard */}
        <div
          className={[
            'team-scoreboard',
            'team-scoreboard-right',
            state.activeTeam === 2 && !isAwarded && !isStealZone ? 'is-active-turn' : '',
            state.activeTeam === 2 && isStealZone ? 'is-struck-out' : '',
            stealingTeam === 2 ? 'is-steal-chance' : '',
            state.roundAwardedTo === 2 ? 'is-awarded-winner' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          {stealingTeam === 2 ? (
            <span className="team-steal-pill" role="status">
              STEAL CHANCE
            </span>
          ) : state.activeTeam === 2 && isStealZone ? (
            <span className="team-struck-pill">3 STRIKES</span>
          ) : state.activeTeam === 2 && !isAwarded ? (
            <span className="team-playing-pill">PLAYING</span>
          ) : null}
          <div className="team-scoreboard-label">{state.team2Name || 'TEAM 2'}</div>
          <div className="team-scoreboard-score" aria-live="polite">
            {animatedTeam2}
          </div>
        </div>
      </header>

      {/* HERO SURVEY QUESTION TITLE BANNER (Centered Prime-Time Title + Category Badge + Docked 3-Strike Slots) */}
      {isQuestionStrip && (
        <div
          className="tv-question-strip tv-question-hero"
          role="region"
          aria-label="Current Survey Question"
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          <div className="tv-hero-left-slot">
            {categoryMeta ? (
              <span
                className="tv-category-pill"
                style={{ ['--cat-accent' as string]: categoryMeta.accentColor }}
              >
                <span className="tv-category-emoji" aria-hidden="true">
                  {categoryMeta.emoji}
                </span>
                <span className="tv-category-label">{categoryMeta.label}</span>
              </span>
            ) : (
              <span className="tv-category-pill tv-category-pill-default">
                <span className="tv-category-label">SURVEY</span>
              </span>
            )}
          </div>

          <h2
            className={`tv-question-strip-text ${getStripQuestionSizeClass(round.question)}`}
          >
            {round.question}
          </h2>

          <div className="tv-hero-right-slot">
            <div
              className="strip-strikes-dock"
              aria-label={`${state.strikes} of 3 strikes`}
            >
              {[1, 2, 3].map((slot) => renderStrikeSlot(slot, true))}
            </div>
          </div>
        </div>
      )}

      {/* 3 PERSISTENT STRIKE X INDICATORS DIRECTLY UNDER ROUND POT (when Strip is not active) */}
      {!isQuestionStrip && !state.stealTimer.active && (
        <div
          className="persistent-strikes-row"
          aria-label={`${state.strikes} of 3 strikes`}
        >
          {[1, 2, 3].map((slot) => renderStrikeSlot(slot, false))}
        </div>
      )}

      {/* MAIN ANIMATED TV STUDIO LED MARQUEE BOARD FRAME + 2x4 ANSWER GRID */}
      <main className="board-stage-center">
        <div
          className={[
            'marquee-board-outer',
            frameAura !== 'idle' ? `aura-${frameAura}` : '',
            state.multiplier > 1 ? 'aura-multiplier' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {/* Animated Chasing Warm-White/Gold TV Studio LED Marquee Bulbs (Pure GPU) */}
          <div className="marquee-bulbs-ring" aria-hidden="true">
            <div className="marquee-bulb-rail rail-top">
              {TOP_BULBS.map((i) => (
                <span
                  key={`t-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-a' : 'bulb-phase-b'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-bottom">
              {TOP_BULBS.map((i) => (
                <span
                  key={`b-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-b' : 'bulb-phase-a'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-left">
              {SIDE_BULBS.map((i) => (
                <span
                  key={`l-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-a' : 'bulb-phase-b'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-right">
              {SIDE_BULBS.map((i) => (
                <span
                  key={`r-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-b' : 'bulb-phase-a'}`}
                />
              ))}
            </div>
          </div>

          <div className="marquee-board-recess">
            <div className="board-columns-grid">
              {/* Column 1: Indices 0..3 (Ranks 1..4 top-to-bottom) */}
              <div className="board-column">
                {leftCol.map((answer, idx) => {
                  const tileIndex = idx;
                  const isRevealed = state.revealedIndices.includes(tileIndex);
                  const isScored = state.scoredIndices.includes(tileIndex);
                  return (
                    <AnswerTile
                      key={`${state.roundVisitKey}-${answer.rank}`}
                      answer={answer}
                      tileIndex={tileIndex}
                      isRevealed={isRevealed}
                      isScored={isScored}
                      multiplier={state.multiplier}
                      interactive={!isPureTvDisplay}
                      entranceIndex={idx}
                      visitKey={state.roundVisitKey}
                      onReveal={game.revealTile}
                    />
                  );
                })}
              </div>

              {/* Column 2: Indices 4..7 (Ranks 5..8 top-to-bottom) */}
              <div className="board-column">
                {rightCol.map((answer, idx) => {
                  const tileIndex = idx + 4;
                  const isRevealed = state.revealedIndices.includes(tileIndex);
                  const isScored = state.scoredIndices.includes(tileIndex);
                  return (
                    <AnswerTile
                      key={`${state.roundVisitKey}-${answer.rank}`}
                      answer={answer}
                      tileIndex={tileIndex}
                      isRevealed={isRevealed}
                      isScored={isScored}
                      multiplier={state.multiplier}
                      interactive={!isPureTvDisplay}
                      entranceIndex={idx + 4}
                      visitKey={state.roundVisitKey}
                      onReveal={game.revealTile}
                    />
                  );
                })}
              </div>
            </div>

            {/* FULL-BOARD BARN-DOOR QUESTION CARD OVERLAY */}
            <div
              className={`question-banner-overlay ${isQuestionFull ? 'is-open' : ''}`}
              aria-hidden={!isQuestionFull}
              onClick={() =>
                !isPureTvDisplay && isQuestionFull && game.setQuestionDisplayMode('strip')
              }
            >
              <div className="question-banner-panel">
                <div className="question-banner-kicker-row">
                  {categoryMeta && (
                    <span
                      className="question-banner-cat-pill"
                      style={{ ['--cat-accent' as string]: categoryMeta.accentColor }}
                    >
                      <span aria-hidden="true">{categoryMeta.emoji}</span>
                      <span>{categoryMeta.label}</span>
                    </span>
                  )}
                  <span className="question-banner-kicker">SURVEY SAYS</span>
                </div>
                <p className="question-banner-text">{round.question}</p>
                {!isPureTvDisplay && (
                  <span className="question-banner-hint">
                    {state.questionAutoHide
                      ? 'Auto-collapsing to Title Bar in 4s • Click to return now'
                      : 'Click anywhere on card to return to Title Bar • Press Q to cycle'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* LEFT AUDIO DOCK (Hidden automatically in Pure TV Cast Mode) */}
      {!isPureTvDisplay && (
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
            className={`dock-icon-btn dock-btn-mute ${game.isMuted ? 'is-muted' : ''}`}
            onClick={() => game.stopMusic(450)}
            title="Stop Music (M)"
            aria-label="Stop Music"
          >
            <img src={muteIconUrl} alt="" draggable={false} />
          </button>
        </aside>
      )}

      {/* RIGHT FX DOCK (Hidden automatically in Pure TV Cast Mode) */}
      {!isPureTvDisplay && (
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
            onClick={() =>
              state.strikes >= 3 ? game.triggerStealMiss() : game.addStrike()
            }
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

      {/* BOTTOM 5-BUTTON HOST CONTROL BAR (Hidden automatically in Pure TV Cast Mode) */}
      {!isPureTvDisplay && (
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
            className={`host-bar-btn host-btn-red ${qMode !== 'off' ? 'is-toggled' : ''}`}
            onClick={() => game.cycleQuestionDisplay()}
            title={questionBtnTitle}
          >
            {questionBtnLabel}
          </button>
        </footer>
      )}

      {/* DRAMATIC STRIKE X SLAM OVERLAY + STEAL COUNTDOWN CLOCK */}
      <StrikeOverlay
        strikeOverlay={state.strikeOverlay}
        stealTimer={state.stealTimer}
      />
    </section>
  );
}
