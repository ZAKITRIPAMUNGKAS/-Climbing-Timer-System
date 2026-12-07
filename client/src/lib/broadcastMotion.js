/**
 * Shared Broadcast Motion Tokens & Stinger Transition Registry
 * Consistent 60fps timing across BroadcastControlPage & MasterStageOverlay
 */

export const EASE = {
  out: [0.16, 1, 0.3, 1],
  data: [0.22, 1, 0.36, 1],
  in: [0.7, 0, 0.84, 0],
  inOut: [0.76, 0, 0.24, 1]
}

export const GSAP_EASE = {
  out: 'power4.out',
  data: 'power3.out',
  inOut: 'expo.inOut',
  in: 'power3.in',
  snap: 'back.out(1.4)'
}

export const DUR = {
  tick: 0.2,
  micro: 0.24,
  plate: 0.38,
  card: 0.42,
  exit: 0.22
}

export const SPRING = {
  rank: { type: 'spring', stiffness: 520, damping: 44, mass: 0.9 },
  stamp: { type: 'spring', stiffness: 700, damping: 28 },
  podium: { type: 'spring', stiffness: 420, damping: 32 }
}

// Unified speed presets (normalises legacy 'dramatic' -> 'cinematic')
export const STINGER_SPEEDS = {
  fast: 817,
  normal: 900,
  cinematic: 1320,
  dramatic: 1320
}

export const SPEED_MULTIPLIERS = {
  fast: 0.78,
  normal: 1,
  cinematic: 1.46,
  dramatic: 1.46
}

export function normalizeStingerSpeed(speed) {
  if (speed === 'fast') return 'fast'
  if (speed === 'cinematic' || speed === 'dramatic') return 'cinematic'
  return 'normal'
}

export const STINGER_STYLES = {
  'diagonal-wipe': { label: 'Diagonal Optical Wipe', category: 'blade' },
  'vertical-shutter': { label: 'Vertical Aero Shutter', category: 'shutter' },
  'shutter-split': { label: 'Vertical Aero Shutter', category: 'shutter' },
  'center-split': { label: 'Center Split Aperture', category: 'split' },
  'fade': { label: 'Optical Dissolve Matte', category: 'fade' },
  'peak-reveal': { label: 'Summit Geometric Reveal', category: 'peak' },
  'kinetic-slam': { label: 'Kinetic Impact Slam', category: 'slam' },
  'replay-wipe': { label: 'Broadcast Replay Sting', category: 'replay' }
}

/**
 * Returns frame-aligned timings (at 60Hz) guaranteeing >= 2 opaque frames around layout swap `cutMs`.
 */
export function resolveStingerTiming(style = 'diagonal-wipe', speed = 'normal') {
  const normSpeed = normalizeStingerSpeed(speed)
  const isReplay = style === 'replay-wipe'
  const base = {
    replay: { coverMs: 420, cutMs: 650, revealMs: 900, totalMs: 1400 },
    fast: { coverMs: 360, cutMs: 550, revealMs: 750, totalMs: 1180 },
    standard: { coverMs: 420, cutMs: 650, revealMs: 900, totalMs: 1400 }
  }[isReplay ? 'replay' : normSpeed === 'fast' ? 'fast' : 'standard']
  const mult = SPEED_MULTIPLIERS[normSpeed] || 1
  const roundFrame = (ms) => Math.max(17, Math.round((ms * mult) / 16.6667) * 16.6667)
  const coverMs = Math.round(roundFrame(base.coverMs))
  const cutMs = Math.max(coverMs + 50, Math.round(roundFrame(base.cutMs)))
  const revealMs = Math.max(cutMs + 100, Math.round(roundFrame(base.revealMs)))
  const totalMs = Math.max(revealMs + 250, Math.round(roundFrame(base.totalMs)))
  return { normSpeed, coverMs, cutMs, revealMs, totalMs }
}

export const BROADCAST_LOCALES = {
  id: {
    leaderboard: 'KLASEMEN SEMENTARA',
    standings: 'KLASEMEN',
    startList: 'DAFTAR START',
    athlete: 'ATLET',
    score: 'SKOR',
    time: 'WAKTU',
    awaiting: 'Menunggu hasil resmi...',
    loading: 'Menyinkronkan data...'
  },
  en: {
    leaderboard: 'LEADERBOARD',
    standings: 'STANDINGS',
    startList: 'START LIST',
    athlete: 'ATHLETE',
    score: 'SCORE',
    time: 'TIME',
    awaiting: 'Awaiting official results...',
    loading: 'Synchronizing telemetry...'
  }
}
