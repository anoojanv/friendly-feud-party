export type SoundId =
  | 'themeFull'
  | 'themeBumper'
  | 'startGame'
  | 'correctDing'
  | 'wrongBuzzer'
  | 'applause'
  | 'skipWhoosh'
  | 'resetChimes'
  | 'uiClick'
  | 'revealAll';

export interface SoundAsset {
  id: SoundId;
  path: string; // relative path with NO leading slash, e.g. 'assets/audio/correct-ding.mp3'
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
    defaultVolume: 0.45,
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
    defaultVolume: 0.85,
    label: 'Start Game',
  },
  correctDing: {
    id: 'correctDing',
    path: 'assets/audio/correct-ding.mp3',
    category: 'sfx',
    defaultVolume: 0.8,
    label: 'Correct Answer Ding',
  },
  wrongBuzzer: {
    id: 'wrongBuzzer',
    path: 'assets/audio/wrong-buzzer.mp3',
    category: 'sfx',
    defaultVolume: 0.85,
    label: 'Strike Buzzer',
  },
  applause: {
    id: 'applause',
    path: 'assets/audio/applause.mp3',
    category: 'sfx',
    defaultVolume: 0.75,
    label: 'Audience Applause',
  },
  skipWhoosh: {
    id: 'skipWhoosh',
    path: 'assets/audio/skip-whoosh.mp3',
    category: 'sfx',
    defaultVolume: 0.8,
    label: 'Skip Question Whoosh',
  },
  resetChimes: {
    id: 'resetChimes',
    path: 'assets/audio/reset-chimes.mp3',
    category: 'sfx',
    defaultVolume: 0.75,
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
    defaultVolume: 0.8,
    label: 'Reveal All Answers',
  },
};
