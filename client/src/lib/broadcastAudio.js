/**
 * Royalty-Free / No-Copyright Procedural Sporty Broadcast Audio Engine.
 * Synthesizes energetic international sports-broadcast BGM (16-step sequencer:
 * kick, hi-hat/snare, driving bass, rhythmic arp, stadium pads) and transition
 * stinger SFX with the Web Audio API (zero copyright, zero external dependency,
 * works offline & on Vercel/OBS).
 */

// Pattern vocabulary (16 steps per bar). Values: 1 = hit, 0 = rest.
const KICK_FOUR = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
const KICK_PUSH = [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0]
const KICK_DRIVE = [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1]
const MIN = [0, 3, 7] // minor triad, relative to chord root
const MAJ = [0, 4, 7] // major triad, relative to chord root
const SNARE_BACKBEAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
const SNARE_GHOST = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0]
const HAT_OFFBEAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]
const HAT_SIXTEENTH = [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1]
// Bass: semitone offset from chord root (null = rest)
const BASS_OFFBEAT = [0, null, 12, null, 0, null, 12, 0, 0, null, 12, null, 0, 7, 12, null]
const BASS_GALLOP = [0, null, 0, 12, 0, null, 0, 7, 0, null, 0, 12, 0, null, 7, 10]
const BASS_ROLLING = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 7, 10, 12]
// Arp: index into extended chord tones (null = rest)
const ARP_RUN = [0, null, 1, 2, null, 3, 2, null, 1, null, 2, 3, 4, null, 3, 2]
const ARP_STAB = [0, null, null, 2, null, null, 3, null, 0, null, null, 2, null, 4, 3, null]
const ARP_SPIN = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1]

export const NO_COPYRIGHT_TRACKS = [
  {
    id: 'summit-horizon', // legacy id kept so stored settings stay valid
    title: 'Apex Ascent',
    artist: 'FPTI Broadcast Audio',
    genre: 'Sporty Anthem • No Copyright',
    bpm: 124,
    rootMidi: 57, // A3
    chords: [MIN, MAJ, MAJ, MAJ], // Am | F | C | G
    chordRoots: [0, -4, 3, -2],
    kick: KICK_FOUR, snare: SNARE_BACKBEAT, hat: HAT_OFFBEAT,
    bass: BASS_OFFBEAT, arp: ARP_RUN,
    bassWave: 'sawtooth', arpWave: 'square', padWave: 'sawtooth', cutoff: 3200
  },
  {
    id: 'vertical-rush',
    title: 'Vertical Rush',
    artist: 'FPTI Broadcast Audio',
    genre: 'Driving Electro • No Copyright',
    bpm: 136,
    rootMidi: 52, // E3
    chords: [MIN, MAJ, MAJ, MAJ],
    chordRoots: [0, -4, -2, -5],
    kick: KICK_PUSH, snare: SNARE_BACKBEAT, hat: HAT_SIXTEENTH,
    bass: BASS_GALLOP, arp: ARP_SPIN,
    bassWave: 'sawtooth', arpWave: 'sawtooth', padWave: 'square', cutoff: 3600
  },
  {
    id: 'final-crux',
    title: 'Final Crux',
    artist: 'FPTI Broadcast Audio',
    genre: 'Tense Cinematic Sport • No Copyright',
    bpm: 112,
    rootMidi: 50, // D3
    chords: [MIN, MAJ, MAJ, MAJ],
    chordRoots: [0, -2, -4, -7],
    kick: KICK_DRIVE, snare: SNARE_GHOST, hat: HAT_OFFBEAT,
    bass: BASS_ROLLING, arp: ARP_STAB,
    bassWave: 'sawtooth', arpWave: 'triangle', padWave: 'sawtooth', cutoff: 2600
  },
  {
    id: 'olympic-pulse',
    title: 'Olympic Pulse',
    artist: 'FPTI Broadcast Audio',
    genre: 'Stadium Fanfare • No Copyright',
    bpm: 128,
    rootMidi: 55, // G3
    chords: [MAJ, MAJ, MAJ, MIN],
    chordRoots: [0, 5, 7, -3],
    kick: KICK_FOUR, snare: SNARE_BACKBEAT, hat: HAT_SIXTEENTH,
    bass: BASS_OFFBEAT, arp: ARP_RUN,
    bassWave: 'square', arpWave: 'square', padWave: 'sawtooth', cutoff: 3400
  },
  {
    id: 'speed-ignition',
    title: 'Speed Ignition',
    artist: 'FPTI Broadcast Audio',
    genre: 'High-Octane Speed • No Copyright',
    bpm: 142,
    rootMidi: 53, // F3
    chords: [MIN, MAJ, MAJ, MAJ],
    chordRoots: [0, 3, 5, 7],
    kick: KICK_PUSH, snare: SNARE_GHOST, hat: HAT_SIXTEENTH,
    bass: BASS_GALLOP, arp: ARP_SPIN,
    bassWave: 'sawtooth', arpWave: 'sawtooth', padWave: 'square', cutoff: 4000
  }
]

