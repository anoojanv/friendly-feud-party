import type { RoundCategory, RoundData } from '../data/rounds';
import type { SoundId } from '../data/sounds';

export type ViewMode = 'all' | 'tv' | 'host';
export type ScreenMode = 'title' | 'round' | 'finale' | 'fast-money';
export type QuestionDisplayMode = 'off' | 'strip' | 'full';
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

export interface FastMoneyEntry {
  answer: string;
  points: number | null;
  answerRevealed: boolean;
  pointsRevealed: boolean;
}

export interface FastMoneyState {
  /** 0-based index into FAST_MONEY_SETS (0..4) */
  setIndex: number;
  /** Currently active contestant (25s each) */
  activePlayer: 1 | 2;
  /** Masks Player 1 answers & points on TV while Player 2 plays */
  hidePlayer1OnTv: boolean;
  player1Name: string;
  player2Name: string;
  /** 5 entries for Player 1 */
  player1: FastMoneyEntry[];
  /** 5 entries for Player 2 */
  player2: FastMoneyEntry[];
  timerActive: boolean;
  timerSecondsLeft: number;
  /** 25 seconds for both Player 1 and Player 2 */
  timerDuration: number;
  /** Increments to trigger the TV "UH-OH!" duplicate red flash overlay */
  duplicateFlashId: number;
  /** True once cumulative revealed points reach >= 200 */
  winCelebrated: boolean;
}

export interface GameState {
  screen: ScreenMode;
  /** 0-based index across built-in 60 + custom rounds */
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
  /** 3-way TV question presentation: hidden, pinned non-blocking top strip, or full barn-door card */
  questionDisplayMode: QuestionDisplayMode;
  /** Derived convenience flag (always synced with questionDisplayMode !== 'off') */
  questionVisible: boolean;
  /** Optional 4-second auto-hide for full Question Card (default false = pinned) */
  questionAutoHide: boolean;
  /** Team awarded this round's pot (null while round is still live) */
  roundAwardedTo: 1 | 2 | null;
  /** Exact points banked when roundAwardedTo was set */
  lastAwardedPoints: number;
  /** TV logo commercial-break overlay (preserves active round underneath) */
  intermission: boolean;
  /** Live countdown clock for steal huddle / turn timer */
  stealTimer: StealTimerState;
  /** Dedicated Fast Money bonus round state */
  fastMoney: FastMoneyState;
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
  /** Live TV music playback telemetry reported via PEER_HEARTBEAT */
  tvMusicPlaying: boolean;
  tvCurrentMusicId: SoundId | null;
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
  setQuestionDisplayMode: (mode: QuestionDisplayMode) => void;
  cycleQuestionDisplay: () => void;
  toggleQuestion: (force?: boolean) => void;
  setQuestionVisible: (visible: boolean) => void;
  setQuestionAutoHide: (enabled: boolean) => void;
  nextRound: () => void;
  prevRound: () => void;
  skipRound: () => void;
  jumpToRound: (index: number) => void;
  jumpToRandomUnplayed: (category?: RoundCategory | 'all') => void;
  jumpToNextUnplayed: () => void;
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
  addCustomRound: (round: CustomRoundInput, jumpNow?: boolean) => void;
  deleteCustomRound: (id: number) => void;
  undo: () => void;

  // Fast Money Actions
  openFastMoney: (setIndex?: number) => void;
  selectFastMoneySet: (setIndex: number) => void;
  resetFastMoney: () => void;
  setFastMoneyPlayer: (player: 1 | 2) => void;
  setFastMoneyPlayerNames: (player1Name: string, player2Name: string) => void;
  setFastMoneyHideP1: (hide: boolean) => void;
  setFastMoneyEntry: (
    player: 1 | 2,
    qIdx: number,
    answer: string,
    points: number | null,
  ) => void;
  clearFastMoneyEntry: (player: 1 | 2, qIdx: number) => void;
  revealNextFastMoneyStep: () => void;
  revealFastMoneyCell: (player: 1 | 2, qIdx: number, field: 'answer' | 'points') => void;
  triggerFastMoneyDuplicate: () => void;
  startFastMoneyTimer: (seconds?: number) => void;
  stopFastMoneyTimer: () => void;
  resetFastMoneyTimer: () => void;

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
      musicPlaying?: boolean;
      currentMusicId?: SoundId | null;
    }
  | {
      type: 'PEER_HEARTBEAT';
      senderId: string;
      viewMode: ViewMode;
      audioUnlocked: boolean;
      musicPlaying?: boolean;
      currentMusicId?: SoundId | null;
      timestamp: number;
    };
