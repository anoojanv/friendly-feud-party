import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FAST_MONEY_SETS } from '../data/fastMoney';
import { ROUNDS, type RoundCategory, type RoundData } from '../data/rounds';
import type { SoundId } from '../data/sounds';
import type {
  ActiveTeam,
  AudioTarget,
  BroadcastBannerEvent,
  CustomRoundInput,
  FastMoneyEntry,
  FastMoneyState,
  GameController,
  GameState,
  Multiplier,
  QuestionDisplayMode,
  ScreenMode,
  SyncMessage,
  SyncSoundCommand,
  ViewMode,
} from '../types/game';
import { soundEngine } from '../utils/soundEngine';

const STORAGE_KEY = 'friendly-feud-state-v2';
const STRIP_DEFAULT_MIGRATION_KEY = 'ff_migrated_strip_default_v1';
const CUSTOM_ROUNDS_KEY = 'friendly-feud-custom-rounds-v1';
const SOUND_STORAGE_KEY = 'friendly-feud-sound-event-v2';
const CHANNEL_NAME = 'friendly-feud-sync-v2';
const MAX_UNDO = 30;
const STRIKE_OVERLAY_DURATION_MS = 1250;
const BANNER_DURATION_MS = 2600;
const PEER_TIMEOUT_MS = 5200;
const HEARTBEAT_INTERVAL_MS = 1500;
const FAST_MONEY_WIN_TARGET = 200;
const FAST_MONEY_TIMER_SECONDS = 25;

function createEmptyFastMoneyEntries(): FastMoneyEntry[] {
  return Array.from({ length: 5 }, () => ({
    answer: '',
    points: null,
    answerRevealed: false,
    pointsRevealed: false,
  }));
}

function createInitialFastMoneyState(
  setIndex = 0,
  player1Name = 'PLAYER 1',
  player2Name = 'PLAYER 2'
): FastMoneyState {
  const safeSetIndex = Math.max(0, Math.min(FAST_MONEY_SETS.length - 1, Math.round(setIndex)));
  return {
    setIndex: safeSetIndex,
    activePlayer: 1,
    hidePlayer1OnTv: false,
    player1Name: player1Name.slice(0, 20) || 'PLAYER 1',
    player2Name: player2Name.slice(0, 20) || 'PLAYER 2',
    player1: createEmptyFastMoneyEntries(),
    player2: createEmptyFastMoneyEntries(),
    timerActive: false,
    timerSecondsLeft: FAST_MONEY_TIMER_SECONDS,
    timerDuration: FAST_MONEY_TIMER_SECONDS,
    duplicateFlashId: 0,
    winCelebrated: false,
  };
}

function sanitizeFastMoneyEntries(raw: unknown): FastMoneyEntry[] {
  const base = createEmptyFastMoneyEntries();
  if (!Array.isArray(raw)) return base;
  return base.map((fallback, idx) => {
    const item = raw[idx];
    if (!item || typeof item !== 'object') return fallback;
    const obj = item as Partial<FastMoneyEntry>;
    const points =
      typeof obj.points === 'number' && Number.isFinite(obj.points)
        ? Math.max(0, Math.min(100, Math.round(obj.points)))
        : null;
    return {
      answer: typeof obj.answer === 'string' ? obj.answer.slice(0, 32) : '',
      points,
      answerRevealed: Boolean(obj.answerRevealed),
      pointsRevealed: Boolean(obj.pointsRevealed),
    };
  });
}

function sanitizeFastMoneyState(raw: unknown): FastMoneyState {
  const base = createInitialFastMoneyState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<FastMoneyState>;
  const activePlayer: 1 | 2 = obj.activePlayer === 2 ? 2 : 1;
  const defaultDuration = FAST_MONEY_TIMER_SECONDS;
  let timerDuration =
    typeof obj.timerDuration === 'number' && Number.isFinite(obj.timerDuration)
      ? Math.max(5, Math.min(60, Math.round(obj.timerDuration)))
      : defaultDuration;
  let timerSecondsLeft =
    typeof obj.timerSecondsLeft === 'number' && Number.isFinite(obj.timerSecondsLeft)
      ? Math.max(0, Math.min(timerDuration, Math.round(obj.timerSecondsLeft)))
      : timerDuration;

  // Migrate legacy idle Player 1 clock (20 -> 25) so existing visitors get 25s immediately
  if (!obj.timerActive && timerDuration === 20 && timerSecondsLeft === 20) {
    timerDuration = FAST_MONEY_TIMER_SECONDS;
    timerSecondsLeft = FAST_MONEY_TIMER_SECONDS;
  }

  return {
    setIndex:
      typeof obj.setIndex === 'number' && Number.isFinite(obj.setIndex)
        ? Math.max(0, Math.min(FAST_MONEY_SETS.length - 1, Math.round(obj.setIndex)))
        : 0,
    activePlayer,
    hidePlayer1OnTv: Boolean(obj.hidePlayer1OnTv),
    player1Name:
      typeof obj.player1Name === 'string' && obj.player1Name.trim()
        ? obj.player1Name.slice(0, 20)
        : 'PLAYER 1',
    player2Name:
      typeof obj.player2Name === 'string' && obj.player2Name.trim()
        ? obj.player2Name.slice(0, 20)
        : 'PLAYER 2',
    player1: sanitizeFastMoneyEntries(obj.player1),
    player2: sanitizeFastMoneyEntries(obj.player2),
    // Never resurrect an active timer across page reload
    timerActive: false,
    timerSecondsLeft,
    timerDuration,
    duplicateFlashId:
      typeof obj.duplicateFlashId === 'number' && Number.isFinite(obj.duplicateFlashId)
        ? Math.max(0, Math.round(obj.duplicateFlashId))
        : 0,
    winCelebrated: Boolean(obj.winCelebrated),
  };
}

function calcFastMoneyRevealedTotal(fm: FastMoneyState): number {
  let sum = 0;
  for (const e of fm.player1) {
    if (e.pointsRevealed && typeof e.points === 'number') sum += e.points;
  }
  for (const e of fm.player2) {
    if (e.pointsRevealed && typeof e.points === 'number') sum += e.points;
  }
  return sum;
}

function loadCustomRounds(): RoundData[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_ROUNDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is RoundData =>
        r &&
        typeof r.id === 'number' &&
        typeof r.question === 'string' &&
        Array.isArray(r.answers) &&
        r.answers.length > 0
    );
  } catch {
    return [];
  }
}

