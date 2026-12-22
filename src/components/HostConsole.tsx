import { useState } from 'react';
import { ROUNDS } from '../data/rounds';
import type { GameController } from '../hooks/useGameSync';
import type { Multiplier } from '../types/game';
import { getViewUrl } from '../utils/assets';

interface HostConsoleProps {
  game: GameController;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenRoundPicker: () => void;
  onOpenShortcuts: () => void;
  onRequestResetScore: () => void;
}

export function HostConsole({
  game,
  isFullscreen,
  onToggleFullscreen,
  onOpenRoundPicker,
  onOpenShortcuts,
  onRequestResetScore,
}: HostConsoleProps) {
  const { state, audioStatus, canUndo, tvConnected } = game;
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showCastGuide, setShowCastGuide] = useState(false);

  const round = ROUNDS[state.roundIndex] ?? ROUNDS[0];
  const isFinalRound = state.roundIndex === ROUNDS.length - 1;
  const tvUrl = getViewUrl('tv');
  const allUrl = getViewUrl('all');

  const leftCol = round.answers.slice(0, 4);
  const rightCol = round.answers.slice(4, 8);
  const isAwarded = state.roundAwardedTo !== null;
  const allRevealed =
    state.revealedRanks.length + state.unscoredRevealedRanks.length >= round.answers.length;

  const handleLaunchTv = () => {
    window.open(tvUrl, 'friendly-feud-tv', 'noopener');
  };

  const handleCopyTvUrl = async () => {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback copy via prompt if clipboard API unavailable
      window.prompt('Copy TV Display URL:', tvUrl);
    }
  };

  return (
    <div className="host-console">
      {/* TOP NAVIGATION & TV CAST BAR */}
      <header className="hc-topbar">
        <div className="hc-brand-group">
          <div className="hc-brand-badge">FF</div>
          <div>
            <h1 className="hc-brand-title">Friendly Feud Host Console</h1>
            <div className="hc-sync-row">
              <span className={`hc-status-dot ${tvConnected ? 'is-live' : 'is-waiting'}`} />
              <span className="hc-status-text">
                {tvConnected
                  ? 'TV Display Connected & Syncing Live'
                  : 'Waiting for TV Display window (?view=tv)'}
              </span>
            </div>
          </div>
        </div>

        <div className="hc-topbar-actions">
          <button
            id="hc-launch-tv-btn"
            type="button"
            className="hc-btn hc-btn-gold"
            onClick={handleLaunchTv}
          >
            Launch TV Display Window
          </button>
          <button
            id="hc-copy-tv-url-btn"
            type="button"
            className="hc-btn hc-btn-subtle"
            onClick={handleCopyTvUrl}
            title={tvUrl}
          >
            {copiedUrl ? 'Copied TV URL ✓' : 'Copy ?view=tv URL'}
          </button>
          <button
            type="button"
            className={`hc-btn hc-btn-subtle ${showCastGuide ? 'is-active' : ''}`}
            onClick={() => setShowCastGuide((v) => !v)}
          >
            Casting Guide
          </button>
          <a href={allUrl} className="hc-btn hc-btn-subtle">
            Single-Screen Mode
          </a>
          <button
            type="button"
            className="hc-btn hc-btn-subtle"
            onClick={game.undo}
            disabled={!canUndo}
            title="Undo (Z)"
          >
            Undo (Z)
          </button>
          <button
            type="button"
            className="hc-btn hc-btn-subtle"
            onClick={onToggleFullscreen}
            title="Fullscreen (F)"
          >
            {isFullscreen ? 'Exit FS' : 'FS'}
          </button>
          <button
            type="button"
            className="hc-btn hc-btn-subtle"
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts (?)"
          >
            ?
          </button>
        </div>
      </header>

      {/* EXPANDABLE PARTY CASTING GUIDE */}
      {showCastGuide && (
        <section className="hc-cast-guide" aria-label="TV Casting Setup Guide">
          <div className="hc-cast-step">
            <strong>1. Launch TV Window</strong>
            <p>
              Click <em>Launch TV Display Window</em> to open <code>?view=tv</code> in a clean
              16:9 broadcast tab (zero host controls or spoilers).
            </p>
          </div>
          <div className="hc-cast-step">
            <strong>2. Put TV Tab on Your TV</strong>
            <p>
              <strong>HDMI / AirPlay Extended Display:</strong> Drag the TV window to your TV and
              press <code>F</code> for Fullscreen.
              <br />
              <strong>Chromecast (Chrome):</strong> On the TV tab, click <em>⋮ → Cast, save, and share → Cast tab</em>.
            </p>
          </div>
          <div className="hc-cast-step">
            <strong>3. Pick One Audio Output</strong>
            <p>
              Use the <strong>Audio Output</strong> toggle below (TV Tab vs Host Laptop) so buzzers
              and dings play from one speaker with zero echo.
            </p>
          </div>
        </section>
      )}

      {/* MAIN CONSOLE BODY */}
      <main className="hc-main">
        {/* SCREEN NAVIGATION + AUDIO SOUNDBOARD STRIP */}
        <section className="hc-control-strip">
          <div className="hc-strip-group">
            <span className="hc-label">SCREEN</span>
            <div className="hc-segmented">
              <button
                type="button"
                className={state.screen === 'title' ? 'is-selected' : ''}
                onClick={game.goToTitle}
              >
                Title
              </button>
              <button
                type="button"
                className={state.screen === 'round' ? 'is-selected' : ''}
                onClick={() =>
                  state.screen === 'round'
                    ? onOpenRoundPicker()
                    : game.jumpToRound(state.roundIndex)
                }
              >
                Round {state.roundIndex + 1} / {ROUNDS.length}
              </button>
              <button
                type="button"
                className={state.screen === 'finale' ? 'is-selected' : ''}
                onClick={game.goToFinale}
              >
                Final Scores
              </button>
            </div>
            <button
              id="hc-jump-round-btn"
              type="button"
              className="hc-btn hc-btn-subtle"
              onClick={onOpenRoundPicker}
            >
              Jump to Round (1–40)...
            </button>
          </div>

          <div className="hc-strip-group">
            <span className="hc-label">AUDIO OUTPUT</span>
            <div className="hc-segmented" role="radiogroup" aria-label="Audio Output Target">
              <button
                id="hc-audio-tv-btn"
                type="button"
                role="radio"
                aria-checked={state.audioTarget === 'tv'}
                className={state.audioTarget === 'tv' ? 'is-selected' : ''}
                onClick={() => game.setAudioTarget('tv')}
                title="Route all music and SFX to the TV Display tab (prevents laptop echo)"
              >
                TV Tab
              </button>
              <button
                id="hc-audio-host-btn"
                type="button"
                role="radio"
                aria-checked={state.audioTarget === 'host'}
                className={state.audioTarget === 'host' ? 'is-selected' : ''}
                onClick={() => game.setAudioTarget('host')}
                title="Play all music and SFX on this Host laptop (great for Bluetooth speakers)"
              >
                Host Laptop
              </button>
            </div>
          </div>

          <div className="hc-strip-group hc-soundboard">
            <span className="hc-label">SOUNDBOARD</span>
            <button
              type="button"
              className={`hc-btn hc-btn-subtle ${
                audioStatus.currentMusic === 'themeFull' ? 'is-playing' : ''
              }`}
              onClick={() => game.playSound('themeFull')}
            >
              Full Theme
            </button>
            <button
              type="button"
              className={`hc-btn hc-btn-subtle ${
                audioStatus.currentMusic === 'themeBumper' ? 'is-playing' : ''
              }`}
              onClick={() => game.playSound('themeBumper')}
              title="Shortcut: B"
            >
              Bumper (B)
            </button>
            <button
              type="button"
              className="hc-btn hc-btn-subtle"
              onClick={() => game.playSound('applause')}
              title="Shortcut: C"
            >
              Applause (C)
            </button>
            <button
              type="button"
              className="hc-btn hc-btn-danger-outline"
              onClick={() => game.playSound('STOP_MUSIC')}
              title="Shortcut: M"
            >
              Stop Music (M)
            </button>
            <button
              type="button"
              className={`hc-btn ${state.musicMuted ? 'hc-btn-danger' : 'hc-btn-subtle'}`}
              onClick={game.toggleMute}
            >
              {state.musicMuted ? 'Muted' : 'Mute All'}
            </button>
          </div>
        </section>

        {/* SCORES & POT CONTROL ROW */}
        <section className="hc-scores-row" aria-label="Team Scores and Round Pot">
          {/* Team 1 Card */}
          <div className={`hc-score-card ${state.roundAwardedTo === 1 ? 'is-awarded' : ''}`}>
            <input
              id="hc-team1-name"
              type="text"
              className="hc-team-input"
              value={state.team1Name}
              onChange={(e) => game.setTeamName(1, e.target.value)}
              placeholder="TEAM 1"
              maxLength={22}
              aria-label="Team 1 Name"
            />
            <div className="hc-score-value">{state.team1Score}</div>
            <div className="hc-score-adjusters">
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
            {state.screen === 'round' && (
              <button
                id="hc-award-team1-btn"
                type="button"
                className="hc-btn hc-btn-gold hc-btn-block"
                onClick={() => game.awardRound(1)}
                disabled={isAwarded}
              >
                {state.roundAwardedTo === 1
                  ? `Awarded +${state.awardedAmount} ✓`
                  : `Award Pot (${state.roundPot}) → ${state.team1Name || 'Team 1'} (A)`}
              </button>
            )}
          </div>

          {/* Center Pot, Multiplier & Strikes */}
          <div className="hc-pot-card">
            <div className="hc-pot-top">
              <span className="hc-pot-round">
                {state.screen === 'round'
                  ? `ROUND ${round.id} OF ${ROUNDS.length}`
                  : state.screen === 'title'
                    ? 'TITLE SCREEN'
                    : 'FINAL SCORES'}
              </span>
              <div className="hc-mult-group" aria-label="Point Multiplier">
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

            <div className="hc-pot-value">{state.roundPot}</div>
            <div className="hc-pot-caption">ROUND POT (Board Total: {round.totalPoints * state.multiplier})</div>

            <div className="hc-strikes-display" aria-label={`Strikes: ${state.strikes} of 3`}>
              {[1, 2, 3].map((slot) => (
                <span
                  key={slot}
                  className={`hc-strike-pip ${state.strikes >= slot ? 'is-lit' : ''}`}
                >
                  ✕
                </span>
              ))}
            </div>

            <div className="hc-strike-actions">
              <button
                id="hc-strike-btn"
                type="button"
                className="hc-btn hc-btn-danger"
                onClick={game.triggerStrike}
                disabled={state.screen !== 'round'}
                title="Shortcut: X"
              >
                {state.strikes >= 3 ? 'Strike → Steal Miss (X)' : `Strike +1 X (${state.strikes}/3)`}
              </button>
              <button
                id="hc-steal-miss-btn"
                type="button"
                className="hc-btn hc-btn-danger-outline"
                onClick={game.triggerStealMiss}
                disabled={state.screen !== 'round'}
                title="Flash 1 big red X + buzzer without changing persistent strikes (S)"
              >
                Steal Miss (1 X)
              </button>
              <button
                id="hc-clear-strikes-btn"
                type="button"
                className="hc-btn hc-btn-subtle"
                onClick={game.clearStrikes}
                disabled={state.strikes === 0}
                title="Shortcut: Backspace"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Team 2 Card */}
          <div className={`hc-score-card ${state.roundAwardedTo === 2 ? 'is-awarded' : ''}`}>
            <input
              id="hc-team2-name"
              type="text"
              className="hc-team-input"
              value={state.team2Name}
              onChange={(e) => game.setTeamName(2, e.target.value)}
              placeholder="TEAM 2"
              maxLength={22}
              aria-label="Team 2 Name"
            />
            <div className="hc-score-value">{state.team2Score}</div>
            <div className="hc-score-adjusters">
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
            {state.screen === 'round' && (
              <button
                id="hc-award-team2-btn"
                type="button"
                className="hc-btn hc-btn-gold hc-btn-block"
                onClick={() => game.awardRound(2)}
                disabled={isAwarded}
              >
                {state.roundAwardedTo === 2
                  ? `Awarded +${state.awardedAmount} ✓`
                  : `Award Pot (${state.roundPot}) → ${state.team2Name || 'Team 2'} (L)`}
              </button>
            )}
          </div>
        </section>

        {/* TITLE / FINALE QUICK HERO ACTION WHEN NOT IN ROUND */}
        {state.screen === 'title' && (
          <section className="hc-phase-banner">
            <div>
              <h2>TV is on the Title Screen</h2>
              <p>
                Rename teams above, open the TV Display window on your TV, and start Round 1 when
                everyone is ready.
              </p>
            </div>
            <button
              id="hc-start-game-btn"
              type="button"
              className="hc-btn hc-btn-primary hc-btn-lg"
              onClick={game.startGame}
            >
              START GAME (Round 1)
            </button>
          </section>
        )}

        {state.screen === 'finale' && (
          <section className="hc-phase-banner">
            <div>
              <h2>TV is on the Final Scores Celebration</h2>
              <p>
                {state.team1Name || 'TEAM 1'}: <strong>{state.team1Score}</strong> vs{' '}
                {state.team2Name || 'TEAM 2'}: <strong>{state.team2Score}</strong>
              </p>
            </div>
            <button
              id="hc-restart-game-btn"
              type="button"
              className="hc-btn hc-btn-primary hc-btn-lg"
              onClick={game.restartGame}
            >
              Restart New Game (Title Screen)
            </button>
          </section>
        )}

        {/* ROUND QUESTION & INTERACTIVE ANSWER KEY GRID (1-8) */}
        {state.screen === 'round' && (
          <>
            <section className="hc-question-panel">
              <div className="hc-question-main">
                <div className="hc-question-kicker">
                  ROUND {round.id} QUESTION{' '}
                  {state.questionVisible && (
                    <span className="hc-on-tv-badge">SHOWING ON TV</span>
                  )}
                </div>
                <p className="hc-question-text">{round.question}</p>
              </div>
              <div className="hc-question-controls">
                <button
                  id="hc-toggle-question-btn"
                  type="button"
                  className={`hc-btn ${state.questionVisible ? 'hc-btn-danger' : 'hc-btn-primary'}`}
                  onClick={() => game.toggleQuestion()}
                >
                  {state.questionVisible ? 'Hide Question on TV (Q)' : 'Show Question on TV (Q)'}
                </button>
                <label className="hc-inline-check">
                  <input
                    type="checkbox"
                    checked={state.questionAutoHide}
                    onChange={(e) => game.setQuestionAutoHide(e.target.checked)}
                  />
                  <span>4s auto-hide</span>
                </label>
              </div>
            </section>

            {/* 2x4 Interactive Answer Key Grid matching TV board */}
            <section className="hc-answers-section" aria-label="Answer Key Controls">
              <div className="hc-answers-header">
                <h2>Interactive Answer Key (Click or Press Keys 1–8 to Reveal on TV)</h2>
                <button
                  id="hc-reveal-all-btn"
                  type="button"
                  className="hc-btn hc-btn-amber"
                  onClick={game.revealAllAnswers}
                  disabled={allRevealed}
                >
                  Reveal All Remaining (Unscored) (R)
                </button>
              </div>

              <div className="hc-answers-grid">
                <div className="hc-answers-col">
                  {leftCol.map((ans) => {
                    const scored = state.revealedRanks.includes(ans.rank);
                    const unscored = state.unscoredRevealedRanks.includes(ans.rank);
                    const revealed = scored || unscored;
                    const effectivePts = ans.points * state.multiplier;
                    return (
                      <button
                        key={ans.rank}
                        id={`hc-answer-${ans.rank}`}
                        type="button"
                        className={`hc-answer-card ${
                          scored ? 'is-scored' : unscored ? 'is-unscored' : ''
                        }`}
                        onClick={() => !revealed && game.revealTile(ans.rank)}
                        disabled={revealed}
                      >
                        <span className="hc-ans-rank">{ans.rank}</span>
                        <span className="hc-ans-body">
                          <span className="hc-ans-text">{ans.text}</span>
                          <span className="hc-ans-status">
                            {scored
                              ? `Revealed ✓ (+${effectivePts} pts)`
                              : unscored
                                ? 'Revealed (Unscored)'
                                : isAwarded
                                  ? 'Click to Reveal on TV (Unscored)'
                                  : `Click to Reveal on TV (+${effectivePts} pts)`}
                          </span>
                        </span>
                        <span className="hc-ans-pts">{ans.points}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="hc-answers-col">
                  {rightCol.map((ans) => {
                    const scored = state.revealedRanks.includes(ans.rank);
                    const unscored = state.unscoredRevealedRanks.includes(ans.rank);
                    const revealed = scored || unscored;
                    const effectivePts = ans.points * state.multiplier;
                    return (
                      <button
                        key={ans.rank}
                        id={`hc-answer-${ans.rank}`}
                        type="button"
                        className={`hc-answer-card ${
                          scored ? 'is-scored' : unscored ? 'is-unscored' : ''
                        }`}
                        onClick={() => !revealed && game.revealTile(ans.rank)}
                        disabled={revealed}
                      >
                        <span className="hc-ans-rank">{ans.rank}</span>
                        <span className="hc-ans-body">
                          <span className="hc-ans-text">{ans.text}</span>
                          <span className="hc-ans-status">
                            {scored
                              ? `Revealed ✓ (+${effectivePts} pts)`
                              : unscored
                                ? 'Revealed (Unscored)'
                                : isAwarded
                                  ? 'Click to Reveal on TV (Unscored)'
                                  : `Click to Reveal on TV (+${effectivePts} pts)`}
                          </span>
                        </span>
                        <span className="hc-ans-pts">{ans.points}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ROUND FLOW FOOTER */}
            <footer className="hc-round-footer">
              <div className="hc-footer-left">
                <button
                  id="hc-restart-round-btn"
                  type="button"
                  className="hc-btn hc-btn-subtle"
                  onClick={game.restartRound}
                >
                  Restart Round
                </button>
                <button
                  id="hc-skip-round-btn"
                  type="button"
                  className="hc-btn hc-btn-subtle"
                  onClick={game.skipRound}
                >
                  Skip Question
                </button>
                <button
                  id="hc-reset-scores-btn"
                  type="button"
                  className="hc-btn hc-btn-danger-outline"
                  onClick={onRequestResetScore}
                >
                  Reset All Scores
                </button>
              </div>

              <div className="hc-footer-right">
                <button
                  id="hc-go-finale-btn"
                  type="button"
                  className="hc-btn hc-btn-subtle"
                  onClick={game.goToFinale}
                >
                  Go to Final Scores
                </button>
                <button
                  id="hc-next-round-btn"
                  type="button"
                  className="hc-btn hc-btn-primary hc-btn-lg"
                  onClick={game.nextRound}
                >
                  {isFinalRound ? 'Finish → Final Scores (N)' : `Next Round (R${round.id + 1}) (N)`}
                </button>
              </div>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
