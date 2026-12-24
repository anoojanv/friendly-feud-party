import { useEffect, useMemo, useRef, useState } from 'react';
import { Spotlights } from './Spotlights';
import { FAST_MONEY_SETS } from '../data/fastMoney';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import type { FastMoneyEntry, GameController, ViewMode } from '../types/game';
import { getViewUrl, IMAGES, resolveAssetUrl } from '../utils/assets';

interface FastMoneyScreenProps {
  game: GameController;
  viewMode: ViewMode;
}

interface ConfettiRibbon {
  id: number;
  leftPct: number;
  delaySec: number;
  durationSec: number;
  color: string;
  widthCqw: number;
  heightCqw: number;
  driftCqw: number;
  spinDeg: number;
}

const TOP_BULBS = Array.from({ length: 26 }, (_, i) => i);
const SIDE_BULBS = Array.from({ length: 10 }, (_, i) => i);
const TARGET_SCORE = 200;

const CONFETTI_COLORS = [
  '#FFF100',
  '#FFC000',
  '#FFD95E',
  '#FFFFFF',
  '#65A7FF',
  '#1B73E0',
  '#ED7D31',
];

function getFmAnswerSizeClass(text: string): string {
  const len = text.trim().length;
  if (len <= 13) return 'fm-ans-short';
  if (len <= 20) return 'fm-ans-medium';
  return 'fm-ans-long';
}

function sumRevealedPoints(entries: FastMoneyEntry[]): number {
  return entries.reduce((sum, entry) => {
    if (!entry.pointsRevealed) return sum;
    return sum + Math.max(0, entry.points ?? 0);
  }, 0);
}

