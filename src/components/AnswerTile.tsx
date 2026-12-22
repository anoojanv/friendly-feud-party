import type { AnswerItem } from '../data/rounds';

interface AnswerTileProps {
  answer: AnswerItem;
  isRevealed: boolean;
  isUnscored: boolean;
  interactive: boolean;
  entranceIndex: number;
  visitKey: number;
  onReveal: (rank: number) => void;
}

/**
 * Computes a responsive cqw font-size class so every answer across all 40 rounds
 * (from "KEYS" to "REGISTRATION / INSURANCE" or "SOMEONE CUT YOU OFF") fits cleanly
 * on a single crisp broadcast line without awkward wrapping or vertical clipping.
 */
function getAnswerSizeClass(text: string): string {
  const len = text.trim().length;
  if (len <= 11) return 'ans-len-short';
  if (len <= 16) return 'ans-len-medium';
  if (len <= 21) return 'ans-len-long';
  return 'ans-len-xlarge';
}

export function AnswerTile({
  answer,
  isRevealed,
  isUnscored,
  interactive,
  entranceIndex,
  visitKey,
  onReveal,
}: AnswerTileProps) {
  const canClick = interactive && !isRevealed;
  const sizeClass = getAnswerSizeClass(answer.text);

  return (
    <div
      key={`${visitKey}-${answer.rank}`}
      className={`answer-tile-slot tile-enter ${isRevealed ? 'is-flipped' : ''} ${
        isUnscored ? 'is-unscored' : ''
      } ${canClick ? 'is-clickable' : ''}`}
      style={{ animationDelay: `${80 + entranceIndex * 70}ms` }}
    >
      <button
        id={`answer-tile-${answer.rank}`}
        type="button"
        className="answer-tile-btn"
        onClick={() => canClick && onReveal(answer.rank)}
        disabled={!canClick}
        aria-label={
          isRevealed
            ? `Answer ${answer.rank}: ${answer.text}, ${answer.points} points`
            : `Reveal answer number ${answer.rank}`
        }
      >
        <div className="answer-tile-inner">
          {/* FRONT FACE: Glossy Metallic Blue + Glowing Beveled Number Oval */}
          <div className="tile-face tile-front">
            <div className="tile-number-oval">
              <span className="tile-number-text">{answer.rank}</span>
            </div>
          </div>

          {/* BACK FACE: Brighter Top-Sheen Blue + Uppercase Answer + Silver Point Box */}
          <div className="tile-face tile-back">
            <div className="tile-reveal-flash" aria-hidden="true" />
            <div className="tile-answer-text-wrap">
              <span className={`tile-answer-text ${sizeClass}`}>{answer.text}</span>
            </div>
            <div className="tile-points-box">
              <span className="tile-points-value">{answer.points}</span>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}
