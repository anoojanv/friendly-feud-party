import type { SoundId } from '../data/sounds';

export type ViewMode = 'all' | 'tv' | 'host';
export type ScreenType = 'title' | 'round' | 'finale';
export type AudioTarget = 'tv' | 'host';
export type Multiplier = 1 | 2 | 3;

export interface StrikeFlash {
  id: number;
  count: 1 | 2 | 3;
  isStealMiss: boolean;
  timestamp: number;
}

export interface GameState {
  screen: ScreenType;
  roundIndex: number; // 0..39
  team1Name: string;
  team2Name: string;
  team1Score: number;
  team2Score: number;
  roundPot: number;
  multiplier: Multiplier;
  /** Ranks (1..8) revealed with scoring */
  revealedRanks: number[];
  /** Ranks (1..8) revealed via "Reveal All Answers" without adding points */
  unscoredRevealedRanks: number[];
  /** Persistent strike count 0..3 */
  strikes: number;
  /** Transient full-screen TV broadcast X overlay trigger */
  strikeFlash: StrikeFlash | null;
  /** Whether the Question Banner is currently displayed over the board */
  questionVisible: boolean;
  /** Optional legacy 4-second auto-hide for Question Banner (default false = pinned) */
  questionAutoHide: boolean;
  /** Team awarded the round pot (null while round is active) */
  roundAwardedTo: 1 | 2 | null;
  /** Exact points awarded when round ended (for display & undo clarity) */
  awardedAmount: number;
  /** Which screen plays audio in dual-screen mode so sound never echoes */
  audioTarget: AudioTarget;
  /** Global mute state synced across displays */
  musicMuted: boolean;
  /** Incremented whenever entering/restarting a round for clean entrance choreography */
  roundVisitKey: number;
  /** Monotonic timestamp for conflict resolution */
  lastUpdated: number;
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
    }
  | {
      type: 'REQUEST_STATE';
      senderId: string;
      viewMode: ViewMode;
    }
  | {
      type: 'PEER_HEARTBEAT';
      senderId: string;
      viewMode: ViewMode;
      timestamp: number;
    };

export interface AudioStatus {
  unlocked: boolean;
  muted: boolean;
  currentMusic: SoundId | null;
  autoplayBlocked: boolean;
}
