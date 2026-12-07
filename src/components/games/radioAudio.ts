/**
 * A tiny car radio made with Web Audio: static between stations, and a handful of
 * stations whose music is generated on the fly (no recordings).
 */

export type Genre = 'folk' | 'carol' | 'pop' | 'classical' | 'news' | 'sport';

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class RadioEngine {
  private ctx: AudioContext;
  private master: GainNode;
  private noiseGain: GainNode;
  private stationGain: GainNode;
  private noiseBuf: AudioBuffer;
  private timer = 0;
  private genre: Genre | null = null;
  private step = 0;
  private nextAt = 0;
  private crowd: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** An uploaded recording that plays on the folk station instead of the generated horă. */
  private song: HTMLAudioElement | null = null;

  constructor() {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);

    // White noise, looped, filtered into radio hiss.
    this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2400;
    band.Q.value = 0.5;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.12;
    noise.connect(band).connect(this.noiseGain).connect(this.master);
    noise.start();

    // Stations go through a slightly "radio" band filter.
    const tone = this.ctx.createBiquadFilter();
    tone.type = 'bandpass';
    tone.frequency.value = 1400;
    tone.Q.value = 0.35;
    this.stationGain = this.ctx.createGain();
    this.stationGain.gain.value = 0;
    this.stationGain.connect(tone).connect(this.master);

    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  /** Use a real recording (URL) for the folk station. */
  setSong(url: string | null) {
    if (this.song) {
      this.song.pause();
      this.song = null;
    }
    if (!url) return;
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.src = url;
    el.loop = true;
    el.preload = 'auto';
    this.ctx.createMediaElementSource(el).connect(this.stationGain);
    this.song = el;
    if (this.genre === 'folk') void el.play().catch(() => {});
  }

  /** Which station is (nearest) on the dial, and how clearly (0–1). */
  tune(genre: Genre | null, clarity: number) {
    const t = this.ctx.currentTime;
    if (genre !== this.genre) {
      this.genre = genre;
      this.step = 0;
      this.nextAt = t + 0.05;
      this.setCrowd(genre === 'sport');
      if (this.song) {
        if (genre === 'folk') void this.song.play().catch(() => {});
        else this.song.pause();
      }
    }
    this.stationGain.gain.setTargetAtTime(genre ? 0.55 * clarity : 0, t, 0.05);
    this.noiseGain.gain.setTargetAtTime(0.03 + 0.16 * (1 - clarity), t, 0.05);
  }

  resume() {
    void this.ctx.resume();
  }

  close() {
    window.clearInterval(this.timer);
    this.song?.pause();
    void this.ctx.close();
  }

  // ---- scheduling ----------------------------------------------------------

  private schedule() {
    if (!this.genre || (this.genre === 'folk' && this.song)) return;
    const ahead = this.ctx.currentTime + 0.25;
    while (this.nextAt < ahead) {
      const dur = this.play(this.genre, this.step, this.nextAt);
      this.step += 1;
      this.nextAt += dur;
    }
  }

  /** Plays one step of a genre at time t; returns the step length in seconds. */
  private play(g: Genre, step: number, t: number): number {
    switch (g) {
      case 'folk': {
        // A fast horă: fiddle melody over an "oom-pah" accordion, in D with a Romanian sharp 4th/flat 2nd flavour.
        const tune = [74, 78, 79, 81, 81, 79, 78, 75, 74, 75, 78, 79, 81, 82, 81, 79, 78, 79, 81, 82, 84, 82, 81, 79, 78, 75, 74, 75, 74, 0, 74, 0];
        const n = tune[step % tune.length];
        if (n) this.fiddle(mtof(n), t, 0.17);
        if (step % 2 === 0) this.tone(step % 4 === 0 ? mtof(50) : mtof(57), t, 0.14, 'triangle', 0.22);
        else [62, 66, 69].forEach((m) => this.tone(mtof(m), t, 0.1, 'square', 0.035));
        return 0.19;
      }
      case 'carol': {
        // Jingle bells on bells.
        const tune = [76, 76, 76, 0, 76, 76, 76, 0, 76, 79, 72, 74, 76, 0, 0, 0];
        const n = tune[step % tune.length];
        if (n) this.bell(mtof(n), t);
        if (step % 4 === 0) this.tone(mtof(48), t, 0.4, 'sine', 0.15);
        return 0.22;
      }
      case 'pop': {
        // Four on the floor, offbeat hats, a bouncy bass.
        if (step % 4 === 0) this.kick(t);
        if (step % 8 === 4) this.snare(t);
        if (step % 2 === 1) this.hat(t);
        const bass = [45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 50, 43, 40, 40, 47, 40];
        this.tone(mtof(bass[step % 16]), t, 0.1, 'sawtooth', 0.08);
        if (step % 4 === 2) [69, 72, 76].forEach((m) => this.tone(mtof(m + (Math.floor(step / 16) % 2 ? -4 : 0)), t, 0.18, 'triangle', 0.04));
        return 0.125;
      }
      case 'classical': {
        // Slow broken chords.
        const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
        const c = chords[Math.floor(step / 8) % chords.length];
        this.tone(mtof(c[step % 4] + (step % 8 >= 4 ? 12 : 0)), t, 0.9, 'triangle', 0.09);
        return 0.3;
      }
      case 'news':
      case 'sport': {
        // Talking: syllables of filtered noise and a wobbling voice tone, with pauses.
        const fast = g === 'sport';
        const pause = step % (fast ? 11 : 7) === 0;
        if (!pause) this.syllable(t, fast);
        if (g === 'news' && step % 60 === 0) {
          this.tone(mtof(88), t, 0.12, 'sine', 0.12);
          this.tone(mtof(88), t + 0.18, 0.12, 'sine', 0.12);
        }
        return pause ? 0.35 : fast ? 0.09 : 0.13;
      }
    }
  }

  // ---- voices -------------------------------------------------------------

  private env(gain: GainNode, t: number, dur: number, peak: number, attack = 0.01) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, peak: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    this.env(g, t, dur, peak);
    o.connect(g).connect(this.stationGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private fiddle(freq: number, t: number, dur: number) {
    const o = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const depth = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    lfo.frequency.value = 6.5;
    depth.gain.value = freq * 0.012;
    lfo.connect(depth).connect(o.frequency);
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    this.env(g, t, dur, 0.13, 0.02);
    o.connect(lp).connect(g).connect(this.stationGain);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  private bell(freq: number, t: number) {
    [1, 2.76, 5.4].forEach((k, i) => this.tone(freq * k, t, 0.6 / (i + 1), 'sine', 0.12 / (i + 1)));
  }

  private noiseHit(t: number, dur: number, type: BiquadFilterType, f: number, peak: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = f;
    const g = this.ctx.createGain();
    this.env(g, t, dur, peak, 0.003);
    src.connect(filt).connect(g).connect(this.stationGain);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private kick(t: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.16, 0.45, 0.003);
    o.connect(g).connect(this.stationGain);
    o.start(t);
    o.stop(t + 0.2);
  }
  private snare(t: number) {
    this.noiseHit(t, 0.14, 'bandpass', 1800, 0.25);
  }
  private hat(t: number) {
    this.noiseHit(t, 0.04, 'highpass', 7000, 0.12);
  }

  private syllable(t: number, fast: boolean) {
    const base = fast ? 210 : 140;
    const dur = (fast ? 0.07 : 0.1) + Math.random() * 0.04;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * (0.85 + Math.random() * 0.3), t);
    o.frequency.linearRampToValueAtTime(base * (0.8 + Math.random() * 0.4), t + dur);
    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 500 + Math.random() * 1200;
    formant.Q.value = 4;
    this.env(g, t, dur, fast ? 0.3 : 0.25, 0.015);
    o.connect(formant).connect(g).connect(this.stationGain);
    o.start(t);
    o.stop(t + dur + 0.05);
    if (Math.random() < 0.4) this.noiseHit(t + dur * 0.6, 0.04, 'highpass', 4000, 0.05);
  }

  /** A crowd roar under the sports commentary. */
  private setCrowd(on: boolean) {
    if (this.crowd) {
      this.crowd.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      const old = this.crowd.src;
      window.setTimeout(() => old.stop(), 400);
      this.crowd = null;
    }
    if (!on) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.18;
    src.connect(lp).connect(gain).connect(this.stationGain);
    src.start();
    this.crowd = { src, gain };
  }
}