function saveCustomRounds(rounds: RoundData[]): void {
  try {
    window.localStorage.setItem(CUSTOM_ROUNDS_KEY, JSON.stringify(rounds));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialState(customRounds: RoundData[] = []): GameState {
  return {
    screen: 'title',
    roundIndex: 0,
    customRounds,
    playedRounds: [],
    team1Name: 'TEAM 1',
    team2Name: 'TEAM 2',
    team1Score: 0,
    team2Score: 0,
    activeTeam: null,
    revealedIndices: [],
    scoredIndices: [],
    roundPot: 0,
    multiplier: 1,
    strikes: 0,
    strikeOverlay: null,
    banner: null,
    questionDisplayMode: 'strip',
    questionVisible: true,
    questionAutoHide: false,
    roundAwardedTo: null,
    lastAwardedPoints: 0,
    intermission: false,
    stealTimer: { active: false, secondsLeft: 0, duration: 10 },
    fastMoney: createInitialFastMoneyState(),
    audioTarget: 'tv',
    musicVolume: 0.7,
    sfxVolume: 1.0,
    isMuted: false,
    roundVisitKey: 1,
    lastUpdated: 0,
  };
}

function sanitizeIndices(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  const unique = new Set<number>();
  for (const item of val) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < 8) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

function clampUnit(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

function sanitizeQuestionDisplayMode(
  mode: unknown,
  legacyVisible: unknown
): QuestionDisplayMode {
  if (mode === 'off' || mode === 'strip' || mode === 'full') {
    return mode;
  }
  return legacyVisible === true ? 'full' : 'strip';
}

function loadPersistedState(): GameState {
  const savedCustom = loadCustomRounds();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      try {
        window.localStorage.setItem(STRIP_DEFAULT_MIGRATION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      return createInitialState(savedCustom);
    }
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const base = createInitialState(savedCustom);

    const customRounds =
      Array.isArray(parsed.customRounds) && parsed.customRounds.length > 0
        ? parsed.customRounds
        : savedCustom;
    const totalRounds = ROUNDS.length + customRounds.length;

    const roundIndex =
      typeof parsed.roundIndex === 'number' &&
      parsed.roundIndex >= 0 &&
      parsed.roundIndex < totalRounds
        ? parsed.roundIndex
        : 0;

    const multiplier: Multiplier =
      parsed.multiplier === 2 || parsed.multiplier === 3 ? parsed.multiplier : 1;

    const screen: ScreenMode =
      parsed.screen === 'title' ||
      parsed.screen === 'round' ||
      parsed.screen === 'finale' ||
      parsed.screen === 'fast-money'
        ? parsed.screen
        : 'title';

    const activeTeam: ActiveTeam =
      parsed.activeTeam === 1 || parsed.activeTeam === 2 ? parsed.activeTeam : null;

    const roundAwardedTo: 1 | 2 | null =
      parsed.roundAwardedTo === 1 || parsed.roundAwardedTo === 2 ? parsed.roundAwardedTo : null;

    const revealedIndices = sanitizeIndices(parsed.revealedIndices);
    const scoredIndices = sanitizeIndices(parsed.scoredIndices).filter((idx) =>
      revealedIndices.includes(idx)
    );

    const playedRounds = Array.isArray(parsed.playedRounds)
      ? Array.from(new Set(parsed.playedRounds.filter((n): n is number => typeof n === 'number')))
      : [];

    let questionDisplayMode = sanitizeQuestionDisplayMode(
      parsed.questionDisplayMode,
      parsed.questionVisible
    );

    // One-time migration for returning browsers that persisted the old 'off' default:
    // upgrade to 'strip' so refreshing the live site immediately displays the question on the TV.
    let migratedStripDefault = false;
    try {
      if (!window.localStorage.getItem(STRIP_DEFAULT_MIGRATION_KEY)) {
        if (questionDisplayMode === 'off') {
          questionDisplayMode = 'strip';
          migratedStripDefault = true;
        }
        window.localStorage.setItem(STRIP_DEFAULT_MIGRATION_KEY, '1');
      }
    } catch {
      // Ignore storage errors
    }

    const hydrated: GameState = {
      ...base,
      ...parsed,
      screen,
      roundIndex,
      customRounds,
      playedRounds,
      team1Name:
        typeof parsed.team1Name === 'string' && parsed.team1Name.trim()
          ? parsed.team1Name.slice(0, 22)
          : 'TEAM 1',
      team2Name:
        typeof parsed.team2Name === 'string' && parsed.team2Name.trim()
          ? parsed.team2Name.slice(0, 22)
          : 'TEAM 2',
      team1Score:
        typeof parsed.team1Score === 'number' && Number.isFinite(parsed.team1Score)
          ? Math.max(0, Math.round(parsed.team1Score))
          : 0,
      team2Score:
        typeof parsed.team2Score === 'number' && Number.isFinite(parsed.team2Score)
          ? Math.max(0, Math.round(parsed.team2Score))
          : 0,
      activeTeam,
      revealedIndices,
      scoredIndices,
      roundPot:
        typeof parsed.roundPot === 'number' && Number.isFinite(parsed.roundPot)
          ? Math.max(0, Math.round(parsed.roundPot))
          : 0,
      multiplier,
      strikes:
        typeof parsed.strikes === 'number'
          ? Math.max(0, Math.min(3, Math.round(parsed.strikes)))
          : 0,
      // Never resurrect stale transient overlays or ticking timers on reload
      strikeOverlay: null,
      banner: null,
      stealTimer: { active: false, secondsLeft: 0, duration: 10 },
      fastMoney: sanitizeFastMoneyState(parsed.fastMoney),
      questionDisplayMode,
      questionVisible: questionDisplayMode !== 'off',
      questionAutoHide: Boolean(parsed.questionAutoHide),
      roundAwardedTo,
      lastAwardedPoints:
        typeof parsed.lastAwardedPoints === 'number' && Number.isFinite(parsed.lastAwardedPoints)
          ? Math.max(0, Math.round(parsed.lastAwardedPoints))
          : 0,
      intermission: Boolean(parsed.intermission),
      audioTarget: parsed.audioTarget === 'host' ? 'host' : 'tv',
      musicVolume: clampUnit(parsed.musicVolume, 0.7),
      sfxVolume: clampUnit(parsed.sfxVolume, 1.0),
      isMuted: Boolean(parsed.isMuted),
      roundVisitKey: typeof parsed.roundVisitKey === 'number' ? parsed.roundVisitKey : 1,
      lastUpdated: typeof parsed.lastUpdated === 'number' ? parsed.lastUpdated : Date.now(),
    };

    if (migratedStripDefault) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated));
      } catch {
        // Ignore storage errors
      }
    }

    return hydrated;
  } catch {
    return createInitialState(savedCustom);
  }
}

function makeSenderId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeBanner(
  kind: BroadcastBannerEvent['kind'],
  title: string,
  subtitle?: string,
  team?: 1 | 2
): BroadcastBannerEvent {
  const now = Date.now();
  return {
    id: now * 100 + Math.floor(Math.random() * 100),
    kind,
    title,
    subtitle,
    team,
    timestamp: now,
  };
}

