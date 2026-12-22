import { SOUND_ASSETS, type SoundAsset, type SoundId } from '../data/sounds';
import { resolveAssetUrl } from './assets';

type UnlockListener = (unlocked: boolean) => void;
type StateListener = () => void;

interface ActiveWebMusic {
  kind: 'web';
  id: SoundId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  baseVolume: number;
}

interface ActiveHtmlMusic {
  kind: 'html';
  id: SoundId;
  audio: HTMLAudioElement;
  baseVolume: number;
  fadeFactor: number;
  fadeRaf: number | null;
}

type ActiveMusic = ActiveWebMusic | ActiveHtmlMusic;

interface DuckProfile {
  level: number;
  holdMs: number;
}

const DUCK_PROFILES: Partial<Record<SoundId, DuckProfile>> = {
  correctDing: { level: 0.32, holdMs: 850 },
  topAnswerDing: { level: 0.3, holdMs: 1350 },
  wrongBuzzer: { level: 0.28, holdMs: 1150 },
  roundWinFanfare: { level: 0.25, holdMs: 3000 },
  boardClearFanfare: { level: 0.25, holdMs: 3000 },
  stealSting: { level: 0.26, holdMs: 1550 },
  applause: { level: 0.34, holdMs: 2600 },
  timerBuzzer: { level: 0.3, holdMs: 1150 },
  finaleFanfare: { level: 0.22, holdMs: 1900 },
  fastMoneyDuplicate: { level: 0.28, holdMs: 650 },
  fastMoneyZero: { level: 0.34, holdMs: 550 },
  fastMoneyWin: { level: 0.22, holdMs: 3400 },
};

const MUSIC_FADE_IN_MS = 250;
const DEFAULT_MUSIC_FADE_OUT_MS = 450;

