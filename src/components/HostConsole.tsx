import { useState } from 'react';
import { ROUNDS, ROUND_CATEGORY_MAP } from '../data/rounds';
import type { ActiveTeam, GameController, Multiplier, QuestionDisplayMode } from '../types/game';
import { getViewUrl } from '../utils/assets';
import { FastMoneyHostPanel } from './FastMoneyHostPanel';

interface HostConsoleProps {
  game: GameController;
  isFullscreen: boolean;
  wakeLockActive?: boolean;
  onToggleFullscreen: () => void;
  onOpenRoundPicker: () => void;
  onOpenCustomRound: () => void;
  onOpenShortcuts: () => void;
  onRequestResetScore: () => void;
  onRequestHomeReset: () => void;
}

export interface ResetScoresModalProps {
  open: boolean;
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetScoresModal({
  open,
  team1Name,
  team2Name,
  team1Score,
  team2Score,
  onConfirm,
  onCancel,
}: ResetScoresModalProps) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-scores-modal-title"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="modal-card modal-card-sm">
        <h2 id="reset-scores-modal-title" className="modal-title">
          Reset Scores to 0?
        </h2>
        <p className="modal-body">
          This will zero <strong>{team1Name || 'TEAM 1'}</strong> ({team1Score}),{' '}
          <strong>{team2Name || 'TEAM 2'}</strong> ({team2Score}), and the current round pot while
          staying on this round. You can still press <strong>Undo (Z)</strong>.
        </p>
        <div className="modal-footer">
          <button type="button" className="modal-btn modal-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            id="confirm-reset-score-btn"
            type="button"
            className="modal-btn modal-btn-danger"
            onClick={onConfirm}
          >
            Reset Scores Only
          </button>
        </div>
      </div>
    </div>
  );
}

export interface HomeResetModalProps {
  open: boolean;
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  playedCount: number;
  onReturnToTitle: () => void;
  onFullResetToHome: () => void;
  onCancel: () => void;
}