export function useGameSync(viewMode: ViewMode): GameController {
  const senderIdRef = useRef<string>(makeSenderId());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const undoStackRef = useRef<GameState[]>([]);
  const recentSoundEventIdsRef = useRef<Set<number>>(new Set());

  const strikeTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const questionTimerRef = useRef<number | null>(null);
  const stealStingTimerRef = useRef<number | null>(null);
  const boardClearTimerRef = useRef<number | null>(null);
  const stealCountdownRef = useRef<number | null>(null);
  const fastMoneyCountdownRef = useRef<number | null>(null);

  // Peer presence & audio/music telemetry tracking
  const dedicatedTvLastSeenRef = useRef<number>(0);
  const stageAllLastSeenRef = useRef<number>(0);
  const hostLastSeenRef = useRef<number>(0);
  const dedicatedTvUnlockedRef = useRef<boolean>(false);
  const stageAllUnlockedRef = useRef<boolean>(false);
  const dedicatedTvMusicPlayingRef = useRef<boolean>(false);
  const dedicatedTvMusicIdRef = useRef<SoundId | null>(null);
  const stageAllMusicPlayingRef = useRef<boolean>(false);
  const stageAllMusicIdRef = useRef<SoundId | null>(null);

  const [state, setState] = useState<GameState>(() => loadPersistedState());
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [undoCount, setUndoCount] = useState(0);
  const [tvConnected, setTvConnected] = useState(false);
  const [hostConnected, setHostConnected] = useState(false);
  const [tvAudioUnlocked, setTvAudioUnlocked] = useState(false);
  const [tvMusicPlaying, setTvMusicPlaying] = useState(false);
  const [tvCurrentMusicId, setTvCurrentMusicId] = useState<SoundId | null>(null);
  const [localAudioUnlocked, setLocalAudioUnlocked] = useState(() => soundEngine.isUnlocked());
  const [isMusicPlaying, setIsMusicPlaying] = useState(() => soundEngine.isMusicPlaying());
  const [currentMusicId, setCurrentMusicId] = useState<SoundId | null>(() =>
    soundEngine.getCurrentMusicId()
  );

  const allRounds = useMemo<RoundData[]>(
    () => [...ROUNDS, ...state.customRounds],
    [state.customRounds]
  );
  const currentRound = allRounds[state.roundIndex] ?? ROUNDS[0];
  const isPureTvDisplay = viewMode === 'tv' || (viewMode === 'all' && hostConnected);

  const hasActiveProgress =
    state.team1Score > 0 ||
    state.team2Score > 0 ||
    state.playedRounds.length > 0 ||
    state.roundIndex > 0 ||
    state.revealedIndices.length > 0;

  const recordSoundEventId = useCallback((eventId: number): boolean => {
    const seen = recentSoundEventIdsRef.current;
    if (seen.has(eventId)) return false;
    seen.add(eventId);
    if (seen.size > 64) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
    return true;
  }, []);

  const clearStealStingTimer = useCallback(() => {
    if (stealStingTimerRef.current !== null) {
      window.clearTimeout(stealStingTimerRef.current);
      stealStingTimerRef.current = null;
    }
  }, []);

  const clearBoardClearTimer = useCallback(() => {
    if (boardClearTimerRef.current !== null) {
      window.clearTimeout(boardClearTimerRef.current);
      boardClearTimerRef.current = null;
    }
  }, []);

  const clearStealCountdown = useCallback(() => {
    if (stealCountdownRef.current !== null) {
      window.clearInterval(stealCountdownRef.current);
      stealCountdownRef.current = null;
    }
  }, []);

  const clearFastMoneyCountdown = useCallback(() => {
    if (fastMoneyCountdownRef.current !== null) {
      window.clearInterval(fastMoneyCountdownRef.current);
      fastMoneyCountdownRef.current = null;
    }
  }, []);

  const clearAllRoundTimers = useCallback(() => {
    clearStealStingTimer();
    clearBoardClearTimer();
    clearStealCountdown();
    clearFastMoneyCountdown();
  }, [clearBoardClearTimer, clearFastMoneyCountdown, clearStealCountdown, clearStealStingTimer]);

  const broadcastMessage = useCallback((msg: SyncMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // Ignore closed BroadcastChannel errors
    }
  }, []);

  const broadcastHeartbeatNow = useCallback(() => {
    broadcastMessage({
      type: 'PEER_HEARTBEAT',
      senderId: senderIdRef.current,
      viewMode,
      audioUnlocked: soundEngine.isUnlocked(),
      musicPlaying: soundEngine.isMusicPlaying(),
      currentMusicId: soundEngine.getCurrentMusicId(),
      timestamp: Date.now(),
    });
  }, [broadcastMessage, viewMode]);

  // Preload audio buffers & subscribe to soundEngine state changes
  useEffect(() => {
    void soundEngine.preloadAll();

    const syncAudioUI = () => {
      const unlocked = soundEngine.isUnlocked();
      const playing = soundEngine.isMusicPlaying();
      const musicId = soundEngine.getCurrentMusicId();
      setLocalAudioUnlocked(unlocked);
      setIsMusicPlaying(playing);
      setCurrentMusicId(musicId);
      // Immediately push music/unlock telemetry so Host soundboard pads light up without waiting for next heartbeat
      broadcastMessage({
        type: 'PEER_HEARTBEAT',
        senderId: senderIdRef.current,
        viewMode,
        audioUnlocked: unlocked,
        musicPlaying: playing,
        currentMusicId: musicId,
        timestamp: Date.now(),
      });
    };

    syncAudioUI();
    const unsubEngine = soundEngine.subscribe(syncAudioUI);
    const unsubUnlock = soundEngine.onUnlockChange((unlocked) => {
      setLocalAudioUnlocked(unlocked);
      broadcastMessage({
        type: 'PEER_HEARTBEAT',
        senderId: senderIdRef.current,
        viewMode,
        audioUnlocked: unlocked,
        musicPlaying: soundEngine.isMusicPlaying(),
        currentMusicId: soundEngine.getCurrentMusicId(),
        timestamp: Date.now(),
      });
    });

    const handleFirstGesture = () => {
      if (!soundEngine.isUnlocked()) {
        void soundEngine.unlock();
      }
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      unsubEngine();
      unsubUnlock();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [broadcastMessage, viewMode]);

  // Synchronously mirror mute & volume state to the Web Audio engine
  const applyAudioParams = useCallback((s: GameState) => {
    if (soundEngine.isMuted() !== s.isMuted) {
      soundEngine.setMuted(s.isMuted);
    }
    if (soundEngine.getMusicVolume() !== s.musicVolume) {
      soundEngine.setMusicVolume(s.musicVolume);
    }
    if (soundEngine.getSfxVolume() !== s.sfxVolume) {
      soundEngine.setSfxVolume(s.sfxVolume);
    }
  }, []);

  useEffect(() => {
    soundEngine.setMuted(state.isMuted);
  }, [state.isMuted]);

  useEffect(() => {
    soundEngine.setMusicVolume(state.musicVolume);
  }, [state.musicVolume]);

  useEffect(() => {
    soundEngine.setSfxVolume(state.sfxVolume);
  }, [state.sfxVolume]);

  const executeSoundLocally = useCallback((command: SyncSoundCommand, fadeMs?: number) => {
    if (command === 'STOP_MUSIC') {
      soundEngine.stopMusic(fadeMs ?? 450);
    } else if (command === 'STOP_ALL') {
      soundEngine.stopAll();
    } else {
      soundEngine.play(command);
    }
  }, []);

  const shouldPlayLocally = useCallback(
    (target: AudioTarget): boolean => {
      if (viewMode === 'tv') return target === 'tv';
      if (viewMode === 'host') return target === 'host';
      const now = Date.now();
      if (target === 'tv' && dedicatedTvLastSeenRef.current > now - PEER_TIMEOUT_MS) {
        return false;
      }
      if (target === 'host' && hostLastSeenRef.current > now - PEER_TIMEOUT_MS) {
        return false;
      }
      return true;
    },
    [viewMode]
  );

  const emitSound = useCallback(
    (command: SyncSoundCommand, options?: { target?: AudioTarget; fadeMs?: number }) => {
      const target = options?.target ?? stateRef.current.audioTarget;
      const eventId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      recordSoundEventId(eventId);

      if (shouldPlayLocally(target)) {
        executeSoundLocally(command, options?.fadeMs);
      }

      const msg: SyncMessage = {
        type: 'SOUND_EVENT',
        senderId: senderIdRef.current,
        command,
        target,
        eventId,
        fadeMs: options?.fadeMs,
      };
      broadcastMessage(msg);

      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(msg));
      } catch {
        // Ignore storage quota errors
      }
    },
    [broadcastMessage, executeSoundLocally, recordSoundEventId, shouldPlayLocally]
  );

  const commitState = useCallback(
    (updater: (prev: GameState) => GameState, options?: { recordUndo?: boolean }) => {
      const prev = stateRef.current;
      const nextRaw = updater(prev);
      if (nextRaw === prev) return;

      if (options?.recordUndo) {
        const snapshot: GameState = {
          ...prev,
          strikeOverlay: null,
          banner: null,
          stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
          fastMoney: { ...prev.fastMoney, timerActive: false },
        };
        undoStackRef.current = [...undoStackRef.current.slice(-(MAX_UNDO - 1)), snapshot];
        setUndoCount(undoStackRef.current.length);
      }

      const normalizedMode = sanitizeQuestionDisplayMode(
        nextRaw.questionDisplayMode,
        nextRaw.questionVisible
      );

      const next: GameState = {
        ...nextRaw,
        questionDisplayMode: normalizedMode,
        questionVisible: normalizedMode !== 'off',
        lastUpdated: Date.now(),
      };
      stateRef.current = next;
      applyAudioParams(next);
      setState(next);

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }

      broadcastMessage({
        type: 'STATE_UPDATE',
        senderId: senderIdRef.current,
        state: next,
      });
    },
    [applyAudioParams, broadcastMessage]
  );

  // Auto-clear transient strikeOverlay locally after 1.25s
  useEffect(() => {
    if (!state.strikeOverlay) return;
    if (strikeTimerRef.current !== null) {
      window.clearTimeout(strikeTimerRef.current);
    }
    const overlayId = state.strikeOverlay.id;
    strikeTimerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (prev.strikeOverlay?.id !== overlayId) return prev;
        return { ...prev, strikeOverlay: null };
      });
    }, STRIKE_OVERLAY_DURATION_MS);

    return () => {
      if (strikeTimerRef.current !== null) {
        window.clearTimeout(strikeTimerRef.current);
        strikeTimerRef.current = null;
      }
    };
  }, [state.strikeOverlay]);

  // Auto-clear transient broadcast banner locally after 2.6s
  useEffect(() => {
    if (!state.banner) return;
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    const bannerId = state.banner.id;
    bannerTimerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (prev.banner?.id !== bannerId) return prev;
        return { ...prev, banner: null };
      });
    }, BANNER_DURATION_MS);

    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
    };
  }, [state.banner]);

  // Optional 4s Auto-Hide for Full Question Card (collapses 'full' -> 'strip' or 'off'; Top Strip stays pinned!)
  useEffect(() => {
    if (questionTimerRef.current !== null) {
      window.clearTimeout(questionTimerRef.current);
      questionTimerRef.current = null;
    }
    if (state.questionDisplayMode !== 'full' || !state.questionAutoHide) return;
    if (isPureTvDisplay) return;

    questionTimerRef.current = window.setTimeout(() => {
      commitState((prev) =>
        prev.questionDisplayMode === 'full'
          ? { ...prev, questionDisplayMode: 'strip', questionVisible: true }
          : prev
      );
    }, 4000);

    return () => {
      if (questionTimerRef.current !== null) {
        window.clearTimeout(questionTimerRef.current);
        questionTimerRef.current = null;
      }
    };
  }, [state.questionDisplayMode, state.questionAutoHide, isPureTvDisplay, commitState]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearAllRoundTimers();
    };
  }, [clearAllRoundTimers]);

  // Helper to update derived peer connectivity & TV audio/music telemetry
  const refreshPeerStatus = useCallback(() => {
    const now = Date.now();
    const dedicatedTvAlive = now - dedicatedTvLastSeenRef.current < PEER_TIMEOUT_MS;
    const stageAllAlive = now - stageAllLastSeenRef.current < PEER_TIMEOUT_MS;
    const hostAlive = now - hostLastSeenRef.current < PEER_TIMEOUT_MS;

    const anyTvAlive = dedicatedTvAlive || (viewMode === 'host' && stageAllAlive);
    setTvConnected(anyTvAlive);
    setHostConnected(hostAlive);

    if (dedicatedTvAlive) {
      setTvAudioUnlocked(dedicatedTvUnlockedRef.current);
      setTvMusicPlaying(dedicatedTvMusicPlayingRef.current);
      setTvCurrentMusicId(dedicatedTvMusicIdRef.current);
    } else if (viewMode === 'host' && stageAllAlive) {
      setTvAudioUnlocked(stageAllUnlockedRef.current);
      setTvMusicPlaying(stageAllMusicPlayingRef.current);
      setTvCurrentMusicId(stageAllMusicIdRef.current);
    } else if (viewMode === 'tv' || viewMode === 'all') {
      setTvAudioUnlocked(soundEngine.isUnlocked());
      setTvMusicPlaying(soundEngine.isMusicPlaying());
      setTvCurrentMusicId(soundEngine.getCurrentMusicId());
    } else {
      setTvAudioUnlocked(false);
      setTvMusicPlaying(false);
      setTvCurrentMusicId(null);
    }
  }, [viewMode]);

  // Keep TV telemetry synced with local audio engine when we ARE the TV display
  useEffect(() => {
    if (viewMode === 'tv' || viewMode === 'all') {
      setTvAudioUnlocked(localAudioUnlocked);
      setTvMusicPlaying(isMusicPlaying);
      setTvCurrentMusicId(currentMusicId);
    }
  }, [localAudioUnlocked, isMusicPlaying, currentMusicId, viewMode]);

  // BroadcastChannel + localStorage fallback synchronization + peer heartbeats
  useEffect(() => {
    const recordPeerPresence = (
      peerMode: ViewMode,
      audioUnlocked: boolean,
      musicPlaying?: boolean,
      musicId?: SoundId | null
    ) => {
      const now = Date.now();
      if (peerMode === 'tv') {
        dedicatedTvLastSeenRef.current = now;
        dedicatedTvUnlockedRef.current = audioUnlocked;
        if (typeof musicPlaying === 'boolean') dedicatedTvMusicPlayingRef.current = musicPlaying;
        if (musicId !== undefined) dedicatedTvMusicIdRef.current = musicId;
      } else if (peerMode === 'all') {
        stageAllLastSeenRef.current = now;
        stageAllUnlockedRef.current = audioUnlocked;
        if (typeof musicPlaying === 'boolean') stageAllMusicPlayingRef.current = musicPlaying;
        if (musicId !== undefined) stageAllMusicIdRef.current = musicId;
      } else if (peerMode === 'host') {
        hostLastSeenRef.current = now;
      }
      refreshPeerStatus();
    };

    const normalizeIncomingState = (incoming: GameState): GameState => {
      const mode = sanitizeQuestionDisplayMode(
        incoming.questionDisplayMode,
        incoming.questionVisible
      );
      return {
        ...incoming,
        questionDisplayMode: mode,
        questionVisible: mode !== 'off',
        fastMoney: incoming.fastMoney
          ? {
              ...sanitizeFastMoneyState(incoming.fastMoney),
              // Keep live timerActive & duplicateFlashId from active broadcast
              timerActive: Boolean(incoming.fastMoney.timerActive),
            }
          : createInitialFastMoneyState(),
      };
    };

    const syncRemoteTimerState = (normalized: GameState) => {
      if (normalized.screen !== 'fast-money' || !normalized.fastMoney.timerActive) {
        clearFastMoneyCountdown();
      }
      if (normalized.screen !== 'round' || !normalized.stealTimer.active) {
        clearStealCountdown();
      }
    };

    const handleSyncMessage = (msg: SyncMessage) => {
      if (!msg || msg.senderId === senderIdRef.current) return;

      if (msg.type === 'STATE_UPDATE') {
        if (msg.state.lastUpdated >= stateRef.current.lastUpdated) {
          const normalized = normalizeIncomingState(msg.state);
          syncRemoteTimerState(normalized);
          stateRef.current = normalized;
          applyAudioParams(normalized);
          setState(normalized);
        }
        return;
      }

      if (msg.type === 'SOUND_EVENT') {
        if (!recordSoundEventId(msg.eventId)) return;
        if (shouldPlayLocally(msg.target)) {
          executeSoundLocally(msg.command, msg.fadeMs);
        }
        return;
      }

      if (msg.type === 'REQUEST_STATE') {
        recordPeerPresence(msg.viewMode, msg.audioUnlocked, msg.musicPlaying, msg.currentMusicId);
        broadcastMessage({
          type: 'STATE_UPDATE',
          senderId: senderIdRef.current,
          state: stateRef.current,
        });
        broadcastHeartbeatNow();
        return;
      }

      if (msg.type === 'PEER_HEARTBEAT') {
        recordPeerPresence(msg.viewMode, msg.audioUnlocked, msg.musicPlaying, msg.currentMusicId);
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        handleSyncMessage(event.data);
      };
      channel.postMessage({
        type: 'REQUEST_STATE',
        senderId: senderIdRef.current,
        viewMode,
        audioUnlocked: soundEngine.isUnlocked(),
        musicPlaying: soundEngine.isMusicPlaying(),
        currentMusicId: soundEngine.getCurrentMusicId(),
      } satisfies SyncMessage);
    }

    const handleStorage = (event: StorageEvent) => {
      if (!event.newValue) return;
      if (event.key === STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue) as GameState;
          if (parsed.lastUpdated >= stateRef.current.lastUpdated) {
            const normalized = normalizeIncomingState(parsed);
            syncRemoteTimerState(normalized);
            stateRef.current = normalized;
            applyAudioParams(normalized);
            setState(normalized);
          }
        } catch {
          // Ignore malformed storage payload
        }
      } else if (event.key === SOUND_STORAGE_KEY) {
        try {
          const msg = JSON.parse(event.newValue) as SyncMessage;
          handleSyncMessage(msg);
        } catch {
          // Ignore malformed sound event
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    const heartbeatInterval = window.setInterval(() => {
      broadcastHeartbeatNow();
      refreshPeerStatus();
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      window.clearInterval(heartbeatInterval);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
    };
  }, [
    applyAudioParams,
    broadcastHeartbeatNow,
    broadcastMessage,
    clearFastMoneyCountdown,
    clearStealCountdown,
    executeSoundLocally,
    recordSoundEventId,
    refreshPeerStatus,
    shouldPlayLocally,
    viewMode,
  ]);

  // Initial mount theme music attempt when opening on Title (if unlocked & unmuted)
  const mountedThemeCheckRef = useRef(false);
  useEffect(() => {
    if (mountedThemeCheckRef.current) return;
    mountedThemeCheckRef.current = true;
    const curr = stateRef.current;
    if (
      (curr.screen === 'title' || curr.intermission) &&
      !curr.isMuted &&
      shouldPlayLocally(curr.audioTarget) &&
      soundEngine.isUnlocked()
    ) {
      soundEngine.play('themeFull');
    }
  }, [shouldPlayLocally]);

  // ---- Regular Game Actions ----

  const stopStealTimer = useCallback(() => {
    clearStealCountdown();
    commitState((prev) =>
      prev.stealTimer.active
        ? {
            ...prev,
            stealTimer: { ...prev.stealTimer, active: false, secondsLeft: 0 },
          }
        : prev
    );
  }, [clearStealCountdown, commitState]);

  const startStealTimer = useCallback(
    (seconds: number) => {
      const duration = Math.max(3, Math.min(60, Math.round(seconds)));
      clearStealCountdown();
      emitSound('uiClick');

      const endsAt = Date.now() + duration * 1000;
      let lastRemaining = duration;

      commitState((prev) => ({
        ...prev,
        stealTimer: { active: true, secondsLeft: duration, duration },
      }));

      stealCountdownRef.current = window.setInterval(() => {
        const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
        if (remaining === lastRemaining) return;
        lastRemaining = remaining;

        if (remaining <= 0) {
          clearStealCountdown();
          emitSound('timerBuzzer');
          commitState((prev) => ({
            ...prev,
            stealTimer: { active: false, secondsLeft: 0, duration },
          }));
          return;
        }
        if (remaining <= 5) {
          emitSound('timerTick');
        }
        commitState((prev) => ({
          ...prev,
          stealTimer: { active: true, secondsLeft: remaining, duration },
        }));
      }, 200);
    },
    [clearStealCountdown, commitState, emitSound]
  );

  const startGame = useCallback(() => {
    clearAllRoundTimers();
    emitSound('STOP_MUSIC', { fadeMs: 350 });
    emitSound('startGame');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'round',
        roundIndex: 0,
        activeTeam: null,
        revealedIndices: [],
        scoredIndices: [],
        roundPot: 0,
        strikes: 0,
        strikeOverlay: null,
        banner: null,
        questionDisplayMode: 'strip',
        questionVisible: true,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        intermission: false,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        fastMoney: { ...prev.fastMoney, timerActive: false },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const resumeGame = useCallback(() => {
    clearAllRoundTimers();
    emitSound('STOP_MUSIC', { fadeMs: 350 });
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'round',
        intermission: false,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        fastMoney: { ...prev.fastMoney, timerActive: false },
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const revealTile = useCallback(
    (index: number) => {
      const curr = stateRef.current;
      if (curr.screen !== 'round') return;
      if (index < 0 || index >= 8) return;
      if (curr.revealedIndices.includes(index)) return;

      const rounds = [...ROUNDS, ...curr.customRounds];
      const round = rounds[curr.roundIndex];
      const answer = round?.answers[index];
      if (!answer) return;

      const isPostAward = curr.roundAwardedTo !== null;
      const nextRevealedCount = curr.revealedIndices.length + 1;
      const willClearBoard = nextRevealedCount >= round.answers.length;

      if (isPostAward) {
        emitSound('tileFlip');
      } else {
        emitSound(index === 0 ? 'topAnswerDing' : 'correctDing');
      }

      if (willClearBoard && !isPostAward) {
        clearBoardClearTimer();
        boardClearTimerRef.current = window.setTimeout(() => {
          boardClearTimerRef.current = null;
          const latest = stateRef.current;
          if (latest.screen === 'round' && latest.roundAwardedTo === null) {
            emitSound('boardClearFanfare');
          }
        }, 260);
      }

      commitState(
        (prev) => {
          if (prev.revealedIndices.includes(index)) return prev;
          const nextRevealed = [...prev.revealedIndices, index];
          // Auto-collapse Full Question Card -> Top Strip so flipped tiles are never obscured!
          const nextQuestionMode: QuestionDisplayMode =
            prev.questionDisplayMode === 'full' ? 'strip' : prev.questionDisplayMode;

          if (prev.roundAwardedTo !== null) {
            return {
              ...prev,
              revealedIndices: nextRevealed,
              questionDisplayMode: nextQuestionMode,
              questionVisible: nextQuestionMode !== 'off',
            };
          }
          const nextScored = [...prev.scoredIndices, index];
          const nextPot = prev.roundPot + answer.points * prev.multiplier;
          const clearedBanner =
            nextRevealed.length >= round.answers.length
              ? makeBanner('cleared', 'BOARD CLEARED!', 'ALL 8 SURVEY ANSWERS REVEALED!')
              : prev.banner;
          return {
            ...prev,
            revealedIndices: nextRevealed,
            scoredIndices: nextScored,
            roundPot: nextPot,
            questionDisplayMode: nextQuestionMode,
            questionVisible: nextQuestionMode !== 'off',
            banner: clearedBanner,
          };
        },
        { recordUndo: true }
      );
    },
    [clearBoardClearTimer, commitState, emitSound]
  );

  const unrevealTile = useCallback(
    (index: number) => {
      const curr = stateRef.current;
      if (curr.screen !== 'round') return;
      if (!curr.revealedIndices.includes(index)) return;

      const rounds = [...ROUNDS, ...curr.customRounds];
      const round = rounds[curr.roundIndex];
      if (!round) return;

      clearBoardClearTimer();
      emitSound('uiClick');
      commitState(
        (prev) => {
          if (!prev.revealedIndices.includes(index)) return prev;
          const nextRevealed = prev.revealedIndices.filter((i) => i !== index);
          const wasScored = prev.scoredIndices.includes(index);
          const nextScored = prev.scoredIndices.filter((i) => i !== index);
          const recalculatedPot =
            wasScored && prev.roundAwardedTo === null
              ? nextScored.reduce((sum, idx) => {
                  const ans = round.answers[idx];
                  return sum + (ans ? ans.points * prev.multiplier : 0);
                }, 0)
              : prev.roundPot;

          return {
            ...prev,
            revealedIndices: nextRevealed,
            scoredIndices: nextScored,
            roundPot: recalculatedPot,
          };
        },
        { recordUndo: true }
      );
    },
    [clearBoardClearTimer, commitState, emitSound]
  );

  const revealAllAnswers = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;
    const rounds = [...ROUNDS, ...curr.customRounds];
    const round = rounds[curr.roundIndex];
    if (!round) return;

    const allIndices = round.answers.map((_, i) => i);
    const remaining = allIndices.filter((i) => !curr.revealedIndices.includes(i));
    if (remaining.length === 0) return;

    emitSound('revealAll');
    commitState(
      (prev) => {
        const nextMode: QuestionDisplayMode =
          prev.questionDisplayMode === 'full' ? 'strip' : prev.questionDisplayMode;
        return {
          ...prev,
          revealedIndices: Array.from(new Set([...prev.revealedIndices, ...remaining])),
          questionDisplayMode: nextMode,
          questionVisible: nextMode !== 'off',
        };
      },
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const addStrike = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    emitSound('wrongBuzzer');
    const now = Date.now();
    const hitsThree = curr.strikes === 2;

    if (hitsThree) {
      clearStealStingTimer();
      stealStingTimerRef.current = window.setTimeout(() => {
        stealStingTimerRef.current = null;
        if (stateRef.current.screen === 'round' && stateRef.current.strikes === 3) {
          emitSound('stealSting');
        }
      }, 900);
    }

    commitState(
      (prev) => {
        if (prev.strikes >= 3) {
          return {
            ...prev,
            strikeOverlay: {
              id: now,
              count: 1,
              isStealMiss: true,
              timestamp: now,
            },
          };
        }
        const nextStrikes = (prev.strikes + 1) as 1 | 2 | 3;
        let nextBanner = prev.banner;
        if (nextStrikes === 3) {
          const stealingTeam: 1 | 2 | undefined =
            prev.activeTeam === 1 ? 2 : prev.activeTeam === 2 ? 1 : undefined;
          const stealingName =
            stealingTeam === 1
              ? prev.team1Name || 'TEAM 1'
              : stealingTeam === 2
                ? prev.team2Name || 'TEAM 2'
                : 'OPPOSING TEAM';
          nextBanner = makeBanner(
            'steal',
            'STEAL CHANCE!',
            `${stealingName} CAN STEAL THE ${prev.roundPot}-PT POT!`,
            stealingTeam
          );
        }
        return {
          ...prev,
          strikes: nextStrikes,
          strikeOverlay: {
            id: now,
            count: nextStrikes,
            isStealMiss: false,
            timestamp: now,
          },
          banner: nextBanner,
        };
      },
      { recordUndo: true }
    );
  }, [clearStealStingTimer, commitState, emitSound]);

  const triggerStealMiss = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    emitSound('wrongBuzzer');
    const now = Date.now();
    commitState((prev) => ({
      ...prev,
      strikeOverlay: {
        id: now,
        count: 1,
        isStealMiss: true,
        timestamp: now,
      },
    }));
  }, [commitState, emitSound]);

  const clearStrikes = useCallback(() => {
    clearStealStingTimer();
    if (stateRef.current.strikes === 0 && !stateRef.current.strikeOverlay) return;
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        strikes: 0,
        strikeOverlay: null,
      }),
      { recordUndo: true }
    );
  }, [clearStealStingTimer, commitState, emitSound]);

  const awardRound = useCallback(
    (team: 1 | 2) => {
      const curr = stateRef.current;
      // 0-Pt Award Guard: ignore accidental clicks when roundPot is 0
      if (curr.screen !== 'round' || curr.roundAwardedTo !== null || curr.roundPot <= 0) return;

      clearStealStingTimer();
      clearBoardClearTimer();
      clearStealCountdown();
      emitSound('roundWinFanfare');

      const rounds = [...ROUNDS, ...curr.customRounds];
      const round = rounds[curr.roundIndex];
      const winnerName = team === 1 ? curr.team1Name || 'TEAM 1' : curr.team2Name || 'TEAM 2';

      commitState(
        (prev) => {
          if (prev.roundAwardedTo !== null || prev.roundPot <= 0) return prev;
          const nextPlayed =
            round && !prev.playedRounds.includes(round.id)
              ? [...prev.playedRounds, round.id]
              : prev.playedRounds;

          return {
            ...prev,
            team1Score: team === 1 ? prev.team1Score + prev.roundPot : prev.team1Score,
            team2Score: team === 2 ? prev.team2Score + prev.roundPot : prev.team2Score,
            activeTeam: team,
            roundAwardedTo: team,
            lastAwardedPoints: prev.roundPot,
            playedRounds: nextPlayed,
            questionDisplayMode: prev.questionDisplayMode === 'full' ? 'strip' : prev.questionDisplayMode,
            questionVisible: prev.questionDisplayMode !== 'off',
            stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
            banner: makeBanner(
              'award',
              `${winnerName} WINS THE ROUND!`,
              `+${prev.roundPot} POINTS BANKED`,
              team
            ),
          };
        },
        { recordUndo: true }
      );
    },
    [clearBoardClearTimer, clearStealCountdown, clearStealStingTimer, commitState, emitSound]
  );

  const setActiveTeam = useCallback(
    (team: ActiveTeam) => {
      emitSound('uiClick');
      commitState((prev) => (prev.activeTeam === team ? prev : { ...prev, activeTeam: team }));
    },
    [commitState, emitSound]
  );

  const setQuestionDisplayMode = useCallback(
    (mode: QuestionDisplayMode) => {
      if (stateRef.current.screen !== 'round') return;
      commitState((prev) =>
        prev.questionDisplayMode === mode
          ? prev
          : { ...prev, questionDisplayMode: mode, questionVisible: mode !== 'off' }
      );
    },
    [commitState]
  );

  const cycleQuestionDisplay = useCallback(() => {
    if (stateRef.current.screen !== 'round') return;
    commitState((prev) => {
      const nextMode: QuestionDisplayMode =
        prev.questionDisplayMode === 'off'
          ? 'strip'
          : prev.questionDisplayMode === 'strip'
            ? 'full'
            : 'off';
      return {
        ...prev,
        questionDisplayMode: nextMode,
        questionVisible: nextMode !== 'off',
      };
    });
  }, [commitState]);

  const setQuestionVisible = useCallback(
    (visible: boolean) => {
      if (stateRef.current.screen !== 'round') return;
      const targetMode: QuestionDisplayMode = visible ? 'strip' : 'off';
      commitState((prev) =>
        prev.questionDisplayMode === targetMode
          ? prev
          : { ...prev, questionDisplayMode: targetMode, questionVisible: visible }
      );
    },
    [commitState]
  );

  const toggleQuestion = useCallback(
    (force?: boolean) => {
      if (stateRef.current.screen !== 'round') return;
      if (typeof force === 'boolean') {
        setQuestionVisible(force);
        return;
      }
      cycleQuestionDisplay();
    },
    [cycleQuestionDisplay, setQuestionVisible]
  );

  const setQuestionAutoHide = useCallback(
    (enabled: boolean) => {
      commitState((prev) => ({ ...prev, questionAutoHide: enabled }));
    },
    [commitState]
  );

  const goToFinale = useCallback(() => {
    clearAllRoundTimers();
    emitSound('finaleFanfare');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'finale',
        intermission: false,
        questionDisplayMode: 'strip',
        questionVisible: true,
        strikeOverlay: null,
        banner: null,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        fastMoney: { ...prev.fastMoney, timerActive: false },
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const nextRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;
    clearAllRoundTimers();

    const total = ROUNDS.length + curr.customRounds.length;
    if (curr.roundIndex >= total - 1) {
      goToFinale();
      return;
    }

    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        roundIndex: prev.roundIndex + 1,
        activeTeam: null,
        revealedIndices: [],
        scoredIndices: [],
        roundPot: 0,
        strikes: 0,
        strikeOverlay: null,
        banner: null,
        questionDisplayMode: 'strip',
        questionVisible: true,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound, goToFinale]);

  const prevRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round' || curr.roundIndex <= 0) return;
    clearAllRoundTimers();
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        roundIndex: Math.max(0, prev.roundIndex - 1),
        activeTeam: null,
        revealedIndices: [],
        scoredIndices: [],
        roundPot: 0,
        strikes: 0,
        strikeOverlay: null,
        banner: null,
        questionDisplayMode: 'strip',
        questionVisible: true,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const skipRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;
    clearAllRoundTimers();
    emitSound('skipWhoosh');

    const total = ROUNDS.length + curr.customRounds.length;
    if (curr.roundIndex >= total - 1) {
      emitSound('finaleFanfare');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'finale',
          intermission: false,
          roundPot: 0,
          questionDisplayMode: 'strip',
          questionVisible: true,
          strikeOverlay: null,
          banner: null,
          stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        }),
        { recordUndo: true }
      );
      return;
    }

    commitState(
      (prev) => ({
        ...prev,
        roundIndex: prev.roundIndex + 1,
        activeTeam: null,
        revealedIndices: [],
        scoredIndices: [],
        roundPot: 0,
        strikes: 0,
        strikeOverlay: null,
        banner: null,
        questionDisplayMode: 'strip',
        questionVisible: true,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const jumpToRound = useCallback(
    (index: number) => {
      const curr = stateRef.current;
      const total = ROUNDS.length + curr.customRounds.length;
      const clamped = Math.max(0, Math.min(total - 1, index));
      clearAllRoundTimers();
      emitSound('STOP_MUSIC', { fadeMs: 350 });
      emitSound('uiClick');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'round',
          roundIndex: clamped,
          activeTeam: null,
          revealedIndices: [],
          scoredIndices: [],
          roundPot: 0,
          strikes: 0,
          strikeOverlay: null,
          banner: null,
          questionDisplayMode: 'strip',
          questionVisible: true,
          roundAwardedTo: null,
          lastAwardedPoints: 0,
          intermission: false,
          stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
          fastMoney: { ...prev.fastMoney, timerActive: false },
          roundVisitKey: prev.roundVisitKey + 1,
        }),
        { recordUndo: true }
      );
    },
    [clearAllRoundTimers, commitState, emitSound]
  );

  const jumpToRandomUnplayed = useCallback(
    (category?: RoundCategory | 'all') => {
      const curr = stateRef.current;
      const rounds = [...ROUNDS, ...curr.customRounds];
      const indexed = rounds.map((r, idx) => ({ round: r, idx }));
      const categoryScoped =
        category && category !== 'all'
          ? indexed.filter(({ round }) => round.category === category)
          : indexed;
      const basePool = categoryScoped.length > 0 ? categoryScoped : indexed;

      const unplayedIndices = basePool
        .filter(
          ({ round, idx }) =>
            !curr.playedRounds.includes(round.id) &&
            (curr.screen !== 'round' || idx !== curr.roundIndex)
        )
        .map(({ idx }) => idx);

      const fallbackIndices = basePool
        .filter(({ idx }) => curr.screen !== 'round' || idx !== curr.roundIndex)
        .map(({ idx }) => idx);

      const pool =
        unplayedIndices.length > 0
          ? unplayedIndices
          : fallbackIndices.length > 0
            ? fallbackIndices
            : basePool.map(({ idx }) => idx);

      if (pool.length === 0) return;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      jumpToRound(picked);
    },
    [jumpToRound]
  );

  const jumpToNextUnplayed = useCallback(() => {
    const curr = stateRef.current;
    const rounds = [...ROUNDS, ...curr.customRounds];
    const total = rounds.length;
    if (total === 0) return;

    const playedSet = new Set(curr.playedRounds);
    for (let offset = 1; offset <= total; offset++) {
      const idx = (curr.roundIndex + offset) % total;
      if (!playedSet.has(rounds[idx].id)) {
        jumpToRound(idx);
        return;
      }
    }
    // If all rounds are played, advance sequentially (or wrap)
    jumpToRound((curr.roundIndex + 1) % total);
  }, [jumpToRound]);

  const restartRound = useCallback(() => {
    if (stateRef.current.screen !== 'round') return;
    clearAllRoundTimers();
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        activeTeam: null,
        revealedIndices: [],
        scoredIndices: [],
        roundPot: 0,
        strikes: 0,
        strikeOverlay: null,
        banner: null,
        questionDisplayMode: 'strip',
        questionVisible: true,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const resetScoresOnly = useCallback(() => {
    emitSound('resetChimes');
    commitState(
      (prev) => ({
        ...prev,
        team1Score: 0,
        team2Score: 0,
        roundPot: 0,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const resetToHome = useCallback(() => {
    clearAllRoundTimers();
    undoStackRef.current = [];
    setUndoCount(0);
    emitSound('themeFull');
    commitState((prev) => ({
      ...createInitialState(prev.customRounds),
      team1Name: prev.team1Name,
      team2Name: prev.team2Name,
      audioTarget: prev.audioTarget,
      musicVolume: prev.musicVolume,
      sfxVolume: prev.sfxVolume,
      isMuted: prev.isMuted,
      questionAutoHide: prev.questionAutoHide,
      roundVisitKey: prev.roundVisitKey + 1,
    }));
  }, [clearAllRoundTimers, commitState, emitSound]);

  const goToTitle = useCallback(() => {
    clearAllRoundTimers();
    emitSound('themeFull');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'title',
        intermission: false,
        questionDisplayMode: 'strip',
        questionVisible: true,
        strikeOverlay: null,
        banner: null,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        fastMoney: { ...prev.fastMoney, timerActive: false },
      }),
      { recordUndo: true }
    );
  }, [clearAllRoundTimers, commitState, emitSound]);

  const toggleIntermission = useCallback(
    (force?: boolean) => {
      const curr = stateRef.current;
      const nextVal = typeof force === 'boolean' ? force : !curr.intermission;
      if (nextVal === curr.intermission) return;

      if (nextVal) {
        emitSound('themeFull');
      } else if (curr.screen === 'round' || curr.screen === 'fast-money') {
        emitSound('STOP_MUSIC', { fadeMs: 450 });
      }

      commitState((prev) => ({
        ...prev,
        intermission: nextVal,
      }));
    },
    [commitState, emitSound]
  );

  const setMultiplier = useCallback(
    (multiplier: Multiplier) => {
      const curr = stateRef.current;
      if (curr.multiplier === multiplier) return;
      emitSound('uiClick');

      commitState(
        (prev) => {
          if (prev.multiplier === multiplier) return prev;
          const rounds = [...ROUNDS, ...prev.customRounds];
          const round = rounds[prev.roundIndex];
          const recalculatedPot =
            prev.roundAwardedTo === null && round
              ? prev.scoredIndices.reduce((sum, idx) => {
                  const ans = round.answers[idx];
                  return sum + (ans ? ans.points * multiplier : 0);
                }, 0)
              : prev.roundPot;

          const nextBanner =
            prev.screen === 'round' && multiplier > 1
              ? makeBanner(
                  'multiplier',
                  multiplier === 2 ? 'DOUBLE POINTS • 2×' : 'TRIPLE POINTS • 3×',
                  'EVERY SURVEY ANSWER WORTH MORE!'
                )
              : prev.banner;

          return {
            ...prev,
            multiplier,
            roundPot: recalculatedPot,
            banner: nextBanner,
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const setTeamNames = useCallback(
    (t1: string, t2: string) => {
      commitState((prev) => ({
        ...prev,
        team1Name: t1.slice(0, 22),
        team2Name: t2.slice(0, 22),
      }));
    },
    [commitState]
  );

  const setTeamName = useCallback(
    (team: 1 | 2, name: string) => {
      const cleaned = name.slice(0, 22);
      commitState((prev) =>
        team === 1 ? { ...prev, team1Name: cleaned } : { ...prev, team2Name: cleaned }
      );
    },
    [commitState]
  );

  const adjustTeamScore = useCallback(
    (team: 1 | 2, delta: number) => {
      commitState(
        (prev) =>
          team === 1
            ? { ...prev, team1Score: Math.max(0, prev.team1Score + delta) }
            : { ...prev, team2Score: Math.max(0, prev.team2Score + delta) },
        { recordUndo: true }
      );
    },
    [commitState]
  );

  const triggerFaceOffBuzz = useCallback(
    (team: 1 | 2) => {
      const curr = stateRef.current;
      const teamName = team === 1 ? curr.team1Name || 'TEAM 1' : curr.team2Name || 'TEAM 2';
      emitSound('faceOffBuzz');
      commitState((prev) => ({
        ...prev,
        activeTeam: team,
        banner: makeBanner('faceoff', 'FACE-OFF BUZZ!', `${teamName} ANSWERS FIRST`, team),
      }));
    },
    [commitState, emitSound]
  );

  const addCustomRound = useCallback(
    (input: CustomRoundInput, jumpNow = false) => {
      const curr = stateRef.current;
      const existing = [...ROUNDS, ...curr.customRounds];
      const nextId = existing.reduce((max, r) => Math.max(max, r.id), ROUNDS.length) + 1;
      const normalizedAnswers = input.answers.slice(0, 8).map((a, idx) => ({
        rank: idx + 1,
        text: a.text.trim().toUpperCase(),
        points: Math.max(1, Math.round(Number(a.points) || 1)),
      }));
      const totalPoints = normalizedAnswers.reduce((sum, a) => sum + a.points, 0);

      const newRound: RoundData = {
        id: nextId,
        slideNumber: 0,
        category: input.category ?? 'party-celebrations',
        question: input.question.trim(),
        answers: normalizedAnswers,
        totalPoints,
      };

      const nextCustom = [...curr.customRounds, newRound];
      saveCustomRounds(nextCustom);

      if (jumpNow) {
        clearAllRoundTimers();
        emitSound('STOP_MUSIC', { fadeMs: 350 });
        emitSound('uiClick');
        commitState(
          (prev) => {
            const newIndex = ROUNDS.length + prev.customRounds.length;
            return {
              ...prev,
              customRounds: nextCustom,
              screen: 'round',
              roundIndex: newIndex,
              activeTeam: null,
              revealedIndices: [],
              scoredIndices: [],
              roundPot: 0,
              strikes: 0,
              strikeOverlay: null,
              banner: null,
              questionDisplayMode: 'strip',
              questionVisible: true,
              roundAwardedTo: null,
              lastAwardedPoints: 0,
              intermission: false,
              stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
              fastMoney: { ...prev.fastMoney, timerActive: false },
              roundVisitKey: prev.roundVisitKey + 1,
            };
          },
          { recordUndo: true }
        );
        return;
      }

      emitSound('uiClick');
      commitState((prev) => ({
        ...prev,
        customRounds: nextCustom,
      }));
    },
    [clearAllRoundTimers, commitState, emitSound]
  );

  const deleteCustomRound = useCallback(
    (id: number) => {
      const curr = stateRef.current;
      const nextCustom = curr.customRounds.filter((r) => r.id !== id);
      if (nextCustom.length === curr.customRounds.length) return;
      saveCustomRounds(nextCustom);
      emitSound('uiClick');
      commitState((prev) => {
        const totalAfter = ROUNDS.length + nextCustom.length;
        const clampedIndex = Math.min(prev.roundIndex, totalAfter - 1);
        return {
          ...prev,
          customRounds: nextCustom,
          roundIndex: clampedIndex,
          playedRounds: prev.playedRounds.filter((pid) => pid !== id),
        };
      });
    },
    [commitState, emitSound]
  );

  const undo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    clearAllRoundTimers();
    const previous = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setUndoCount(undoStackRef.current.length);
    emitSound('uiClick');
    commitState((current) => {
      // Always preserve current customRounds so undo never wipes newly authored rounds!
      const preservedCustomRounds = current.customRounds;
      const maxIndex = Math.max(0, ROUNDS.length + preservedCustomRounds.length - 1);
      return {
        ...previous,
        customRounds: preservedCustomRounds,
        roundIndex: Math.max(0, Math.min(maxIndex, previous.roundIndex)),
        strikeOverlay: null,
        banner: null,
        stealTimer: { active: false, secondsLeft: 0, duration: previous.stealTimer.duration },
        fastMoney: { ...previous.fastMoney, timerActive: false },
      };
    });
  }, [clearAllRoundTimers, commitState, emitSound]);

  // ---- Fast Money Bonus Round Actions ----

  const openFastMoney = useCallback(
    (setIndex?: number) => {
      const curr = stateRef.current;
      if (curr.screen === 'fast-money' && typeof setIndex !== 'number') {
        return;
      }
      clearAllRoundTimers();
      emitSound('STOP_MUSIC', { fadeMs: 350 });
      emitSound('startGame');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'fast-money',
          intermission: false,
          questionDisplayMode: 'strip',
          questionVisible: true,
          strikeOverlay: null,
          banner: null,
          stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
          fastMoney:
            typeof setIndex === 'number'
              ? createInitialFastMoneyState(
                  setIndex,
                  prev.fastMoney.player1Name,
                  prev.fastMoney.player2Name
                )
              : !prev.fastMoney.timerActive &&
                  prev.fastMoney.timerDuration === 20 &&
                  prev.fastMoney.timerSecondsLeft === 20
                ? {
                    ...prev.fastMoney,
                    timerActive: false,
                    timerDuration: FAST_MONEY_TIMER_SECONDS,
                    timerSecondsLeft: FAST_MONEY_TIMER_SECONDS,
                  }
                : { ...prev.fastMoney, timerActive: false },
        }),
        { recordUndo: true }
      );
    },
    [clearAllRoundTimers, commitState, emitSound]
  );

  const selectFastMoneySet = useCallback(
    (setIndex: number) => {
      clearFastMoneyCountdown();
      emitSound('uiClick');
      commitState(
        (prev) => ({
          ...prev,
          fastMoney: createInitialFastMoneyState(
            setIndex,
            prev.fastMoney.player1Name,
            prev.fastMoney.player2Name
          ),
        }),
        { recordUndo: true }
      );
    },
    [clearFastMoneyCountdown, commitState, emitSound]
  );

  const resetFastMoney = useCallback(() => {
    clearFastMoneyCountdown();
    emitSound('resetChimes');
    commitState(
      (prev) => ({
        ...prev,
        fastMoney: createInitialFastMoneyState(
          prev.fastMoney.setIndex,
          prev.fastMoney.player1Name,
          prev.fastMoney.player2Name
        ),
      }),
      { recordUndo: true }
    );
  }, [clearFastMoneyCountdown, commitState, emitSound]);

  const setFastMoneyPlayer = useCallback(
    (player: 1 | 2) => {
      clearFastMoneyCountdown();
      emitSound('uiClick');
      const duration = FAST_MONEY_TIMER_SECONDS;
      commitState((prev) => ({
        ...prev,
        fastMoney: {
          ...prev.fastMoney,
          activePlayer: player,
          // Auto-hide Player 1 on TV when switching to Player 2 so P2 cannot peek!
          hidePlayer1OnTv: player === 2 ? true : false,
          timerActive: false,
          timerDuration: duration,
          timerSecondsLeft: duration,
        },
      }));
    },
    [clearFastMoneyCountdown, commitState, emitSound]
  );

  const setFastMoneyPlayerNames = useCallback(
    (player1Name: string, player2Name: string) => {
      commitState((prev) => ({
        ...prev,
        fastMoney: {
          ...prev.fastMoney,
          player1Name: player1Name.slice(0, 20),
          player2Name: player2Name.slice(0, 20),
        },
      }));
    },
    [commitState]
  );

  const setFastMoneyHideP1 = useCallback(
    (hide: boolean) => {
      emitSound('uiClick');
      commitState((prev) => ({
        ...prev,
        fastMoney: {
          ...prev.fastMoney,
          hidePlayer1OnTv: hide,
        },
      }));
    },
    [commitState, emitSound]
  );

  const setFastMoneyEntry = useCallback(
    (player: 1 | 2, qIdx: number, answer: string, points: number | null) => {
      if (qIdx < 0 || qIdx >= 5) return;
      const cleanedAnswer = answer.slice(0, 32);
      const cleanedPoints =
        points === null || !Number.isFinite(points)
          ? null
          : Math.max(0, Math.min(100, Math.round(points)));

      const curr = stateRef.current;
      const key = player === 1 ? 'player1' : 'player2';
      const previewList = curr.fastMoney[key].map((entry, idx) =>
        idx === qIdx ? { ...entry, answer: cleanedAnswer, points: cleanedPoints } : entry
      );
      const previewTotal = calcFastMoneyRevealedTotal({
        ...curr.fastMoney,
        [key]: previewList,
      });
      if (previewTotal >= FAST_MONEY_WIN_TARGET && !curr.fastMoney.winCelebrated) {
        emitSound('fastMoneyWin');
      }

      commitState((prev) => {
        const nextList = prev.fastMoney[key].map((entry, idx) =>
          idx === qIdx
            ? {
                ...entry,
                answer: cleanedAnswer,
                points: cleanedPoints,
              }
            : entry
        );
        const nextFm: FastMoneyState = {
          ...prev.fastMoney,
          [key]: nextList,
        };
        const total = calcFastMoneyRevealedTotal(nextFm);
        return {
          ...prev,
          fastMoney: {
            ...nextFm,
            winCelebrated: total >= FAST_MONEY_WIN_TARGET,
          },
        };
      });
    },
    [commitState, emitSound]
  );

  const clearFastMoneyEntry = useCallback(
    (player: 1 | 2, qIdx: number) => {
      if (qIdx < 0 || qIdx >= 5) return;
      const curr = stateRef.current;
      const key = player === 1 ? 'player1' : 'player2';
      const existing = curr.fastMoney[key][qIdx];
      if (
        !existing ||
        (existing.answer === '' &&
          existing.points === null &&
          !existing.answerRevealed &&
          !existing.pointsRevealed)
      ) {
        return;
      }

      emitSound('uiClick');
      commitState(
        (prev) => {
          const nextList = prev.fastMoney[key].map((entry, idx) =>
            idx === qIdx
              ? {
                  answer: '',
                  points: null,
                  answerRevealed: false,
                  pointsRevealed: false,
                }
              : entry
          );
          const nextFm: FastMoneyState = {
            ...prev.fastMoney,
            [key]: nextList,
          };
          const total = calcFastMoneyRevealedTotal(nextFm);
          return {
            ...prev,
            fastMoney: {
              ...nextFm,
              winCelebrated: total >= FAST_MONEY_WIN_TARGET,
            },
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const revealFastMoneyCell = useCallback(
    (player: 1 | 2, qIdx: number, field: 'answer' | 'points') => {
      if (qIdx < 0 || qIdx >= 5) return;
      const curr = stateRef.current;
      if (curr.screen !== 'fast-money') return;

      const key = player === 1 ? 'player1' : 'player2';
      const entry = curr.fastMoney[key][qIdx];
      if (!entry) return;
      if (field === 'answer' && entry.answerRevealed) return;
      if (field === 'points' && entry.pointsRevealed) return;

      // Build preview next state to decide exact broadcast SFX cue
      const resolvedPoints =
        field === 'points' ? (entry.points === null ? 0 : entry.points) : entry.points;
      const nextList = curr.fastMoney[key].map((item, idx) =>
        idx === qIdx
          ? {
              ...item,
              points: resolvedPoints,
              answerRevealed: true,
              pointsRevealed: field === 'points' ? true : item.pointsRevealed,
            }
          : item
      );
      const nextFmPreview: FastMoneyState = {
        ...curr.fastMoney,
        // Automatically unhide Player 1 when revealing Player 2 answers so both columns show side by side
        hidePlayer1OnTv: player === 2 ? false : curr.fastMoney.hidePlayer1OnTv,
        [key]: nextList,
      };
      const nextTotal = calcFastMoneyRevealedTotal(nextFmPreview);
      const crossedWin = nextTotal >= FAST_MONEY_WIN_TARGET && !curr.fastMoney.winCelebrated;

      if (field === 'answer') {
        emitSound('tileFlip');
      } else if (crossedWin) {
        emitSound('fastMoneyWin');
      } else if ((resolvedPoints ?? 0) > 0) {
        emitSound('correctDing');
      } else {
        emitSound('fastMoneyZero');
      }

      commitState(
        (prev) => {
          const prevList = prev.fastMoney[key];
          const updatedList = prevList.map((item, idx) =>
            idx === qIdx
              ? {
                  ...item,
                  points:
                    field === 'points' ? (item.points === null ? 0 : item.points) : item.points,
                  answerRevealed: true,
                  pointsRevealed: field === 'points' ? true : item.pointsRevealed,
                }
              : item
          );
          const updatedFm: FastMoneyState = {
            ...prev.fastMoney,
            hidePlayer1OnTv: player === 2 ? false : prev.fastMoney.hidePlayer1OnTv,
            [key]: updatedList,
          };
          const total = calcFastMoneyRevealedTotal(updatedFm);
          return {
            ...prev,
            fastMoney: {
              ...updatedFm,
              winCelebrated: total >= FAST_MONEY_WIN_TARGET,
            },
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const revealNextFastMoneyStep = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'fast-money') return;
    const fm = curr.fastMoney;

    // Check active player first, then the other player if active player is fully revealed
    const playerOrder: (1 | 2)[] = fm.activePlayer === 1 ? [1, 2] : [2, 1];
    for (const player of playerOrder) {
      const list = player === 1 ? fm.player1 : fm.player2;
      for (let i = 0; i < 5; i++) {
        const entry = list[i];
        if (!entry) continue;
        if (!entry.answerRevealed) {
          revealFastMoneyCell(player, i, 'answer');
          return;
        }
        if (!entry.pointsRevealed) {
          revealFastMoneyCell(player, i, 'points');
          return;
        }
      }
    }
  }, [revealFastMoneyCell]);

  const triggerFastMoneyDuplicate = useCallback(() => {
    if (stateRef.current.screen !== 'fast-money') return;
    emitSound('fastMoneyDuplicate');
    commitState((prev) => ({
      ...prev,
      fastMoney: {
        ...prev.fastMoney,
        duplicateFlashId: prev.fastMoney.duplicateFlashId + 1,
      },
    }));
  }, [commitState, emitSound]);

  const stopFastMoneyTimer = useCallback(() => {
    clearFastMoneyCountdown();
    commitState((prev) =>
      prev.fastMoney.timerActive
        ? {
            ...prev,
            fastMoney: {
              ...prev.fastMoney,
              timerActive: false,
            },
          }
        : prev
    );
  }, [clearFastMoneyCountdown, commitState]);

  const resetFastMoneyTimer = useCallback(() => {
    clearFastMoneyCountdown();
    const defaultSecs = FAST_MONEY_TIMER_SECONDS;
    emitSound('uiClick');
    commitState((prev) => ({
      ...prev,
      fastMoney: {
        ...prev.fastMoney,
        timerActive: false,
        timerDuration: defaultSecs,
        timerSecondsLeft: defaultSecs,
      },
    }));
  }, [clearFastMoneyCountdown, commitState, emitSound]);

  const startFastMoneyTimer = useCallback(
    (seconds?: number) => {
      const curr = stateRef.current;
      if (curr.screen !== 'fast-money') return;
      const defaultSecs = FAST_MONEY_TIMER_SECONDS;
      const isResuming =
        seconds === undefined &&
        curr.fastMoney.timerSecondsLeft > 0 &&
        curr.fastMoney.timerSecondsLeft < defaultSecs;
      const startSecs =
        seconds !== undefined
          ? Math.max(1, Math.min(60, Math.round(seconds)))
          : isResuming
            ? curr.fastMoney.timerSecondsLeft
            : defaultSecs;
      const duration =
        seconds !== undefined ? Math.max(5, Math.min(60, Math.round(seconds))) : defaultSecs;

      clearFastMoneyCountdown();
      emitSound('uiClick');

      const endsAt = Date.now() + startSecs * 1000;
      let lastRemaining = startSecs;

      commitState((prev) => ({
        ...prev,
        fastMoney: {
          ...prev.fastMoney,
          timerActive: true,
          timerDuration: duration,
          timerSecondsLeft: startSecs,
        },
      }));

      fastMoneyCountdownRef.current = window.setInterval(() => {
        // Defensive guard: never tick or fire timerBuzzer after leaving Fast Money
        if (stateRef.current.screen !== 'fast-money') {
          clearFastMoneyCountdown();
          return;
        }
        const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
        if (remaining === lastRemaining) return;
        lastRemaining = remaining;

        if (remaining <= 0) {
          clearFastMoneyCountdown();
          emitSound('timerBuzzer');
          commitState((prev) => ({
            ...prev,
            fastMoney: {
              ...prev.fastMoney,
              timerActive: false,
              timerSecondsLeft: 0,
            },
          }));
          return;
        }
        if (remaining <= 5) {
          emitSound('timerTick');
        }
        commitState((prev) => ({
          ...prev,
          fastMoney: {
            ...prev.fastMoney,
            timerActive: true,
            timerSecondsLeft: remaining,
          },
        }));
      }, 200);
    },
    [clearFastMoneyCountdown, commitState, emitSound]
  );

  // ---- Audio Actions ----

  const playSound = useCallback(
    (id: SoundId) => {
      if (stateRef.current.isMuted) {
        soundEngine.setMuted(false);
        commitState((prev) => ({ ...prev, isMuted: false }));
      }
      emitSound(id);
    },
    [commitState, emitSound]
  );

  const stopMusic = useCallback(
    (fadeMs = 450) => {
      emitSound('STOP_MUSIC', { fadeMs });
    },
    [emitSound]
  );

  const setAudioTarget = useCallback(
    (audioTarget: AudioTarget) => {
      const oldTarget: AudioTarget = audioTarget === 'tv' ? 'host' : 'tv';
      soundEngine.stopMusic(300);
      emitSound('STOP_MUSIC', { target: oldTarget, fadeMs: 300 });
      commitState((prev) => ({ ...prev, audioTarget }));
    },
    [commitState, emitSound]
  );

  const setMusicVolume = useCallback(
    (vol: number) => {
      const clamped = clampUnit(vol, 0.7);
      commitState((prev) => ({ ...prev, musicVolume: clamped }));
    },
    [commitState]
  );

  const setSfxVolume = useCallback(
    (vol: number) => {
      const clamped = clampUnit(vol, 1.0);
      commitState((prev) => ({ ...prev, sfxVolume: clamped }));
    },
    [commitState]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !stateRef.current.isMuted;
    if (nextMuted) {
      emitSound('STOP_ALL');
    }
    commitState((prev) => ({ ...prev, isMuted: nextMuted }));
  }, [commitState, emitSound]);

  const unlockLocalAudio = useCallback(
    (autoPlayId?: SoundId) => {
      if (stateRef.current.isMuted) {
        soundEngine.setMuted(false);
        commitState((prev) => ({ ...prev, isMuted: false }));
      }
      void soundEngine.unlock(autoPlayId);
    },
    [commitState]
  );

  return {
    state,
    allRounds,
    currentRound,
    viewMode,
    tvConnected,
    hostConnected,
    tvAudioUnlocked,
    tvMusicPlaying,
    tvCurrentMusicId,
    localAudioUnlocked,
    isPureTvDisplay,
    canUndo: undoCount > 0,
    undoCount,
    isMuted: state.isMuted,
    isMusicPlaying,
    currentMusicId,
    hasActiveProgress,

    startGame,
    resumeGame,
    revealTile,
    unrevealTile,
    revealAllAnswers,
    addStrike,
    triggerStealMiss,
    clearStrikes,
    awardRound,
    setActiveTeam,
    setQuestionDisplayMode,
    cycleQuestionDisplay,
    toggleQuestion,
    setQuestionVisible,
    setQuestionAutoHide,
    nextRound,
    prevRound,
    skipRound,
    jumpToRound,
    jumpToRandomUnplayed,
    jumpToNextUnplayed,
    restartRound,
    resetScoresOnly,
    resetToHome,
    goToTitle,
    goToFinale,
    toggleIntermission,
    setMultiplier,
    setTeamNames,
    setTeamName,
    adjustTeamScore,
    startStealTimer,
    stopStealTimer,
    triggerFaceOffBuzz,
    addCustomRound,
    deleteCustomRound,
    undo,

    openFastMoney,
    selectFastMoneySet,
    resetFastMoney,
    setFastMoneyPlayer,
    setFastMoneyPlayerNames,
    setFastMoneyHideP1,
    setFastMoneyEntry,
    clearFastMoneyEntry,
    revealNextFastMoneyStep,
    revealFastMoneyCell,
    triggerFastMoneyDuplicate,
    startFastMoneyTimer,
    stopFastMoneyTimer,
    resetFastMoneyTimer,

    playSound,
    stopMusic,
    setAudioTarget,
    setMusicVolume,
    setSfxVolume,
    toggleMute,
    unlockLocalAudio,
  };
}
