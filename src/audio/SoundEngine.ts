import * as Tone from 'tone';
import type { PropType } from '../entities/PropCatalog';

/**
 * SoundEngine — Pure procedural Tone.js Foley & Material Synthesis + Single Looping Ancient BGM
 * Synthesizes metallic coin clink, celadon porcelain chime, bamboo stick clack, cinnabar rubbery squish,
 * paper rustle, magnetic resonance, wet-ink rolling rumble, centrifugal wind whoosh, and temple bronze bell gong!
 */
export class SoundEngine {
  private unlocked = false;
  private muted = false;
  private bgmEnabled = true;

  private masterGain: Tone.Gain | null = null;
  private coinSynth: Tone.MetalSynth | null = null;
  private celadonSynth: Tone.PolySynth | null = null;
  private bambooSynth: Tone.MembraneSynth | null = null;
  private cinnabarSynth: Tone.MembraneSynth | null = null;
  private bellSynth: Tone.PolySynth | null = null;
  private paperNoise: Tone.NoiseSynth | null = null;

  private rollNoise: Tone.Noise | null = null;
  private rollFilter: Tone.Filter | null = null;
  private rollGain: Tone.Gain | null = null;

  private spinOsc: Tone.Oscillator | null = null;
  private spinGain: Tone.Gain | null = null;

  private bgmAudio: HTMLAudioElement | null = null;

