export type SoundId =
  | 'themeFull' // Authentic 99.5s theme song (Title / Intermission / Finale)
  | 'themeBumper' // Authentic 13.5s Family Feud bumper clip
  | 'startGame' // Authentic start push + energetic brass intro
  | 'correctDing' // Authentic crisp survey ding
  | 'topAnswerDing' // #1 Answer! Authentic ding + shimmering TV show bell/brass flourish
  | 'wrongBuzzer' // Authentic strike buzzer (with punchy low-end presence)
  | 'applause' // Authentic studio audience applause
  | 'roundWinFanfare' // Upbeat TV game-show brass victory sting + applause swell
  | 'boardClearFanfare' // Sweeping TV chime cascade + applause when all 8 tiles cleared
  | 'faceOffBuzz' // Classic TV contestant podium buzz-in chime
  | 'stealSting' // Dramatic low-brass tension cue for 3-strike Steal Chance
  | 'timerTick' // Crisp broadcast countdown tick (Steal/Turn clock)
  | 'timerBuzzer' // Time's up horn/buzzer
  | 'skipWhoosh' // Authentic skip whoosh
  | 'resetChimes' // Authentic reset chimes
  | 'uiClick' // Authentic crisp UI click
  | 'revealAll' // Authentic reveal-all explode/sweep
  | 'finaleFanfare' // Grand TV finale victory brass chord + theme launch
  | 'fastMoneyDuplicate' // Classic Fast Money "UH-OH!" double-buzzer
  | 'fastMoneyZero' // Short flat survey "zero points" low dud buzz
  | 'fastMoneyWin' // Triumphant 200-point Fast Money Grand Champion fanfare + applause
  | 'tileFlip'; // Subtle crisp 70ms mechanical board flip-clack

export interface SoundAsset {
  id: SoundId;
  path?: string; // relative path with NO leading slash for MP3-backed cues, omitted for pure Web Audio synth cues
  loop?: boolean;
  category: 'music' | 'sfx';
  defaultVolume: number;
  label: string;
}

export const SOUND_ASSETS: Record<SoundId, SoundAsset> = {
  themeFull: {
    id: 'themeFull',
    path: 'assets/audio/theme-full.mp3',
    loop: true,
    category: 'music',
    defaultVolume: 0.52,
    label: 'Game Show Theme (Full)',
  },
  themeBumper: {
    id: 'themeBumper',
    path: 'assets/audio/theme-bumper.mp3',
    loop: false,
    category: 'music',
    defaultVolume: 0.85,
    label: 'Theme Bumper',
  },
  startGame: {
    id: 'startGame',
    path: 'assets/audio/start-game.mp3',
    category: 'sfx',
    defaultVolume: 0.88,
    label: 'Start Game',
  },
  correctDing: {
    id: 'correctDing',
    path: 'assets/audio/correct-ding.mp3',
    category: 'sfx',
    defaultVolume: 0.85,
    label: 'Correct Answer Ding',
  },
  topAnswerDing: {
    id: 'topAnswerDing',
    category: 'sfx',
    defaultVolume: 0.92,
    label: '#1 Top Answer Ding',
  },
  wrongBuzzer: {
    id: 'wrongBuzzer',
    path: 'assets/audio/wrong-buzzer.mp3',
    category: 'sfx',
    defaultVolume: 0.9,
    label: 'Strike Buzzer',
  },
  applause: {
    id: 'applause',
    path: 'assets/audio/applause.mp3',
    category: 'sfx',
    defaultVolume: 0.78,
    label: 'Studio Applause',
  },
  roundWinFanfare: {
    id: 'roundWinFanfare',
    category: 'sfx',
    defaultVolume: 0.9,
    label: 'Round Win Fanfare',
  },
  boardClearFanfare: {
    id: 'boardClearFanfare',
    category: 'sfx',
    defaultVolume: 0.9,
    label: 'Board Clear Fanfare',
  },
  faceOffBuzz: {
    id: 'faceOffBuzz',
    category: 'sfx',
    defaultVolume: 0.85,
    label: 'Face-Off Buzz-In',
  },
  stealSting: {
    id: 'stealSting',
    category: 'sfx',
    defaultVolume: 0.88,
    label: 'Steal Chance Sting',
  },
  timerTick: {
    id: 'timerTick',
    category: 'sfx',
    defaultVolume: 0.72,
    label: 'Countdown Tick',
  },
  timerBuzzer: {
    id: 'timerBuzzer',
    category: 'sfx',
    defaultVolume: 0.9,
    label: 'Time Up Buzzer',
  },
  skipWhoosh: {
    id: 'skipWhoosh',
    path: 'assets/audio/skip-whoosh.mp3',
    category: 'sfx',
    defaultVolume: 0.82,
    label: 'Skip Question Whoosh',
  },
  resetChimes: {
    id: 'resetChimes',
    path: 'assets/audio/reset-chimes.mp3',
    category: 'sfx',
    defaultVolume: 0.78,
    label: 'Reset Score Chimes',
  },
  uiClick: {
    id: 'uiClick',
    path: 'assets/audio/ui-click.mp3',
    category: 'sfx',
    defaultVolume: 0.65,
    label: 'UI Click',
  },
  revealAll: {
    id: 'revealAll',
    path: 'assets/audio/reveal-all.mp3',
    category: 'sfx',
    defaultVolume: 0.84,
    label: 'Reveal All Answers',
  },
  finaleFanfare: {
    id: 'finaleFanfare',
    category: 'sfx',
    defaultVolume: 0.92,
    label: 'Grand Finale Fanfare',
  },
  fastMoneyDuplicate: {
    id: 'fastMoneyDuplicate',
    category: 'sfx',
    defaultVolume: 0.9,
    label: 'Fast Money Duplicate ("Uh-Oh!")',
  },
  fastMoneyZero: {
    id: 'fastMoneyZero',
    category: 'sfx',
    defaultVolume: 0.86,
    label: 'Fast Money Zero Points',
  },
  fastMoneyWin: {
    id: 'fastMoneyWin',
    category: 'sfx',
    defaultVolume: 0.94,
    label: 'Fast Money 200-Pt Win Fanfare',
  },
  tileFlip: {
    id: 'tileFlip',
    category: 'sfx',
    defaultVolume: 0.62,
    label: 'Board Tile Flip Clack',
  },
};
