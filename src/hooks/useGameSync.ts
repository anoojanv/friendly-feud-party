import { useCallback, useEffect, useRef, useState } from 'react';
import { ROUNDS } from '../data/rounds';
import type { SoundId } from '../data/sounds';
import { soundEngine } from '../audio/soundEngine';
import type {
  AudioStatus,
  AudioTarget,
  GameState,
  Multiplier,
  SyncMessage,
  SyncSoundCommand,
  ViewMode,
} from '../types/game';

const STORAGE_KEY = 'friendly-feud-state-v1';
const SOUND_STORAGE_KEY = 'friendly-feud-sound-event-v1';
const CHANNEL_NAME = 'friendly-feud-sync';
const MAX_UNDO = 30;
const STRIKE_FLASH_DURATION_MS = 1150;

function createInitialState(): GameState {
  return {
    screen: 'title',
    roundIndex: 0,
    team1Name: 'TEAM 1',
    team2Name: 'TEAM 2',
    team1Score: 0,
    team2Score: 0,
    roundPot: 0,
    multiplier: 1,
    revealedRanks: [],
    unscoredRevealedRanks: [],
    strikes: 0,
    strikeFlash: null,
    questionVisible: false,
    questionAutoHide: false,
    roundAwardedTo: null,
    awardedAmount: 0,
    audioTarget: 'tv',
    musicMuted: false,
    roundVisitKey: 1,
    lastUpdated: 0,
  };
}

function loadPersistedState(): GameState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const base = createInitialState();
    const roundIndex =
      typeof parsed.roundIndex === 'number' &&
      parsed.roundIndex >= 0 &&
      parsed.roundIndex < ROUNDS.length
        ? parsed.roundIndex
        : 0;
    const multiplier: Multiplier =
      parsed.multiplier === 2 || parsed.multiplier === 3 ? parsed.multiplier : 1;
    const screen =
      parsed.screen === 'title' || parsed.screen === 'round' || parsed.screen === 'finale'
        ? parsed.screen
        : 'title';

    return {
      ...base,
      ...parsed,
      screen,
      roundIndex,
      multiplier,
      team1Name: typeof parsed.team1Name === 'string' && parsed.team1Name.trim() ? parsed.team1Name : 'TEAM 1',
      team2Name: typeof parsed.team2Name === 'string' && parsed.team2Name.trim() ? parsed.team2Name : 'TEAM 2',
      team1Score: typeof parsed.team1Score === 'number' ? Math.max(0, Math.round(parsed.team1Score)) : 0,
      team2Score: typeof parsed.team2Score === 'number' ? Math.max(0, Math.round(parsed.team2Score)) : 0,
      roundPot: typeof parsed.roundPot === 'number' ? Math.max(0, Math.round(parsed.roundPot)) : 0,
      revealedRanks: Array.isArray(parsed.revealedRanks) ? parsed.revealedRanks : [],
      unscoredRevealedRanks: Array.isArray(parsed.unscoredRevealedRanks) ? parsed.unscoredRevealedRanks : [],
      strikes: typeof parsed.strikes === 'number' ? Math.max(0, Math.min(3, parsed.strikes)) : 0,
      // Never resurrect a stale transient strike flash after a page reload
      strikeFlash: null,
      audioTarget: parsed.audioTarget === 'host' ? 'host' : 'tv',
      musicMuted: Boolean(parsed.musicMuted),
      roundVisitKey: typeof parsed.roundVisitKey === 'number' ? parsed.roundVisitKey : 1,
      lastUpdated: typeof parsed.lastUpdated === 'number' ? parsed.lastUpdated : Date.now(),
    };
  } catch {
    return createInitialState();
  }
}

