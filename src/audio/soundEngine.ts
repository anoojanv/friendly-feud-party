import { SOUND_ASSETS, type SoundId } from '../data/sounds';
import type { AudioStatus } from '../types/game';
import { resolveAssetUrl } from '../utils/assets';

type Listener = (status: AudioStatus) => void;

class SoundEngine {
  private musicEl: HTMLAudioElement | null = null;
  private currentMusicId: SoundId | null = null;
  private activeSfx = new Set<HTMLAudioElement>();
  private preloadedUrls = new Map<SoundId, string>();
  private muted = false;
  private unlocked = false;
  private autoplayBlocked = false;
  private pendingMusicId: SoundId | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof window !== 'undefined') {
      this.setupUnlockListeners();
    }
  }

  private setupUnlockListeners(): void {
    const handleGesture = () => {
      if (!this.unlocked) {
        this.unlocked = true;
        this.autoplayBlocked = false;
        this.notify();
        if (this.pendingMusicId && !this.muted) {
          const next = this.pendingMusicId;
          this.pendingMusicId = null;
          this.play(next);
        }
      }
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getStatus(): AudioStatus {
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      currentMusic: this.currentMusicId,
      autoplayBlocked: this.autoplayBlocked,
    };
  }

  private notify(): void {
    const status = this.getStatus();
    this.listeners.forEach((fn) => fn(status));
  }

  private getAssetUrl(id: SoundId): string {
    let url = this.preloadedUrls.get(id);
    if (!url) {
      const asset = SOUND_ASSETS[id];
      url = resolveAssetUrl(asset.path);
      this.preloadedUrls.set(id, url);
    }
    return url;
  }

  public preloadCommon(): void {
    const ids: SoundId[] = ['correctDing', 'wrongBuzzer', 'startGame', 'applause', 'revealAll'];
    for (const id of ids) {
      const el = new Audio();
      el.preload = 'auto';
      el.src = this.getAssetUrl(id);
    }
  }

  public unlockAndPlay(musicId?: SoundId): void {
    this.unlocked = true;
    this.autoplayBlocked = false;
    this.muted = false;
    if (musicId) {
      this.pendingMusicId = null;
      this.play(musicId);
    } else if (this.pendingMusicId) {
      const next = this.pendingMusicId;
      this.pendingMusicId = null;
      this.play(next);
    }
    this.notify();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
      this.activeSfx.forEach((el) => {
        el.muted = true;
      });
    } else {
      this.activeSfx.forEach((el) => {
        el.muted = false;
      });
    }
    this.notify();
  }

  public play(id: SoundId): void {
    const asset = SOUND_ASSETS[id];
    if (!asset) return;

    if (this.muted) {
      if (asset.category === 'music') {
        this.pendingMusicId = null;
      }
      return;
    }

    const url = this.getAssetUrl(id);

    if (asset.category === 'music') {
      // No-op if this exact music track is already playing (prevents restart on dual triggers)
      if (this.currentMusicId === id && this.musicEl && !this.musicEl.paused) {
        return;
      }
      // Stop any existing music cleanly before starting new music track
      this.stopMusicInternal();
      const audio = new Audio(url);
      audio.loop = Boolean(asset.loop);
      audio.volume = Math.max(0, Math.min(1, asset.defaultVolume));
      audio.onended = () => {
        if (this.musicEl === audio) {
          this.musicEl = null;
          this.currentMusicId = null;
          this.notify();
        }
      };

      this.musicEl = audio;
      this.currentMusicId = id;
      this.notify();

      const promise = audio.play();
      if (promise) {
        promise
          .then(() => {
            this.unlocked = true;
            this.autoplayBlocked = false;
            this.notify();
          })
          .catch(() => {
            // Browser autoplay policy blocked ungestured playback
            if (this.musicEl === audio) {
              this.musicEl = null;
              this.currentMusicId = null;
              this.pendingMusicId = id;
              this.autoplayBlocked = true;
              this.notify();
            }
          });
      }
      return;
    }

    // SFX: polyphonic playback so fast clicks never cut off previous SFX
    const sfx = new Audio(url);
    sfx.volume = Math.max(0, Math.min(1, asset.defaultVolume));
    this.activeSfx.add(sfx);

    const cleanup = () => {
      this.activeSfx.delete(sfx);
      sfx.onended = null;
      sfx.onerror = null;
    };
    sfx.onended = cleanup;
    sfx.onerror = cleanup;

    const promise = sfx.play();
    if (promise) {
      promise
        .then(() => {
          if (!this.unlocked) {
            this.unlocked = true;
            this.autoplayBlocked = false;
            this.notify();
          }
        })
        .catch(() => {
          cleanup();
          this.autoplayBlocked = true;
          this.notify();
        });
    }
  }

  private stopMusicInternal(): void {
    if (this.musicEl) {
      try {
        this.musicEl.pause();
        this.musicEl.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
      this.musicEl = null;
    }
    this.currentMusicId = null;
    this.pendingMusicId = null;
  }

  public stopMusic(): void {
    this.stopMusicInternal();
    this.notify();
  }

  public stopAll(): void {
    this.stopMusicInternal();
    this.activeSfx.forEach((el) => {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
    });
    this.activeSfx.clear();
    this.notify();
  }
}

export const soundEngine = new SoundEngine();
