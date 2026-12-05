export type SoundEffect =
  | 'woodfish'
  | 'coffee'
  | 'coin'
  | 'panic'
  | 'bell'
  | 'paper'
  | 'shout'
  | 'pop'
  | 'talk'
  | 'news'
  | 'gunshot'
  | 'slash'
  | 'hit'
  | 'equip'
  | 'siren'
  | 'bike-bell'
  | 'cash'

const MUTE_KEY = 'night-desk:muted'

/** Lightweight procedural Web Audio synthesizer with zero external audio assets. */
export class SoundBoard {
  private ctx: AudioContext | null = null
  private _muted = false

  constructor() {
    try {
      this._muted = globalThis.sessionStorage?.getItem(MUTE_KEY) === '1'
    } catch {
      this._muted = false
    }
  }

  get muted(): boolean {
    return this._muted
  }

  setMuted(value: boolean): void {
    this._muted = value
    try {
      globalThis.sessionStorage?.setItem(MUTE_KEY, value ? '1' : '0')
    } catch {
      /* Session mute still works in memory. */
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted)
    return this._muted
  }

  private ensureContext(): AudioContext | null {
    if (this._muted) return null
    try {
      if (!this.ctx) {
        const AudioCtx = globalThis.AudioContext
          || (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AudioCtx) return null
        this.ctx = new AudioCtx()
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {})
      }
      return this.ctx
    } catch {
      return null
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
  ): void {
    const t0 = ctx.currentTime + startOffset
    const t1 = t0 + duration
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(startFreq, t0)
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1)
    }
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(Math.min(0.14, peakGain), t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t1)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t0)
    osc.stop(t1 + 0.02)
  }

  private noise(ctx: AudioContext, startOffset: number, duration: number, peakGain: number): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration))
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1800
    const gain = ctx.createGain()
    gain.gain.value = Math.min(0.12, peakGain)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    source.start(ctx.currentTime + startOffset)
  }

  play(effect: SoundEffect): void {
    try {
      const ctx = this.ensureContext()
      if (!ctx) return
      switch (effect) {
        case 'woodfish':
          this.tone(ctx, 'triangle', 420, 290, 0, 0.14, 0.13)
          this.tone(ctx, 'sine', 840, 620, 0, 0.045, 0.05)
          break
        case 'coffee':
          this.tone(ctx, 'sine', 523.25, 523.25, 0, 0.11, 0.09)
          this.tone(ctx, 'sine', 659.25, 783.99, 0.09, 0.16, 0.1)
          break
        case 'coin':
          this.tone(ctx, 'sine', 1760, 1790, 0, 0.22, 0.08)
          this.tone(ctx, 'sine', 2637, 2637, 0.03, 0.26, 0.06)
          break
        case 'panic':
          this.tone(ctx, 'sawtooth', 440, 690, 0, 0.18, 0.1)
          this.tone(ctx, 'sawtooth', 690, 420, 0.19, 0.18, 0.1)
          this.tone(ctx, 'sawtooth', 440, 720, 0.38, 0.22, 0.1)
          break
        case 'bell':
          this.tone(ctx, 'sine', 880, 876, 0, 0.45, 0.11)
          this.tone(ctx, 'sine', 1318.5, 1312, 0.01, 0.38, 0.05)
          break
        case 'paper':
          this.noise(ctx, 0, 0.16, 0.1)
          this.noise(ctx, 0.11, 0.14, 0.08)
          break
        case 'shout':
          this.tone(ctx, 'triangle', 540, 220, 0, 0.36, 0.11)
          this.noise(ctx, 0.03, 0.28, 0.06)
          break
        case 'pop':
          this.tone(ctx, 'sine', 190, 640, 0, 0.09, 0.12)
          this.noise(ctx, 0.08, 0.28, 0.08)
          break
        case 'talk':
          this.tone(ctx, 'sine', 490, 610, 0, 0.075, 0.06)
          break
        case 'news':
          this.tone(ctx, 'triangle', 587.33, 587.33, 0, 0.1, 0.1)
          this.tone(ctx, 'triangle', 783.99, 783.99, 0.09, 0.1, 0.1)
          this.tone(ctx, 'triangle', 1174.66, 1174.66, 0.18, 0.24, 0.11)
          break
        case 'gunshot':
          this.noise(ctx, 0, 0.14, 0.14)
          this.tone(ctx, 'sawtooth', 220, 55, 0, 0.13, 0.13)
          break
        case 'slash':
          this.noise(ctx, 0, 0.11, 0.12)
          this.tone(ctx, 'triangle', 720, 220, 0.01, 0.12, 0.1)
          break
        case 'hit':
          this.tone(ctx, 'triangle', 190, 68, 0, 0.1, 0.12)
          this.noise(ctx, 0, 0.06, 0.09)
          break
        case 'equip':
          this.tone(ctx, 'sine', 880, 1240, 0, 0.07, 0.08)
          break
        case 'siren':
          this.tone(ctx, 'sawtooth', 520, 880, 0, 0.22, 0.11)
          this.tone(ctx, 'sawtooth', 880, 520, 0.22, 0.24, 0.11)
          this.tone(ctx, 'sawtooth', 520, 880, 0.48, 0.24, 0.11)
          break
        case 'bike-bell':
          this.tone(ctx, 'sine', 2180, 2140, 0, 0.16, 0.11)
          this.tone(ctx, 'sine', 3280, 3220, 0, 0.14, 0.06)
          this.tone(ctx, 'sine', 2180, 2140, 0.11, 0.22, 0.11)
          this.tone(ctx, 'sine', 3280, 3220, 0.11, 0.18, 0.06)
          break
        case 'cash':
          this.tone(ctx, 'sine', 1046.5, 1046.5, 0, 0.07, 0.08)
          this.tone(ctx, 'sine', 1567.98, 1567.98, 0.055, 0.16, 0.09)
          break
      }
    } catch {
      /* Audio failures never interrupt gameplay. */
    }
  }
}