export function getTrackMeta(trackId, customTitle = '', customUrl = '') {
  if (customUrl && String(customUrl).trim()) {
    return {
      id: 'custom',
      title: String(customTitle || '').trim() || 'Custom No-Copyright Track',
      artist: 'Custom Audio',
      genre: 'Royalty-Free Stream'
    }
  }
  return NO_COPYRIGHT_TRACKS.find((t) => t.id === trackId) || NO_COPYRIGHT_TRACKS[0]
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function getAudioCtor() {
  if (typeof window === 'undefined') return null
  return window.AudioContext || window.webkitAudioContext || null
}

function createNoiseBuffer(ctx, seconds = 1.5) {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
  return buffer
}

export class BroadcastBgmPlayer {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.filter = null
    this.drumBus = null
    this.noiseBuffer = null
    this.stepTimer = null
    this.audioEl = null
    this.isPlaying = false
    this.currentTrackId = null
    this.currentCustomUrl = ''
    this.volume = 0.35
    this.step = 0
    this.nextStepTime = 0
  }

  _ensureCtx() {
    const AudioCtx = getAudioCtor()
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this.volume
      const comp = this.ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.ratio.value = 4
      comp.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)

      this.filter = this.ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.frequency.value = 3200
      this.filter.Q.value = 0.9
      this.filter.connect(comp)

      this.drumBus = this.ctx.createGain()
      this.drumBus.gain.value = 1
      this.drumBus.connect(comp)

      this.noiseBuffer = createNoiseBuffer(this.ctx)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  _playNote(freq, startTime, duration, gainVal, wave = 'triangle', attack = 0.01) {
    if (!this.ctx || !this.filter) return
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(freq, startTime)
    g.gain.setValueAtTime(0.0001, startTime)
    g.gain.linearRampToValueAtTime(gainVal, startTime + Math.min(attack, duration * 0.3))
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)
    osc.connect(g)
    g.connect(this.filter)
    osc.start(startTime)
    osc.stop(startTime + duration + 0.02)
  }

  _kick(t) {
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(165, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.95, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    osc.connect(g)
    g.connect(this.drumBus)
    osc.start(t)
    osc.stop(t + 0.28)
  }

  _noiseHit(t, { type, freq, q = 0.8, dur, gain }) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f)
    f.connect(g)
    g.connect(this.drumBus)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.02)
  }

  _scheduleStep(track, stepIndex, t, stepSec) {
    const bar = Math.floor(stepIndex / 16)
    const s = stepIndex % 16
    const chordIdx = bar % track.chords.length
    const chord = track.chords[chordIdx]
    const root = track.rootMidi + track.chordRoots[chordIdx]

    if (track.kick[s]) this._kick(t)
    if (track.snare[s]) {
      this._noiseHit(t, { type: 'bandpass', freq: 1900, q: 0.7, dur: 0.16, gain: 0.5 })
      this._playNote(midiToFreq(root + 12), t, 0.09, 0.05, 'triangle', 0.002)
    }
    if (track.hat[s]) {
      const accent = s % 4 === 2
      this._noiseHit(t, { type: 'highpass', freq: 7200, q: 0.6, dur: accent ? 0.09 : 0.045, gain: accent ? 0.3 : 0.18 })
    }
    // Pre-bar-4 snare roll for build-up energy
    if (chordIdx === track.chords.length - 1 && s >= 12) {
      this._noiseHit(t, { type: 'bandpass', freq: 2400, q: 0.8, dur: 0.06, gain: 0.22 })
    }

    // Driving synth bass
    const bassOff = track.bass[s]
    if (bassOff !== null && bassOff !== undefined) {
      this._playNote(midiToFreq(root - 12 + bassOff), t, stepSec * 1.7, 0.2, track.bassWave, 0.005)
    }

    // Energetic rhythmic arp (two octaves of chord tones)
    const arpIdx = track.arp[s]
    if (arpIdx !== null && arpIdx !== undefined) {
      const tone = chord[arpIdx % chord.length] + 12 * Math.floor(arpIdx / chord.length)
      this._playNote(midiToFreq(root + 12 + tone), t, stepSec * 1.5, 0.07, track.arpWave, 0.004)
    }

    // Stadium pad chord at bar start
    if (s === 0) {
      const barSec = stepSec * 16
      chord.forEach((m) => {
        this._playNote(midiToFreq(root + m), t, barSec * 0.96, 0.045, track.padWave, 0.08)
      })
      // Crash accent at phrase start
      if (chordIdx === 0) this._noiseHit(t, { type: 'highpass', freq: 5200, q: 0.5, dur: 0.9, gain: 0.2 })
    }
  }

  start(trackId = 'summit-horizon', volume = 0.35, customUrl = '') {
    const cleanUrl = String(customUrl || '').trim()
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0.35))

    if (
      this.isPlaying &&
      this.currentTrackId === trackId &&
      this.currentCustomUrl === cleanUrl
    ) {
      this.setVolume(this.volume)
      return
    }

    this.stop()
    this.isPlaying = true
    this.currentTrackId = trackId
    this.currentCustomUrl = cleanUrl
    this.step = 0

    if (cleanUrl) {
      try {
        const audio = new Audio(cleanUrl)
        audio.loop = true
        audio.volume = this.volume
        audio.crossOrigin = 'anonymous'
        audio.play().catch(() => {})
        this.audioEl = audio
        return
      } catch {
        // Fallback to synth track if custom URL fails
      }
    }

    const ctx = this._ensureCtx()
    if (!ctx) return
    const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === trackId) || NO_COPYRIGHT_TRACKS[0]
    this.filter.frequency.setValueAtTime(track.cutoff, ctx.currentTime)
    this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime)

    const stepMs = (60 / track.bpm / 4) * 1000 // 16th-note grid
    const stepSec = stepMs / 1000
    this.nextStepTime = ctx.currentTime + 0.05

    // Lookahead scheduler keeps the groove tight despite timer jitter.
    const pump = () => {
      if (!this.isPlaying || !this.ctx) return
      while (this.nextStepTime < this.ctx.currentTime + 0.18) {
        this._scheduleStep(track, this.step, this.nextStepTime, stepSec)
        this.nextStepTime += stepSec
        this.step += 1
      }
    }

    pump()
    this.stepTimer = setInterval(pump, 25)
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0))
    if (this.audioEl) {
      this.audioEl.volume = this.volume
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.06)
    }
  }

  stop() {
    this.isPlaying = false
    if (this.stepTimer) {
      clearInterval(this.stepTimer)
      this.stepTimer = null
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause()
        this.audioEl.src = ''
      } catch {}
      this.audioEl = null
    }
  }
}

