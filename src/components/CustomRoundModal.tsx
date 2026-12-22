import { useState } from 'react';
import { ROUND_CATEGORIES, type RoundCategory } from '../data/rounds';
import type { GameController } from '../types/game';

interface CustomRoundModalProps {
  open: boolean;
  game: GameController;
  onClose: () => void;
}

interface DraftAnswer {
  text: string;
  points: string;
}

const DEFAULT_POINTS = ['32', '22', '15', '11', '8', '5', '4', '3'];
const DEFAULT_CATEGORY: RoundCategory = 'party-celebrations';

function createEmptyAnswers(): DraftAnswer[] {
  return DEFAULT_POINTS.map((pts) => ({ text: '', points: pts }));
}

const SAMPLE_QUESTION = 'Name something that always happens at our friend group game nights.';
const SAMPLE_ANSWERS: DraftAnswer[] = [
  { text: 'SOMEONE SHOWS UP LATE', points: '30' },
  { text: 'ARGS OVER THE RULES', points: '22' },
  { text: 'PIZZA / SNACKS RUN OUT', points: '16' },
  { text: 'LOUD TRASH TALKING', points: '12' },
  { text: 'PHONE CHECKING', points: '8' },
  { text: 'SPILLING A DRINK', points: '5' },
  { text: 'REMATCH DEMANDED', points: '4' },
  { text: 'STAYING UP WAY TOO LATE', points: '3' },
];

export function CustomRoundModal({ open, game, onClose }: CustomRoundModalProps) {
  const [question, setQuestion] = useState('');
  const [category, setCategory] = useState<RoundCategory>(DEFAULT_CATEGORY);
  const [answers, setAnswers] = useState<DraftAnswer[]>(createEmptyAnswers);
  const [error, setError] = useState('');

  if (!open) return null;

  const filledAnswers = answers
    .map((a) => ({
      text: a.text.trim(),
      points: Math.max(1, Math.round(Number(a.points) || 0)),
    }))
    .filter((a) => a.text.length > 0);

  const totalPoints = filledAnswers.reduce((sum, a) => sum + a.points, 0);

  const updateAnswer = (index: number, field: keyof DraftAnswer, value: string) => {
    setAnswers((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
    if (error) setError('');
  };

  const handleSortByPoints = () => {
    setAnswers((prev) => {
      const filled = prev
        .filter((a) => a.text.trim().length > 0)
        .sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0));
      const empty = prev.filter((a) => a.text.trim().length === 0);
      return [...filled, ...empty];
    });
  };

  const handleLoadSample = () => {
    setQuestion(SAMPLE_QUESTION);
    setCategory('party-celebrations');
    setAnswers(SAMPLE_ANSWERS.map((a) => ({ ...a })));
    setError('');
  };

  const handleSave = (jumpImmediately: boolean) => {
    const trimmedQ = question.trim();
    if (!trimmedQ) {
      setError('Enter a survey question first.');
      return;
    }
    if (filledAnswers.length < 4) {
      setError('Add at least 4 survey answers (up to 8).');
      return;
    }

    const sorted = [...filledAnswers]
      .sort((a, b) => b.points - a.points)
      .map((a, idx) => ({
        rank: idx + 1,
        text: a.text.toUpperCase(),
        points: a.points,
      }));

    // Atomic save + optional immediate jump (zero race condition / setTimeout)
    game.addCustomRound(
      {
        category,
        question: trimmedQ,
        answers: sorted,
      },
      jumpImmediately
    );

    setQuestion('');
    setCategory(DEFAULT_CATEGORY);
    setAnswers(createEmptyAnswers());
    setError('');
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-round-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 id="custom-round-title" className="modal-title">
              Add Custom Party Round
            </h2>
            <p className="modal-subtitle">
              Create inside-joke questions for your party! Saved automatically in your browser and
              synced live to the TV display.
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

        <div className="custom-round-form">
          <div className="custom-question-row">
            <label className="picker-field" style={{ flex: 1 }}>
              <span>Survey Question</span>
              <input
                id="custom-round-question-input"
                type="text"
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g., Name something people always forget to bring to a party..."
                maxLength={140}
                autoFocus
              />
            </label>

            <label className="picker-field custom-category-field">
              <span>Category</span>
              <select
                id="custom-round-category-select"
                className="custom-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as RoundCategory)}
              >
                {ROUND_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.emoji} {cat.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="modal-btn modal-btn-ghost modal-btn-sm"
              onClick={handleLoadSample}
              style={{ alignSelf: 'flex-end' }}
            >
              Load Sample
            </button>
          </div>

          <div className="custom-answers-header">
            <span className="custom-answers-label">
              Survey Answers ({filledAnswers.length}/8 filled — minimum 4, auto-sorted highest →
              lowest)
            </span>
            <div className="custom-answers-meta">
              <span className={`custom-total-pill ${totalPoints === 100 ? 'is-exact' : ''}`}>
                Total: {totalPoints} pts
              </span>
              <button
                type="button"
                className="modal-btn modal-btn-ghost modal-btn-sm"
                onClick={handleSortByPoints}
              >
                Sort ↓
              </button>
            </div>
          </div>

          <div className="custom-answers-grid">
            {answers.map((row, idx) => (
              <div key={idx} className="custom-answer-input-row">
                <span className="custom-answer-rank">#{idx + 1}</span>
                <input
                  type="text"
                  className="custom-answer-text-input"
                  value={row.text}
                  onChange={(e) => updateAnswer(idx, 'text', e.target.value)}
                  placeholder={`Answer ${idx + 1}${idx < 4 ? ' (required)' : ' (optional)'}`}
                  maxLength={36}
                />
                <input
                  type="number"
                  className="custom-answer-pts-input"
                  value={row.points}
                  onChange={(e) => updateAnswer(idx, 'points', e.target.value)}
                  min={1}
                  max={99}
                  aria-label={`Answer ${idx + 1} points`}
                />
              </div>
            ))}
          </div>

          {error && (
            <div className="custom-form-error" role="alert">
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="modal-btn modal-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            id="save-custom-round-btn"
            type="button"
            className="modal-btn modal-btn-primary"
            onClick={() => handleSave(false)}
          >
            Save to Deck
          </button>
          <button
            id="save-jump-custom-round-btn"
            type="button"
            className="modal-btn modal-btn-gold"
            onClick={() => handleSave(true)}
          >
            Save &amp; Play Now →
          </button>
        </div>
      </div>
    </div>
  );
}