export function FastMoneyScreen({ game }: FastMoneyScreenProps) {
  const { state, isPureTvDisplay } = game;
  const fm = state.fastMoney;

  const stageBgUrl = resolveAssetUrl(IMAGES.stageBg);
  const currentSet =
    FAST_MONEY_SETS[fm.setIndex] ?? FAST_MONEY_SETS[0];

  const p1Subtotal = sumRevealedPoints(fm.player1);
  const p2Subtotal = sumRevealedPoints(fm.player2);
  const totalRevealed = p1Subtotal + p2Subtotal;
  // Never leak Player 1's total score on TV while the P1 Privacy Curtain is active
  const visibleTotal = fm.hidePlayer1OnTv ? p2Subtotal : totalRevealed;
  const animatedTotal = useAnimatedNumber(visibleTotal, 420);
  const animatedP1 = useAnimatedNumber(p1Subtotal, 360);
  const animatedP2 = useAnimatedNumber(p2Subtotal, 360);

  const isWinner = !fm.hidePlayer1OnTv && totalRevealed >= TARGET_SCORE;
  const pointsNeeded = Math.max(0, TARGET_SCORE - visibleTotal);
  const progressPct = Math.min(100, Math.round((visibleTotal / TARGET_SCORE) * 100));

  const isClockPaused =
    !fm.timerActive && fm.timerSecondsLeft > 0 && fm.timerSecondsLeft < fm.timerDuration;
  const isClockUrgent =
    (fm.timerActive && fm.timerSecondsLeft <= 5) ||
    (!fm.timerActive && fm.timerSecondsLeft === 0);

  // Track duplicateFlashId increments to flash the "UH-OH! TRY AGAIN!" slam overlay for ~1.15s
  const [dupFlashActive, setDupFlashActive] = useState(false);
  const [dupFlashKey, setDupFlashKey] = useState(0);
  const prevDupIdRef = useRef<number>(fm.duplicateFlashId);
  const dupTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (fm.duplicateFlashId !== prevDupIdRef.current) {
      prevDupIdRef.current = fm.duplicateFlashId;
      if (fm.duplicateFlashId > 0) {
        setDupFlashKey(fm.duplicateFlashId);
        setDupFlashActive(true);
        if (dupTimerRef.current !== null) window.clearTimeout(dupTimerRef.current);
        dupTimerRef.current = window.setTimeout(() => {
          setDupFlashActive(false);
        }, 1150);
      }
    }
  }, [fm.duplicateFlashId]);

  useEffect(() => {
    return () => {
      if (dupTimerRef.current !== null) window.clearTimeout(dupTimerRef.current);
    };
  }, []);

  const confetti = useMemo<ConfettiRibbon[]>(() => {
    return Array.from({ length: 48 }, (_, idx) => ({
      id: idx,
      leftPct: ((idx * 19 + 4) % 94) + 3,
      delaySec: (idx * 0.27) % 4.2,
      durationSec: 3.1 + ((idx * 0.39) % 2.6),
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      widthCqw: 0.5 + (idx % 4) * 0.15,
      heightCqw: 1.2 + (idx % 3) * 0.4,
      driftCqw: (idx % 2 === 0 ? 1 : -1) * (2.4 + (idx % 5) * 1.3),
      spinDeg: (idx % 2 === 0 ? 1 : -1) * (220 + (idx % 4) * 85),
    }));
  }, []);

  const handleStageClick = () => {
    if (!game.localAudioUnlocked && state.audioTarget === 'tv') {
      game.unlockLocalAudio();
    }
  };

  const handleOpenHost = () => {
    window.open(getViewUrl('host'), 'friendly-feud-host', 'noopener');
  };

  const formattedClock = String(Math.max(0, fm.timerSecondsLeft)).padStart(2, '0');

  const renderPlayerRows = (entries: FastMoneyEntry[], playerNum: 1 | 2) => (
    <div className="fm-rows-stack">
      {[0, 1, 2, 3, 4].map((qIdx) => {
        const entry = entries[qIdx] ?? {
          answer: '',
          points: null,
          answerRevealed: false,
          pointsRevealed: false,
        };
        const displayAnswer = entry.answer.trim() || '—';
        const ptsValue = entry.points ?? 0;
        const isZeroPoints = entry.pointsRevealed && ptsValue <= 0;
        const isPositivePoints = entry.pointsRevealed && ptsValue > 0;

        return (
          <div
            key={`p${playerNum}-r${qIdx}`}
            className={[
              'fm-row',
              entry.answerRevealed ? 'has-answer' : '',
              entry.pointsRevealed ? 'has-points' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div className="fm-row-index" aria-hidden="true">
              {qIdx + 1}
            </div>

            <div
              className={`fm-answer-slot ${entry.answerRevealed ? 'is-revealed' : 'is-blank'}`}
            >
              <div className="fm-slot-sheen" aria-hidden="true" />
              {entry.answerRevealed ? (
                <span
                  className={`fm-answer-text ${getFmAnswerSizeClass(displayAnswer)}`}
                >
                  {displayAnswer}
                </span>
              ) : (
                <span className="fm-blank-bar" aria-hidden="true" />
              )}
            </div>

            <div
              className={[
                'fm-points-slot',
                entry.pointsRevealed ? 'is-revealed' : 'is-blank',
                isPositivePoints ? 'is-positive' : '',
                isZeroPoints ? 'is-zero' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {entry.pointsRevealed ? (
                <span className="fm-points-value">{ptsValue}</span>
              ) : (
                <span className="fm-points-dash" aria-hidden="true">
                  —
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <section
      className={[
        'stage-screen',
        'stage-transition-in',
        'fast-money-screen',
        isPureTvDisplay ? 'mode-tv-pure' : 'mode-all-in-one',
        isWinner ? 'is-fm-winner' : '',
        dupFlashActive ? 'is-dup-shaking' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundImage: `url("${stageBgUrl}")` }}
      aria-label="Fast Money Bonus Round"
      onClick={handleStageClick}
    >
      <div className="stage-vignette stage-vignette-soft" aria-hidden="true" />
      <div className="stage-ambient-shimmer" aria-hidden="true" />
      <Spotlights />

      {/* 200-Point Champion Celebration Confetti */}
      {isWinner && (
        <div className="confetti-layer" aria-hidden="true">
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className="confetti-piece"
              style={{
                left: `${piece.leftPct}%`,
                width: `${piece.widthCqw}cqw`,
                height: `${piece.heightCqw}cqw`,
                backgroundColor: piece.color,
                animationDelay: `${piece.delaySec}s`,
                animationDuration: `${piece.durationSec}s`,
                ['--drift-x' as string]: `${piece.driftCqw}cqw`,
                ['--spin' as string]: `${piece.spinDeg}deg`,
              }}
            />
          ))}
        </div>
      )}

      {/* 200-Point Radiant Champion Studio Banner */}
      {isWinner && (
        <div className="fm-winner-banner-wrap" role="status" aria-live="polite">
          <div className="fm-winner-banner">
            <span aria-hidden="true">🏆</span>
            <span>FAST MONEY WINNERS!</span>
            <span className="fm-winner-score-tag">{totalRevealed} PTS</span>
          </div>
        </div>
      )}

      {/* TOP BROADCAST HEADER BAR: Logo Badge | Illuminated Digital Clock | Target 200 Total */}
      <header className="fm-header-bar">
        {/* Left: ⚡ FAST MONEY Studio Logo Badge */}
        <div className="fm-logo-badge">
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          <div className="fm-logo-title-row">
            <span className="fm-bolt-icon" aria-hidden="true">
              ⚡
            </span>
            <h1 className="fm-logo-title">FAST MONEY</h1>
          </div>
          <div className="fm-logo-subtitle">
            SET {currentSet.id} • {fm.activePlayer === 1 ? 'PLAYER 1 (20s)' : 'PLAYER 2 (25s)'}
          </div>
        </div>

        {/* Center: Giant Illuminated Digital Countdown Clock */}
        <div
          className={[
            'fm-clock-box',
            fm.timerActive ? 'is-running' : '',
            isClockPaused ? 'is-paused' : '',
            isClockUrgent ? 'is-urgent' : '',
            !isPureTvDisplay ? 'is-solo-clickable' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role="timer"
          aria-live="polite"
          aria-label={`Fast Money clock: ${fm.timerSecondsLeft} seconds remaining`}
          onClick={
            !isPureTvDisplay
              ? (e) => {
                  e.stopPropagation();
                  if (fm.timerActive) {
                    game.stopFastMoneyTimer();
                  } else {
                    game.startFastMoneyTimer();
                  }
                }
              : undefined
          }
          title={!isPureTvDisplay ? 'Click or press T to Start / Pause clock' : undefined}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          <span className="fm-clock-kicker">
            {fm.timerSecondsLeft === 0
              ? "TIME'S UP!"
              : fm.timerActive && fm.timerSecondsLeft <= 5
                ? 'HURRY!'
                : isClockPaused
                  ? 'PAUSED'
                  : `PLAYER ${fm.activePlayer} CLOCK`}
          </span>
          <div className="fm-clock-digits">{formattedClock}</div>
        </div>

        {/* Right: TARGET: 200 Metallic Gold Live Total Counter + Progress Bar */}
        <div className={`fm-total-box ${isWinner ? 'is-goal-reached' : ''}`}>
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          <div className="fm-total-top-row">
            <span className="fm-total-label">TOTAL SCORE</span>
            <span
              className={`fm-target-pill ${isWinner ? 'is-won' : ''} ${
                fm.hidePlayer1OnTv ? 'is-masked' : ''
              }`}
            >
              {fm.hidePlayer1OnTv
                ? '🙈 P1 HIDDEN'
                : isWinner
                  ? '🏆 200+ WIN!'
                  : visibleTotal > 0
                    ? `NEED ${pointsNeeded}`
                    : `TARGET: ${TARGET_SCORE}`}
            </span>
          </div>
          <div className="fm-total-digits" aria-live="polite">
            {fm.hidePlayer1OnTv && p2Subtotal === 0 ? '•••' : animatedTotal}
          </div>
          <div
            className="fm-progress-track"
            role="progressbar"
            aria-valuenow={visibleTotal}
            aria-valuemin={0}
            aria-valuemax={TARGET_SCORE}
            aria-label="Fast Money progress toward 200 points"
          >
            <div
              className={`fm-progress-fill ${isWinner ? 'is-complete' : ''}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {/* MAIN 5-ROW × 2-COLUMN ANIMATED 72-BULB LED MARQUEE FAST MONEY BOARD */}
      <main className="fm-board-stage">
        <div
          className={[
            'marquee-board-outer',
            'fm-marquee-outer',
            isWinner ? 'aura-fm-winner' : '',
            dupFlashActive ? 'aura-strike-flash' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {/* 72 Animated Chasing LED Marquee Bulbs (26 top + 26 bottom + 10 left + 10 right) */}
          <div className="marquee-bulbs-ring" aria-hidden="true">
            <div className="marquee-bulb-rail rail-top">
              {TOP_BULBS.map((i) => (
                <span
                  key={`fmt-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-a' : 'bulb-phase-b'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-bottom">
              {TOP_BULBS.map((i) => (
                <span
                  key={`fmb-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-b' : 'bulb-phase-a'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-left">
              {SIDE_BULBS.map((i) => (
                <span
                  key={`fml-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-a' : 'bulb-phase-b'}`}
                />
              ))}
            </div>
            <div className="marquee-bulb-rail rail-right">
              {SIDE_BULBS.map((i) => (
                <span
                  key={`fmr-${i}`}
                  className={`marquee-bulb ${i % 2 === 0 ? 'bulb-phase-b' : 'bulb-phase-a'}`}
                />
              ))}
            </div>
          </div>

          <div className="marquee-board-recess fm-board-recess">
            <div className="fm-columns-grid">
              {/* LEFT COLUMN: PLAYER 1 */}
              <div
                className={[
                  'fm-player-col',
                  fm.activePlayer === 1 ? 'is-active-player' : '',
                  fm.hidePlayer1OnTv ? 'is-p1-masked' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="fm-col-header">
                  <div className="fm-col-header-left">
                    <span className="fm-col-player-name">
                      {fm.player1Name || 'PLAYER 1'}
                    </span>
                    {fm.activePlayer === 1 && (
                      <span className="fm-col-active-tag">UP NOW</span>
                    )}
                  </div>
                  <span className="fm-col-subtotal">
                    {fm.hidePlayer1OnTv ? '•••' : animatedP1}
                  </span>
                </div>

                <div className="fm-col-body">
                  {renderPlayerRows(fm.player1, 1)}

                  {/* Authentic Studio Privacy Curtain when Player 1 is Hidden for Player 2's Turn */}
                  <div
                    className={`fm-p1-curtain ${fm.hidePlayer1OnTv ? 'is-visible' : ''}`}
                    aria-hidden={!fm.hidePlayer1OnTv}
                  >
                    <div className="fm-p1-curtain-badge">
                      <span className="fm-p1-curtain-icon" aria-hidden="true">
                        🙈
                      </span>
                      <span className="fm-p1-curtain-title">PLAYER 1 HIDDEN</span>
                      <span className="fm-p1-curtain-sub">
                        NO PEEKING — PLAYER 2&apos;S TURN!
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: PLAYER 2 */}
              <div
                className={[
                  'fm-player-col',
                  fm.activePlayer === 2 ? 'is-active-player' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="fm-col-header">
                  <div className="fm-col-header-left">
                    <span className="fm-col-player-name">
                      {fm.player2Name || 'PLAYER 2'}
                    </span>
                    {fm.activePlayer === 2 && (
                      <span className="fm-col-active-tag">UP NOW</span>
                    )}
                  </div>
                  <span className="fm-col-subtotal">{animatedP2}</span>
                </div>

                <div className="fm-col-body">{renderPlayerRows(fm.player2, 2)}</div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* SOLO MODE SUBTLE EXIT / HOST LAUNCHER BAR (100% Hidden in Pure TV Cast Mode!) */}
      {!isPureTvDisplay && (
        <footer className="fm-solo-footer" onClick={(e) => e.stopPropagation()}>
          <button
            id="fm-return-round-btn"
            type="button"
            className="fm-solo-btn"
            onClick={game.resumeGame}
          >
            ← Back to Game
          </button>
          <button
            id="fm-open-host-btn"
            type="button"
            className="fm-solo-btn fm-solo-btn-gold"
            onClick={handleOpenHost}
            title="Open the Host Console in a new window to run Fast Money with 1-click survey answer chips & reveal controls"
          >
            ⚡ Open Host Console to Run Fast Money
          </button>
          <button
            id="fm-to-finale-btn"
            type="button"
            className="fm-solo-btn"
            onClick={game.goToFinale}
          >
            Final Scores
          </button>
        </footer>
      )}

      {/* "UH-OH!" DUPLICATE ANSWER BROADCAST SLAM OVERLAY */}
      {dupFlashActive && (
        <div
          key={dupFlashKey}
          className="fm-duplicate-overlay"
          role="alert"
          aria-live="assertive"
        >
          <div className="fm-duplicate-backdrop" aria-hidden="true" />
          <div className="fm-duplicate-badge">
            <span className="fm-duplicate-title">UH-OH!</span>
            <span className="fm-duplicate-sub">TRY AGAIN!</span>
          </div>
        </div>
      )}
    </section>
  );
}
