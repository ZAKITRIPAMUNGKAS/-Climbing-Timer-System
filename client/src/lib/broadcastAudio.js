/**
 * Royalty-Free / No-Copyright Procedural Broadcast BGM Engine + Custom URL Player.
 * Synthesizes clean, warm, non-intrusive broadcast music using Web Audio API
 * (zero copyright, zero external CDN dependency, works offline & on Vercel/OBS).
 */

export const NO_COPYRIGHT_TRACKS = [
  {
    id: 'summit-horizon',
    title: 'Summit Horizon',
    artist: 'FPTI Broadcast Audio',
    genre: 'Chill Ambient • No Copyright',
    bpm: 92,
    rootMidi: 57, // A3
    scale: [0, 3, 5, 7, 10], // A minor pentatonic
    chords: [
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 64], // Fmaj7
      [48, 52, 55, 59], // Cmaj7
      [55, 59, 62, 67]  // G6
    ],
    arpPattern: [0, 2, 1, 3, 2, 3, 1, 2],
    wave: 'triangle',
    padWave: 'sine',
    cutoff: 1400
  },
  {
    id: 'velocity-pulse',
    title: 'Velocity Pulse',
    artist: 'FPTI Broadcast Audio',
    genre: 'Energetic Sport • No Copyright',
    bpm: 118,
    rootMidi: 52, // E3
    scale: [0, 2, 4, 7, 9],
    chords: [
      [52, 55, 59, 62], // Em7
      [48, 52, 55, 59], // Cmaj7
      [55, 59, 62, 66], // Gmaj7
      [50, 54, 57, 62]  // Dadd9
    ],
    arpPattern: [0, 1, 2, 3, 2, 1, 3, 2],
    wave: 'sawtooth',
    padWave: 'triangle',
    cutoff: 1700
  },
  {
    id: 'chalk-focus',
    title: 'Chalk & Focus',
    artist: 'FPTI Broadcast Audio',
    genre: 'Lo-Fi Warm • No Copyright',
    bpm: 84,
    rootMidi: 50, // D3
    scale: [0, 3, 5, 7, 10],
    chords: [
      [50, 53, 57, 60], // Dm7
      [55, 58, 62, 65], // Gm7
      [48, 52, 55, 58], // C7
      [53, 57, 60, 64]  // Fmaj7
    ],
    arpPattern: [0, 2, 3, 1, 2, 0, 3, 1],
    wave: 'sine',
    padWave: 'sine',
    cutoff: 1100
  },
  {
    id: 'victory-lap',
    title: 'Victory Lap',
    artist: 'FPTI Broadcast Audio',
    genre: 'Upbeat Theme • No Copyright',
    bpm: 110,
    rootMidi: 55, // G3
    scale: [0, 2, 4, 7, 9],
    chords: [
      [55, 59, 62, 66], // Gmaj7
      [50, 54, 57, 61], // Dmaj7
      [52, 55, 59, 62], // Em7
      [48, 52, 55, 59]  // Cmaj7
    ],
    arpPattern: [0, 1, 3, 2, 0, 2, 3, 1],
    wave: 'triangle',
    padWave: 'triangle',
    cutoff: 1600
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

export class BroadcastBgmPlayer {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.filter = null
    this.stepTimer = null
    this.audioEl = null
    this.isPlaying = false
    this.currentTrackId = null
    this.currentCustomUrl = ''
    this.volume = 0.35
    this.step = 0
  }

  _ensureCtx() {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this.volume
      this.filter = this.ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.frequency.value = 1400
      this.filter.Q.value = 0.7
      this.filter.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  _playNote(freq, startTime, duration, gainVal, wave = 'triangle') {
    if (!this.ctx || !this.filter) return
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(freq, startTime)

    g.gain.setValueAtTime(0.0001, startTime)
    g.gain.linearRampToValueAtTime(gainVal, startTime + Math.min(0.04, duration * 0.2))
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

    osc.connect(g)
    g.connect(this.filter)
    osc.start(startTime)
    osc.stop(startTime + duration + 0.02)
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

    const stepMs = Math.round((60 / track.bpm / 2) * 1000) // eighth-note grid
    const tick = () => {
      if (!this.isPlaying || !this.ctx) return
      const now = this.ctx.currentTime + 0.02
      const barStep = this.step % 8
      const chordIdx = Math.floor(this.step / 8) % track.chords.length
      const chord = track.chords[chordIdx]

      // Warm chord pad + bass on beat 1 of each bar
      if (barStep === 0) {
        const barSec = (stepMs * 8) / 1000
        this._playNote(midiToFreq(chord[0] - 12), now, barSec * 0.92, 0.22, 'sine')
        chord.forEach((m) => {
          this._playNote(midiToFreq(m), now, barSec * 0.9, 0.065, track.padWave)
        })
      }

      // Soft bass pulse on beat 3
      if (barStep === 4) {
        const halfSec = (stepMs * 4) / 1000
        this._playNote(midiToFreq(chord[0] - 12), now, halfSec * 0.85, 0.14, 'sine')
      }

      // Gentle melodic pluck/arp
      const arpNoteIdx = track.arpPattern[barStep] ?? 0
      const arpMidi = chord[arpNoteIdx % chord.length] + (barStep % 4 === 2 ? 12 : 0)
      const noteSec = (stepMs * 1.4) / 1000
      this._playNote(midiToFreq(arpMidi), now, noteSec, 0.09, track.wave)

      this.step += 1
    }

    tick()
    this.stepTimer = setInterval(tick, stepMs)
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