// ---------------------------------------------------------------------------
// Transition stinger SFX
// ---------------------------------------------------------------------------

const STINGER_CHORDS = {
  gold: [196.0, 293.66, 440.0, 493.88], // G3 D4 A4 B4 — warm championship brass/synth stab
  crimson: [138.59, 207.65, 311.13], // C#3 G#3 D#4 — tense replay stab
  cobalt: [146.83, 220.0, 329.63] // D3 A3 E4 — modern FIFA/ESPN live broadcast stab
}

let stingerCtx = null

function getStingerCtx() {
  const AudioCtx = getAudioCtor()
  if (!AudioCtx) return null
  if (!stingerCtx || stingerCtx.state === 'closed') stingerCtx = new AudioCtx()
  if (stingerCtx.state === 'suspended') stingerCtx.resume().catch(() => {})
  return stingerCtx
}

const STINGER_STYLE_TIMING = {
  'diagonal-wipe': 0.5,
  'replay-wipe': 0.55,
  'kinetic-slam': 0.38,
  'peak-reveal': 0.6,
  'center-split': 0.45,
  'vertical-shutter': 0.45,
  'shutter-split': 0.45,
  fade: 0.5
}

/**
 * Plays a modern sports-broadcast stinger SFX:
 * stereo wide pre-impact whoosh -> tight breath gap -> layered sub+mid+snap impact ->
 * warm detuned chord stab -> smooth downward air tail.
 */
