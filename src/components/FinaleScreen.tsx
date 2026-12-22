import { useMemo } from 'react';
import { Spotlights } from './Spotlights';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import type { GameController, ViewMode } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface FinaleScreenProps {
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

const CONFETTI_COLORS = [
  '#FFF100',
  '#FFC000',
  '#FFD95E',
  '#FFFFFF',
  '#5C9FFA',
  '#186CD1',
  '#ED7D31',
];

function ChampionCrownSvg() {
  return (
    <svg
      viewBox="0 0 64 44"
      className="champion-crown-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="crownGoldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF9A6" />
          <stop offset="50%" stopColor="#FFD026" />
          <stop offset="100%" stopColor="#D48200" />
        </linearGradient>
      </defs>
      <path
        d="M6 34 L12 10 L24 22 L32 4 L40 22 L52 10 L58 34 Z"
        fill="url(#crownGoldGrad)"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect
        x="7"
        y="34"
        width="50"
        height="7"
        rx="3"
        fill="url(#crownGoldGrad)"
        stroke="#FFFFFF"
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function FinaleScreen({ game }: FinaleScreenProps) {
  const { state, isPureTvDisplay } = game;
  const finaleBgUrl = resolveAssetUrl(IMAGES.finaleBg);

  const animatedTeam1 = useAnimatedNumber(state.team1Score, 780);
  const animatedTeam2 = useAnimatedNumber(state.team2Score, 780);

  const winner: 1 | 2 | 'tie' =
    state.team1Score > state.team2Score
      ? 1
      : state.team2Score > state.team1Score
        ? 2
        : 'tie';

  const margin = Math.abs(state.team1Score - state.team2Score);

  const winnerLabel =
    winner === 1
      ? `${state.team1Name || 'TEAM 1'} WINS!`
      : winner === 2
        ? `${state.team2Name || 'TEAM 2'} WINS!`
        : state.team1Score === 0 && state.team2Score === 0
          ? 'THANKS FOR PLAYING!'
          : "IT'S A TIE GAME!";

  const confetti = useMemo<ConfettiRibbon[]>(() => {
    return Array.from({ length: 50 }, (_, idx) => ({
      id: idx,
      leftPct: ((idx * 19 + 5) % 94) + 3,
      delaySec: (idx * 0.29) % 4.6,
      durationSec: 3.3 + ((idx * 0.41) % 2.9),
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      widthCqw: 0.52 + (idx % 4) * 0.16,
      heightCqw: 1.25 + (idx % 3) * 0.42,
      driftCqw: (idx % 2 === 0 ? 1 : -1) * (2.5 + (idx % 5) * 1.4),
      spinDeg: (idx % 2 === 0 ? 1 : -1) * (220 + (idx % 4) * 90),
    }));
  }, []);

  const handleStageClick = () => {
    if (!game.localAudioUnlocked && state.audioTarget === 'tv') {
      game.unlockLocalAudio('themeFull');
    }
  };

  return (
    <section
      className={`stage-screen stage-transition-in finale-screen ${
        isPureTvDisplay ? 'is-tv-pure' : 'is-solo-mode'
      }`}
      style={{ backgroundImage: `url("${finaleBgUrl}")` }}
      aria-label="Final Scores Screen"
      onClick={handleStageClick}
    >
      <div className="stage-vignette stage-vignette-soft" aria-hidden="true" />
      <div className="stage-ambient-shimmer" aria-hidden="true" />
      <Spotlights />

      {/* GPU-Accelerated Falling Gold & Cobalt Confetti Ribbons */}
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

      {/* Top Broadcast Header + Champion Banner */}
      <header className="finale-header">
        <span className="finale-kicker">GRAND FINALE • OFFICIAL STUDIO TALLY</span>
        <h1 className="finale-title">FINAL SCORES</h1>
        <div className="finale-winner-banner" role="status">
          <span>{winnerLabel}</span>
          {winner !== 'tie' && margin > 0 && (
            <span className="finale-margin-pill">BY {margin} PTS</span>
          )}
        </div>
      </header>

      {/* Giant Metallic Team Score Cards */}
      <div className="finale-scores-grid">
        <div
          className={`finale-team-card ${
            winner === 1 ? 'is-champion' : winner === 2 ? 'is-runner-up' : 'is-tied'
          }`}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          {winner === 1 && (
            <div className="champion-crown-badge">
              <ChampionCrownSvg />
              <span>CHAMPIONS</span>
            </div>
          )}
          <div className="finale-team-name">{state.team1Name || 'TEAM 1'}</div>
          <div className="finale-team-score">{animatedTeam1}</div>
          <span className="finale-points-unit">POINTS</span>
        </div>

        <div
          className={`finale-team-card ${
            winner === 2 ? 'is-champion' : winner === 1 ? 'is-runner-up' : 'is-tied'
          }`}
        >
          <div className="scoreboard-glass-sheen" aria-hidden="true" />
          {winner === 2 && (
            <div className="champion-crown-badge">
              <ChampionCrownSvg />
              <span>CHAMPIONS</span>
            </div>
          )}
          <div className="finale-team-name">{state.team2Name || 'TEAM 2'}</div>
          <div className="finale-team-score">{animatedTeam2}</div>
          <span className="finale-points-unit">POINTS</span>
        </div>
      </div>

      {/* Bottom Controls — Hidden in Pure TV Cast Mode (Host Console Controls Finale!) */}
      {!isPureTvDisplay ? (
        <div className="finale-actions" onClick={(e) => e.stopPropagation()}>
          <button
            id="finale-fast-money-btn"
            type="button"
            className="finale-fast-money-btn"
            onClick={() => game.openFastMoney()}
            title="Launch the Fast Money 200-point bonus round"
          >
            ⚡ PLAY FAST MONEY
          </button>
          <button
            id="restart-game-btn"
            type="button"
            className="restart-game-btn"
            onClick={game.resetToHome}
          >
            PLAY AGAIN
          </button>
          <button
            id="finale-home-btn"
            type="button"
            className="finale-secondary-btn"
            onClick={game.goToTitle}
          >
            TITLE SCREEN
          </button>
        </div>
      ) : (
        <div className="finale-tv-footer-spacer" aria-hidden="true" />
      )}
    </section>
  );
}
