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
  private lastTriggerTime = new Map<string, number>();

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

  private nextSafeTime(key: string, requestedTime: number, minGapSec = 0.018): number {
    const prev = this.lastTriggerTime.get(key) ?? -1;
    const t = Math.max(requestedTime, prev + minGapSec);
    this.lastTriggerTime.set(key, t);
    return t;
  }

  private triggerCoin(note: string, dur: string, requestedTime: number): void {
    if (!this.coinSynth) return;
    try {
      this.coinSynth.triggerAttackRelease(note, dur, this.nextSafeTime('coin', requestedTime, 0.018));
    } catch {
      // Never allow Tone.js audio scheduling to interrupt gameplay
    }
  }

  private triggerBamboo(note: string, dur: string, requestedTime: number): void {
    if (!this.bambooSynth) return;
    try {
      this.bambooSynth.triggerAttackRelease(note, dur, this.nextSafeTime('bamboo', requestedTime, 0.022));
    } catch {
      // ignore scheduling edge cases
    }
  }

  private triggerCinnabar(note: string, dur: string, requestedTime: number): void {
    if (!this.cinnabarSynth) return;
    try {
      this.cinnabarSynth.triggerAttackRelease(note, dur, this.nextSafeTime('cinnabar', requestedTime, 0.022));
    } catch {
      // ignore scheduling edge cases
    }
  }

  private triggerPaper(dur: string, requestedTime: number): void {
    if (!this.paperNoise) return;
    try {
      this.paperNoise.triggerAttackRelease(dur, this.nextSafeTime('paper', requestedTime, 0.024));
    } catch {
      // ignore scheduling edge cases
    }
  }

  private triggerCeladon(notes: string[], dur: string, requestedTime: number): void {
    if (!this.celadonSynth) return;
    try {
      this.celadonSynth.triggerAttackRelease(notes, dur, this.nextSafeTime('celadon', requestedTime, 0.008));
    } catch {
      // ignore scheduling edge cases
    }
  }

  private triggerBell(notes: string[], dur: string, requestedTime: number): void {
    if (!this.bellSynth) return;
    try {
      this.bellSynth.triggerAttackRelease(notes, dur, this.nextSafeTime('bell', requestedTime, 0.012));
    } catch {
      // ignore scheduling edge cases
    }
  }

  public playAttach(type: PropType): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    switch (type) {
      case 'coin':
        this.triggerCoin('C6', '16n', now);
        break;
      case 'celadon':
        this.triggerCeladon(['E6', 'B6'], '8n', now);
        break;
      case 'bamboo':
        this.triggerBamboo('G4', '32n', now);
        break;
      case 'cinnabar':
        this.triggerCinnabar('D3', '16n', now);
        break;
      case 'paper':
        this.triggerPaper('16n', now);
        break;
      case 'magnet':
        this.triggerCeladon(['A3', 'E4'], '16n', now);
        break;
    }
  }

  public playFling(mode: 'slim' | 'cannon'): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (mode === 'cannon') {
      // Crisp metallic wind-slice + heavy bronze launch thump
      this.triggerCinnabar('A2', '8n', now);
      this.triggerPaper('8n', now);
      this.triggerCoin('G5', '16n', now + 0.015);
    } else {
      this.triggerBamboo('D5', '32n', now);
      this.triggerPaper('32n', now);
    }
  }

  public playBounce(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCinnabar('G3', '8n', now);
    this.triggerCeladon(['D5'], '16n', now + 0.04);
  }

  public playGateBonk(): void {
    if (!this.unlocked || this.muted) return;
    this.triggerBamboo('C3', '16n', Tone.now());
  }

  public playShatter(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCoin('G4', '8n', now);
    this.triggerBamboo('E2', '8n', now);
    this.triggerPaper('8n', now + 0.03);
  }

  public playPuddleHeal(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCeladon(['G4'], '16n', now);
    this.triggerCeladon(['C5'], '16n', now + 0.08);
    this.triggerCeladon(['E5'], '8n', now + 0.16);
  }

  public playBronzeBell(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Classic Song bronze bell pentatonic chord + harmonic tail
    this.triggerBell(['D4', 'A4', 'E5'], '2n', now);
    this.triggerCoin('D5', '4n', now);
  }

  public playCheckpoint(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCeladon(['D5'], '16n', now);
    this.triggerCeladon(['A5'], '8n', now + 0.09);
  }

  public playPressurePlate(activated: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (activated) {
      // Heavy bronze-stone scale latch + warm jade chord
      this.triggerBamboo('A2', '8n', now);
      this.triggerCoin('A4', '16n', now + 0.02);
      this.triggerCeladon(['D5', 'A5'], '4n', now + 0.06);
    } else {
      this.triggerBamboo('E3', '16n', now);
    }
  }

  public playPlateTooLight(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerBamboo('F3', '32n', now);
    this.triggerBamboo('D3', '32n', now + 0.09);
  }

  public playSocketLock(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Heavy stone-into-mortise thud + ascending Song pentatonic chime!
    this.triggerBamboo('G2', '8n', now);
    this.triggerCoin('E5', '16n', now + 0.03);
    this.triggerCeladon(['D5', 'G5', 'A5'], '4n', now + 0.08);
    this.triggerBell(['D4'], '4n', now + 0.12);
  }

  public playValveSwitch(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Crisp bronze dragon-head gear clang + gust whoosh
    this.triggerCoin('B5', '16n', now);
    this.triggerPaper('8n', now + 0.02);
    this.triggerCeladon(['E5', 'B5'], '8n', now + 0.07);
  }

  public playGateSlide(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCinnabar('C2', '4n', now);
    this.triggerPaper('4n', now + 0.03);
  }

  public playCountdownTick(urgent = false): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Crisp Song guzheng wooden-pluck countdown tick (higher pitch in final second)
    this.triggerCeladon(urgent ? ['A5'] : ['E5'], '32n', now);
  }

  public playBumperBounce(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Resonant bronze-drum rebound thump + crisp pentatonic chime
    this.triggerCinnabar('A2', '16n', now);
    this.triggerCoin('E5', '16n', now + 0.01);
  }

  public playPortalWarp(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    // Ethereal ink-mirror harmonic shimmer
    this.triggerCeladon(['D5', 'A5', 'D6'], '8n', now);
    this.triggerPaper('16n', now + 0.02);
  }

  public playCrumble(dropped: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (dropped) {
      this.triggerBamboo('C3', '16n', now);
      this.triggerPaper('8n', now + 0.015);
    } else {
      this.triggerBamboo('A4', '32n', now);
    }
  }

  public playSequenceStep(stepIndex: number, complete: boolean): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    const scale = ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'];
    const note = scale[Math.min(scale.length - 1, Math.max(0, stepIndex))];
    if (complete) {
      this.triggerCeladon(['D5', 'A5', 'D6'], '4n', now);
      this.triggerBell(['D4'], '4n', now + 0.04);
    } else {
      this.triggerCeladon([note], '8n', now);
    }
  }

  public playSequenceError(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerBamboo('Eb3', '16n', now);
    this.triggerBamboo('C3', '8n', now + 0.08);
  }

  public playCounterweightMove(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerBamboo('G2', '8n', now);
    this.triggerCoin('G4', '16n', now + 0.04);
  }

  public playInkModeEnter(entering = true): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    if (entering) {
      // Zen Song guzheng harmonic swell entering slow-mo 「落墨」mode
      this.triggerCeladon(['D5', 'A5'], '8n', now);
      this.triggerPaper('16n', now + 0.02);
    } else {
      this.triggerCeladon(['A4', 'D5'], '16n', now);
    }
  }

  public playInkBrushFinish(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerPaper('16n', now);
    this.triggerBamboo('E4', '32n', now + 0.02);
  }

  public playInkCreate(
    kind: 'ink_bridge' | 'ink_wind' | 'ink_barrier' | 'ink_weight' | 'ink_trampoline'
  ): void {
    if (!this.unlocked || this.muted) return;
    // Offset cleanly after playInkBrushFinish() so brush swish + construct chime sequence naturally
    const onset = Tone.now() + 0.05;
    switch (kind) {
      case 'ink_bridge':
        // Resonant bamboo-timber arch growing across the chasm
        this.triggerBamboo('A3', '16n', onset);
        this.triggerCeladon(['D5', 'G5', 'A5'], '8n', onset + 0.04);
        break;
      case 'ink_wind':
        // Sweeping wind calligraphy whistle + airy shimmer
        this.triggerPaper('4n', onset);
        this.triggerCeladon(['E5', 'B5'], '8n', onset + 0.05);
        break;
      case 'ink_barrier':
        // Crisp Song celadon porcelain wall chime
        this.triggerCeladon(['G5', 'D6'], '8n', onset);
        this.triggerCoin('E5', '16n', onset + 0.02);
        break;
      case 'ink_weight':
        // Heavy carved inkstone seal thud + bronze resonance
        this.triggerCinnabar('F2', '8n', onset);
        this.triggerCoin('A4', '16n', onset + 0.03);
        break;
      case 'ink_trampoline':
        // Elastic cinnabar spring drum boom + bright chime
        this.triggerCinnabar('A2', '8n', onset);
        this.triggerCeladon(['E5', 'A5'], '8n', onset + 0.04);
        break;
    }
  }

  public playInkUndo(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerPaper('16n', now);
    this.triggerCeladon(['A5'], '16n', now);
    this.triggerCeladon(['E5'], '16n', now + 0.07);
  }

  public playInkRefill(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    this.triggerCeladon(['D5'], '16n', now);
    this.triggerCeladon(['G5'], '16n', now + 0.07);
    this.triggerCeladon(['D6'], '8n', now + 0.14);
  }

  public playVictory(): void {
    if (!this.unlocked || this.muted) return;
    const now = Tone.now();
    const notes = ['D5', 'E5', 'G5', 'A5', 'D6'];
    notes.forEach((n, idx) => {
      this.triggerCeladon([n], '4n', now + idx * 0.11);
    });
    this.triggerBell(['D4', 'A4'], '1n', now + 0.25);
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
