import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROUNDS, type RoundData } from '../data/rounds';
import type { SoundId } from '../data/sounds';
import type {
  ActiveTeam,
  AudioTarget,
  BroadcastBannerEvent,
  CustomRoundInput,
  GameController,
  GameState,
  Multiplier,
  ScreenMode,
  SyncMessage,
  SyncSoundCommand,
  ViewMode,
} from '../types/game';
import { soundEngine } from '../utils/soundEngine';

const STORAGE_KEY = 'friendly-feud-state-v2';
const CUSTOM_ROUNDS_KEY = 'friendly-feud-custom-rounds-v1';
const SOUND_STORAGE_KEY = 'friendly-feud-sound-event-v2';
const CHANNEL_NAME = 'friendly-feud-sync-v2';
const MAX_UNDO = 30;
const STRIKE_OVERLAY_DURATION_MS = 1250;
const BANNER_DURATION_MS = 2600;
const PEER_TIMEOUT_MS = 5200;
const HEARTBEAT_INTERVAL_MS = 1500;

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
    questionVisible: false,
    questionAutoHide: false,
    roundAwardedTo: null,
    lastAwardedPoints: 0,
    intermission: false,
    stealTimer: { active: false, secondsLeft: 0, duration: 10 },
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

function loadPersistedState(): GameState {
  const savedCustom = loadCustomRounds();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState(savedCustom);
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
      parsed.screen === 'title' || parsed.screen === 'round' || parsed.screen === 'finale'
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

    return {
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
        typeof parsed.strikes === 'number' ? Math.max(0, Math.min(3, Math.round(parsed.strikes))) : 0,
      // Never resurrect stale transient overlays or ticking timers on reload
      strikeOverlay: null,
      banner: null,
      stealTimer: { active: false, secondsLeft: 0, duration: 10 },
      questionVisible: Boolean(parsed.questionVisible),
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
  const stealCountdownRef = useRef<number | null>(null);

  // Peer presence tracking (distinguish dedicated ?view=tv from / all-in-one stage)
  const dedicatedTvLastSeenRef = useRef<number>(0);
  const stageAllLastSeenRef = useRef<number>(0);
  const hostLastSeenRef = useRef<number>(0);
  const dedicatedTvUnlockedRef = useRef<boolean>(false);
  const stageAllUnlockedRef = useRef<boolean>(false);

  const [state, setState] = useState<GameState>(() => loadPersistedState());
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [undoCount, setUndoCount] = useState(0);
  const [tvConnected, setTvConnected] = useState(false);
  const [hostConnected, setHostConnected] = useState(false);
  const [tvAudioUnlocked, setTvAudioUnlocked] = useState(false);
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

  const clearStealCountdown = useCallback(() => {
    if (stealCountdownRef.current !== null) {
      window.clearInterval(stealCountdownRef.current);
      stealCountdownRef.current = null;
    }
  }, []);

  const broadcastMessage = useCallback((msg: SyncMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // Ignore closed BroadcastChannel errors
    }
  }, []);

  // Preload audio buffers & subscribe to soundEngine state changes
  useEffect(() => {
    void soundEngine.preloadAll();

    const syncAudioUI = () => {
      setLocalAudioUnlocked(soundEngine.isUnlocked());
      setIsMusicPlaying(soundEngine.isMusicPlaying());
      setCurrentMusicId(soundEngine.getCurrentMusicId());
    };

    syncAudioUI();
    const unsubEngine = soundEngine.subscribe(syncAudioUI);
    const unsubUnlock = soundEngine.onUnlockChange((unlocked) => {
      setLocalAudioUnlocked(unlocked);
      // Immediately push telemetry to Host Console so "TV Audio Ready" updates without delay
      broadcastMessage({
        type: 'PEER_HEARTBEAT',
        senderId: senderIdRef.current,
        viewMode,
        audioUnlocked: unlocked,
        timestamp: Date.now(),
      });
    });

    // Global first-gesture auto-unlock on TV / All-in-One / Host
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

  // Synchronously mirror mute & volume state to the Web Audio engine (eliminates useEffect race with back-to-back SOUND_EVENTs)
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

  // Sync mute & volume controls to local Web Audio engine on mount & state updates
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
      // In All-in-One mode (/):
      // - If target is 'tv', yield only if a dedicated ?view=tv peer is active.
      //   (When only / + ?view=host are open, / IS the TV display and plays TV audio!)
      // - If target is 'host', yield if a dedicated ?view=host peer is active.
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
        };
        undoStackRef.current = [...undoStackRef.current.slice(-(MAX_UNDO - 1)), snapshot];
        setUndoCount(undoStackRef.current.length);
      }

      const next: GameState = {
        ...nextRaw,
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

  // Optional 4s Question Auto-Hide timer (managed by controlling tab)
  useEffect(() => {
    if (questionTimerRef.current !== null) {
      window.clearTimeout(questionTimerRef.current);
      questionTimerRef.current = null;
    }
    if (!state.questionVisible || !state.questionAutoHide) return;
    if (isPureTvDisplay) return;

    questionTimerRef.current = window.setTimeout(() => {
      commitState((prev) => (prev.questionVisible ? { ...prev, questionVisible: false } : prev));
    }, 4000);

    return () => {
      if (questionTimerRef.current !== null) {
        window.clearTimeout(questionTimerRef.current);
        questionTimerRef.current = null;
      }
    };
  }, [state.questionVisible, state.questionAutoHide, isPureTvDisplay, commitState]);

  // Cleanup steal timers on unmount
  useEffect(() => {
    return () => {
      clearStealStingTimer();
      clearStealCountdown();
    };
  }, [clearStealCountdown, clearStealStingTimer]);

  // Helper to update derived peer connectivity & TV audio telemetry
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
    } else if (viewMode === 'host' && stageAllAlive) {
      setTvAudioUnlocked(stageAllUnlockedRef.current);
    } else if (viewMode === 'tv' || viewMode === 'all') {
      setTvAudioUnlocked(soundEngine.isUnlocked());
    } else {
      setTvAudioUnlocked(false);
    }
  }, [viewMode]);

  // Keep tvAudioUnlocked synced with local unlock when we ARE the TV display
  useEffect(() => {
    if (viewMode === 'tv' || viewMode === 'all') {
      setTvAudioUnlocked(localAudioUnlocked);
    }
  }, [localAudioUnlocked, viewMode]);

  // BroadcastChannel + localStorage fallback synchronization + peer heartbeats
  useEffect(() => {
    const recordPeerPresence = (peerMode: ViewMode, audioUnlocked: boolean) => {
      const now = Date.now();
      if (peerMode === 'tv') {
        dedicatedTvLastSeenRef.current = now;
        dedicatedTvUnlockedRef.current = audioUnlocked;
      } else if (peerMode === 'all') {
        stageAllLastSeenRef.current = now;
        stageAllUnlockedRef.current = audioUnlocked;
      } else if (peerMode === 'host') {
        hostLastSeenRef.current = now;
      }
      refreshPeerStatus();
    };

    const handleSyncMessage = (msg: SyncMessage) => {
      if (!msg || msg.senderId === senderIdRef.current) return;

      if (msg.type === 'STATE_UPDATE') {
        if (msg.state.lastUpdated >= stateRef.current.lastUpdated) {
          stateRef.current = msg.state;
          applyAudioParams(msg.state);
          setState(msg.state);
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
        recordPeerPresence(msg.viewMode, msg.audioUnlocked);
        broadcastMessage({
          type: 'STATE_UPDATE',
          senderId: senderIdRef.current,
          state: stateRef.current,
        });
        // Reply immediately with our own heartbeat so the newcomer sees our presence & audio state right away
        broadcastMessage({
          type: 'PEER_HEARTBEAT',
          senderId: senderIdRef.current,
          viewMode,
          audioUnlocked: soundEngine.isUnlocked(),
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'PEER_HEARTBEAT') {
        recordPeerPresence(msg.viewMode, msg.audioUnlocked);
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
      } satisfies SyncMessage);
    }

    const handleStorage = (event: StorageEvent) => {
      if (!event.newValue) return;
      if (event.key === STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue) as GameState;
          if (parsed.lastUpdated >= stateRef.current.lastUpdated) {
            stateRef.current = parsed;
            applyAudioParams(parsed);
            setState(parsed);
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
      broadcastMessage({
        type: 'PEER_HEARTBEAT',
        senderId: senderIdRef.current,
        viewMode,
        audioUnlocked: soundEngine.isUnlocked(),
        timestamp: Date.now(),
      });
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
    broadcastMessage,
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

  // ---- Actions ----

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

      commitState((prev) => ({
        ...prev,
        stealTimer: { active: true, secondsLeft: duration, duration },
      }));

      let remaining = duration;
      stealCountdownRef.current = window.setInterval(() => {
        remaining -= 1;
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
      }, 1000);
    },
    [clearStealCountdown, commitState, emitSound]
  );

  const startGame = useCallback(() => {
    clearStealStingTimer();
    clearStealCountdown();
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
        questionVisible: false,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        intermission: false,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const resumeGame = useCallback(() => {
    emitSound('STOP_MUSIC', { fadeMs: 350 });
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'round',
        intermission: false,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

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
        emitSound('correctDing');
      } else {
        emitSound(index === 0 ? 'topAnswerDing' : 'correctDing');
      }

      if (willClearBoard && !isPostAward) {
        window.setTimeout(() => {
          emitSound('boardClearFanfare');
        }, 260);
      }

      commitState(
        (prev) => {
          if (prev.revealedIndices.includes(index)) return prev;
          const nextRevealed = [...prev.revealedIndices, index];
          if (prev.roundAwardedTo !== null) {
            return {
              ...prev,
              revealedIndices: nextRevealed,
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
            banner: clearedBanner,
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const unrevealTile = useCallback(
    (index: number) => {
      const curr = stateRef.current;
      if (curr.screen !== 'round') return;
      if (!curr.revealedIndices.includes(index)) return;

      const rounds = [...ROUNDS, ...curr.customRounds];
      const round = rounds[curr.roundIndex];
      if (!round) return;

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
    [commitState, emitSound]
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
      (prev) => ({
        ...prev,
        revealedIndices: Array.from(new Set([...prev.revealedIndices, ...remaining])),
        questionVisible: false,
      }),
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
      if (curr.screen !== 'round' || curr.roundAwardedTo !== null) return;

      clearStealStingTimer();
      clearStealCountdown();
      emitSound('roundWinFanfare');

      const rounds = [...ROUNDS, ...curr.customRounds];
      const round = rounds[curr.roundIndex];
      const winnerName = team === 1 ? curr.team1Name || 'TEAM 1' : curr.team2Name || 'TEAM 2';

      commitState(
        (prev) => {
          if (prev.roundAwardedTo !== null) return prev;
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
            questionVisible: false,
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
    [clearStealCountdown, clearStealStingTimer, commitState, emitSound]
  );

  const setActiveTeam = useCallback(
    (team: ActiveTeam) => {
      emitSound('uiClick');
      commitState((prev) => (prev.activeTeam === team ? prev : { ...prev, activeTeam: team }));
    },
    [commitState, emitSound]
  );

  const setQuestionVisible = useCallback(
    (visible: boolean) => {
      if (stateRef.current.screen !== 'round') return;
      commitState((prev) =>
        prev.questionVisible === visible ? prev : { ...prev, questionVisible: visible }
      );
    },
    [commitState]
  );

  const toggleQuestion = useCallback(
    (force?: boolean) => {
      if (stateRef.current.screen !== 'round') return;
      commitState((prev) => {
        const nextVisible = typeof force === 'boolean' ? force : !prev.questionVisible;
        if (nextVisible === prev.questionVisible) return prev;
        return { ...prev, questionVisible: nextVisible };
      });
    },
    [commitState]
  );

  const setQuestionAutoHide = useCallback(
    (enabled: boolean) => {
      commitState((prev) => ({ ...prev, questionAutoHide: enabled }));
    },
    [commitState]
  );

  const goToFinale = useCallback(() => {
    clearStealStingTimer();
    clearStealCountdown();
    emitSound('finaleFanfare');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'finale',
        intermission: false,
        questionVisible: false,
        strikeOverlay: null,
        banner: null,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const nextRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;
    clearStealStingTimer();
    clearStealCountdown();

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
        questionVisible: false,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound, goToFinale]);

  const prevRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round' || curr.roundIndex <= 0) return;
    clearStealStingTimer();
    clearStealCountdown();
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
        questionVisible: false,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const skipRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;
    clearStealStingTimer();
    clearStealCountdown();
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
          questionVisible: false,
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
        questionVisible: false,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const jumpToRound = useCallback(
    (index: number) => {
      const curr = stateRef.current;
      const total = ROUNDS.length + curr.customRounds.length;
      const clamped = Math.max(0, Math.min(total - 1, index));
      clearStealStingTimer();
      clearStealCountdown();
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
          questionVisible: false,
          roundAwardedTo: null,
          lastAwardedPoints: 0,
          intermission: false,
          stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
          roundVisitKey: prev.roundVisitKey + 1,
        }),
        { recordUndo: true }
      );
    },
    [clearStealCountdown, clearStealStingTimer, commitState, emitSound]
  );

  const jumpToRandomUnplayed = useCallback(() => {
    const curr = stateRef.current;
    const rounds = [...ROUNDS, ...curr.customRounds];
    const unplayedIndices = rounds
      .map((r, idx) => ({ id: r.id, idx }))
      .filter(({ id, idx }) => !curr.playedRounds.includes(id) && (curr.screen !== 'round' || idx !== curr.roundIndex))
      .map(({ idx }) => idx);

    const pool =
      unplayedIndices.length > 0
        ? unplayedIndices
        : rounds.map((_, idx) => idx).filter((idx) => curr.screen !== 'round' || idx !== curr.roundIndex);

    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    jumpToRound(picked);
  }, [jumpToRound]);

  const restartRound = useCallback(() => {
    if (stateRef.current.screen !== 'round') return;
    clearStealStingTimer();
    clearStealCountdown();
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
        questionVisible: false,
        roundAwardedTo: null,
        lastAwardedPoints: 0,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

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
    clearStealStingTimer();
    clearStealCountdown();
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
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const goToTitle = useCallback(() => {
    clearStealStingTimer();
    clearStealCountdown();
    emitSound('themeFull');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'title',
        intermission: false,
        questionVisible: false,
        strikeOverlay: null,
        banner: null,
        stealTimer: { active: false, secondsLeft: 0, duration: prev.stealTimer.duration },
      }),
      { recordUndo: true }
    );
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

  const toggleIntermission = useCallback(
    (force?: boolean) => {
      const curr = stateRef.current;
      const nextVal = typeof force === 'boolean' ? force : !curr.intermission;
      if (nextVal === curr.intermission) return;

      if (nextVal) {
        emitSound('themeFull');
      } else if (curr.screen === 'round') {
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
    (input: CustomRoundInput) => {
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
        question: input.question.trim(),
        answers: normalizedAnswers,
        totalPoints,
      };

      const nextCustom = [...curr.customRounds, newRound];
      saveCustomRounds(nextCustom);
      emitSound('uiClick');
      commitState((prev) => ({
        ...prev,
        customRounds: nextCustom,
      }));
    },
    [commitState, emitSound]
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
    clearStealStingTimer();
    clearStealCountdown();
    const previous = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setUndoCount(undoStackRef.current.length);
    emitSound('uiClick');
    commitState(() => ({
      ...previous,
      strikeOverlay: null,
      banner: null,
      stealTimer: { active: false, secondsLeft: 0, duration: previous.stealTimer.duration },
    }));
  }, [clearStealCountdown, clearStealStingTimer, commitState, emitSound]);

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
    toggleQuestion,
    setQuestionVisible,
    setQuestionAutoHide,
    nextRound,
    prevRound,
    skipRound,
    jumpToRound,
    jumpToRandomUnplayed,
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

    playSound,
    stopMusic,
    setAudioTarget,
    setMusicVolume,
    setSfxVolume,
    toggleMute,
    unlockLocalAudio,
  };
}