export function playStingerSfx({ style, variant, accent, volume = 0.55, muted = false, cutSeconds } = {}) {
  const level = Math.max(0, Math.min(1, Number(volume)))
  if (muted || !Number.isFinite(level) || level <= 0) return
  try {
    const ctx = getStingerCtx()
    if (!ctx) return
    const schedule = () => {
      if (ctx.state !== 'running') return
      const t0 = ctx.currentTime + 0.02
      const hit = t0 + (Number.isFinite(cutSeconds) && cutSeconds > 0.1 ? cutSeconds : STINGER_STYLE_TIMING[style] ?? 0.5)
      const rise = Math.max(0.12, hit - t0)

      const isGold = accent === 'gold' || variant === 'highlight'
      const isReplay = !isGold && (accent === 'crimson' || variant === 'replay-enter' || variant === 'replay')
      const chord = isGold ? STINGER_CHORDS.gold : isReplay ? STINGER_CHORDS.crimson : STINGER_CHORDS.cobalt

      const out = ctx.createGain()
      out.gain.value = level
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.ratio.value = 6
      out.connect(comp)
      comp.connect(ctx.destination)

      const routePan = (node, pan) => {
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner()
          panner.pan.value = pan
          node.connect(panner)
          panner.connect(out)
        } else {
          node.connect(out)
        }
      }

      // 1. Stereo Wide Pre-Impact Whoosh with tight 25ms breath gap before impact
      const breath = Math.max(t0 + 0.05, hit - 0.025)
      ;[-0.55, 0.55].forEach((pan, idx) => {
        const noise = ctx.createBufferSource()
        noise.buffer = createNoiseBuffer(ctx, rise + 0.15)
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.Q.value = 1.6
        bp.frequency.setValueAtTime(idx === 0 ? 220 : 280, t0)
        bp.frequency.exponentialRampToValueAtTime(idx === 0 ? 5200 : 6200, breath)
        const wg = ctx.createGain()
        wg.gain.setValueAtTime(0.0001, t0)
        wg.gain.exponentialRampToValueAtTime(0.45, breath - 0.01)
        wg.gain.exponentialRampToValueAtTime(0.0001, hit)
        noise.connect(bp)
        bp.connect(wg)
        routePan(wg, pan)
        noise.start(t0)
        noise.stop(hit + 0.05)
      })

      // 2a. Sub-bass impact drop (115Hz -> 34Hz)
      const sub = ctx.createOscillator()
      const sg = ctx.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(115, hit)
      sub.frequency.exponentialRampToValueAtTime(34, hit + 0.18)
      sg.gain.setValueAtTime(0.0001, hit - 0.004)
      sg.gain.exponentialRampToValueAtTime(0.95, hit + 0.008)
      sg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.45)
      sub.connect(sg)
      sg.connect(out)
      sub.start(hit - 0.004)
      sub.stop(hit + 0.5)

      // 2b. Mid-body punch (triangle 340Hz -> 88Hz over 65ms)
      const mid = ctx.createOscillator()
      const mg = ctx.createGain()
      mid.type = 'triangle'
      mid.frequency.setValueAtTime(340, hit)
      mid.frequency.exponentialRampToValueAtTime(88, hit + 0.065)
      mg.gain.setValueAtTime(0.0001, hit)
      mg.gain.exponentialRampToValueAtTime(0.55, hit + 0.005)
      mg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.12)
      mid.connect(mg)
      mg.connect(out)
      mid.start(hit)
      mid.stop(hit + 0.14)

      // 2c. Crisp 2.4kHz transient snap
      const snap = ctx.createBufferSource()
      snap.buffer = createNoiseBuffer(ctx, 0.12)
      const snapBp = ctx.createBiquadFilter()
      snapBp.type = 'bandpass'
      snapBp.Q.value = 1.8
      snapBp.frequency.value = 2400
      const cg = ctx.createGain()
      cg.gain.setValueAtTime(0.55, hit)
      cg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.09)
      snap.connect(snapBp)
      snapBp.connect(cg)
      cg.connect(out)
      snap.start(hit)
      snap.stop(hit + 0.11)

      // 3. Warm Detuned Broadcast Chord Stab (sawtooth + triangle, sweeping lowpass)
      const chordBus = ctx.createGain()
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.Q.value = 0.85
      lp.frequency.setValueAtTime(3200, hit)
      lp.frequency.exponentialRampToValueAtTime(850, hit + 0.55)
      chordBus.connect(lp)
      lp.connect(out)

      chord.forEach((freq, i) => {
        ;[-5, 5].forEach((cents, detuneIdx) => {
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = detuneIdx === 0 ? 'sawtooth' : 'triangle'
          osc.frequency.setValueAtTime(freq, hit)
          osc.detune.setValueAtTime(cents, hit)
          const peak = (0.14 / (1 + i * 0.25))
          g.gain.setValueAtTime(0.0001, hit)
          g.gain.exponentialRampToValueAtTime(peak, hit + 0.014)
          g.gain.exponentialRampToValueAtTime(0.0001, hit + 0.62)
          osc.connect(g)
          g.connect(chordBus)
          osc.start(hit)
          osc.stop(hit + 0.66)
        })
      })

      // 4. Smooth downward air-tail whoosh
      const tail = ctx.createBufferSource()
      tail.buffer = createNoiseBuffer(ctx, 0.45)
      const tailLp = ctx.createBiquadFilter()
      tailLp.type = 'lowpass'
      tailLp.frequency.setValueAtTime(2800, hit + 0.08)
      tailLp.frequency.exponentialRampToValueAtTime(320, hit + 0.45)
      const tg = ctx.createGain()
      tg.gain.setValueAtTime(0.0001, hit + 0.08)
      tg.gain.exponentialRampToValueAtTime(0.22, hit + 0.14)
      tg.gain.exponentialRampToValueAtTime(0.0001, hit + 0.45)
      tail.connect(tailLp)
      tailLp.connect(tg)
      tg.connect(out)
      tail.start(hit + 0.08)
      tail.stop(hit + 0.48)
    }
    if (ctx.state === 'running') {
      schedule()
    } else if (typeof ctx.resume === 'function') {
      ctx.resume().then(schedule).catch(() => {})
    }
  } catch {
    // AudioContext blocked by autoplay policy or unavailable: stay silent.
  }
}
