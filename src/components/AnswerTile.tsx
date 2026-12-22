import { useEffect, useRef, useState } from 'react';
import type { AnswerItem } from '../data/rounds';
import type { Multiplier } from '../types/game';

interface AnswerTileProps {
  answer: AnswerItem;
  tileIndex: number;
  isRevealed: boolean;
  isScored: boolean;
  multiplier: Multiplier;
  interactive: boolean;
  entranceIndex: number;
  visitKey: number;
  onReveal: (index: number) => void;
}

/**
 * Computes a responsive cqw font-size class so every answer across all 40 built-in
 * rounds and custom party rounds fits cleanly without awkward clipping.
 * Answers 22+ chars gracefully balance onto 2 crisp broadcast lines with zero ellipsis.
 */
function getAnswerSizeClass(text: string): string {
  const len = text.trim().length;
  if (len <= 11) return 'ans-len-short';
  if (len <= 16) return 'ans-len-medium';
  if (len <= 21) return 'ans-len-long';
  if (len <= 27) return 'ans-len-xlarge';
  return 'ans-len-xxlarge';
}

export function AnswerTile({
  answer,
  tileIndex,
  isRevealed,
  isScored,
  multiplier,
  interactive,
  entranceIndex,
  visitKey,
  onReveal,
}: AnswerTileProps) {
  const canClick = interactive && !isRevealed;
  const sizeClass = getAnswerSizeClass(answer.text);
  const isUnscored = isRevealed && !isScored;
  const isTopAnswer = tileIndex === 0 && isRevealed && isScored;

  // Track freshly scored live flips to emit a crisp floating +XX score pop
  const prevRevealedRef = useRef(isRevealed);
  const prevVisitKeyRef = useRef(visitKey);
  const [scorePop, setScorePop] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    if (prevVisitKeyRef.current !== visitKey) {
      prevVisitKeyRef.current = visitKey;
      prevRevealedRef.current = isRevealed;
      setScorePop(null);
      return;
    }

    const wasRevealed = prevRevealedRef.current;
    prevRevealedRef.current = isRevealed;

    if (!wasRevealed && isRevealed && isScored) {
      const popId = Date.now() + tileIndex;
      setScorePop({ id: popId, amount: answer.points * multiplier });
      const timer = window.setTimeout(() => {
        setScorePop((curr) => (curr?.id === popId ? null : curr));
      }, 860);
      return () => window.clearTimeout(timer);
    }
  }, [isRevealed, isScored, visitKey, answer.points, multiplier, tileIndex]);

  return (
    <div
      key={`${visitKey}-${answer.rank}`}
      className={[
        'answer-tile-slot',
        'tile-enter',
        isRevealed ? 'is-flipped' : '',
        isUnscored ? 'is-unscored' : '',
        isTopAnswer ? 'is-top-answer' : '',
        canClick ? 'is-clickable' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ animationDelay: `${65 + entranceIndex * 58}ms` }}
    >
      <button
        id={`answer-tile-${answer.rank}`}
        type="button"
        className="answer-tile-btn"
        onClick={() => canClick && onReveal(tileIndex)}
        disabled={!canClick}
        aria-label={
          isRevealed
            ? `Answer ${answer.rank}: ${answer.text}, ${answer.points} points`
            : `Reveal answer number ${answer.rank}`
        }
      >
        <div className="answer-tile-inner">
          {/* FRONT FACE: Deep Metallic Blue Enamel + Glossy Beveled Number Oval */}
          <div className="tile-face tile-front">
            <div className="tile-front-sheen" aria-hidden="true" />
            <div className="tile-number-oval">
              <div className="tile-oval-gloss" aria-hidden="true" />
              <span className="tile-number-text">{answer.rank}</span>
            </div>
          </div>

          {/* BACK FACE: Bright Studio Blue Enamel + Specular Sweep + Answer + Point Box */}
          <div className="tile-face tile-back">
            <div className="tile-back-sheen" aria-hidden="true" />
            <div className="tile-reveal-flash" aria-hidden="true" />
            {isTopAnswer && (
              <span className="tile-top-crown" aria-hidden="true" title="#1 Survey Answer">
                #1
              </span>
            )}
            <div className="tile-answer-text-wrap">
              <span className={`tile-answer-text ${sizeClass}`}>{answer.text}</span>
            </div>
            <div className="tile-points-box">
              <span className="tile-points-value">{answer.points}</span>
            </div>
          </div>
        </div>
      </button>

      {/* Floating +XX Score Pop on freshly scored flip */}
      {scorePop && (
        <span key={scorePop.id} className="tile-score-pop" aria-hidden="true">
          +{scorePop.amount}
        </span>
      )}
    </div>
  );
}
