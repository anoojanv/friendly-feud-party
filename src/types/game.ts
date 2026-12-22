import type { RoundData } from '../data/rounds';
import type { SoundId } from '../data/sounds';

export type ViewMode = 'all' | 'tv' | 'host';
export type ScreenMode = 'title' | 'round' | 'finale';
export type AudioTarget = 'tv' | 'host';
export type ActiveTeam = 1 | 2 | null;
export type Multiplier = 1 | 2 | 3;

export type BroadcastBannerKind =
  | 'faceoff'
  | 'steal'
  | 'award'
  | 'multiplier'
  | 'cleared'
  | 'custom';

export interface BroadcastBannerEvent {
  id: number;
  kind: BroadcastBannerKind;
  title: string;
  subtitle?: string;
  team?: 1 | 2;
  timestamp: number;
}

export interface StrikeOverlayState {
  id: number;
  count: 1 | 2 | 3;
  isStealMiss: boolean;
  timestamp: number;
}

export interface StealTimerState {
  active: boolean;
  secondsLeft: number;
  duration: number;
}

export interface GameState {
  screen: ScreenMode;
  /** 0-based index across built-in 40 + custom rounds */
  roundIndex: number;
  /** Host-authored custom party rounds persisted in localStorage */
  customRounds: RoundData[];
  /** Round IDs that have been awarded/played */
  playedRounds: number[];
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  /** Which team currently controls the board (null during Face-Off) */
  activeTeam: ActiveTeam;
  /** 0..7 indices of tiles currently flipped open on the board */
  revealedIndices: number[];
  /** 0..7 indices of revealed tiles that contributed points to roundPot */
  scoredIndices: number[];
  roundPot: number;
  multiplier: Multiplier;
  /** Persistent strike count 0..3 */
  strikes: number;
  /** Transient full-screen TV broadcast strike X overlay */
  strikeOverlay: StrikeOverlayState | null;
  /** Transient non-blocking TV broadcast banner ribbon */
  banner: BroadcastBannerEvent | null;
  /** Whether the Question Banner is displayed over the board */
  questionVisible: boolean;
  /** Optional 4-second auto-hide for Question Banner (default false = pinned) */
  questionAutoHide: boolean;
  /** Team awarded this round's pot (null while round is still live) */
  roundAwardedTo: 1 | 2 | null;
  /** Exact points banked when roundAwardedTo was set */
  lastAwardedPoints: number;
  /** TV logo commercial-break overlay (preserves active round underneath) */
  intermission: boolean;
  /** Live countdown clock for steal huddle / turn timer */
  stealTimer: StealTimerState;
  /** Which window emits sound in dual-screen mode so audio never echoes */
  audioTarget: AudioTarget;
  /** Music bus volume 0..1 (default 0.7) */
  musicVolume: number;
  /** SFX bus volume 0..1 (default 1.0) */
  sfxVolume: number;
  /** Global synced mute state */
  isMuted: boolean;
  /** Incremented on round entry/restart for entrance choreography */
  roundVisitKey: number;
  /** Monotonic timestamp for multi-tab conflict resolution */
  lastUpdated: number;
}

export type CustomRoundInput = Omit<RoundData, 'id' | 'slideNumber' | 'totalPoints'>;

export interface GameController {
  state: GameState;
  allRounds: RoundData[];
  currentRound: RoundData;
  viewMode: ViewMode;
  tvConnected: boolean;
  hostConnected: boolean;
  /** Live telemetry reported by the TV tab over BroadcastChannel */
  tvAudioUnlocked: boolean;
  /** Whether this window's Web Audio context is unlocked */
  localAudioUnlocked: boolean;
  /** True in ?view=tv OR automatically on / as soon as a Host Console connects */
  isPureTvDisplay: boolean;
  canUndo: boolean;
  undoCount: number;
  isMuted: boolean;
  isMusicPlaying: boolean;
  currentMusicId: SoundId | null;
  /** True when scores, played rounds, or reveals exist so Title can offer Resume */
  hasActiveProgress: boolean;

  // Game & Navigation Actions
  startGame: () => void;
  resumeGame: () => void;
  revealTile: (index: number) => void;
  unrevealTile: (index: number) => void;
  revealAllAnswers: () => void;
  addStrike: () => void;
  triggerStealMiss: () => void;
  clearStrikes: () => void;
  awardRound: (team: 1 | 2) => void;
  setActiveTeam: (team: ActiveTeam) => void;
  toggleQuestion: (force?: boolean) => void;
  setQuestionVisible: (visible: boolean) => void;
  setQuestionAutoHide: (enabled: boolean) => void;
  nextRound: () => void;
  prevRound: () => void;
  skipRound: () => void;
  jumpToRound: (index: number) => void;
  jumpToRandomUnplayed: () => void;
  restartRound: () => void;
  resetScoresOnly: () => void;
  resetToHome: () => void;
  goToTitle: () => void;
  goToFinale: () => void;
  toggleIntermission: (force?: boolean) => void;
  setMultiplier: (m: Multiplier) => void;
  setTeamNames: (t1: string, t2: string) => void;
  setTeamName: (team: 1 | 2, name: string) => void;
  adjustTeamScore: (team: 1 | 2, delta: number) => void;
  startStealTimer: (seconds: number) => void;
  stopStealTimer: () => void;
  triggerFaceOffBuzz: (team: 1 | 2) => void;
  addCustomRound: (round: CustomRoundInput) => void;
  deleteCustomRound: (id: number) => void;
  undo: () => void;

  // Audio Actions
  playSound: (id: SoundId) => void;
  stopMusic: (fadeMs?: number) => void;
  setAudioTarget: (target: AudioTarget) => void;
  setMusicVolume: (vol: number) => void;
  setSfxVolume: (vol: number) => void;
  toggleMute: () => void;
  unlockLocalAudio: (autoPlayId?: SoundId) => void;
}

export type SyncSoundCommand = SoundId | 'STOP_MUSIC' | 'STOP_ALL';

export type SyncMessage =
  | {
      type: 'STATE_UPDATE';
      senderId: string;
      state: GameState;
    }
  | {
      type: 'SOUND_EVENT';
      senderId: string;
      command: SyncSoundCommand;
      target: AudioTarget;
      eventId: number;
      fadeMs?: number;
    }
  | {
      type: 'REQUEST_STATE';
      senderId: string;
      viewMode: ViewMode;
      audioUnlocked: boolean;
    }
  | {
      type: 'PEER_HEARTBEAT';
      senderId: string;
      viewMode: ViewMode;
      audioUnlocked: boolean;
      timestamp: number;
    };