export function HomeResetModal({
  open,
  team1Name,
  team2Name,
  team1Score,
  team2Score,
  playedCount,
  onReturnToTitle,
  onFullResetToHome,
  onCancel,
}: HomeResetModalProps) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-reset-modal-title"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div>
            <h2 id="home-reset-modal-title" className="modal-title">
              Home / New Game Reset
            </h2>
            <p className="modal-subtitle">
              Current score: {team1Name || 'TEAM 1'} ({team1Score}) vs {team2Name || 'TEAM 2'} (
              {team2Score}) • {playedCount} played
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="home-reset-options">
          <button
            id="modal-return-title-keep-btn"
            type="button"
            className="home-reset-option"
            onClick={onReturnToTitle}
          >
            <strong>Return to Title (Keep Scores)</strong>
            <span>
              Switches the TV to the Title Screen with theme music. Keeps scores and round progress
              so you can resume anytime.
            </span>
          </button>

          <button
            id="modal-full-reset-home-btn"
            type="button"
            className="home-reset-option is-danger"
            onClick={onFullResetToHome}
          >
            <strong>Full Reset to Home (New Game)</strong>
            <span>
              Zeroes both team scores, resets to Round 1, clears played rounds &amp; undo history,
              and launches the Title Screen fresh. (Custom party rounds are preserved.)
            </span>
          </button>
        </div>

        <div className="modal-footer">
          <button type="button" className="modal-btn modal-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function HostConsole({
  game,
  isFullscreen,
  wakeLockActive = false,
  onToggleFullscreen,
  onOpenRoundPicker,
  onOpenCustomRound,
  onOpenShortcuts,
  onRequestResetScore,
  onRequestHomeReset,
}: HostConsoleProps) {
  const {
    state,
    allRounds,
    currentRound,
    tvConnected,
    tvAudioUnlocked,
    tvMusicPlaying,
    tvCurrentMusicId,
    localAudioUnlocked,
    canUndo,
    undoCount,
    isMuted,
    isMusicPlaying,
    currentMusicId,
    hasActiveProgress,
  } = game;

  const [copiedUrl, setCopiedUrl] = useState(false);

  const isCustomRound = state.roundIndex >= ROUNDS.length;
  const isFinalRound = state.roundIndex >= allRounds.length - 1;
  const isAwarded = state.roundAwardedTo !== null;
  const allRevealed = state.revealedIndices.length >= currentRound.answers.length;
  const isStealZone = state.strikes >= 3 && !isAwarded;
  const stealingTeam: 1 | 2 | null =
    isStealZone && state.activeTeam ? (state.activeTeam === 1 ? 2 : 1) : null;

  const categoryMeta = currentRound.category ? ROUND_CATEGORY_MAP[currentRound.category] : null;

  const remainingAnswers = currentRound.answers.filter(
    (_, idx) => !state.revealedIndices.includes(idx)
  );
  const remainingCount = remainingAnswers.length;
  const remainingPoints = remainingAnswers.reduce(
    (sum, ans) => sum + ans.points * state.multiplier,
    0
  );

  const nextSequentialRound = !isFinalRound ? allRounds[state.roundIndex + 1] : null;
  const nextSequentialPlayed =
    nextSequentialRound !== null && state.playedRounds.includes(nextSequentialRound.id);
  const hasAnyUnplayed = allRounds.some((r) => !state.playedRounds.includes(r.id));

  const tvUrl = getViewUrl('tv');
  const leftCol = currentRound.answers.slice(0, 4);
  const rightCol = currentRound.answers.slice(4, 8);

  const handleOpenTvWindow = () => {
    window.open(tvUrl, 'friendly-feud-tv', 'noopener');
  };

  const handleCopyTvUrl = async () => {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      window.prompt('Copy TV Display URL:', tvUrl);
    }
  };

  const activeAudioReady =
    state.audioTarget === 'tv'
      ? tvConnected
        ? tvAudioUnlocked
        : localAudioUnlocked
      : localAudioUnlocked;

  const effectiveMusicPlaying =
    state.audioTarget === 'tv' ? (tvConnected ? tvMusicPlaying : isMusicPlaying) : isMusicPlaying;
  const effectiveMusicId =
    state.audioTarget === 'tv'
      ? tvConnected
        ? tvCurrentMusicId
        : currentMusicId
      : currentMusicId;

  const winnerSummary =
    state.team1Score > state.team2Score
      ? `${state.team1Name || 'TEAM 1'} leads by ${state.team1Score - state.team2Score}`
      : state.team2Score > state.team1Score
        ? `${state.team2Name || 'TEAM 2'} leads by ${state.team2Score - state.team1Score}`
        : 'Tied Game';

  const renderAnswerCard = (ans: (typeof currentRound.answers)[number], idx: number) => {
    const revealed = state.revealedIndices.includes(idx);
    const scored = state.scoredIndices.includes(idx);
    const effectivePts = ans.points * state.multiplier;
    const isTopAnswer = idx === 0;

    return (
      <div
        key={ans.rank}
        className={`hc-ans-wrap ${scored ? 'is-scored' : revealed ? 'is-unscored' : ''} ${
          isTopAnswer ? 'is-top-answer' : ''
        }`}
      >
        <button
          id={`hc-answer-${ans.rank}`}
          type="button"
          className="hc-ans-main"
          onClick={() => !revealed && game.revealTile(idx)}
          disabled={revealed}
          title={
            revealed
              ? `Answer #${ans.rank} is revealed on TV`
              : isAwarded
                ? `Click to reveal #${ans.rank} on TV (Unscored)`
                : `Click or press ${ans.rank} to reveal on TV (+${effectivePts} pts)`
          }
        >
          <span className="hc-ans-rank">{isTopAnswer ? '★1' : ans.rank}</span>
          <span className="hc-ans-info">
            <span className="hc-ans-text">{ans.text}</span>
            <span className="hc-ans-sub">
              {scored
                ? `ON TV ✓  +${effectivePts} pts`
                : revealed
                  ? 'ON TV • Unscored'
                  : isAwarded
                    ? 'Reveal Unscored'
                    : state.multiplier > 1
                      ? `Base ${ans.points} × ${state.multiplier} = +${effectivePts}`
                      : `Key ${ans.rank} • +${effectivePts} pts`}
            </span>
          </span>
          <span className="hc-ans-pts">{effectivePts}</span>
        </button>

        {revealed && (
          <button
            type="button"
            className="hc-ans-unreveal"
            onClick={() => game.unrevealTile(idx)}
            title={`Hide #${ans.rank} again (reverses accidental reveal)`}
            aria-label={`Hide answer ${ans.rank}`}
          >
            ↩
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="hc-shell">
      {/* 1. TOP STATUS STRIP */}
      <header className="hc-topbar">
        <div className="hc-top-left">
          <div className="hc-logo-mark" aria-hidden="true">
            FF
          </div>
          <div className="hc-status-pills">
            <span
              className={`hc-pill ${tvConnected ? 'hc-pill-live' : 'hc-pill-idle'}`}
              title={
                tvConnected
                  ? 'TV Display tab is connected and syncing live via BroadcastChannel'
                  : 'Click Open TV Window, then cast that tab or drag it to your TV screen'
              }
            >
              <span className="hc-dot" />
              {tvConnected ? 'TV Connected' : 'TV Not Open'}
            </span>

            {wakeLockActive && (
              <span
                className="hc-pill hc-pill-awake"
                title="Screen Wake Lock active — laptop screen will stay awake during the game"
              >
                ☀️ Awake
              </span>
            )}

            <button
              id="hc-open-tv-btn"
              type="button"
              className="hc-btn hc-btn-gold hc-btn-sm"
              onClick={handleOpenTvWindow}
            >
              Open TV Window
            </button>

            <button
              id="hc-copy-tv-btn"
              type="button"
              className="hc-btn hc-btn-ghost hc-btn-sm"
              onClick={handleCopyTvUrl}
              title={`Copy ${tvUrl}`}
            >
              {copiedUrl ? 'Copied ✓' : 'Copy TV URL'}
            </button>

            <span
              className={`hc-pill ${
                activeAudioReady ? 'hc-pill-audio-ok' : 'hc-pill-audio-warn'
              }`}
              title={
                state.audioTarget === 'tv' && tvConnected && !tvAudioUnlocked
                  ? 'Browser autoplay policy requires 1 click anywhere on the TV screen to enable sound'
                  : 'Audio output ready'
              }
            >
              {state.audioTarget === 'host'
                ? localAudioUnlocked
                  ? '🔊 Host Audio Ready'
                  : '🔊 Click anywhere to unlock Host audio'
                : !tvConnected
                  ? '🔊 Open TV for TV Audio'
                  : tvAudioUnlocked
                    ? '🔊 TV Audio Ready'
                    : '⚠️ Click TV screen once to unlock audio'}
            </span>

            <button
              id="hc-test-ding-btn"
              type="button"
              className="hc-btn hc-btn-ghost hc-btn-sm"
              onClick={() => game.playSound('correctDing')}
              title="Play a test ding on the selected audio output"
            >
              Test Ding
            </button>
          </div>
        </div>

        <div className="hc-top-right">
          <button
            id="hc-intermission-btn"
            type="button"
            className={`hc-btn hc-btn-sm ${
              state.intermission ? 'hc-btn-amber-solid' : 'hc-btn-ghost'
            }`}
            onClick={() => game.toggleIntermission()}
            title="Show Friendly Feud break screen + theme on TV without losing round state (I)"
          >
            {state.intermission ? '⏸ On Break (Resume)' : '⏸ Intermission (I)'}
          </button>

          <button
            id="hc-home-reset-btn"
            type="button"
            className="hc-btn hc-btn-ghost hc-btn-sm"
            onClick={onRequestHomeReset}
            title="Return to Title Screen or start a Full New Game Reset"
          >
            🏠 Home / Reset
          </button>

          <button
            id="hc-fast-money-btn"
            type="button"
            className={`hc-btn hc-btn-sm ${
              state.screen === 'fast-money' ? 'hc-btn-amber-solid' : 'hc-btn-ghost'
            }`}
            onClick={() => game.openFastMoney()}
            title="Launch the 2-Player Fast Money 200-Point Bonus Round"
          >
            ⚡ Fast Money
          </button>

          <button
            id="hc-finale-jump-btn"
            type="button"
            className={`hc-btn hc-btn-sm ${
              state.screen === 'finale' ? 'hc-btn-gold' : 'hc-btn-ghost'
            }`}
            onClick={game.goToFinale}
            title="Jump to Grand Finale Final Scores screen"
          >
            🏆 Final Scores
          </button>

          <button
            type="button"
            className="hc-btn hc-btn-ghost hc-btn-sm"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? 'Exit FS' : 'FS'}
          </button>

          <button
            type="button"
            className="hc-btn hc-btn-ghost hc-btn-sm"
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts (?)"
          >
            ?
          </button>
        </div>
      </header>

      {/* 2. TEAM SCORECARDS BAR (Always Visible) */}
      <section className="hc-teams-bar" aria-label="Team Scorecards">
        {/* Team 1 */}
        <div
          className={`hc-team-strip ${state.activeTeam === 1 ? 'is-controlling' : ''} ${
            stealingTeam === 1 ? 'is-stealing' : ''
          } ${state.roundAwardedTo === 1 ? 'is-winner' : ''}`}
        >
          <div className="hc-team-meta">
            <input
              id="hc-team1-name"
              type="text"
              className="hc-team-name-input"
              value={state.team1Name}
              onChange={(e) => game.setTeamName(1, e.target.value)}
              placeholder="TEAM 1"
              maxLength={22}
              aria-label="Team 1 Name"
            />
            {stealingTeam === 1 ? (
              <span className="hc-steal-tag">STEAL!</span>
            ) : state.activeTeam === 1 ? (
              <span className="hc-playing-tag">
                {isStealZone ? '3 STRIKES' : 'PLAYING'}
              </span>
            ) : null}
          </div>
          <div className="hc-team-score-group">
            <span className="hc-team-score" aria-live="polite">
              {state.team1Score}
            </span>
            <div className="hc-nudges" aria-label="Adjust Team 1 Score">
              <button type="button" onClick={() => game.adjustTeamScore(1, -10)}>
                -10
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(1, -1)}>
                -1
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(1, 1)}>
                +1
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(1, 10)}>
                +10
              </button>
            </div>
          </div>
        </div>

        {/* Center Match Telemetry & Reset Scores */}
        <div className="hc-match-center">
          <div className="hc-match-phase">
            {state.intermission
              ? 'INTERMISSION BREAK'
              : state.screen === 'round'
                ? categoryMeta
                  ? `${categoryMeta.emoji} ${categoryMeta.label.toUpperCase()}`
                  : 'SURVEY LIVE'
                : state.screen === 'fast-money'
                  ? 'FAST MONEY BONUS'
                  : state.screen === 'title'
                    ? 'TITLE SCREEN'
                    : 'GRAND FINALE'}
          </div>
          <div className="hc-match-sub">
            {state.screen === 'round' ? `#${currentRound.id}/${allRounds.length} • ` : ''}
            {state.playedRounds.length} played • {winnerSummary}
          </div>
          <button
            id="hc-reset-scores-btn"
            type="button"
            className="hc-reset-scores-link"
            onClick={onRequestResetScore}
          >
            Reset Scores
          </button>
        </div>

        {/* Team 2 */}
        <div
          className={`hc-team-strip hc-team-strip-right ${
            state.activeTeam === 2 ? 'is-controlling' : ''
          } ${stealingTeam === 2 ? 'is-stealing' : ''} ${
            state.roundAwardedTo === 2 ? 'is-winner' : ''
          }`}
        >
          <div className="hc-team-score-group">
            <div className="hc-nudges" aria-label="Adjust Team 2 Score">
              <button type="button" onClick={() => game.adjustTeamScore(2, -10)}>
                -10
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(2, -1)}>
                -1
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(2, 1)}>
                +1
              </button>
              <button type="button" onClick={() => game.adjustTeamScore(2, 10)}>
                +10
              </button>
            </div>
            <span className="hc-team-score" aria-live="polite">
              {state.team2Score}
            </span>
          </div>
          <div className="hc-team-meta hc-team-meta-right">
            {stealingTeam === 2 ? (
              <span className="hc-steal-tag">STEAL!</span>
            ) : state.activeTeam === 2 ? (
              <span className="hc-playing-tag">
                {isStealZone ? '3 STRIKES' : 'PLAYING'}
              </span>
            ) : null}
            <input
              id="hc-team2-name"
              type="text"
              className="hc-team-name-input hc-text-right"
              value={state.team2Name}
              onChange={(e) => game.setTeamName(2, e.target.value)}
              placeholder="TEAM 2"
              maxLength={22}
              aria-label="Team 2 Name"
            />
          </div>
        </div>
      </section>

      {/* 3. MAIN SPLIT WORKSPACE */}
      <main className="hc-workspace">
        {/* LEFT / CENTER COLUMN */}
        <div className="hc-left-col">
          {state.screen === 'title' && (
            <section className="hc-stage-hero-card">
              <span className="hc-kicker">ON AIR • TITLE SCREEN</span>
              <h1 className="hc-hero-title">Ready for Friendly Feud!</h1>
              <p className="hc-hero-desc">
                Edit team names above, make sure your TV Display tab is cast and audio-unlocked,
                then launch Round 1 — or pick from {allRounds.length} survey rounds across 8
                categories, plus Fast Money!
              </p>
              <div className="hc-hero-actions">
                {hasActiveProgress ? (
                  <>
                    <button
                      id="hc-resume-game-btn"
                      type="button"
                      className="hc-btn hc-btn-gold hc-btn-lg"
                      onClick={game.resumeGame}
                    >
                      ▶ Resume Game (#{currentRound.id})
                    </button>
                    <button
                      id="hc-start-fresh-btn"
                      type="button"
                      className="hc-btn hc-btn-primary hc-btn-lg"
                      onClick={game.startGame}
                    >
                      Start Fresh Game
                    </button>
                  </>
                ) : (
                  <button
                    id="hc-start-game-btn"
                    type="button"
                    className="hc-btn hc-btn-gold hc-btn-lg"
                    onClick={game.startGame}
                  >
                    ▶ START GAME
                  </button>
                )}
                <button
                  type="button"
                  className="hc-btn hc-btn-ghost hc-btn-lg"
                  onClick={onOpenRoundPicker}
                >
                  Browse All {allRounds.length} Questions
                </button>
                <button
                  type="button"
                  className="hc-btn hc-btn-amber-outline hc-btn-lg"
                  onClick={() => game.openFastMoney()}
                >
                  ⚡ Fast Money Bonus
                </button>
                <button
                  type="button"
                  className="hc-btn hc-btn-ghost hc-btn-lg"
                  onClick={onOpenCustomRound}
                >
                  + Add Custom Round
                </button>
              </div>
            </section>
          )}

          {state.screen === 'finale' && (
            <section className="hc-stage-hero-card is-finale">
              <span className="hc-kicker">ON AIR • GRAND FINALE CELEBRATION</span>
              <h1 className="hc-hero-title">
                {state.team1Score > state.team2Score
                  ? `🏆 ${state.team1Name || 'TEAM 1'} WINS!`
                  : state.team2Score > state.team1Score
                    ? `🏆 ${state.team2Name || 'TEAM 2'} WINS!`
                    : "🏆 IT'S A TIE GAME!"}
              </h1>
              <p className="hc-hero-desc">
                Final Score:{' '}
                <strong>
                  {state.team1Name || 'TEAM 1'} {state.team1Score}
                </strong>{' '}
                —{' '}
                <strong>
                  {state.team2Name || 'TEAM 2'} {state.team2Score}
                </strong>{' '}
                ({state.playedRounds.length} rounds completed).
              </p>
              <div className="hc-hero-actions">
                <button
                  id="hc-finale-fast-money-btn"
                  type="button"
                  className="hc-btn hc-btn-gold hc-btn-lg"
                  onClick={() => game.openFastMoney()}
                >
                  ⚡ Play Fast Money Bonus (200 Pts)
                </button>
                <button
                  id="hc-new-game-reset-btn"
                  type="button"
                  className="hc-btn hc-btn-primary hc-btn-lg"
                  onClick={game.resetToHome}
                >
                  🔄 Start New Game (Reset to Home)
                </button>
                <button
                  type="button"
                  className="hc-btn hc-btn-ghost hc-btn-lg"
                  onClick={game.resumeGame}
                >
                  Back to Board
                </button>
                <button
                  type="button"
                  className="hc-btn hc-btn-ghost hc-btn-lg"
                  onClick={onOpenRoundPicker}
                >
                  Pick Bonus Round
                </button>
              </div>
            </section>
          )}

          {state.screen === 'fast-money' && <FastMoneyHostPanel game={game} />}

          {state.screen === 'round' && (
            <>
              {/* QUESTION & BOARD CONTROL CARD */}
              <section className="hc-question-card" aria-label="Current Survey Question">
                <h2 className="hc-question-text">{currentRound.question}</h2>

                <div className="hc-q-header">
                  <div className="hc-q-badges">
                    {categoryMeta && (
                      <span
                        className="hc-cat-badge"
                        style={{
                          borderColor: `${categoryMeta.accentColor}88`,
                          backgroundColor: `${categoryMeta.accentColor}20`,
                          color: categoryMeta.accentColor,
                        }}
                      >
                        {categoryMeta.emoji} {categoryMeta.label}
                      </span>
                    )}
                    <span className="hc-round-ref" title={`Catalog index #${currentRound.id} of ${allRounds.length}`}>
                      #{currentRound.id}/{allRounds.length}
                    </span>
                    {isCustomRound && <span className="hc-tag-custom">CUSTOM</span>}
                    {state.playedRounds.includes(currentRound.id) && (
                      <span className="hc-tag-played">PLAYED ✓</span>
                    )}
                    <span className="hc-remaining-pill" aria-live="polite">
                      Remaining: {remainingPoints} pts ({remainingCount} left)
                    </span>
                  </div>

                  <div className="hc-q-actions">
                    <div
                      className="hc-segmented hc-segmented-xs"
                      role="radiogroup"
                      aria-label="TV Question Display Mode"
                    >
                      {(
                        [
                          { val: 'off', label: 'Off' },
                          { val: 'strip', label: '📌 Title Bar' },
                          { val: 'full', label: '📺 Full Card' },
                        ] as { val: QuestionDisplayMode; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          id={`hc-qmode-${opt.val}`}
                          type="button"
                          role="radio"
                          aria-checked={state.questionDisplayMode === opt.val}
                          className={state.questionDisplayMode === opt.val ? 'is-selected' : ''}
                          onClick={() => game.setQuestionDisplayMode(opt.val)}
                          title="Shortcut: Q cycles Title Bar → Full Card → Off"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <label
                      className="hc-autohide-check"
                      title="Automatically collapse Full Question Card to Title Bar after 4 seconds"
                    >
                      <input
                        type="checkbox"
                        checked={state.questionAutoHide}
                        onChange={(e) => game.setQuestionAutoHide(e.target.checked)}
                      />
                      <span>4s auto</span>
                    </label>
                  </div>
                </div>

                {/* BOARD CONTROL SELECTOR + FACE-OFF BUZZ */}
                <div className="hc-control-row">
                  <div className="hc-board-control">
                    <span className="hc-mini-label">BOARD CONTROL</span>
                    <div
                      className="hc-segmented"
                      role="radiogroup"
                      aria-label="Active Team Control"
                    >
                      {(
                        [
                          { val: null, label: 'Face-Off' },
                          { val: 1, label: state.team1Name || 'Team 1' },
                          { val: 2, label: state.team2Name || 'Team 2' },
                        ] as { val: ActiveTeam; label: string }[]
                      ).map((opt) => (
                        <button
                          key={String(opt.val)}
                          type="button"
                          role="radio"
                          aria-checked={state.activeTeam === opt.val}
                          className={state.activeTeam === opt.val ? 'is-selected' : ''}
                          onClick={() => game.setActiveTeam(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="hc-faceoff-buzz">
                    <span className="hc-mini-label">BUZZ-IN</span>
                    <button
                      type="button"
                      className="hc-btn hc-btn-subtle hc-btn-xs"
                      onClick={() => game.triggerFaceOffBuzz(1)}
                      title={`Play Face-Off Buzz & spotlight ${state.team1Name || 'Team 1'}`}
                    >
                      🔔 {state.team1Name || 'T1'}
                    </button>
                    <button
                      type="button"
                      className="hc-btn hc-btn-subtle hc-btn-xs"
                      onClick={() => game.triggerFaceOffBuzz(2)}
                      title={`Play Face-Off Buzz & spotlight ${state.team2Name || 'Team 2'}`}
                    >
                      🔔 {state.team2Name || 'T2'}
                    </button>
                  </div>
                </div>
              </section>

              {/* 8 ANSWER KEY CARDS (2x4 matching TV Board) */}
              <section className="hc-answers-panel" aria-label="Interactive Answer Key">
                <div className="hc-answers-top">
                  <span className="hc-panel-title">
                    ANSWER KEY — CLICK OR PRESS 1–8 TO FLIP ON TV
                  </span>
                  <span className="hc-answers-count">
                    {state.revealedIndices.length}/{currentRound.answers.length} revealed •{' '}
                    <strong>{remainingPoints} pts left</strong> • Board Total:{' '}
                    {currentRound.totalPoints * state.multiplier} pts
                  </span>
                </div>

                <div className="hc-answers-grid">
                  <div className="hc-answers-col">
                    {leftCol.map((ans, idx) => renderAnswerCard(ans, idx))}
                  </div>
                  <div className="hc-answers-col">
                    {rightCol.map((ans, idx) => renderAnswerCard(ans, idx + 4))}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* RIGHT ACTION COLUMN */}
        <aside className="hc-right-col" aria-label="Broadcast Controls">
          {/* PANEL A: STRIKES & STEAL TIMER */}
          <section className={`hc-panel ${isStealZone ? 'hc-panel-steal-hot' : ''}`}>
            <div className="hc-panel-head">
              <span className="hc-panel-title">STRIKES &amp; STEAL</span>
              <div className="hc-strike-dots" aria-label={`Strikes: ${state.strikes} of 3`}>
                {[1, 2, 3].map((slot) => (
                  <span
                    key={slot}
                    className={`hc-strike-dot ${state.strikes >= slot ? 'is-lit' : ''}`}
                  >
                    ✕
                  </span>
                ))}
              </div>
            </div>

            <div className="hc-strike-btn-row">
              <button
                id="hc-strike-btn"
                type="button"
                className="hc-btn hc-btn-strike"
                onClick={game.addStrike}
                disabled={state.screen !== 'round'}
                title="Add Strike + Buzzer (X)"
              >
                {state.strikes >= 3 ? 'STRIKE → STEAL X (X)' : `STRIKE +1 X (${state.strikes}/3)`}
              </button>

              <button
                id="hc-steal-miss-btn"
                type="button"
                className={`hc-btn hc-btn-steal ${isStealZone ? 'is-pulsing' : ''}`}
                onClick={game.triggerStealMiss}
                disabled={state.screen !== 'round'}
                title="Flash 1 Giant Red X + Buzzer without changing 0–3 strike count (S)"
              >
                STEAL MISSED (1 X)
              </button>
            </div>

            <div className="hc-timer-row">
              <button
                id="hc-clear-strikes-btn"
                type="button"
                className="hc-btn hc-btn-ghost hc-btn-xs"
                onClick={game.clearStrikes}
                disabled={state.strikes === 0}
                title="Clear all strikes (K or Backspace)"
              >
                Clear X (K)
              </button>

              <div className="hc-timer-controls">
                <span className="hc-mini-label">CLOCK (T)</span>
                {state.stealTimer.active ? (
                  <>
                    <span
                      className={`hc-timer-readout ${
                        state.stealTimer.secondsLeft <= 5 ? 'is-urgent' : ''
                      }`}
                    >
                      ⏱ {state.stealTimer.secondsLeft}s
                    </span>
                    <button
                      type="button"
                      className="hc-btn hc-btn-danger hc-btn-xs"
                      onClick={game.stopStealTimer}
                    >
                      Stop
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="hc-btn hc-btn-subtle hc-btn-xs"
                      onClick={() => game.startStealTimer(10)}
                      disabled={state.screen !== 'round'}
                      title="Start 10-second Steal Clock (T)"
                    >
                      10s
                    </button>
                    <button
                      type="button"
                      className="hc-btn hc-btn-subtle hc-btn-xs"
                      onClick={() => game.startStealTimer(15)}
                      disabled={state.screen !== 'round'}
                      title="Start 15-second Steal Clock"
                    >
                      15s
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* PANEL B: AWARD & ROUND FLOW */}
          <section className="hc-panel">
            <div className="hc-panel-head">
              <div className="hc-pot-inline">
                <span className="hc-panel-title">ROUND POT</span>
                <span className="hc-pot-num" aria-live="polite">
                  {state.roundPot}
                </span>
              </div>
              <div className="hc-mult-pills" aria-label="Point Multiplier">
                {([1, 2, 3] as Multiplier[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={state.multiplier === m ? 'is-selected' : ''}
                    onClick={() => game.setMultiplier(m)}
                  >
                    {m}×
                  </button>
                ))}
              </div>
            </div>

            <div className="hc-award-grid">
              <button
                id="hc-award-team1-btn"
                type="button"
                className={`hc-btn hc-btn-award ${state.roundAwardedTo === 1 ? 'is-awarded' : ''} ${
                  stealingTeam === 1 && state.roundPot > 0 ? 'is-steal-target' : ''
                }`}
                onClick={() => game.awardRound(1)}
                disabled={state.screen !== 'round' || isAwarded || state.roundPot <= 0}
                title={
                  state.roundPot <= 0
                    ? 'Reveal at least one answer before awarding points'
                    : `Award ${state.roundPot} pts to ${state.team1Name || 'Team 1'} (A)`
                }
              >
                {state.roundAwardedTo === 1
                  ? `✓ +${state.lastAwardedPoints} → ${state.team1Name || 'Team 1'}`
                  : `Award → ${state.team1Name || 'Team 1'} (A)`}
              </button>

              <button
                id="hc-award-team2-btn"
                type="button"
                className={`hc-btn hc-btn-award ${state.roundAwardedTo === 2 ? 'is-awarded' : ''} ${
                  stealingTeam === 2 && state.roundPot > 0 ? 'is-steal-target' : ''
                }`}
                onClick={() => game.awardRound(2)}
                disabled={state.screen !== 'round' || isAwarded || state.roundPot <= 0}
                title={
                  state.roundPot <= 0
                    ? 'Reveal at least one answer before awarding points'
                    : `Award ${state.roundPot} pts to ${state.team2Name || 'Team 2'} (L)`
                }
              >
                {state.roundAwardedTo === 2
                  ? `✓ +${state.lastAwardedPoints} → ${state.team2Name || 'Team 2'}`
                  : `Award → ${state.team2Name || 'Team 2'} (L)`}
              </button>
            </div>

            <button
              id="hc-reveal-all-btn"
              type="button"
              className={`hc-btn hc-btn-amber-outline hc-btn-block hc-btn-sm ${
                isAwarded && !allRevealed ? 'is-next-step' : ''
              }`}
              onClick={game.revealAllAnswers}
              disabled={state.screen !== 'round' || allRevealed}
              title="Reveal all remaining unrevealed tiles without changing the score (R)"
            >
              {isAwarded && !allRevealed
                ? `✨ Reveal Remaining ${remainingCount} (Unscored) (R)`
                : 'Reveal Remaining (Unscored) (R)'}
            </button>

            <div className="hc-flow-grid">
              <button
                id="hc-prev-round-btn"
                type="button"
                className="hc-btn hc-btn-subtle hc-btn-sm"
                onClick={game.prevRound}
                disabled={state.screen !== 'round' || state.roundIndex === 0}
                title="Previous Round (P)"
              >
                ← Prev
              </button>
              <button
                id="hc-next-round-btn"
                type="button"
                className={`hc-btn hc-btn-primary hc-btn-sm hc-span-2 ${
                  isAwarded && allRevealed ? 'is-next-step' : ''
                }`}
                onClick={
                  nextSequentialPlayed && hasAnyUnplayed
                    ? game.jumpToNextUnplayed
                    : game.nextRound
                }
                disabled={state.screen !== 'round'}
                title={
                  nextSequentialPlayed && hasAnyUnplayed
                    ? 'Next sequential round was already played — click to jump to the Next Unplayed round!'
                    : 'Advance to Next Round (N)'
                }
              >
                {isFinalRound
                  ? 'Finish → Final Scores (N)'
                  : nextSequentialPlayed && hasAnyUnplayed
                    ? 'Next Unplayed →'
                    : 'Next Round → (N)'}
              </button>
            </div>

            <div className="hc-flow-grid-4">
              <button
                id="hc-skip-round-btn"
                type="button"
                className="hc-btn hc-btn-ghost hc-btn-xs"
                onClick={game.skipRound}
                disabled={state.screen !== 'round'}
              >
                Skip
              </button>
              <button
                id="hc-restart-round-btn"
                type="button"
                className="hc-btn hc-btn-ghost hc-btn-xs"
                onClick={game.restartRound}
                disabled={state.screen !== 'round'}
              >
                Restart Rd
              </button>
              <button
                id="hc-undo-btn"
                type="button"
                className="hc-btn hc-btn-ghost hc-btn-xs"
                onClick={game.undo}
                disabled={!canUndo}
                title="Undo last action (Z)"
              >
                Undo{undoCount > 0 ? ` (${undoCount})` : ''}
              </button>
              <button
                id="hc-random-round-btn"
                type="button"
                className="hc-btn hc-btn-ghost hc-btn-xs"
                onClick={() => game.jumpToRandomUnplayed()}
                title="Jump to a random unplayed survey round"
              >
                🎲 Random
              </button>
            </div>

            <div className="hc-picker-cta-row">
              <button
                id="hc-round-picker-btn"
                type="button"
                className="hc-btn hc-btn-subtle hc-btn-sm"
                style={{ flex: 1 }}
                onClick={onOpenRoundPicker}
              >
                Round Picker (1–{allRounds.length})
              </button>
              <button
                id="hc-custom-round-btn"
                type="button"
                className="hc-btn hc-btn-subtle hc-btn-sm"
                onClick={onOpenCustomRound}
                title="Create a custom inside-joke party round"
              >
                + Custom
              </button>
            </div>
          </section>

          {/* PANEL C: STUDIO AUDIO & SOUNDBOARD */}
          <section className="hc-panel">
            <div className="hc-panel-head">
              <span className="hc-panel-title">STUDIO AUDIO</span>
              <div className="hc-audio-head-right">
                <div
                  className="hc-segmented hc-segmented-xs"
                  role="radiogroup"
                  aria-label="Audio Output"
                >
                  <button
                    id="hc-audio-tv-btn"
                    type="button"
                    role="radio"
                    aria-checked={state.audioTarget === 'tv'}
                    className={state.audioTarget === 'tv' ? 'is-selected' : ''}
                    onClick={() => game.setAudioTarget('tv')}
                  >
                    TV Cast
                  </button>
                  <button
                    id="hc-audio-host-btn"
                    type="button"
                    role="radio"
                    aria-checked={state.audioTarget === 'host'}
                    className={state.audioTarget === 'host' ? 'is-selected' : ''}
                    onClick={() => game.setAudioTarget('host')}
                  >
                    Host Laptop
                  </button>
                </div>

                <button
                  type="button"
                  className={`hc-btn hc-btn-xs ${isMuted ? 'hc-btn-danger' : 'hc-btn-ghost'}`}
                  onClick={game.toggleMute}
                  title="Mute / Unmute all audio"
                >
                  {isMuted ? '🔇 Muted' : '🔊 Live'}
                </button>
              </div>
            </div>

            {/* Volume Sliders */}
            <div className="hc-sliders-grid">
              <label className="hc-slider-row">
                <span>Music</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.musicVolume * 100)}
                  onChange={(e) => game.setMusicVolume(Number(e.target.value) / 100)}
                  aria-label="Music Volume"
                />
                <span className="hc-slider-val">{Math.round(state.musicVolume * 100)}%</span>
              </label>

              <label className="hc-slider-row">
                <span>SFX</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.sfxVolume * 100)}
                  onChange={(e) => game.setSfxVolume(Number(e.target.value) / 100)}
                  aria-label="Sound Effects Volume"
                />
                <span className="hc-slider-val">{Math.round(state.sfxVolume * 100)}%</span>
              </label>
            </div>

            {/* 6-Pad Studio Soundboard */}
            <div className="hc-sfx-pads">
              <button
                type="button"
                className={`hc-sfx-pad ${
                  effectiveMusicPlaying && effectiveMusicId === 'themeFull' ? 'is-active' : ''
                }`}
                onClick={() => game.playSound('themeFull')}
              >
                🎵 Full Theme
              </button>
              <button
                type="button"
                className={`hc-sfx-pad ${
                  effectiveMusicPlaying && effectiveMusicId === 'themeBumper' ? 'is-active' : ''
                }`}
                onClick={() => game.playSound('themeBumper')}
                title="Shortcut: B"
              >
                🎺 Bumper (B)
              </button>
              <button
                type="button"
                className="hc-sfx-pad"
                onClick={() => game.playSound('applause')}
                title="Shortcut: C"
              >
                👏 Applause (C)
              </button>
              <button
                type="button"
                className="hc-sfx-pad"
                onClick={() => game.playSound('faceOffBuzz')}
              >
                🔔 Face-Off
              </button>
              <button
                type="button"
                className="hc-sfx-pad"
                onClick={() => game.playSound('stealSting')}
              >
                ⚡ Steal Sting
              </button>
              <button
                type="button"
                className="hc-sfx-pad hc-sfx-stop"
                onClick={() => game.stopMusic()}
                title="Fade out & stop music (M)"
              >
                ⏹ Stop Music
              </button>
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}
