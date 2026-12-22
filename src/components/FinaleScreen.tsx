import { useMemo } from 'react';
import { Spotlights } from './Spotlights';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import type { GameController } from '../hooks/useGameSync';
import type { ViewMode } from '../types/game';
import { IMAGES, resolveAssetUrl } from '../utils/assets';

interface FinaleScreenProps {
  game: GameController;
  viewMode: ViewMode;
}

interface ConfettiPiece {
  id: number;
  leftPct: number;
  delaySec: number;
  durationSec: number;
  color: string;
  sizeCqw: number;
  driftDeg: number;
}

const CONFETTI_COLORS = ['#FFC000', '#FFF100', '#FFFFFF', '#5C9FFA', '#ED7D31', '#00B0F0'];

export function FinaleScreen({ game, viewMode }: FinaleScreenProps) {
  const { state } = game;
  const isTvOnly = viewMode === 'tv';
  const finaleBgUrl = resolveAssetUrl(IMAGES.finaleBg);

  const animatedTeam1 = useAnimatedNumber(state.team1Score, 750);
  const animatedTeam2 = useAnimatedNumber(state.team2Score, 750);

  const winner: 1 | 2 | 'tie' =
    state.team1Score > state.team2Score
      ? 1
      : state.team2Score > state.team1Score
        ? 2
        : 'tie';

  const winnerLabel =
    winner === 1
      ? `${state.team1Name || 'TEAM 1'} WINS!`
      : winner === 2
        ? `${state.team2Name || 'TEAM 2'} WINS!`
        : state.team1Score === 0 && state.team2Score === 0
          ? 'THANKS FOR PLAYING!'
          : "IT'S A TIE GAME!";

  const confetti = useMemo<ConfettiPiece[]>(() => {
    return Array.from({ length: 42 }, (_, idx) => ({
      id: idx,
      leftPct: ((idx * 23 + 7) % 96) + 2,
      delaySec: ((idx * 0.37) % 4.2),
      durationSec: 3.4 + ((idx * 0.43) % 2.6),
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      sizeCqw: 0.65 + ((idx % 4) * 0.22),
      driftDeg: (idx % 2 === 0 ? 1 : -1) * (120 + (idx % 5) * 45),
    }));
  }, []);

  return (
    <section
      className="stage-screen finale-screen"
      style={{ backgroundImage: `url("${finaleBgUrl}")` }}
      aria-label="Final Scores Screen"
    >
      <div className="stage-vignette stage-vignette-soft" aria-hidden="true" />
      <Spotlights />

      {/* Celebratory Confetti Particles */}
      <div className="confetti-layer" aria-hidden="true">
        {confetti.map((piece) => (
          <span
            key={piece.id}
            className="confetti-piece"
            style={{
              left: `${piece.leftPct}%`,
              width: `${piece.sizeCqw}cqw`,
              height: `${piece.sizeCqw * 1.65}cqw`,
              backgroundColor: piece.color,
              animationDelay: `${piece.delaySec}s`,
              animationDuration: `${piece.durationSec}s`,
              ['--drift' as string]: `${piece.driftDeg}deg`,
            }}
          />
        ))}
      </div>

      {/* Top Header + Winner Banner */}
      <header className="finale-header">
        <h1 className="finale-title">FINAL SCORES</h1>
        <div className="finale-winner-banner" role="status">
          {winnerLabel}
        </div>
      </header>

      {/* Giant Team 1 & Team 2 Score Cards matching Slide 44 */}
      <div className="finale-scores-grid">
        <div className={`finale-team-card ${winner === 1 ? 'is-champion' : ''}`}>
          {winner === 1 && <div className="champion-crown-badge">CHAMPIONS</div>}
          <div className="finale-team-name">{state.team1Name || 'TEAM 1'}</div>
          <div className="finale-team-score">{animatedTeam1}</div>
        </div>

        <div className={`finale-team-card ${winner === 2 ? 'is-champion' : ''}`}>
          {winner === 2 && <div className="champion-crown-badge">CHAMPIONS</div>}
          <div className="finale-team-name">{state.team2Name || 'TEAM 2'}</div>
          <div className="finale-team-score">{animatedTeam2}</div>
        </div>
      </div>

      {/* Bottom Restart Game Button matching Slide 44 */}
      {!isTvOnly && (
        <div className="finale-actions">
          <button
            id="restart-game-btn"
            type="button"
            className="restart-game-btn"
            onClick={game.restartGame}
          >
            Restart Game
          </button>
        </div>
      )}
    </section>
  );
}
