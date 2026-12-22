import { useMemo, useState } from 'react';
import {
  ROUNDS,
  ROUND_CATEGORIES,
  ROUND_CATEGORY_MAP,
  type RoundCategory,
} from '../data/rounds';
import type { GameController } from '../types/game';

interface RoundPickerModalProps {
  open: boolean;
  game: GameController;
  onClose: () => void;
  onOpenCustomRound?: () => void;
}

type FilterTab = 'all' | 'unplayed' | 'played' | 'custom';

export function RoundPickerModal({
  open,
  game,
  onClose,
  onOpenCustomRound,
}: RoundPickerModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<RoundCategory | 'all'>('all');
  const { state, allRounds } = game;

  const builtInCount = ROUNDS.length;
  const playedSet = useMemo(() => new Set(state.playedRounds), [state.playedRounds]);
  const unplayedCount = allRounds.filter((r) => !playedSet.has(r.id)).length;

  const categoryCounts = useMemo(() => {
    const map = new Map<RoundCategory, { total: number; unplayed: number }>();
    for (const cat of ROUND_CATEGORIES) {
      map.set(cat.id, { total: 0, unplayed: 0 });
    }
    for (const r of allRounds) {
      if (!r.category) continue;
      const entry = map.get(r.category);
      if (!entry) continue;
      entry.total += 1;
      if (!playedSet.has(r.id)) {
        entry.unplayed += 1;
      }
    }
    return map;
  }, [allRounds, playedSet]);

  const filteredRounds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRounds
      .map((round, index) => ({
        round,
        index,
        isCustom: index >= builtInCount,
        isPlayed: playedSet.has(round.id),
      }))
      .filter(({ round, isCustom, isPlayed }) => {
        if (filter === 'unplayed' && isPlayed) return false;
        if (filter === 'played' && !isPlayed) return false;
        if (filter === 'custom' && !isCustom) return false;
        if (selectedCategory !== 'all' && round.category !== selectedCategory) return false;
        if (!q) return true;
        const catMeta = round.category ? ROUND_CATEGORY_MAP[round.category] : null;
        return (
          String(round.id).includes(q) ||
          round.question.toLowerCase().includes(q) ||
          (catMeta ? catMeta.label.toLowerCase().includes(q) : false) ||
          round.answers.some((a) => a.text.toLowerCase().includes(q))
        );
      });
  }, [allRounds, builtInCount, filter, playedSet, query, selectedCategory]);

  if (!open) return null;

  const selectedCatMeta =
    selectedCategory !== 'all' ? ROUND_CATEGORY_MAP[selectedCategory] : null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-picker-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 id="round-picker-title" className="modal-title">
              Round Picker &amp; Game Settings
            </h2>
            <p className="modal-subtitle">
              {allRounds.length} rounds across {ROUND_CATEGORIES.length} categories (
              {state.playedRounds.length} played, {unplayedCount} unplayed
              {state.customRounds.length > 0 ? `, ${state.customRounds.length} custom` : ''})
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

        {/* Quick Team Names & Behavior Settings */}
        <div className="picker-settings-strip">
          <label className="picker-field">
            <span>Team 1 Name</span>
            <input
              type="text"
              value={state.team1Name}
              onChange={(e) => game.setTeamName(1, e.target.value)}
              maxLength={22}
            />
          </label>
          <label className="picker-field">
            <span>Team 2 Name</span>
            <input
              type="text"
              value={state.team2Name}
              onChange={(e) => game.setTeamName(2, e.target.value)}
              maxLength={22}
            />
          </label>
          <label className="picker-checkbox">
            <input
              type="checkbox"
              checked={state.questionAutoHide}
              onChange={(e) => game.setQuestionAutoHide(e.target.checked)}
            />
            <span>Auto-collapse Full Card (4s)</span>
          </label>
        </div>

        {/* Search, Random in Filter & Custom Round CTA */}
        <div className="picker-toolbar">
          <input
            type="search"
            className="picker-search-input"
            placeholder="Search by round #, category, question, or answer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button
            id="picker-random-unplayed-btn"
            type="button"
            className="modal-btn modal-btn-gold"
            onClick={() => {
              game.jumpToRandomUnplayed(selectedCategory);
              onClose();
            }}
          >
            {selectedCatMeta
              ? `🎲 Random in ${selectedCatMeta.emoji} ${selectedCatMeta.label}`
              : '🎲 Random Unplayed'}
          </button>
          {onOpenCustomRound && (
            <button
              id="picker-add-custom-btn"
              type="button"
              className="modal-btn modal-btn-primary"
              onClick={() => {
                onClose();
                onOpenCustomRound();
              }}
            >
              + Custom Round
            </button>
          )}
        </div>

        {/* Status Filter Pills & Quick Screen Jumps */}
        <div className="picker-filter-bar">
          <div className="picker-tabs" role="tablist" aria-label="Filter rounds by status">
            {(
              [
                { id: 'all', label: `All (${allRounds.length})` },
                { id: 'unplayed', label: `Unplayed (${unplayedCount})` },
                { id: 'played', label: `Played (${state.playedRounds.length})` },
                ...(state.customRounds.length > 0
                  ? [{ id: 'custom' as FilterTab, label: `Custom (${state.customRounds.length})` }]
                  : []),
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                className={`picker-tab ${filter === tab.id ? 'is-active' : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="picker-quick-screens">
            <button
              type="button"
              className="modal-btn modal-btn-ghost modal-btn-sm"
              onClick={() => {
                game.openFastMoney();
                onClose();
              }}
            >
              ⚡ Fast Money
            </button>
            <button
              type="button"
              className="modal-btn modal-btn-ghost modal-btn-sm"
              onClick={() => {
                game.goToTitle();
                onClose();
              }}
            >
              Title Screen
            </button>
            <button
              type="button"
              className="modal-btn modal-btn-ghost modal-btn-sm"
              onClick={() => {
                game.goToFinale();
                onClose();
              }}
            >
              Final Scores
            </button>
          </div>
        </div>

        {/* 8-Category Filter Chips with Unplayed Counts */}
        <div className="picker-category-chips" role="tablist" aria-label="Filter by category">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            className={`picker-cat-chip ${selectedCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            All Categories <span className="picker-cat-count">{unplayedCount}</span>
          </button>
          {ROUND_CATEGORIES.map((cat) => {
            const counts = categoryCounts.get(cat.id) ?? { total: 0, unplayed: 0 };
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`picker-cat-chip ${active ? 'is-active' : ''}`}
                style={
                  active
                    ? {
                        borderColor: cat.accentColor,
                        backgroundColor: `${cat.accentColor}26`,
                        color: '#ffffff',
                      }
                    : undefined
                }
                onClick={() => setSelectedCategory(cat.id)}
                title={`${cat.label}: ${counts.unplayed} unplayed of ${counts.total}`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
                <span className="picker-cat-count">
                  {counts.unplayed}/{counts.total}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Round List */}
        <div className="picker-rounds-list">
          {filteredRounds.map(({ round, index, isCustom, isPlayed }) => {
            const isCurrent = state.screen === 'round' && state.roundIndex === index;
            const catMeta = round.category ? ROUND_CATEGORY_MAP[round.category] : null;
            return (
              <div
                key={round.id}
                className={`picker-round-row ${isCurrent ? 'is-current' : ''} ${
                  isPlayed ? 'is-played' : ''
                }`}
              >
                <button
                  type="button"
                  className="picker-round-item"
                  onClick={() => {
                    game.jumpToRound(index);
                    onClose();
                  }}
                >
                  <span className={`picker-round-num ${isCustom ? 'is-custom' : ''}`}>
                    {isCustom ? `C${round.id - builtInCount}` : `R${round.id}`}
                  </span>
                  <span className="picker-round-question">
                    <span>{round.question}</span>
                    {catMeta && (
                      <span
                        className="picker-badge picker-badge-cat"
                        style={{
                          borderColor: `${catMeta.accentColor}66`,
                          backgroundColor: `${catMeta.accentColor}1f`,
                          color: catMeta.accentColor,
                        }}
                      >
                        {catMeta.emoji} {catMeta.label}
                      </span>
                    )}
                    {isCurrent && <span className="picker-badge is-live">LIVE</span>}
                    {isPlayed && <span className="picker-badge is-played">PLAYED ✓</span>}
                    {isCustom && <span className="picker-badge is-custom">CUSTOM</span>}
                  </span>
                  <span className="picker-round-meta">
                    #1 {round.answers[0]?.text} ({round.answers[0]?.points})
                  </span>
                </button>
                {isCustom && (
                  <button
                    type="button"
                    className="picker-delete-custom-btn"
                    title="Delete custom round"
                    aria-label={`Delete custom round ${round.question}`}
                    onClick={() => game.deleteCustomRound(round.id)}
                  >
                    🗑
                  </button>
                )}
              </div>
            );
          })}
          {filteredRounds.length === 0 && (
            <div className="picker-empty">
              No rounds match {query ? `"${query}"` : 'this filter'}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