  public async unlock(): Promise<void> {
    if (this.unlocked) {
      if (Tone.getContext().state !== 'running') {
        await Tone.start().catch(() => {});
      }
      this.syncBgmPlayback();
      return;
    }

    try {
      await Tone.start();
      this.masterGain = new Tone.Gain(this.muted ? 0 : 0.85).toDestination();

      // 1. Kaiyuan Tongbao Coin — crisp bright bronze metallic transient
      this.coinSynth = new Tone.MetalSynth({
        envelope: { attack: 0.002, decay: 0.24, release: 0.14 },
        harmonicity: 5.1,
        modulationIndex: 28,
        resonance: 4600,
        octaves: 1.4,
      }).connect(this.masterGain);
      this.coinSynth.volume.value = -10;

      // 2. Ru-ware Celadon Bead — crystalline high pentatonic porcelain ding
      this.celadonSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.004, decay: 0.45, sustain: 0.0, release: 0.35 },
      }).connect(this.masterGain);
      this.celadonSynth.volume.value = -8;

      // 3. Bamboo Stick — woody hollow click/clack
      this.bambooSynth = new Tone.MembraneSynth({
        pitchDecay: 0.018,
        octaves: 3.2,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.002, decay: 0.11, sustain: 0.0, release: 0.08 },
      }).connect(this.masterGain);
      this.bambooSynth.volume.value = -7;

      // 4. Cinnabar Seal-Paste — elastic bouncy boing
      this.cinnabarSynth = new Tone.MembraneSynth({
        pitchDecay: 0.09,
        octaves: 2.2,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.008, decay: 0.28, sustain: 0.05, release: 0.18 },
      }).connect(this.masterGain);
      this.cinnabarSynth.volume.value = -6;

      // 5. Xuan Paper Crane — crisp filtered paper rustle
      const paperFilter = new Tone.Filter(2400, 'bandpass').connect(this.masterGain);
      this.paperNoise = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.012, decay: 0.14, sustain: 0, release: 0.08 },
      }).connect(paperFilter);
      this.paperNoise.volume.value = -12;

      // 6. Antique Bronze Bell — rich overtone resonant temple chime
      this.bellSynth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 2.41,
        modulationIndex: 7.5,
        envelope: { attack: 0.006, decay: 2.4, sustain: 0.05, release: 1.8 },
      }).connect(this.masterGain);
      this.bellSynth.volume.value = -4;

      // 7. Continuous wet pine-soot ink rolling micro-noise
      this.rollGain = new Tone.Gain(0).connect(this.masterGain);
      this.rollFilter = new Tone.Filter(340, 'bandpass').connect(this.rollGain);
      this.rollNoise = new Tone.Noise('brown').connect(this.rollFilter);
      this.rollNoise.start();

      // 8. Centrifugal charge spin air-whir oscillator
      this.spinGain = new Tone.Gain(0).connect(this.masterGain);
      const spinFilter = new Tone.Filter(950, 'lowpass').connect(this.spinGain);
      this.spinOsc = new Tone.Oscillator(120, 'triangle').connect(spinFilter);
      this.spinOsc.start();

      // 9. Single compressed ancient-style looping BGM
      this.bgmAudio = new Audio('./audio/bgm_song_desk.mp3');
      this.bgmAudio.loop = true;
      this.bgmAudio.volume = 0.28;
      this.bgmAudio.onerror = () => {
        // Fallback to wav if mp3 absent
        if (this.bgmAudio && !this.bgmAudio.src.endsWith('.wav')) {
          this.bgmAudio.src = './audio/bgm_song_desk.wav';
        }
      };

      this.unlocked = true;
      this.syncBgmPlayback();
    } catch {
      // Ignore autoplay rejections until user gesture
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.rampTo(muted ? 0 : 0.85, 0.06);
    }
    this.syncBgmPlayback();
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    this.syncBgmPlayback();
  }

  private syncBgmPlayback(): void {
    if (!this.bgmAudio) return;
    if (!this.muted && this.bgmEnabled && this.unlocked) {
      this.bgmAudio.play().catch(() => {});
    } else {
      this.bgmAudio.pause();
    }
  }

  public updateContinuous(speed: number, isCharging: boolean, chargeRatio: number): void {
    if (!this.unlocked || this.muted) return;
    if (this.rollGain && this.rollFilter) {
      const level = isCharging ? 0.04 : Math.min(0.16, speed * 0.018);
      this.rollGain.gain.rampTo(level, 0.06);
      this.rollFilter.frequency.rampTo(240 + Math.min(900, speed * 90), 0.08);
    }
    if (this.spinGain && this.spinOsc) {
      this.spinGain.gain.rampTo(isCharging ? 0.08 + chargeRatio * 0.14 : 0, 0.05);
      this.spinOsc.frequency.rampTo(110 + chargeRatio * 310, 0.05);
    }
  }

  public playAttach(type: PropType): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    switch (type) {
      case 'coin':
        this.coinSynth?.triggerAttackRelease('C6', '16n', now);
        break;
      case 'celadon':
        this.celadonSynth?.triggerAttackRelease(['E6', 'B6'], '8n', now);
        break;
      case 'bamboo':
        this.bambooSynth?.triggerAttackRelease('G4', '32n', now);
        break;
      case 'cinnabar':
        this.cinnabarSynth?.triggerAttackRelease('D3', '16n', now);
        break;
      case 'paper':
        this.paperNoise?.triggerAttackRelease('16n', now);
        break;
      case 'magnet':
        this.celadonSynth?.triggerAttackRelease(['A3', 'E4'], '16n', now);
        break;
    }
  }

  public playFling(mode: 'slim' | 'cannon'): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (mode === 'cannon') {
      // Crisp metallic wind-slice + heavy bronze launch thump
      this.cinnabarSynth?.triggerAttackRelease('A2', '8n', now);
      this.paperNoise?.triggerAttackRelease('8n', now);
      this.coinSynth?.triggerAttackRelease('G5', '16n', now + 0.015);
    } else {
      this.bambooSynth?.triggerAttackRelease('D5', '32n', now);
      this.paperNoise?.triggerAttackRelease('32n', now);
    }
  }

  public playBounce(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.cinnabarSynth?.triggerAttackRelease('G3', '8n', now);
    this.celadonSynth?.triggerAttackRelease(['D5'], '16n', now + 0.04);
  }

  public playGateBonk(): void {
    if (!this.unlocked || this.muted) return;
    this.bambooSynth?.triggerAttackRelease('C3', '16n', Tone.now());
  }

  public playShatter(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.coinSynth?.triggerAttackRelease('G4', '8n', now);
    this.bambooSynth?.triggerAttackRelease('E2', '8n', now);
    this.paperNoise?.triggerAttackRelease('8n', now + 0.03);
  }

  public playPuddleHeal(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.celadonSynth?.triggerAttackRelease(['G4'], '16n', now);
    this.celadonSynth?.triggerAttackRelease(['C5'], '16n', now + 0.08);
    this.celadonSynth?.triggerAttackRelease(['E5'], '8n', now + 0.16);
  }

  public playBronzeBell(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Classic Song bronze bell pentatonic chord + harmonic tail
    this.bellSynth?.triggerAttackRelease(['D4', 'A4', 'E5'], '2n', now);
    this.coinSynth?.triggerAttackRelease('D5', '4n', now);
  }

  public playCheckpoint(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.celadonSynth?.triggerAttackRelease(['D5'], '16n', now);
    this.celadonSynth?.triggerAttackRelease(['A5'], '8n', now + 0.09);
  }

  public playPressurePlate(activated: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (activated) {
      // Heavy bronze-stone scale latch + warm jade chord
      this.bambooSynth?.triggerAttackRelease('A2', '8n', now);
      this.coinSynth?.triggerAttackRelease('A4', '16n', now + 0.02);
      this.celadonSynth?.triggerAttackRelease(['D5', 'A5'], '4n', now + 0.06);
    } else {
      this.bambooSynth?.triggerAttackRelease('E3', '16n', now);
    }
  }

  public playPlateTooLight(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.bambooSynth?.triggerAttackRelease('F3', '32n', now);
    this.bambooSynth?.triggerAttackRelease('D3', '32n', now + 0.09);
  }

  public playSocketLock(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Heavy stone-into-mortise thud + ascending Song pentatonic chime!
    this.bambooSynth?.triggerAttackRelease('G2', '8n', now);
    this.coinSynth?.triggerAttackRelease('E5', '16n', now + 0.03);
    this.celadonSynth?.triggerAttackRelease(['D5', 'G5', 'A5'], '4n', now + 0.08);
    this.bellSynth?.triggerAttackRelease(['D4'], '4n', now + 0.12);
  }

  public playValveSwitch(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Crisp bronze dragon-head gear clang + gust whoosh
    this.coinSynth?.triggerAttackRelease('B5', '16n', now);
    this.paperNoise?.triggerAttackRelease('8n', now + 0.02);
    this.celadonSynth?.triggerAttackRelease(['E5', 'B5'], '8n', now + 0.07);
  }

  public playGateSlide(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.cinnabarSynth?.triggerAttackRelease('C2', '4n', now);
    this.paperNoise?.triggerAttackRelease('4n', now + 0.03);
  }

  public playCountdownTick(urgent = false): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Crisp Song guzheng wooden-pluck countdown tick (higher pitch in final second)
    this.celadonSynth?.triggerAttackRelease(urgent ? ['A5'] : ['E5'], '32n', now);
  }

  public playBumperBounce(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Resonant bronze-drum rebound thump + crisp pentatonic chime
    this.cinnabarSynth?.triggerAttackRelease('A2', '16n', now);
    this.coinSynth?.triggerAttackRelease('E5', '16n', now + 0.01);
  }

  public playPortalWarp(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Ethereal ink-mirror harmonic shimmer
    this.celadonSynth?.triggerAttackRelease(['D5', 'A5', 'D6'], '8n', now);
    this.paperNoise?.triggerAttackRelease('16n', now + 0.02);
  }

  public playCrumble(dropped: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (dropped) {
      this.bambooSynth?.triggerAttackRelease('C3', '16n', now);
      this.paperNoise?.triggerAttackRelease('8n', now + 0.015);
    } else {
      this.bambooSynth?.triggerAttackRelease('A4', '32n', now);
    }
  }

  public playSequenceStep(stepIndex: number, complete: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    const scale = ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'];
    const note = scale[Math.min(scale.length - 1, Math.max(0, stepIndex))];
    if (complete) {
      this.celadonSynth?.triggerAttackRelease(['D5', 'A5', 'D6'], '4n', now);
      this.bellSynth?.triggerAttackRelease(['D4'], '4n', now + 0.04);
    } else {
      this.celadonSynth?.triggerAttackRelease([note], '8n', now);
    }
  }

  public playSequenceError(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.bambooSynth?.triggerAttackRelease('Eb3', '16n', now);
    this.bambooSynth?.triggerAttackRelease('C3', '8n', now + 0.08);
  }

  public playCounterweightMove(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.bambooSynth?.triggerAttackRelease('G2', '8n', now);
    this.coinSynth?.triggerAttackRelease('G4', '16n', now + 0.04);
  }

  public playVictory(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    const notes = ['D5', 'E5', 'G5', 'A5', 'D6'];
    notes.forEach((n, idx) => {
      this.celadonSynth?.triggerAttackRelease([n], '4n', now + idx * 0.11);
    });
    this.bellSynth?.triggerAttackRelease(['D4', 'A4'], '1n', now + 0.25);
  }

  public dispose(): void {
    this.bgmAudio?.pause();
    this.rollNoise?.stop();
    this.spinOsc?.stop();
    this.coinSynth?.dispose();
    this.celadonSynth?.dispose();
    this.bambooSynth?.dispose();
    this.cinnabarSynth?.dispose();
    this.bellSynth?.dispose();
    this.paperNoise?.dispose();
    this.rollNoise?.dispose();
    this.spinOsc?.dispose();
    this.masterGain?.dispose();
  }
}