// Priority order for preloading: fast SFX first for instant <5ms response, then music beds.
const PRELOAD_PRIORITY: SoundId[] = [
  'correctDing',
  'wrongBuzzer',
  'uiClick',
  'startGame',
  'applause',
  'revealAll',
  'skipWhoosh',
  'resetChimes',
  'themeBumper',
  'themeFull',
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * TV-broadcast-grade Web Audio API Studio Sound Engine for Friendly Feud.
 *
 * Signal chain:
 *   Music tracks -> per-track fade Gain -> musicDuckGain -> musicGain \
 *                                                                      -> DynamicsCompressorNode -> masterGain -> destination
 *   SFX buffers & Web Audio synth (+ studio room reverb send) -> sfxGain /
 */
class StudioSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;

  private decodedBuffers = new Map<SoundId, AudioBuffer>();
  private decodePromises = new Map<SoundId, Promise<AudioBuffer | null>>();
  private failedDecodes = new Set<SoundId>();
  private resolvedUrls = new Map<SoundId, string>();
  private noiseBuffer: AudioBuffer | null = null;

  private activeMusic: ActiveMusic | null = null;
  private pendingMusicId: SoundId | null = null;
  private activeSources = new Map<AudioScheduledSourceNode, (() => void) | undefined>();
  private activeHtmlSfx = new Set<HTMLAudioElement>();
  private scheduledTimers = new Set<number>();
  private finaleHandoffTimer: number | null = null;

  private duckLevel = 1.0;
  private duckReleaseAt = 0;
  private duckRestoreTimer: number | null = null;

  private muted = false;
  private musicVolume = 0.7;
  private sfxVolume = 1.0;
  private unlocked = false;

  private unlockListeners = new Set<UnlockListener>();
  private stateListeners = new Set<StateListener>();
  private preloadStarted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.attachGestureUnlockers();
    }
  }

  // ---------------------------------------------------------------------------
  // Context & Broadcast Bus Graph
  // ---------------------------------------------------------------------------

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      return this.ctx;
    }

    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      return null;
    }

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Broadcast loudness leveling compressor (keeps TV speakers punchy & clip-free)
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4.5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : 1;

      const musicGain = ctx.createGain();
      musicGain.gain.value = this.musicVolume;

      const musicDuckGain = ctx.createGain();
      musicDuckGain.gain.value = this.duckLevel;

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.sfxVolume;

      // Wire primary broadcast buses
      musicDuckGain.connect(musicGain);
      musicGain.connect(compressor);
      sfxGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Subtle warm TV-soundstage studio room reverb for synthesized brass/bells/harp
      const reverbInput = ctx.createGain();
      reverbInput.gain.value = 1.0;
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = this.createStudioImpulseResponse(ctx, 0.58, 2.8);

        const reverbHp = ctx.createBiquadFilter();
        reverbHp.type = 'highpass';
        reverbHp.frequency.value = 260;

        const reverbLp = ctx.createBiquadFilter();
        reverbLp.type = 'lowpass';
        reverbLp.frequency.value = 5400;

        const reverbReturn = ctx.createGain();
        reverbReturn.gain.value = 0.2;

        reverbInput.connect(convolver);
        convolver.connect(reverbHp);
        reverbHp.connect(reverbLp);
        reverbLp.connect(reverbReturn);
        reverbReturn.connect(sfxGain);
      } catch {
        // Convolver optional fallback: dry studio mix still sounds clean
      }

      this.masterGain = masterGain;
      this.musicGain = musicGain;
      this.musicDuckGain = musicDuckGain;
      this.sfxGain = sfxGain;
      this.reverbInput = reverbInput;

      // Live unlock telemetry synced directly to AudioContext state transitions
      ctx.onstatechange = () => {
        const running = ctx.state === 'running';
        this.updateUnlockedState(running);
        if (running) {
          this.flushPendingMusic();
        }
      };

      if (ctx.state === 'running') {
        this.updateUnlockedState(true);
      }

      return ctx;
    } catch {
      return null;
    }
  }

  /**
   * Generates a short, warm, decorrelated stereo impulse response simulating
   * a broadcast TV soundstage without needing any external IR files.
   */
  private createStudioImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decayCurve: number,
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        // Brief 12ms pre-delay feel via fast onset envelope
        const onset = i < sampleRate * 0.012 ? i / (sampleRate * 0.012) : 1;
        const env = onset * Math.pow(1 - t, decayCurve);
        const white = Math.random() * 2 - 1;
        // One-pole darkening for warm studio wood/drape reflections
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private createPanner(ctx: AudioContext, pan: number, dest: AudioNode): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(dest);
      return panner;
    }
    const pass = ctx.createGain();
    pass.connect(dest);
    return pass;
  }

  private attachGestureUnlockers(): void {
    const handleUserGesture = () => {
      if (!this.unlocked) {
        void this.unlock();
      }
    };
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });
    window.addEventListener('touchstart', handleUserGesture, { passive: true });
  }

  private updateUnlockedState(next: boolean): void {
    if (this.unlocked === next) return;
    this.unlocked = next;
    this.unlockListeners.forEach((cb) => {
      try {
        cb(next);
      } catch {
        // Keep engine resilient to listener errors
      }
    });
    this.notify();
  }

  private notify(): void {
    this.stateListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // Keep engine resilient to listener errors
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Asset URL Resolution & Zero-Latency Preloading / Decoding
  // ---------------------------------------------------------------------------

  private getAssetUrl(id: SoundId): string | null {
    const asset = SOUND_ASSETS[id];
    if (!asset?.path) return null;
    let cached = this.resolvedUrls.get(id);
    if (!cached) {
      cached = resolveAssetUrl(asset.path);
      this.resolvedUrls.set(id, cached);
    }
    return cached;
  }

  private decodeAsset(id: SoundId): Promise<AudioBuffer | null> {
    const existing = this.decodedBuffers.get(id);
    if (existing) return Promise.resolve(existing);

    if (this.failedDecodes.has(id)) return Promise.resolve(null);

    const inflight = this.decodePromises.get(id);
    if (inflight) return inflight;

    const url = this.getAssetUrl(id);
    if (!url) return Promise.resolve(null);

    const ctx = this.ensureContext();
    if (!ctx) {
      this.failedDecodes.add(id);
      return Promise.resolve(null);
    }

    const promise = (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        this.decodedBuffers.set(id, audioBuffer);
        return audioBuffer;
      } catch {
        this.failedDecodes.add(id);
        return null;
      } finally {
        this.decodePromises.delete(id);
      }
    })();

    this.decodePromises.set(id, promise);
    return promise;
  }

  public async preloadAll(): Promise<void> {
    this.preloadStarted = true;
    const allIds = new Set<SoundId>(PRELOAD_PRIORITY);
    (Object.keys(SOUND_ASSETS) as SoundId[]).forEach((id) => {
      if (SOUND_ASSETS[id].path) {
        allIds.add(id);
      }
    });

    const ordered = Array.from(allIds).filter((id) => Boolean(SOUND_ASSETS[id].path));
    const sfxIds = ordered.filter((id) => SOUND_ASSETS[id].category === 'sfx');
    const musicIds = ordered.filter((id) => SOUND_ASSETS[id].category === 'music');

    // Decode all instant-response SFX in parallel first
    await Promise.all(sfxIds.map((id) => this.decodeAsset(id)));
    // Then decode music beds without delaying initial SFX availability
    await Promise.all(musicIds.map((id) => this.decodeAsset(id)));
  }

  // ---------------------------------------------------------------------------
  // Unlock Telemetry & Public Subscriptions
  // ---------------------------------------------------------------------------

  public async unlock(autoPlayId?: SoundId): Promise<boolean> {
    const ctx = this.ensureContext();
    let isRunning = false;

    if (ctx) {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // Autoplay policy may reject resume without a direct user gesture
        }
      }
      isRunning = ctx.state === 'running';
      this.updateUnlockedState(isRunning);
    } else {
      // No Web Audio API available; allow HTMLAudioElement fallback
      isRunning = true;
      this.updateUnlockedState(true);
    }

    if (!this.preloadStarted) {
      void this.preloadAll();
    }

    if (isRunning && !this.muted) {
      if (autoPlayId) {
        this.pendingMusicId = null;
        this.play(autoPlayId);
      } else if (this.pendingMusicId) {
        const queued = this.pendingMusicId;
        this.pendingMusicId = null;
        this.play(queued);
      }
    }

    return isRunning;
  }

  public isUnlocked(): boolean {
    if (this.ctx) {
      const running = this.ctx.state === 'running';
      if (running !== this.unlocked) {
        this.unlocked = running;
      }
    }
    return this.unlocked;
  }

  public onUnlockChange(cb: UnlockListener): () => void {
    this.unlockListeners.add(cb);
    return () => {
      this.unlockListeners.delete(cb);
    };
  }

  public subscribe(cb: StateListener): () => void {
    this.stateListeners.add(cb);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  // ---------------------------------------------------------------------------
  // Volume, Mute & State Getters
  // ---------------------------------------------------------------------------

  public isMusicPlaying(): boolean {
    if (!this.activeMusic) return false;
    if (this.activeMusic.kind === 'html') {
      return !this.activeMusic.audio.paused;
    }
    return true;
  }

  public getCurrentMusicId(): SoundId | null {
    return this.isMusicPlaying() && this.activeMusic ? this.activeMusic.id : null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.015);
    }

    if (muted) {
      this.cancelFinaleHandoff();
      this.pendingMusicId = null;
      this.stopMusic(120);
      this.activeHtmlSfx.forEach((el) => {
        el.muted = true;
      });
    } else {
      this.activeHtmlSfx.forEach((el) => {
        el.muted = false;
      });
      this.syncHtmlMusicVolume();
    }

    this.notify();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicVolume(vol: number): void {
    const clamped = clamp01(vol);
    if (Math.abs(this.musicVolume - clamped) < 0.0005) return;
    this.musicVolume = clamped;

    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.setTargetAtTime(clamped, now, 0.025);
    }
    this.syncHtmlMusicVolume();
    this.notify();
  }

  public setSfxVolume(vol: number): void {
    const clamped = clamp01(vol);
    if (Math.abs(this.sfxVolume - clamped) < 0.0005) return;
    this.sfxVolume = clamped;

    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, now);
      this.sfxGain.gain.setTargetAtTime(clamped, now, 0.02);
    }
    this.notify();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  // ---------------------------------------------------------------------------
  // Auto-Ducking Engine
  // ---------------------------------------------------------------------------

  private triggerAutoDuck(id: SoundId): void {
    const profile = DUCK_PROFILES[id];
    if (!profile || !this.isMusicPlaying()) return;

    const nowMs = Date.now();
    this.duckReleaseAt = Math.max(this.duckReleaseAt, nowMs + profile.holdMs);
    this.duckLevel = Math.min(this.duckLevel, profile.level);

    if (this.ctx && this.musicDuckGain) {
      const now = this.ctx.currentTime;
      this.musicDuckGain.gain.cancelScheduledValues(now);
      this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
      this.musicDuckGain.gain.setTargetAtTime(this.duckLevel, now, 0.028);
    }
    this.syncHtmlMusicVolume();

    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
    }
    const remaining = Math.max(50, this.duckReleaseAt - nowMs);
    this.duckRestoreTimer = window.setTimeout(() => {
      this.duckRestoreTimer = null;
      this.restoreMusicDuck();
    }, remaining);
  }

  private restoreMusicDuck(): void {
    this.duckLevel = 1.0;
    this.duckReleaseAt = 0;

    if (this.ctx && this.musicDuckGain) {
      const now = this.ctx.currentTime;
      this.musicDuckGain.gain.cancelScheduledValues(now);
      this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
      this.musicDuckGain.gain.setTargetAtTime(1.0, now, 0.14);
    }
    this.syncHtmlMusicVolume();
  }

  // ---------------------------------------------------------------------------
  // Music Playback, Crossfade & Smooth Fade-Out
  // ---------------------------------------------------------------------------

  private syncHtmlMusicVolume(): void {
    if (!this.activeMusic || this.activeMusic.kind !== 'html') return;
    const { audio, baseVolume, fadeFactor } = this.activeMusic;
    audio.muted = this.muted;
    audio.volume = clamp01(baseVolume * this.musicVolume * this.duckLevel * fadeFactor);
  }

  private flushPendingMusic(): void {
    if (this.pendingMusicId && !this.muted) {
      const queued = this.pendingMusicId;
      this.pendingMusicId = null;
      this.play(queued);
    }
  }

  private playMusic(asset: SoundAsset): void {
    // Strict no-op if this exact music track is already actively playing (never restarts mid-song!)
    if (this.activeMusic && this.activeMusic.id === asset.id && this.isMusicPlaying()) {
      return;
    }

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      // Queue and attempt resume; if browser blocks ungestured playback, gesture unlocker starts it seamlessly
      this.pendingMusicId = asset.id;
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            this.updateUnlockedState(true);
            this.flushPendingMusic();
          }
        })
        .catch(() => {
          // Remains cleanly queued in pendingMusicId until user interacts
        });
      return;
    }

    // Crossfade smoothly if another music track is active
    if (this.activeMusic) {
      this.fadeOutAndDetachMusic(this.activeMusic, MUSIC_FADE_IN_MS);
      this.activeMusic = null;
    }

    const decoded = this.decodedBuffers.get(asset.id);
    if (ctx && this.musicDuckGain && decoded) {
      this.startWebMusic(ctx, asset, decoded);
      return;
    }

    // Start decoding in background for future Web Audio playback, while streaming immediately via HTMLAudio fallback
    if (asset.path && !this.failedDecodes.has(asset.id)) {
      void this.decodeAsset(asset.id);
    }
    this.startHtmlMusicFallback(asset);
  }

  private startWebMusic(ctx: AudioContext, asset: SoundAsset, buffer: AudioBuffer): void {
    if (!this.musicDuckGain) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = Boolean(asset.loop);

    const trackGain = ctx.createGain();
    const now = ctx.currentTime;
    const targetVol = clamp01(asset.defaultVolume);
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + MUSIC_FADE_IN_MS / 1000);

    source.connect(trackGain);
    trackGain.connect(this.musicDuckGain);

    const track: ActiveWebMusic = {
      kind: 'web',
      id: asset.id,
      source,
      gain: trackGain,
      baseVolume: targetVol,
    };

    source.onended = () => {
      try {
        source.disconnect();
        trackGain.disconnect();
      } catch {
        // Ignore already-disconnected node errors
      }
      if (this.activeMusic === track) {
        this.activeMusic = null;
        this.notify();
      }
    };

    this.activeMusic = track;
    source.start(now);
    this.notify();
  }

  private startHtmlMusicFallback(asset: SoundAsset): void {
    const url = this.getAssetUrl(asset.id);
    if (!url) return;

    const audio = new Audio(url);
    audio.loop = Boolean(asset.loop);
    audio.preload = 'auto';
    audio.volume = 0;

    const track: ActiveHtmlMusic = {
      kind: 'html',
      id: asset.id,
      audio,
      baseVolume: clamp01(asset.defaultVolume),
      fadeFactor: 0,
      fadeRaf: null,
    };

    audio.onended = () => {
      if (track.fadeRaf !== null) {
        cancelAnimationFrame(track.fadeRaf);
        track.fadeRaf = null;
      }
      if (this.activeMusic === track) {
        this.activeMusic = null;
        this.notify();
      }
    };

    this.activeMusic = track;
    this.notify();

    const playPromise = audio.play();
    if (playPromise) {
      playPromise
        .then(() => {
          this.updateUnlockedState(true);
          if (this.activeMusic !== track) return;
          this.animateHtmlFade(track, 0, 1, MUSIC_FADE_IN_MS);
        })
        .catch(() => {
          if (this.activeMusic === track) {
            this.activeMusic = null;
            this.pendingMusicId = asset.id;
            this.notify();
          }
        });
    } else {
      this.animateHtmlFade(track, 0, 1, MUSIC_FADE_IN_MS);
    }
  }

  private animateHtmlFade(
    track: ActiveHtmlMusic,
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void,
  ): void {
    if (track.fadeRaf !== null) {
      cancelAnimationFrame(track.fadeRaf);
      track.fadeRaf = null;
    }

    if (durationMs <= 0) {
      track.fadeFactor = to;
      track.audio.volume = clamp01(track.baseVolume * this.musicVolume * this.duckLevel * to);
      onDone?.();
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      track.fadeFactor = from + (to - from) * progress;
      track.audio.volume = clamp01(
        track.baseVolume * this.musicVolume * this.duckLevel * track.fadeFactor,
      );
      if (progress < 1) {
        track.fadeRaf = requestAnimationFrame(step);
      } else {
        track.fadeRaf = null;
        onDone?.();
      }
    };
    track.fadeRaf = requestAnimationFrame(step);
  }

  private fadeOutAndDetachMusic(track: ActiveMusic, fadeMs: number): void {
    const safeFadeMs = Math.max(0, fadeMs);

    if (track.kind === 'web') {
      const ctx = this.ctx;
      if (!ctx || safeFadeMs <= 0) {
        try {
          track.source.onended = null;
          track.source.stop();
          track.source.disconnect();
          track.gain.disconnect();
        } catch {
          // Ignore already-stopped source errors
        }
        return;
      }

      const now = ctx.currentTime;
      const end = now + safeFadeMs / 1000;
      try {
        track.gain.gain.cancelScheduledValues(now);
        track.gain.gain.setValueAtTime(Math.max(0.0001, track.gain.gain.value), now);
        track.gain.gain.linearRampToValueAtTime(0.0001, end);
        track.source.onended = () => {
          try {
            track.source.disconnect();
            track.gain.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };
        track.source.stop(end + 0.02);
      } catch {
        // Ignore already-stopped source errors
      }
      return;
    }

    // HTMLAudioElement smooth fade-out
    const startFactor = track.fadeFactor;
    this.animateHtmlFade(track, startFactor, 0, safeFadeMs, () => {
      try {
        track.audio.onended = null;
        track.audio.pause();
        track.audio.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
    });
  }

  public stopMusic(fadeMs = DEFAULT_MUSIC_FADE_OUT_MS): void {
    this.cancelFinaleHandoff();
    this.pendingMusicId = null;

    if (!this.activeMusic) {
      return;
    }

    const old = this.activeMusic;
    this.activeMusic = null;
    this.fadeOutAndDetachMusic(old, fadeMs);
    this.notify();
  }

  public stopAll(): void {
    this.cancelFinaleHandoff();
    this.pendingMusicId = null;

    // Clear all delayed layered cues
    this.scheduledTimers.forEach((timerId) => window.clearTimeout(timerId));
    this.scheduledTimers.clear();

    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    this.restoreMusicDuck();

    // Stop active music quickly with a tiny 35ms de-click fade
    if (this.activeMusic) {
      const old = this.activeMusic;
      this.activeMusic = null;
      this.fadeOutAndDetachMusic(old, 35);
    }

    // Stop all active Web Audio SFX & synth sources
    this.activeSources.forEach((cleanup, src) => {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-ended nodes
      }
      try {
        cleanup?.();
      } catch {
        // Ignore cleanup errors
      }
    });
    this.activeSources.clear();

    // Stop any fallback HTMLAudio SFX
    this.activeHtmlSfx.forEach((el) => {
      try {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
    });
    this.activeHtmlSfx.clear();

    this.notify();
  }

  // ---------------------------------------------------------------------------
  // Core Playback Entry Point
  // ---------------------------------------------------------------------------

  public play(id: SoundId): void {
    const asset = SOUND_ASSETS[id];
    if (!asset) return;

    if (this.muted) {
      if (asset.category === 'music') {
        this.pendingMusicId = null;
      }
      return;
    }

    if (asset.category === 'music') {
      this.playMusic(asset);
      return;
    }

    // SFX path: NEVER schedule buffered or synthesized SFX onto a suspended AudioContext.
    // Scheduling onto a suspended context pins every node to frozen currentTime === 0,
    // causing every missed ding/buzzer to detonate simultaneously on the first user click.
    const ctx = this.ensureContext();
    if (ctx) {
      if (ctx.state !== 'running' || !this.isUnlocked()) {
        if (ctx.state === 'suspended') {
          void ctx
            .resume()
            .then(() => {
              if (ctx.state === 'running') {
                this.updateUnlockedState(true);
                this.flushPendingMusic();
              }
            })
            .catch(() => {
              // Will unlock cleanly on next user gesture
            });
        }
        return;
      }
      if (!this.unlocked) {
        this.updateUnlockedState(true);
      }
    } else if (!this.isUnlocked()) {
      return;
    }

    // Auto-duck background music for prominent SFX
    this.triggerAutoDuck(id);

    // Dispatch specialized broadcast cues (hybrid MP3 + synth or pure Web Audio synth)
    switch (id) {
      case 'startGame':
        this.playBufferOrFallback('startGame', asset.defaultVolume);
        if (ctx && this.sfxGain) {
          this.synthStartGameAccent(ctx, asset.defaultVolume);
        }
        return;

      case 'wrongBuzzer':
        this.playBufferOrFallback('wrongBuzzer', asset.defaultVolume);
        if (ctx && this.sfxGain) {
          this.synthBuzzerLowPunch(ctx, asset.defaultVolume);
        }
        return;

      case 'topAnswerDing':
        this.playBufferOrFallback('correctDing', asset.defaultVolume);
        if (ctx && this.sfxGain) {
          this.synthTopAnswerShimmer(ctx, asset.defaultVolume);
        }
        return;

      case 'roundWinFanfare':
        if (ctx && this.sfxGain) {
          this.synthRoundWinBrass(ctx, asset.defaultVolume);
        }
        this.scheduleDelayed(360, () => {
          this.playBufferOrFallback('applause', 0.72, 240);
        });
        return;

      case 'boardClearFanfare':
        if (ctx && this.sfxGain) {
          this.synthBoardClearCascade(ctx, asset.defaultVolume);
        }
        this.scheduleDelayed(340, () => {
          this.playBufferOrFallback('applause', 0.75, 240);
        });
        return;

      case 'faceOffBuzz':
        if (ctx && this.sfxGain) {
          this.synthFaceOffBuzz(ctx, asset.defaultVolume);
        }
        return;

      case 'stealSting':
        if (ctx && this.sfxGain) {
          this.synthStealSting(ctx, asset.defaultVolume);
        }
        return;

      case 'timerTick':
        if (ctx && this.sfxGain) {
          this.synthTimerTick(ctx, asset.defaultVolume);
        }
        return;

      case 'timerBuzzer':
        if (ctx && this.sfxGain) {
          this.synthTimerBuzzer(ctx, asset.defaultVolume);
        } else {
          this.playBufferOrFallback('wrongBuzzer', asset.defaultVolume);
        }
        return;

      case 'finaleFanfare':
        if (ctx && this.sfxGain) {
          this.synthFinaleFanfare(ctx, asset.defaultVolume);
        }
        this.scheduleFinaleThemeHandoff();
        return;

      case 'fastMoneyDuplicate':
        if (ctx && this.sfxGain) {
          this.synthFastMoneyDuplicate(ctx, asset.defaultVolume);
        } else {
          this.playBufferOrFallback('wrongBuzzer', asset.defaultVolume);
        }
        return;

      case 'fastMoneyZero':
        if (ctx && this.sfxGain) {
          this.synthFastMoneyZero(ctx, asset.defaultVolume);
        } else {
          this.playBufferOrFallback('wrongBuzzer', asset.defaultVolume * 0.75);
        }
        return;

      case 'fastMoneyWin':
        if (ctx && this.sfxGain) {
          this.synthFastMoneyWin(ctx, asset.defaultVolume);
        }
        this.scheduleDelayed(380, () => {
          this.playBufferOrFallback('applause', 0.82, 260);
        });
        return;

      case 'tileFlip':
        if (ctx && this.sfxGain) {
          this.synthTileFlip(ctx, asset.defaultVolume);
        }
        return;

      case 'correctDing':
      case 'applause':
      case 'skipWhoosh':
      case 'resetChimes':
      case 'uiClick':
      case 'revealAll':
        this.playBufferOrFallback(id, asset.defaultVolume);
        return;
    }
  }

  private scheduleDelayed(delayMs: number, fn: () => void): void {
    const timerId = window.setTimeout(() => {
      this.scheduledTimers.delete(timerId);
      if (!this.muted) {
        fn();
      }
    }, delayMs);
    this.scheduledTimers.add(timerId);
  }

  private scheduleFinaleThemeHandoff(): void {
    this.cancelFinaleHandoff();
    this.finaleHandoffTimer = window.setTimeout(() => {
      this.finaleHandoffTimer = null;
      if (!this.muted) {
        this.play('themeFull');
      }
    }, 1650);
  }

  private cancelFinaleHandoff(): void {
    if (this.finaleHandoffTimer !== null) {
      window.clearTimeout(this.finaleHandoffTimer);
      this.finaleHandoffTimer = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Zero-Latency Decoded Buffer SFX + Automatic HTMLAudio Fallback
  // ---------------------------------------------------------------------------

  private playBufferOrFallback(id: SoundId, volume: number, fadeInMs = 0): void {
    const ctx = this.ctx;
    if (ctx && ctx.state !== 'running') {
      return;
    }
    const buffer = this.decodedBuffers.get(id);

    if (ctx && this.sfxGain && buffer) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const targetVol = clamp01(volume);

      if (fadeInMs > 0) {
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + fadeInMs / 1000);
      } else {
        gain.gain.setValueAtTime(targetVol, now);
      }

      source.connect(gain);
      gain.connect(this.sfxGain);

      this.trackSource(source, () => {
        this.disconnectNodes([source, gain]);
      });

      source.start(now);
      return;
    }

    // Trigger background decode for subsequent zero-latency hits, and play immediately via HTMLAudio fallback
    if (SOUND_ASSETS[id]?.path && !this.failedDecodes.has(id)) {
      void this.decodeAsset(id);
    }
    this.playHtmlSfxFallback(id, volume);
  }

  private playHtmlSfxFallback(id: SoundId, volume: number): void {
    const url = this.getAssetUrl(id);
    if (!url) return;

    const audio = new Audio(url);
    audio.volume = clamp01(volume * this.sfxVolume);
    audio.muted = this.muted;
    this.activeHtmlSfx.add(audio);

    const cleanup = () => {
      this.activeHtmlSfx.delete(audio);
      audio.onended = null;
      audio.onerror = null;
    };
    audio.onended = cleanup;
    audio.onerror = cleanup;

    const promise = audio.play();
    if (promise) {
      promise
        .then(() => {
          this.updateUnlockedState(true);
        })
        .catch(() => {
          cleanup();
        });
    }
  }

  private disconnectNodes(nodes: Array<AudioNode | null | undefined>): void {
    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected node errors
      }
    }
  }

  private trackSource(source: AudioScheduledSourceNode, onCleanup?: () => void): void {
    let cleaned = false;
    const runCleanup = onCleanup
      ? () => {
          if (cleaned) return;
          cleaned = true;
          onCleanup();
        }
      : undefined;

    this.activeSources.set(source, runCleanup);
    source.onended = () => {
      this.activeSources.delete(source);
      runCleanup?.();
    };
  }

  private createVoiceCleanup(totalSources: number, nodes: Array<AudioNode | null | undefined>): () => void {
    let remaining = Math.max(1, totalSources);
    let released = false;
    return () => {
      remaining -= 1;
      if (remaining <= 0 && !released) {
        released = true;
        this.disconnectNodes(nodes);
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Broadcast TV Game-Show Web Audio Synthesis Primitives
  // ---------------------------------------------------------------------------

  /**
   * Warm big-band TV brass horn voice: detuned sawtooth ensemble + sub-octave
   * triangle body through a dynamic brass-swell low-pass filter.
   */
  private playBrassVoice(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    velocity: number,
    options?: { brightness?: number; pan?: number; attack?: number; reverbSend?: number },
  ): void {
    if (!this.sfxGain) return;

    const brightness = options?.brightness ?? 5.2;
    const pan = options?.pan ?? 0;
    const safeDuration = Math.max(0.03, duration);
    const safeAttack = Math.min(safeDuration * 0.45, Math.max(0.005, options?.attack ?? 0.022));
    const safeVelocity = Math.max(0.001, velocity);
    const reverbSend = options?.reverbSend ?? 0.3;
    const release = Math.min(0.24, Math.max(0.08, safeDuration * 0.25));
    const noteEnd = startTime + safeDuration;
    const endTime = noteEnd + release;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.65;

    const startCutoff = Math.min(12000, Math.max(280, freq * 1.35));
    const peakCutoff = Math.min(12000, Math.max(600, freq * brightness));
    const sustainCutoff = Math.min(9500, Math.max(420, freq * (brightness * 0.58)));

    // Strictly increasing filter timestamps (safe across Safari & Chrome for any duration)
    const filterPeakTime = Math.min(
      endTime - 0.02,
      startTime + Math.min(0.055, Math.max(0.012, safeAttack * 2.2)),
    );
    const filterSustainTime = Math.max(
      filterPeakTime + 0.015,
      Math.min(noteEnd, startTime + Math.max(0.09, safeDuration * 0.65)),
    );

    filter.frequency.setValueAtTime(startCutoff, startTime);
    filter.frequency.exponentialRampToValueAtTime(peakCutoff, filterPeakTime);
    if (filterSustainTime < endTime - 0.005) {
      filter.frequency.exponentialRampToValueAtTime(sustainCutoff, filterSustainTime);
    }
    filter.frequency.exponentialRampToValueAtTime(startCutoff, endTime);

    // Strictly increasing smooth gain envelope (eliminates Safari duplicate-timestamp clicks)
    const attackEnd = startTime + safeAttack;
    const decayTime = attackEnd + 0.08;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeVelocity, attackEnd);
    if (decayTime < noteEnd - 0.01) {
      env.gain.linearRampToValueAtTime(safeVelocity * 0.86, decayTime);
    }
    if (noteEnd > attackEnd + 0.005) {
      env.gain.linearRampToValueAtTime(safeVelocity * 0.78, noteEnd);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const outNode = this.createPanner(ctx, pan, this.sfxGain);
    filter.connect(env);
    env.connect(outNode);

    let send: GainNode | null = null;
    if (this.reverbInput && reverbSend > 0) {
      send = ctx.createGain();
      send.gain.value = reverbSend;
      env.connect(send);
      send.connect(this.reverbInput);
    }

    // Dual detuned saws + warm horn fundamental reinforcement (3 oscillators total)
    const detunes = [-6.5, 6.5];
    const cleanupNodes: Array<AudioNode | null | undefined> = [filter, env, outNode, send];
    const voiceCleanup = this.createVoiceCleanup(detunes.length + 1, cleanupNodes);

    for (const cents of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(cents, startTime);
      const g = ctx.createGain();
      g.gain.value = 0.42;
      osc.connect(g);
      g.connect(filter);
      cleanupNodes.push(osc, g);
      this.trackSource(osc, voiceCleanup);
      osc.start(startTime);
      osc.stop(endTime + 0.02);
    }

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq * 0.5, startTime);
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.28;
    body.connect(bodyGain);
    bodyGain.connect(filter);
    cleanupNodes.push(body, bodyGain);
    this.trackSource(body, voiceCleanup);
    body.start(startTime);
    body.stop(endTime + 0.02);
  }

  /**
   * Sparkling TV game-show glockenspiel / celesta bell chime using natural
   * harmonic & metallic partials with ultra-crisp mallet attack.
   */
  private playBellChime(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    velocity: number,
    pan = 0,
    reverbSend = 0.35,
  ): void {
    if (!this.sfxGain) return;

    const partials: Array<{ ratio: number; gain: number; decayMult: number; type: OscillatorType }> = [
      { ratio: 1.0, gain: 0.62, decayMult: 1.0, type: 'sine' },
      { ratio: 2.0, gain: 0.24, decayMult: 0.55, type: 'sine' },
      { ratio: 2.756, gain: 0.14, decayMult: 0.32, type: 'triangle' },
      { ratio: 4.0, gain: 0.08, decayMult: 0.18, type: 'sine' },
    ];

    const activePartials = partials.filter((p) => freq * p.ratio <= ctx.sampleRate * 0.45);
    if (activePartials.length === 0) return;

    const outNode = this.createPanner(ctx, pan, this.sfxGain);
    const bus = ctx.createGain();
    bus.gain.value = velocity;
    bus.connect(outNode);

    let send: GainNode | null = null;
    if (this.reverbInput && reverbSend > 0) {
      send = ctx.createGain();
      send.gain.value = reverbSend;
      bus.connect(send);
      send.connect(this.reverbInput);
    }

    const cleanupNodes: Array<AudioNode | null | undefined> = [bus, outNode, send];
    const voiceCleanup = this.createVoiceCleanup(activePartials.length, cleanupNodes);

    for (const p of activePartials) {
      const pFreq = freq * p.ratio;
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(pFreq, startTime);

      const env = ctx.createGain();
      const partialDur = Math.max(0.05, duration * p.decayMult);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(Math.max(0.001, p.gain), startTime + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + partialDur);

      osc.connect(env);
      env.connect(bus);
      cleanupNodes.push(osc, env);
      this.trackSource(osc, voiceCleanup);
      osc.start(startTime);
      osc.stop(startTime + partialDur + 0.02);
    }
  }

  /**
   * Warm concert harp / marimba pluck for sweeping TV board-clear cascades.
   */
  private playHarpPluck(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    velocity: number,
    pan = 0,
  ): void {
    if (!this.sfxGain) return;

    const safeDuration = Math.max(0.04, duration);
    const safeVelocity = Math.max(0.001, velocity);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(10000, freq * 6.5), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(450, freq * 1.4), startTime + 0.22);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeVelocity, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDuration);

    const outNode = this.createPanner(ctx, pan, this.sfxGain);
    filter.connect(env);
    env.connect(outNode);

    let send: GainNode | null = null;
    if (this.reverbInput) {
      send = ctx.createGain();
      send.gain.value = 0.34;
      env.connect(send);
      send.connect(this.reverbInput);
    }

    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, startTime);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.24;

    tri.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);

    const voiceCleanup = this.createVoiceCleanup(2, [
      tri,
      overtone,
      overtoneGain,
      filter,
      env,
      outNode,
      send,
    ]);
    this.trackSource(tri, voiceCleanup);
    this.trackSource(overtone, voiceCleanup);
    tri.start(startTime);
    overtone.start(startTime);
    tri.stop(startTime + safeDuration + 0.02);
    overtone.stop(startTime + safeDuration + 0.02);
  }

  /**
   * Orchestral studio timpani hit with authentic pitch drop & soft mallet thump.
   */
  private playTimpaniHit(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    velocity: number,
  ): void {
    if (!this.sfxGain) return;

    const safeDuration = Math.max(0.04, duration);
    const safeVelocity = Math.max(0.001, velocity);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + 0.14);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeVelocity, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDuration);

    osc.connect(env);
    env.connect(this.sfxGain);
    let send: GainNode | null = null;
    if (this.reverbInput) {
      send = ctx.createGain();
      send.gain.value = 0.22;
      env.connect(send);
      send.connect(this.reverbInput);
    }
    this.trackSource(osc, () => {
      this.disconnectNodes([osc, env, send]);
    });
    osc.start(startTime);
    osc.stop(startTime + safeDuration + 0.03);

    // Subtle felt mallet impact transient
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 280;
    bp.Q.value = 1.4;

    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, startTime);
    nEnv.gain.linearRampToValueAtTime(safeVelocity * 0.35, startTime + 0.004);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.055);

    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    this.trackSource(noise, () => {
      this.disconnectNodes([noise, bp, nEnv]);
    });
    noise.start(startTime);
    noise.stop(startTime + 0.065);
  }

  // ---------------------------------------------------------------------------
  // Cue-Specific Musical Synthesis Compositions
  // ---------------------------------------------------------------------------

  /** Energetic warm Cmaj9 brass lift layered subtly behind start-game.mp3 */
  private synthStartGameAccent(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime + 0.02;
    const chord = [
      { freq: 261.63, pan: -0.35, v: 0.14 }, // C4
      { freq: 329.63, pan: -0.1, v: 0.13 }, // E4
      { freq: 392.0, pan: 0.1, v: 0.14 }, // G4
      { freq: 493.88, pan: 0.3, v: 0.1 }, // B4
      { freq: 587.33, pan: 0.45, v: 0.1 }, // D5
    ];
    for (const note of chord) {
      this.playBrassVoice(ctx, note.freq, t, 0.48, note.v * volume, {
        brightness: 5.5,
        pan: note.pan,
        attack: 0.025,
      });
    }
  }

  /** Punchy broadcast low-end sub reinforcement for wrongBuzzer on TV speakers */
  private synthBuzzerLowPunch(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.28);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 175;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.001, 0.28 * volume), t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.sfxGain);
    this.trackSource(osc, () => {
      this.disconnectNodes([osc, lp, env]);
    });
    osc.start(t);
    osc.stop(t + 0.34);
  }

  /**
   * #1 Top Answer! Sparkling bright major-triad glockenspiel shimmer (C6-E6-G6-C7)
   * + warm golden brass sheen layered over the authentic correctDing MP3.
   */
  private synthTopAnswerShimmer(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;
    const chimes: Array<{ freq: number; offset: number; dur: number; pan: number; vel: number }> = [
      { freq: 1046.5, offset: 0.055, dur: 0.65, pan: -0.45, vel: 0.34 }, // C6
      { freq: 1318.51, offset: 0.125, dur: 0.72, pan: -0.15, vel: 0.36 }, // E6
      { freq: 1567.98, offset: 0.195, dur: 0.85, pan: 0.18, vel: 0.38 }, // G6
      { freq: 2093.0, offset: 0.27, dur: 1.15, pan: 0.45, vel: 0.42 }, // C7
    ];

    for (const c of chimes) {
      this.playBellChime(ctx, c.freq, t + c.offset, c.dur, c.vel * volume, c.pan, 0.42);
    }

    // Subtle warm golden brass swell underneath for unmistakable "#1 ANSWER!" TV rush
    const swellNotes = [
      { freq: 523.25, pan: -0.3 }, // C5
      { freq: 659.25, pan: 0.0 }, // E5
      { freq: 783.99, pan: 0.3 }, // G5
    ];
    for (const n of swellNotes) {
      this.playBrassVoice(ctx, n.freq, t + 0.14, 0.55, 0.11 * volume, {
        brightness: 4.8,
        pan: n.pan,
        attack: 0.05,
        reverbSend: 0.38,
      });
    }
  }

  /**
   * Upbeat TV game-show 4-note big-band brass victory riff (G4 -> B4 -> D5 -> G5)
   * landing on a lush warm Gmaj9 studio horn chord + chime sparkle.
   */
  private synthRoundWinBrass(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;

    // Step 1: G4 + D4 pickup
    this.playBrassVoice(ctx, 392.0, t, 0.13, 0.28 * volume, { brightness: 5.6, pan: -0.2, attack: 0.015 });
    this.playBrassVoice(ctx, 293.66, t, 0.13, 0.18 * volume, { brightness: 4.4, pan: 0.2, attack: 0.015 });

    // Step 2: B4 + G4
    this.playBrassVoice(ctx, 493.88, t + 0.145, 0.13, 0.3 * volume, { brightness: 6.0, pan: -0.15, attack: 0.015 });
    this.playBrassVoice(ctx, 392.0, t + 0.145, 0.13, 0.2 * volume, { brightness: 4.6, pan: 0.15, attack: 0.015 });

    // Step 3: D5 + A4
    this.playBrassVoice(ctx, 587.33, t + 0.29, 0.15, 0.32 * volume, { brightness: 6.2, pan: -0.1, attack: 0.015 });
    this.playBrassVoice(ctx, 440.0, t + 0.29, 0.15, 0.2 * volume, { brightness: 4.8, pan: 0.1, attack: 0.015 });

    // Step 4: Grand Gmaj9 victory chord (G5 lead + full horn section)
    const chordStart = t + 0.46;
    const victoryChord = [
      { freq: 196.0, vel: 0.22, pan: 0.0, bright: 3.6 }, // G3 bass horn
      { freq: 392.0, vel: 0.2, pan: -0.45, bright: 5.0 }, // G4
      { freq: 493.88, vel: 0.21, pan: -0.2, bright: 5.4 }, // B4
      { freq: 587.33, vel: 0.22, pan: 0.2, bright: 5.8 }, // D5
      { freq: 739.99, vel: 0.12, pan: 0.42, bright: 5.5 }, // F#5 (maj7 broadcast sheen)
      { freq: 783.99, vel: 0.3, pan: 0.0, bright: 6.6 }, // G5 lead trumpet
      { freq: 880.0, vel: 0.1, pan: -0.35, bright: 5.5 }, // A5 (9th sparkle)
    ];

    for (const v of victoryChord) {
      this.playBrassVoice(ctx, v.freq, chordStart, 0.92, v.vel * volume, {
        brightness: v.bright,
        pan: v.pan,
        attack: 0.022,
        reverbSend: 0.36,
      });
    }

    // Studio glitz bell accent on the final downbeat
    this.playBellChime(ctx, 1567.98, chordStart, 0.95, 0.26 * volume, -0.25, 0.45); // G6
    this.playBellChime(ctx, 2349.32, chordStart + 0.04, 0.85, 0.18 * volume, 0.25, 0.45); // D7
  }

  /**
   * Sweeping TV harp/marimba arpeggio + radiant Cmaj9 brass swell for clearing all 8 tiles!
   */
  private synthBoardClearCascade(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;
    const notes = [
      523.25, // C5
      587.33, // D5
      659.25, // E5
      783.99, // G5
      880.0, // A5
      987.77, // B5
      1046.5, // C6
      1174.66, // D6
      1318.51, // E6
      1567.98, // G6
      2093.0, // C7
    ];

    notes.forEach((freq, idx) => {
      const offset = idx * 0.048;
      const pan = -0.6 + (idx / (notes.length - 1)) * 1.2;
      this.playHarpPluck(ctx, freq, t + offset, 0.65, 0.26 * volume, pan);
      if (idx >= 6) {
        this.playBellChime(ctx, freq, t + offset + 0.01, 0.85, 0.22 * volume, pan, 0.44);
      }
    });

    // Warm celebratory brass swell underneath
    const swellStart = t + 0.26;
    const swellChord = [
      { freq: 261.63, vel: 0.2, pan: -0.4 }, // C4
      { freq: 392.0, vel: 0.2, pan: -0.15 }, // G4
      { freq: 493.88, vel: 0.16, pan: 0.15 }, // B4
      { freq: 587.33, vel: 0.18, pan: 0.35 }, // D5
      { freq: 659.25, vel: 0.22, pan: 0.0 }, // E5
    ];
    for (const v of swellChord) {
      this.playBrassVoice(ctx, v.freq, swellStart, 1.05, v.vel * volume, {
        brightness: 5.4,
        pan: v.pan,
        attack: 0.09,
        reverbSend: 0.4,
      });
    }
  }

  /**
   * Classic TV contestant podium buzz-in chime: crisp resonant A5 + E6 double-tone bell hit.
   */
  private synthFaceOffBuzz(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;
    // Primary bright podium bell chord: A5 + E6
    this.playBellChime(ctx, 880.0, t, 0.68, 0.48 * volume, -0.15, 0.28);
    this.playBellChime(ctx, 1318.51, t, 0.72, 0.44 * volume, 0.15, 0.28);

    // Crisp second studio chime impulse 65ms later (E6 + A6) for classic broadcast clarity
    this.playBellChime(ctx, 1318.51, t + 0.065, 0.56, 0.34 * volume, -0.1, 0.3);
    this.playBellChime(ctx, 1760.0, t + 0.065, 0.62, 0.28 * volume, 0.2, 0.32);
  }

  /**
   * Dramatic suspenseful TV low-brass hit + timpani thump (D2/A2/F3/Ab3 minor-diminished
   * tension swell) signaling a 3-strike Steal Opportunity!
   */
  private synthStealSting(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;

    // Deep orchestral timpani thump on D2
    this.playTimpaniHit(ctx, 114, 73.42, t, 0.85, 0.52 * volume);

    // Dramatic low-brass minor/diminished tension chord (D2 / A2 / F3 / Ab3)
    const tensionChord = [
      { freq: 73.42, vel: 0.28, pan: 0.0, bright: 3.4 }, // D2
      { freq: 110.0, vel: 0.26, pan: -0.35, bright: 4.0 }, // A2
      { freq: 174.61, vel: 0.28, pan: 0.25, bright: 4.6 }, // F3
      { freq: 207.65, vel: 0.22, pan: -0.2, bright: 4.8 }, // Ab3 (tritone suspense)
      { freq: 293.66, vel: 0.16, pan: 0.4, bright: 4.4 }, // D4
    ];

    for (const v of tensionChord) {
      this.playBrassVoice(ctx, v.freq, t + 0.015, 1.08, v.vel * volume, {
        brightness: v.bright,
        pan: v.pan,
        attack: 0.032,
        reverbSend: 0.34,
      });
    }

    // Subtle dark chime sting accent
    this.playBellChime(ctx, 349.23, t + 0.03, 0.9, 0.16 * volume, -0.3, 0.36); // F4
    this.playBellChime(ctx, 415.3, t + 0.03, 0.9, 0.15 * volume, 0.3, 0.36); // Ab4
  }

  /**
   * Crisp broadcast countdown clock tick (1200Hz studio woodblock / electronic click).
   * Zero reverb so ticks stay ultra-tight during rapid countdowns.
   */
  private synthTimerTick(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;

    // Resonant 1200Hz woodblock core
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1240, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.045);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.001, 0.46 * volume), t + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);

    osc.connect(env);
    env.connect(this.sfxGain);
    this.trackSource(osc, () => {
      this.disconnectNodes([osc, env]);
    });
    osc.start(t);
    osc.stop(t + 0.055);

    // Crisp 2400Hz harmonic snap
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(2400, t);

    const cEnv = ctx.createGain();
    cEnv.gain.setValueAtTime(0.0001, t);
    cEnv.gain.linearRampToValueAtTime(Math.max(0.001, 0.22 * volume), t + 0.0015);
    cEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);

    click.connect(cEnv);
    cEnv.connect(this.sfxGain);
    this.trackSource(click, () => {
      this.disconnectNodes([click, cEnv]);
    });
    click.start(t);
    click.stop(t + 0.025);
  }

  /**
   * Authoritative broadcast time-expired double-horn buzz!
   * Warm filtered horn formant chord (no harsh aliasing) in a punchy two-blast cadence.
   */
  private synthTimerBuzzer(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;

    const playHornBlast = (start: number, dur: number, vel: number) => {
      if (!this.sfxGain) return;

      const safeDur = Math.max(0.06, dur);
      const safeVel = Math.max(0.001, vel);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, start);
      filter.frequency.exponentialRampToValueAtTime(780, start + safeDur);
      filter.Q.value = 2.1;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(safeVel, start + 0.014);
      if (safeDur > 0.065) {
        env.gain.linearRampToValueAtTime(safeVel * 0.92, start + safeDur - 0.04);
      }
      env.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.06);

      filter.connect(env);
      env.connect(this.sfxGain);

      let send: GainNode | null = null;
      if (this.reverbInput) {
        send = ctx.createGain();
        send.gain.value = 0.16;
        env.connect(send);
        send.connect(this.reverbInput);
      }

      // Classic broadcast game-show horn cluster: F2 + F3 + F#3 grit + B3 tension
      const voices: Array<{ freq: number; detune: number; type: OscillatorType; gain: number }> = [
        { freq: 87.31, detune: 0, type: 'sawtooth', gain: 0.34 },
        { freq: 174.61, detune: -8, type: 'sawtooth', gain: 0.3 },
        { freq: 185.0, detune: 6, type: 'sawtooth', gain: 0.24 },
        { freq: 246.94, detune: -4, type: 'triangle', gain: 0.22 },
      ];

      const cleanupNodes: Array<AudioNode | null | undefined> = [filter, env, send];
      const voiceCleanup = this.createVoiceCleanup(voices.length, cleanupNodes);

      for (const v of voices) {
        const osc = ctx.createOscillator();
        osc.type = v.type;
        osc.frequency.setValueAtTime(v.freq, start);
        osc.detune.setValueAtTime(v.detune, start);
        const g = ctx.createGain();
        g.gain.value = v.gain;
        osc.connect(g);
        g.connect(filter);
        cleanupNodes.push(osc, g);
        this.trackSource(osc, voiceCleanup);
        osc.start(start);
        osc.stop(start + safeDur + 0.08);
      }
    };

    // Punchy double broadcast horn: short blast + authoritative long blast
    playHornBlast(t, 0.22, 0.56 * volume);
    playHornBlast(t + 0.27, 0.58, 0.62 * volume);
  }

  /**
   * Grand TV finale celebratory brass fanfare (C-G-C-E-G-B-D orchestra swell + timpani + chimes)
   * designed to bloom cleanly into themeFull!
   */
  private synthFinaleFanfare(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;

    // Celebratory timpani pickup roll into the downbeat
    this.playTimpaniHit(ctx, 130, 98.0, t, 0.28, 0.38 * volume); // G2
    this.playTimpaniHit(ctx, 130, 98.0, t + 0.2, 0.28, 0.42 * volume); // G2
    this.playTimpaniHit(ctx, 165, 130.81, t + 0.4, 1.2, 0.54 * volume); // C3

    // Fanfare pickup 1: G4 + C5
    this.playBrassVoice(ctx, 392.0, t, 0.16, 0.28 * volume, { brightness: 5.5, pan: -0.25, attack: 0.016 });
    this.playBrassVoice(ctx, 523.25, t, 0.16, 0.26 * volume, { brightness: 5.8, pan: 0.25, attack: 0.016 });

    // Fanfare pickup 2: G4 + B4 + D5 dominant lift
    this.playBrassVoice(ctx, 392.0, t + 0.2, 0.17, 0.26 * volume, { brightness: 5.5, pan: -0.3, attack: 0.016 });
    this.playBrassVoice(ctx, 493.88, t + 0.2, 0.17, 0.26 * volume, { brightness: 6.0, pan: 0.0, attack: 0.016 });
    this.playBrassVoice(ctx, 587.33, t + 0.2, 0.17, 0.28 * volume, { brightness: 6.2, pan: 0.3, attack: 0.016 });

    // Grand finale brass chord: C3 - G3 - C4 - E4 - G4 - B4 - D5 - G5
    const grandStart = t + 0.4;
    const finaleChord = [
      { freq: 130.81, vel: 0.24, pan: 0.0, bright: 3.4 }, // C3
      { freq: 196.0, vel: 0.22, pan: -0.4, bright: 4.0 }, // G3
      { freq: 261.63, vel: 0.24, pan: 0.4, bright: 4.8 }, // C4
      { freq: 329.63, vel: 0.22, pan: -0.25, bright: 5.4 }, // E4
      { freq: 392.0, vel: 0.24, pan: 0.25, bright: 5.8 }, // G4
      { freq: 493.88, vel: 0.13, pan: -0.45, bright: 5.6 }, // B4 (maj7 warmth)
      { freq: 587.33, vel: 0.14, pan: 0.45, bright: 5.8 }, // D5 (9th sparkle)
      { freq: 783.99, vel: 0.26, pan: 0.0, bright: 6.6 }, // G5 radiant lead
    ];

    for (const v of finaleChord) {
      this.playBrassVoice(ctx, v.freq, grandStart, 1.48, v.vel * volume, {
        brightness: v.bright,
        pan: v.pan,
        attack: 0.03,
        reverbSend: 0.42,
      });
    }

    // Rising celebratory chime sparkle over the chord
    const sparkle = [1046.5, 1318.51, 1567.98, 2093.0];
    sparkle.forEach((freq, i) => {
      const pan = -0.45 + (i / (sparkle.length - 1)) * 0.9;
      this.playBellChime(ctx, freq, grandStart + 0.04 + i * 0.07, 1.15, 0.25 * volume, pan, 0.48);
    });
  }

  /**
   * Classic Family Feud Fast Money "UH-OH!" double-buzzer:
   * Two crisp staccato descending game-show buzz blasts ~150ms apart!
   */
  private synthFastMoneyDuplicate(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;

    const playBuzzBlast = (
      start: number,
      dur: number,
      release: number,
      vel: number,
      voices: Array<{ freq: number; endRatio: number; type: OscillatorType; gain: number; detune: number }>,
    ) => {
      if (!this.sfxGain) return;

      const safeDur = Math.max(0.06, dur);
      const safeVel = Math.max(0.001, vel);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.3;
      filter.frequency.setValueAtTime(1420, start);
      filter.frequency.exponentialRampToValueAtTime(840, start + safeDur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(safeVel, start + 0.008);
      env.gain.linearRampToValueAtTime(safeVel * 0.9, start + safeDur - 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + release);

      filter.connect(env);
      env.connect(this.sfxGain);

      let send: GainNode | null = null;
      if (this.reverbInput) {
        send = ctx.createGain();
        send.gain.value = 0.14;
        env.connect(send);
        send.connect(this.reverbInput);
      }

      const cleanupNodes: Array<AudioNode | null | undefined> = [filter, env, send];
      const voiceCleanup = this.createVoiceCleanup(voices.length, cleanupNodes);

      for (const v of voices) {
        const osc = ctx.createOscillator();
        osc.type = v.type;
        osc.frequency.setValueAtTime(v.freq, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, v.freq * v.endRatio), start + safeDur);
        osc.detune.setValueAtTime(v.detune, start);

        const g = ctx.createGain();
        g.gain.value = v.gain;
        osc.connect(g);
        g.connect(filter);
        cleanupNodes.push(osc, g);
        this.trackSource(osc, voiceCleanup);
        osc.start(start);
        osc.stop(start + safeDur + release + 0.02);
      }
    };

    // Blast 1 ("UH-"): bright staccato upper buzz cluster (Bb2 + F3 + Bb3 + B3 reed grit)
    playBuzzBlast(t, 0.115, 0.028, 0.56 * volume, [
      { freq: 116.54, endRatio: 0.97, type: 'sawtooth', gain: 0.34, detune: -5 },
      { freq: 174.61, endRatio: 0.97, type: 'square', gain: 0.24, detune: 4 },
      { freq: 233.08, endRatio: 0.97, type: 'sawtooth', gain: 0.28, detune: -6 },
      { freq: 246.94, endRatio: 0.97, type: 'sawtooth', gain: 0.18, detune: 7 },
    ]);

    // Blast 2 ("-OH!"): ~150ms later, distinctly lower descending buzz cluster (G2 + D3 + G3 + Ab3)
    playBuzzBlast(t + 0.15, 0.155, 0.042, 0.6 * volume, [
      { freq: 98.0, endRatio: 0.93, type: 'sawtooth', gain: 0.36, detune: -5 },
      { freq: 146.83, endRatio: 0.93, type: 'square', gain: 0.24, detune: 4 },
      { freq: 196.0, endRatio: 0.93, type: 'sawtooth', gain: 0.28, detune: -7 },
      { freq: 207.65, endRatio: 0.93, type: 'sawtooth', gain: 0.2, detune: 6 },
    ]);
  }

  /**
   * Short flat survey "zero points" low dud buzz ("ERRT" ~220ms) when a Fast Money answer scores 0.
   */
  private synthFastMoneyZero(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;
    const holdDur = 0.185;
    const endTime = t + 0.22;
    const safeVel = Math.max(0.001, 0.54 * volume);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.85;
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + holdDur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(safeVel, t + 0.01);
    env.gain.linearRampToValueAtTime(safeVel * 0.88, t + holdDur);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    filter.connect(env);
    env.connect(this.sfxGain);

    let send: GainNode | null = null;
    if (this.reverbInput) {
      send = ctx.createGain();
      send.gain.value = 0.1;
      env.connect(send);
      send.connect(this.reverbInput);
    }

    // Dry deadpan flat buzz cluster (A2 + Bb2 beating dissonance + E3 + A3)
    const voices: Array<{ freq: number; type: OscillatorType; gain: number; detune: number }> = [
      { freq: 110.0, type: 'sawtooth', gain: 0.36, detune: -4 },
      { freq: 116.54, type: 'square', gain: 0.22, detune: 5 },
      { freq: 164.81, type: 'sawtooth', gain: 0.22, detune: -3 },
      { freq: 220.0, type: 'triangle', gain: 0.2, detune: 4 },
    ];

    const cleanupNodes: Array<AudioNode | null | undefined> = [filter, env, send];
    const voiceCleanup = this.createVoiceCleanup(voices.length, cleanupNodes);

    for (const v of voices) {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, t);
      osc.frequency.exponentialRampToValueAtTime(v.freq * 0.965, t + holdDur);
      osc.detune.setValueAtTime(v.detune, t);

      const g = ctx.createGain();
      g.gain.value = v.gain;
      osc.connect(g);
      g.connect(filter);
      cleanupNodes.push(osc, g);
      this.trackSource(osc, voiceCleanup);
      osc.start(t);
      osc.stop(endTime + 0.02);
    }
  }

  /**
   * Triumphant 200-point Fast Money Grand Champion fanfare:
   * Energetic rising big-band brass + timpani roll + shimmering bell/harp cascade
   * (paired with applause MP3 swell in play()).
   */
  private synthFastMoneyWin(ctx: AudioContext, volume: number): void {
    const t = ctx.currentTime;

    // Energetic timpani pickup into championship downbeat
    this.playTimpaniHit(ctx, 130, 98.0, t, 0.2, 0.36 * volume); // G2
    this.playTimpaniHit(ctx, 140, 110.0, t + 0.13, 0.2, 0.38 * volume); // A2
    this.playTimpaniHit(ctx, 152, 123.47, t + 0.26, 0.22, 0.42 * volume); // B2
    this.playTimpaniHit(ctx, 175, 130.81, t + 0.41, 1.15, 0.56 * volume); // C3 boom

    // Syncopated rising big-band brass motif: G4/C5 -> A4/D5 -> B4/E5 -> Grand Cmaj9!
    this.playBrassVoice(ctx, 392.0, t, 0.11, 0.26 * volume, { brightness: 5.6, pan: -0.25, attack: 0.014 });
    this.playBrassVoice(ctx, 523.25, t, 0.11, 0.26 * volume, { brightness: 6.0, pan: 0.25, attack: 0.014 });

    this.playBrassVoice(ctx, 440.0, t + 0.13, 0.11, 0.28 * volume, { brightness: 5.8, pan: -0.2, attack: 0.014 });
    this.playBrassVoice(ctx, 587.33, t + 0.13, 0.11, 0.28 * volume, { brightness: 6.2, pan: 0.2, attack: 0.014 });

    this.playBrassVoice(ctx, 493.88, t + 0.26, 0.13, 0.3 * volume, { brightness: 6.0, pan: -0.15, attack: 0.014 });
    this.playBrassVoice(ctx, 659.25, t + 0.26, 0.13, 0.3 * volume, { brightness: 6.4, pan: 0.15, attack: 0.014 });

    // Giant 200-point Grand Champion Cmaj9 big-band horn chord
    const downbeat = t + 0.41;
    const champChord = [
      { freq: 130.81, vel: 0.24, pan: 0.0, bright: 3.6 }, // C3 bass horn
      { freq: 196.0, vel: 0.22, pan: -0.42, bright: 4.2 }, // G3
      { freq: 261.63, vel: 0.22, pan: 0.42, bright: 4.8 }, // C4
      { freq: 329.63, vel: 0.22, pan: -0.25, bright: 5.4 }, // E4
      { freq: 392.0, vel: 0.22, pan: 0.25, bright: 5.8 }, // G4
      { freq: 493.88, vel: 0.13, pan: -0.45, bright: 5.8 }, // B4 (maj7 sheen)
      { freq: 587.33, vel: 0.14, pan: 0.45, bright: 6.0 }, // D5 (9th glitz)
      { freq: 783.99, vel: 0.24, pan: -0.1, bright: 6.6 }, // G5
      { freq: 1046.5, vel: 0.22, pan: 0.1, bright: 6.8 }, // C6 celebratory lead trumpet
    ];

    for (const v of champChord) {
      this.playBrassVoice(ctx, v.freq, downbeat, 1.32, v.vel * volume, {
        brightness: v.bright,
        pan: v.pan,
        attack: 0.024,
        reverbSend: 0.42,
      });
    }

    // Dazzling ascending stereo shimmer bell & harp cascade
    const shimmer = [1046.5, 1318.51, 1567.98, 1975.53, 2093.0, 2637.02];
    shimmer.forEach((freq, idx) => {
      const onset = downbeat + 0.02 + idx * 0.055;
      const pan = -0.55 + (idx / (shimmer.length - 1)) * 1.1;
      this.playBellChime(ctx, freq, onset, 1.15, 0.27 * volume, pan, 0.48);
      if (idx < 4) {
        this.playHarpPluck(ctx, freq * 0.5, onset, 0.72, 0.2 * volume, -pan * 0.7);
      }
    });
  }

  /**
   * Subtle, crisp 70ms studio mechanical board flip-clack:
   * Warm woody/metallic two-part micro-transient (release flick + seated flap clack).
   */
  private synthTileFlip(ctx: AudioContext, volume: number): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime;
    const v = Math.max(0.001, volume);

    // Part 1: Brief mechanical latch release flick (0..18ms)
    const preNoise = ctx.createBufferSource();
    preNoise.buffer = this.getNoiseBuffer(ctx);
    const preBp = ctx.createBiquadFilter();
    preBp.type = 'bandpass';
    preBp.frequency.value = 1850;
    preBp.Q.value = 2.4;

    const preNoiseEnv = ctx.createGain();
    preNoiseEnv.gain.setValueAtTime(0.0001, t);
    preNoiseEnv.gain.linearRampToValueAtTime(0.24 * v, t + 0.0015);
    preNoiseEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);

    preNoise.connect(preBp);
    preBp.connect(preNoiseEnv);
    preNoiseEnv.connect(this.sfxGain);
    this.trackSource(preNoise, () => {
      this.disconnectNodes([preNoise, preBp, preNoiseEnv]);
    });
    preNoise.start(t);
    preNoise.stop(t + 0.022);

    const preBody = ctx.createOscillator();
    preBody.type = 'triangle';
    preBody.frequency.setValueAtTime(520, t);
    preBody.frequency.exponentialRampToValueAtTime(340, t + 0.016);

    const preBodyEnv = ctx.createGain();
    preBodyEnv.gain.setValueAtTime(0.0001, t);
    preBodyEnv.gain.linearRampToValueAtTime(0.18 * v, t + 0.002);
    preBodyEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);

    preBody.connect(preBodyEnv);
    preBodyEnv.connect(this.sfxGain);
    this.trackSource(preBody, () => {
      this.disconnectNodes([preBody, preBodyEnv]);
    });
    preBody.start(t);
    preBody.stop(t + 0.022);

    // Part 2: Seated studio split-flap clack (26..68ms)
    const clackAt = t + 0.026;

    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(780, clackAt);
    bodyOsc.frequency.exponentialRampToValueAtTime(410, clackAt + 0.036);

    const bodyEnv = ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, clackAt);
    bodyEnv.gain.linearRampToValueAtTime(0.32 * v, clackAt + 0.002);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, clackAt + 0.04);

    bodyOsc.connect(bodyEnv);
    bodyEnv.connect(this.sfxGain);
    this.trackSource(bodyOsc, () => {
      this.disconnectNodes([bodyOsc, bodyEnv]);
    });
    bodyOsc.start(clackAt);
    bodyOsc.stop(clackAt + 0.044);

    const snapNoise = ctx.createBufferSource();
    snapNoise.buffer = this.getNoiseBuffer(ctx);
    const snapBp = ctx.createBiquadFilter();
    snapBp.type = 'bandpass';
    snapBp.frequency.value = 3200;
    snapBp.Q.value = 2.0;

    const snapEnv = ctx.createGain();
    snapEnv.gain.setValueAtTime(0.0001, clackAt);
    snapEnv.gain.linearRampToValueAtTime(0.3 * v, clackAt + 0.0015);
    snapEnv.gain.exponentialRampToValueAtTime(0.0001, clackAt + 0.026);

    snapNoise.connect(snapBp);
    snapBp.connect(snapEnv);
    snapEnv.connect(this.sfxGain);
    this.trackSource(snapNoise, () => {
      this.disconnectNodes([snapNoise, snapBp, snapEnv]);
    });
    snapNoise.start(clackAt);
    snapNoise.stop(clackAt + 0.032);
  }
}

export const soundEngine = new StudioSoundEngine();