function makeSenderId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface GameController {
  state: GameState;
  audioStatus: AudioStatus;
  canUndo: boolean;
  tvConnected: boolean;
  hostConnected: boolean;
  startGame: () => void;
  revealTile: (rank: number) => void;
  revealAllAnswers: () => void;
  triggerStrike: () => void;
  triggerStealMiss: () => void;
  clearStrikes: () => void;
  toggleQuestion: (force?: boolean) => void;
  setQuestionAutoHide: (enabled: boolean) => void;
  awardRound: (team: 1 | 2) => void;
  nextRound: () => void;
  skipRound: () => void;
  restartRound: () => void;
  resetScores: () => void;
  restartGame: () => void;
  jumpToRound: (index: number) => void;
  goToFinale: () => void;
  goToTitle: () => void;
  setMultiplier: (m: Multiplier) => void;
  cycleMultiplier: () => void;
  setTeamName: (team: 1 | 2, name: string) => void;
  adjustTeamScore: (team: 1 | 2, delta: number) => void;
  setTeamScore: (team: 1 | 2, score: number) => void;
  setAudioTarget: (target: AudioTarget) => void;
  playSound: (command: SyncSoundCommand) => void;
  toggleMute: () => void;
  unlockAudio: (musicId?: SoundId) => void;
  undo: () => void;
}

