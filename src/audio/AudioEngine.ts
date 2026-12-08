/**
 * Web Audio drum engine.
 *  - Every drum has a synthesized acoustic-style voice, so the app works with zero assets.
 *  - If /samples/<drumId>.wav (or .mp3/.ogg) exists, that sample replaces the synth voice.
 *  - Velocity → gain (squared curve) + brightness; articulations change the voice.
 *  - Open hi-hat is choked by closed hi-hat / pedal; cymbal "choke" cuts the crash.
 */
import { DRUM_IDS, type Articulation, type DrumId } from '../domain/drums';
import { hitBus } from './bus';

type Voice = { stop: (t: number) => void };

class Engine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private comp!: DynamicsCompressorNode;
  private noise!: AudioBuffer;
  private samples = new Map<DrumId, AudioBuffer>();
  private openHat: Voice | null = null;
  private crashVoices: Voice[] = [];
  volume = 0.9;

  /** Must be called from a user gesture (autoplay policy). */
  ensure(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.ratio.value = 4;
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.comp).connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      void this.loadSamples();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  /**
   * Optional real samples: public/samples/manifest.json maps drum ids to files,
   * e.g. {"snare": "snare.wav"}. Drums without a sample use the synth voice.
   */
  private async loadSamples() {
    const ctx = this.ctx!;
    const base = `${import.meta.env.BASE_URL}samples/`;
    let manifest: Partial<Record<DrumId, string>> = {};
    try {
      const r = await fetch(base + 'manifest.json');
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return;
      manifest = await r.json();
    } catch {
      return;
    }
    await Promise.all(DRUM_IDS.filter((id) => manifest[id]).map(async (id) => {
      try {
        const r = await fetch(base + manifest[id]);
        this.samples.set(id, await ctx.decodeAudioData(await r.arrayBuffer()));
      } catch { /* keep synth voice */ }
    }));
  }

  now(): number {
    return this.ensure().currentTime;
  }

  /** Play a hit now (when undefined) or at an AudioContext time. Emits a UI event at that time. */
  play(drum: DrumId, velocity: number, articulation: Articulation = 'normal', when?: number) {
    const ctx = this.ensure();
    const t = Math.max(when ?? ctx.currentTime, ctx.currentTime);
    let v = Math.max(1, Math.min(127, velocity)) / 127;
    if (articulation === 'accent') v = Math.min(1, v * 1.25);
    if (articulation === 'ghost') v = Math.min(v, 0.3);

    switch (articulation) {
      case 'flam':
        this.voice(drum, v * 0.45, 'normal', t - 0.028 < ctx.currentTime ? t : t - 0.028);
        this.voice(drum, v, 'normal', t);
        break;
      case 'buzz':
        for (let i = 0; i < 9; i++) this.voice(drum, v * (0.55 - i * 0.03), 'buzz', t + i * 0.018);
        break;
      case 'roll':
        for (let i = 0; i < 6; i++) this.voice(drum, v * (i % 2 ? 0.7 : 0.8), 'normal', t + i * 0.045);
        break;
      default:
        this.voice(drum, v, articulation, t);
    }

    const delay = Math.max(0, (t - ctx.currentTime) * 1000);
    const ev = { drum, velocity, articulation };
    if (delay < 4) hitBus.emit(ev);
    else setTimeout(() => hitBus.emit(ev), delay);
  }

  /** Metronome click. */
  click(accent: boolean, when?: number) {
    const ctx = this.ensure();
    const t = when ?? ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = accent ? 1760 : 1180;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  // ---------------------------------------------------------------- voices
  private voice(drum: DrumId, v: number, art: Articulation, t: number) {
    // chokes
    if (drum === 'hhClosed' || drum === 'hhPedal') { this.openHat?.stop(t); this.openHat = null; }
    if (drum === 'crashChoke') { this.crashVoices.forEach((c) => c.stop(t + 0.12)); this.crashVoices = []; }

    const sample = this.samples.get(drum);
    if (sample) {
      const vc = this.playSample(sample, v, t);
      if (drum === 'hhOpen' || drum === 'hhFootSplash') this.openHat = vc;
      if (drum === 'crash') this.crashVoices.push(vc);
      return;
    }

    const bright = 0.6 + v * 0.6;
    switch (drum) {
      case 'kick': return void this.kick(v, t, 55);
      case 'kick2': return void this.kick(v, t, 50);
      case 'snare':
        if (art === 'crossStick') return void this.crossStick(v, t);
        if (art === 'rim') { this.crossStick(v * 0.7, t); return void this.snare(v * 1.1, t, bright * 1.3); }
        return void this.snare(v, t, bright, art === 'buzz' ? 0.06 : 0.2);
      case 'tom1': return void this.tom(v, t, 220, art === 'rim');
      case 'tom2': return void this.tom(v, t, 175, art === 'rim');
      case 'tom3': return void this.tom(v, t, 140, art === 'rim');
      case 'tom4': return void this.tom(v, t, 105, art === 'rim');
      case 'tom5': return void this.tom(v, t, 82, art === 'rim');
      case 'hhClosed': return void this.metal(v * 0.8, t, 0.05, 7000, bright);
      case 'hhPedal': return void this.metal(v * 0.55, t, 0.04, 6000, 0.7);
      case 'hhOpen': this.openHat = this.metal(v * 0.8, t, 0.6, 6500, bright); return;
      case 'hhFootSplash': this.openHat = this.metal(v * 0.6, t, 0.35, 6000, bright); return;
      case 'ride': return void this.metal(v * 0.55, t, 1.8, 4500, bright, 0.25);
      case 'rideBell': return void this.bell(v, t, 0.9);
      case 'crash': this.crashVoices.push(this.metal(v * 0.9, t, 2.2, 3500, bright)); return;
      case 'crashChoke': return void this.metal(v * 0.9, t, 0.18, 3500, bright);
      case 'china': return void this.metal(v, t, 1.4, 2500, bright * 1.2, 0, 900);
      case 'splash': return void this.metal(v * 0.8, t, 0.7, 6000, bright);
      case 'cowbell': return void this.cowbell(v, t);
    }
  }

  private env(g: GainNode, t: number, peak: number, decay: number, attack = 0.001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  }

  private noiseSrc(t: number, dur: number) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
    return s;
  }

  private playSample(buf: AudioBuffer, v: number, t: number): Voice {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = v * v;
    s.connect(g).connect(this.master);
    s.start(t);
    return { stop: (at) => { g.gain.setTargetAtTime(0, at, 0.02); } };
  }

  private kick(v: number, t: number, base: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(base * 2.8, t);
    o.frequency.exponentialRampToValueAtTime(base, t + 0.06);
    this.env(g, t, v * v * 1.4, 0.45);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.5);
    // beater click
    const n = this.noiseSrc(t, 0.02);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3000;
    const ng = ctx.createGain(); this.env(ng, t, v * 0.25, 0.02);
    n.connect(f).connect(ng).connect(this.master);
  }

  private snare(v: number, t: number, bright: number, decay = 0.2) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.05);
    this.env(og, t, v * v * 0.7, 0.12);
    o.connect(og).connect(this.master);
    o.start(t); o.stop(t + 0.15);
    const n = this.noiseSrc(t, decay);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000 * bright;
    const ng = ctx.createGain(); this.env(ng, t, v * v * 0.9, decay);
    n.connect(hp).connect(lp).connect(ng).connect(this.master);
  }

  private crossStick(v: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(1700, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.02);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 3;
    this.env(g, t, v * 0.8, 0.05);
    o.connect(bp).connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.06);
  }

  private tom(v: number, t: number, freq: number, rim: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(freq * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
    const decay = 0.25 + (240 - freq) / 300;
    this.env(g, t, v * v * 1.0, decay);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + decay + 0.05);
    const n = this.noiseSrc(t, 0.05);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = rim ? 6000 : 2500;
    const ng = ctx.createGain(); this.env(ng, t, v * (rim ? 0.5 : 0.25), 0.05);
    n.connect(f).connect(ng).connect(this.master);
  }

  /** Cymbal/hat: inharmonic square partials + noise, high-passed. */
  private metal(v: number, t: number, decay: number, hp: number, bright: number, ping = 0, low = 0): Voice {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    this.env(out, t, v * v * 0.6, decay);
    const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = low || hp * 0.9;
    const peak = ctx.createBiquadFilter(); peak.type = 'peaking'; peak.frequency.value = 9000 * bright; peak.gain.value = 6;
    hpf.connect(peak).connect(out).connect(this.master);
    const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21];
    const oscs = ratios.map((r) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 40 * r * (1 + Math.random() * 0.01);
      const og = ctx.createGain(); og.gain.value = 0.18;
      o.connect(og).connect(hpf);
      o.start(t); o.stop(t + decay + 0.1);
      return o;
    });
    const n = this.noiseSrc(t, decay);
    const ng = ctx.createGain(); ng.gain.value = 0.7;
    n.connect(ng).connect(hpf);
    if (ping) {
      const p = ctx.createOscillator(); p.type = 'sine'; p.frequency.value = 3200;
      const pg = ctx.createGain(); this.env(pg, t, v * ping, 0.5);
      p.connect(pg).connect(this.master); p.start(t); p.stop(t + 0.6);
    }
    return {
      stop: (at) => {
        out.gain.cancelScheduledValues(at);
        out.gain.setTargetAtTime(0.0001, at, 0.015);
        oscs.forEach((o) => { try { o.stop(at + 0.1); } catch { /* already stopped */ } });
      },
    };
  }

  private bell(v: number, t: number, decay: number) {
    const ctx = this.ctx!;
    [1, 2.76, 5.4].forEach((r, i) => {
      const o = ctx.createOscillator(); o.frequency.value = 820 * r;
      const g = ctx.createGain(); this.env(g, t, v * v * (0.4 / (i + 1)), decay / (i + 1));
      o.connect(g).connect(this.master); o.start(t); o.stop(t + decay + 0.05);
    });
    this.metal(v * 0.3, t, 0.3, 5000, 1);
  }

  private cowbell(v: number, t: number) {
    const ctx = this.ctx!;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 2;
    const g = ctx.createGain(); this.env(g, t, v * v * 0.8, 0.35);
    bp.connect(g).connect(this.master);
    [540, 800].forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
      o.connect(bp); o.start(t); o.stop(t + 0.4);
    });
  }
}

export const audio = new Engine();