export function useGameSync(viewMode: ViewMode): GameController {
  const senderIdRef = useRef<string>(makeSenderId());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const undoStackRef = useRef<GameState[]>([]);
  const recentSoundEventIdsRef = useRef<Set<number>>(new Set());
  const strikeTimerRef = useRef<number | null>(null);
  const questionTimerRef = useRef<number | null>(null);
  const tvLastSeenRef = useRef<number>(0);
  const hostLastSeenRef = useRef<number>(0);

  const recordSoundEventId = useCallback((eventId: number): boolean => {
    const seen = recentSoundEventIdsRef.current;
    if (seen.has(eventId)) return false;
    seen.add(eventId);
    if (seen.size > 40) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
    return true;
  }, []);

  const [state, setState] = useState<GameState>(() => loadPersistedState());
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [canUndo, setCanUndo] = useState(false);
  const [tvConnected, setTvConnected] = useState(false);
  const [hostConnected, setHostConnected] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>(() => soundEngine.getStatus());

  // Subscribe to soundEngine status updates
  useEffect(() => {
    soundEngine.preloadCommon();
    return soundEngine.subscribe(setAudioStatus);
  }, []);

  // Sync mute state to local sound engine
  useEffect(() => {
    soundEngine.setMuted(state.musicMuted);
  }, [state.musicMuted]);

  const executeSoundLocally = useCallback((command: SyncSoundCommand) => {
    if (command === 'STOP_MUSIC') {
      soundEngine.stopMusic();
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
      // In All-in-One mode: yield audio whenever a dedicated TV or Host peer owns the selected target
      const now = Date.now();
      if (target === 'tv' && tvLastSeenRef.current > now - 6500) {
        return false;
      }
      if (target === 'host' && hostLastSeenRef.current > now - 6500) {
        return false;
      }
      return true;
    },
    [viewMode]
  );

  const broadcastMessage = useCallback((msg: SyncMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // Ignore closed channel errors
    }
  }, []);

  const emitSound = useCallback(
    (command: SyncSoundCommand, overrideTarget?: AudioTarget) => {
      const target = overrideTarget ?? stateRef.current.audioTarget;
      const eventId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      recordSoundEventId(eventId);

      if (shouldPlayLocally(target)) {
        executeSoundLocally(command);
      }

      const msg: SyncMessage = {
        type: 'SOUND_EVENT',
        senderId: senderIdRef.current,
        command,
        target,
        eventId,
      };
      broadcastMessage(msg);

      // localStorage fallback for browsers where BroadcastChannel is restricted
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(msg));
      } catch {
        // Ignore quota errors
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
        const snapshot: GameState = { ...prev, strikeFlash: null };
        undoStackRef.current = [...undoStackRef.current.slice(-(MAX_UNDO - 1)), snapshot];
        setCanUndo(undoStackRef.current.length > 0);
      }

      const next: GameState = {
        ...nextRaw,
        lastUpdated: Date.now(),
      };
      stateRef.current = next;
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
    [broadcastMessage]
  );

  // Auto-clear transient strike flash after ~1.15s
  useEffect(() => {
    if (!state.strikeFlash) return;
    if (strikeTimerRef.current !== null) {
      window.clearTimeout(strikeTimerRef.current);
    }
    const flashId = state.strikeFlash.id;
    strikeTimerRef.current = window.setTimeout(() => {
      setState((prev) => {
        if (prev.strikeFlash?.id !== flashId) return prev;
        return { ...prev, strikeFlash: null };
      });
    }, STRIKE_FLASH_DURATION_MS);

    return () => {
      if (strikeTimerRef.current !== null) {
        window.clearTimeout(strikeTimerRef.current);
        strikeTimerRef.current = null;
      }
    };
  }, [state.strikeFlash]);

  // Optional 4s Question Auto-Hide timer (only when questionAutoHide is enabled)
  useEffect(() => {
    if (questionTimerRef.current !== null) {
      window.clearTimeout(questionTimerRef.current);
      questionTimerRef.current = null;
    }
    if (!state.questionVisible || !state.questionAutoHide) return;
    if (viewMode === 'tv') return; // Controlling tab manages the auto-hide timer

    questionTimerRef.current = window.setTimeout(() => {
      commitState((prev) => (prev.questionVisible ? { ...prev, questionVisible: false } : prev));
    }, 4000);

    return () => {
      if (questionTimerRef.current !== null) {
        window.clearTimeout(questionTimerRef.current);
        questionTimerRef.current = null;
      }
    };
  }, [state.questionVisible, state.questionAutoHide, viewMode, commitState]);

  // BroadcastChannel + localStorage fallback synchronization + peer heartbeats
  useEffect(() => {
    const handleSyncMessage = (msg: SyncMessage) => {
      if (!msg || msg.senderId === senderIdRef.current) return;

      if (msg.type === 'STATE_UPDATE') {
        if (msg.state.lastUpdated >= stateRef.current.lastUpdated) {
          stateRef.current = msg.state;
          setState(msg.state);
        }
        return;
      }

      if (msg.type === 'SOUND_EVENT') {
        if (!recordSoundEventId(msg.eventId)) return;
        if (shouldPlayLocally(msg.target)) {
          executeSoundLocally(msg.command);
        }
        return;
      }

      if (msg.type === 'REQUEST_STATE') {
        if (msg.viewMode === 'tv') {
          tvLastSeenRef.current = Date.now();
          setTvConnected(true);
        } else if (msg.viewMode === 'host') {
          hostLastSeenRef.current = Date.now();
          setHostConnected(true);
        }
        broadcastMessage({
          type: 'STATE_UPDATE',
          senderId: senderIdRef.current,
          state: stateRef.current,
        });
        return;
      }

      if (msg.type === 'PEER_HEARTBEAT') {
        if (msg.viewMode === 'tv') {
          tvLastSeenRef.current = Date.now();
          setTvConnected(true);
        } else if (msg.viewMode === 'host') {
          hostLastSeenRef.current = Date.now();
          setHostConnected(true);
        }
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        handleSyncMessage(event.data);
      };
      // Announce self and request latest state from any open peer
      channel.postMessage({
        type: 'REQUEST_STATE',
        senderId: senderIdRef.current,
        viewMode,
      } satisfies SyncMessage);
    }

    const handleStorage = (event: StorageEvent) => {
      if (!event.newValue) return;
      if (event.key === STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue) as GameState;
          if (parsed.lastUpdated >= stateRef.current.lastUpdated) {
            stateRef.current = parsed;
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

    // Periodic lightweight heartbeat so Host Console shows live TV Connected indicator
    const heartbeatInterval = window.setInterval(() => {
      broadcastMessage({
        type: 'PEER_HEARTBEAT',
        senderId: senderIdRef.current,
        viewMode,
        timestamp: Date.now(),
      });
      const now = Date.now();
      setTvConnected(now - tvLastSeenRef.current < 6500);
      setHostConnected(now - hostLastSeenRef.current < 6500);
    }, 2200);

    return () => {
      window.clearInterval(heartbeatInterval);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
    };
  }, [broadcastMessage, executeSoundLocally, recordSoundEventId, shouldPlayLocally, viewMode]);

  // Auto-play theme music on Title and Final Scores screens when audio is allowed
  const prevScreenRef = useRef<string | null>(null);
  useEffect(() => {
    const prevScreen = prevScreenRef.current;
    prevScreenRef.current = state.screen;

    if (!shouldPlayLocally(state.audioTarget)) return;

    if (state.screen === 'title' || state.screen === 'finale') {
      if (prevScreen !== state.screen && !state.musicMuted) {
        soundEngine.play('themeFull');
      }
    } else if (prevScreen === 'title' || prevScreen === 'finale') {
      // Entering a round stops the full theme song cleanly
      soundEngine.stopMusic();
    }
  }, [state.screen, state.audioTarget, state.musicMuted, shouldPlayLocally]);

  // ---- Actions ----

  const startGame = useCallback(() => {
    emitSound('STOP_MUSIC');
    emitSound('startGame');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'round',
        roundIndex: 0,
        roundPot: 0,
        revealedRanks: [],
        unscoredRevealedRanks: [],
        strikes: 0,
        strikeFlash: null,
        questionVisible: false,
        roundAwardedTo: null,
        awardedAmount: 0,
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const revealTile = useCallback(
    (rank: number) => {
      const curr = stateRef.current;
      if (curr.screen !== 'round') return;
      if (curr.revealedRanks.includes(rank) || curr.unscoredRevealedRanks.includes(rank)) {
        return; // Prevent double-reveal / double-scoring
      }
      const round = ROUNDS[curr.roundIndex];
      const item = round?.answers.find((a) => a.rank === rank);
      if (!item) return;

      emitSound('correctDing');

      commitState(
        (prev) => {
          if (prev.revealedRanks.includes(rank) || prev.unscoredRevealedRanks.includes(rank)) {
            return prev;
          }
          if (prev.roundAwardedTo !== null) {
            // Post-award individual reveal: show tile without modifying scores
            return {
              ...prev,
              unscoredRevealedRanks: [...prev.unscoredRevealedRanks, rank],
            };
          }
          return {
            ...prev,
            revealedRanks: [...prev.revealedRanks, rank],
            roundPot: prev.roundPot + item.points * prev.multiplier,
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
    const round = ROUNDS[curr.roundIndex];
    if (!round) return;

    const alreadyVisible = new Set([...curr.revealedRanks, ...curr.unscoredRevealedRanks]);
    const remaining = round.answers
      .map((a) => a.rank)
      .filter((r) => !alreadyVisible.has(r));

    if (remaining.length === 0) return;

    emitSound('revealAll');
    commitState(
      (prev) => ({
        ...prev,
        unscoredRevealedRanks: [...prev.unscoredRevealedRanks, ...remaining],
        questionVisible: false,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const triggerStrike = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    emitSound('wrongBuzzer');
    const now = Date.now();

    commitState(
      (prev) => {
        if (prev.strikes >= 3) {
          // After 3 strikes, pressing Strike fires a single Steal Miss X without breaking the 3 persistent strikes!
          return {
            ...prev,
            strikeFlash: {
              id: now,
              count: 1,
              isStealMiss: true,
              timestamp: now,
            },
          };
        }
        const nextStrikes = (prev.strikes + 1) as 1 | 2 | 3;
        return {
          ...prev,
          strikes: nextStrikes,
          strikeFlash: {
            id: now,
            count: nextStrikes,
            isStealMiss: false,
            timestamp: now,
          },
        };
      },
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const triggerStealMiss = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    emitSound('wrongBuzzer');
    const now = Date.now();
    commitState((prev) => ({
      ...prev,
      strikeFlash: {
        id: now,
        count: 1,
        isStealMiss: true,
        timestamp: now,
      },
    }));
  }, [commitState, emitSound]);

  const clearStrikes = useCallback(() => {
    if (stateRef.current.strikes === 0 && !stateRef.current.strikeFlash) return;
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        strikes: 0,
        strikeFlash: null,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const toggleQuestion = useCallback(
    (force?: boolean) => {
      if (stateRef.current.screen !== 'round') return;
      commitState((prev) => {
        const nextVisible = typeof force === 'boolean' ? force : !prev.questionVisible;
        if (nextVisible === prev.questionVisible) return prev;
        return {
          ...prev,
          questionVisible: nextVisible,
        };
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

  const awardRound = useCallback(
    (team: 1 | 2) => {
      const curr = stateRef.current;
      if (curr.screen !== 'round' || curr.roundAwardedTo !== null) return;

      emitSound(curr.roundPot > 0 ? 'applause' : 'uiClick');

      commitState(
        (prev) => {
          if (prev.roundAwardedTo !== null) return prev;
          return {
            ...prev,
            team1Score: team === 1 ? prev.team1Score + prev.roundPot : prev.team1Score,
            team2Score: team === 2 ? prev.team2Score + prev.roundPot : prev.team2Score,
            roundAwardedTo: team,
            awardedAmount: prev.roundPot,
            questionVisible: false,
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const nextRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    if (curr.roundIndex >= ROUNDS.length - 1) {
      emitSound('themeFull');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'finale',
          roundPot: 0,
          questionVisible: false,
          strikeFlash: null,
        }),
        { recordUndo: true }
      );
      return;
    }

    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        roundIndex: prev.roundIndex + 1,
        roundPot: 0,
        revealedRanks: [],
        unscoredRevealedRanks: [],
        strikes: 0,
        strikeFlash: null,
        questionVisible: false,
        roundAwardedTo: null,
        awardedAmount: 0,
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const skipRound = useCallback(() => {
    const curr = stateRef.current;
    if (curr.screen !== 'round') return;

    emitSound('skipWhoosh');

    if (curr.roundIndex >= ROUNDS.length - 1) {
      emitSound('themeFull');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'finale',
          roundPot: 0,
          questionVisible: false,
          strikeFlash: null,
        }),
        { recordUndo: true }
      );
      return;
    }

    commitState(
      (prev) => ({
        ...prev,
        roundIndex: prev.roundIndex + 1,
        roundPot: 0,
        revealedRanks: [],
        unscoredRevealedRanks: [],
        strikes: 0,
        strikeFlash: null,
        questionVisible: false,
        roundAwardedTo: null,
        awardedAmount: 0,
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const restartRound = useCallback(() => {
    if (stateRef.current.screen !== 'round') return;
    emitSound('uiClick');
    commitState(
      (prev) => ({
        ...prev,
        roundPot: 0,
        revealedRanks: [],
        unscoredRevealedRanks: [],
        strikes: 0,
        strikeFlash: null,
        questionVisible: false,
        roundAwardedTo: null,
        awardedAmount: 0,
        roundVisitKey: prev.roundVisitKey + 1,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const resetScores = useCallback(() => {
    emitSound('resetChimes');
    commitState(
      (prev) => ({
        ...prev,
        team1Score: 0,
        team2Score: 0,
        roundPot: 0,
        roundAwardedTo: null,
        awardedAmount: 0,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const restartGame = useCallback(() => {
    emitSound('themeFull');
    undoStackRef.current = [];
    setCanUndo(false);
    commitState((prev) => ({
      ...createInitialState(),
      team1Name: prev.team1Name,
      team2Name: prev.team2Name,
      audioTarget: prev.audioTarget,
      musicMuted: prev.musicMuted,
      questionAutoHide: prev.questionAutoHide,
      roundVisitKey: prev.roundVisitKey + 1,
    }));
  }, [commitState, emitSound]);

  const jumpToRound = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(ROUNDS.length - 1, index));
      emitSound('STOP_MUSIC');
      emitSound('uiClick');
      commitState(
        (prev) => ({
          ...prev,
          screen: 'round',
          roundIndex: clamped,
          roundPot: 0,
          revealedRanks: [],
          unscoredRevealedRanks: [],
          strikes: 0,
          strikeFlash: null,
          questionVisible: false,
          roundAwardedTo: null,
          awardedAmount: 0,
          roundVisitKey: prev.roundVisitKey + 1,
        }),
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const goToFinale = useCallback(() => {
    emitSound('themeFull');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'finale',
        questionVisible: false,
        strikeFlash: null,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const goToTitle = useCallback(() => {
    emitSound('themeFull');
    commitState(
      (prev) => ({
        ...prev,
        screen: 'title',
        questionVisible: false,
        strikeFlash: null,
      }),
      { recordUndo: true }
    );
  }, [commitState, emitSound]);

  const setMultiplier = useCallback(
    (multiplier: Multiplier) => {
      emitSound('uiClick');
      commitState(
        (prev) => {
          if (prev.multiplier === multiplier) return prev;
          // Recalculate current roundPot accurately if round has not been awarded yet
          const round = ROUNDS[prev.roundIndex];
          const recalculatedPot =
            prev.roundAwardedTo === null && round
              ? prev.revealedRanks.reduce((sum, rank) => {
                  const ans = round.answers.find((a) => a.rank === rank);
                  return sum + (ans ? ans.points * multiplier : 0);
                }, 0)
              : prev.roundPot;
          return {
            ...prev,
            multiplier,
            roundPot: recalculatedPot,
          };
        },
        { recordUndo: true }
      );
    },
    [commitState, emitSound]
  );

  const cycleMultiplier = useCallback(() => {
    const curr = stateRef.current.multiplier;
    const next: Multiplier = curr === 1 ? 2 : curr === 2 ? 3 : 1;
    setMultiplier(next);
  }, [setMultiplier]);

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

  const setTeamScore = useCallback(
    (team: 1 | 2, score: number) => {
      const safe = Math.max(0, Math.round(Number.isFinite(score) ? score : 0));
      commitState(
        (prev) => (team === 1 ? { ...prev, team1Score: safe } : { ...prev, team2Score: safe }),
        { recordUndo: true }
      );
    },
    [commitState]
  );

  const setAudioTarget = useCallback(
    (audioTarget: AudioTarget) => {
      // Stop music on old target immediately so there's never an overlap
      soundEngine.stopMusic();
      broadcastMessage({
        type: 'SOUND_EVENT',
        senderId: senderIdRef.current,
        command: 'STOP_MUSIC',
        target: audioTarget === 'tv' ? 'host' : 'tv',
        eventId: Date.now() * 1000 + Math.floor(Math.random() * 1000),
      });
      commitState((prev) => ({ ...prev, audioTarget }));
    },
    [broadcastMessage, commitState]
  );

  const playSound = useCallback(
    (command: SyncSoundCommand) => {
      if (command !== 'STOP_MUSIC' && command !== 'STOP_ALL' && stateRef.current.musicMuted) {
        // Playing a sound explicitly unmutes audio so buttons feel responsive
        commitState((prev) => ({ ...prev, musicMuted: false }));
      }
      emitSound(command);
    },
    [commitState, emitSound]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !stateRef.current.musicMuted;
    if (nextMuted) {
      emitSound('STOP_ALL');
    }
    commitState((prev) => ({ ...prev, musicMuted: nextMuted }));
  }, [commitState, emitSound]);

  const unlockAudio = useCallback(
    (musicId?: SoundId) => {
      if (stateRef.current.musicMuted) {
        commitState((prev) => ({ ...prev, musicMuted: false }));
      }
      soundEngine.unlockAndPlay(musicId);
    },
    [commitState]
  );

  const undo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setCanUndo(undoStackRef.current.length > 0);
    emitSound('uiClick');
    commitState(() => ({
      ...previous,
      strikeFlash: null,
    }));
  }, [commitState, emitSound]);

  return {
    state,
    audioStatus,
    canUndo,
    tvConnected,
    hostConnected,
    startGame,
    revealTile,
    revealAllAnswers,
    triggerStrike,
    triggerStealMiss,
    clearStrikes,
    toggleQuestion,
    setQuestionAutoHide,
    awardRound,
    nextRound,
    skipRound,
    restartRound,
    resetScores,
    restartGame,
    jumpToRound,
    goToFinale,
    goToTitle,
    setMultiplier,
    cycleMultiplier,
    setTeamName,
    adjustTeamScore,
    setTeamScore,
    setAudioTarget,
    playSound,
    toggleMute,
    unlockAudio,
    undo,
  };
}
