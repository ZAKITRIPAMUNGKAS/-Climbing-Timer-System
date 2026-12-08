import { useEffect, useId, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw, Star, Play } from 'lucide-react'
import { EASE, DUR } from '../../lib/broadcastMotion'

// ============================================================================
// BRAND TOKENS
// ============================================================================

export const COBALT = '#0E63D9'
export const COBALT_DEEP = '#084499'
export const COBALT_MID = '#094BA8'

export const RIBBON_PALETTE = {
  cobalt: '#0E63D9',
  cobaltGrad: 'linear-gradient(118deg, #1678FA 0%, #0E63D9 48%, #094BA8 48.2%, #084499 100%)',
  gold: '#FFCA14',
  goldGrad: 'linear-gradient(118deg, #FFD63B 0%, #FFCA14 52%, #E5AC00 52.2%, #DCA200 100%)',
  gunmetal: '#2E3640',
  gunmetalGrad: 'linear-gradient(118deg, #3A434F 0%, #2E3640 48%, #232A33 48.2%, #1E242C 100%)',
  gunmetalDarkGrad: 'linear-gradient(118deg, #2D3540 0%, #232A33 52%, #1B2028 52.2%, #181C23 100%)',
  white: '#FFFFFF',
  inkDark: '#1B2028',
  crimson: '#DC1C2E',
  emerald: '#10B981'
}

export const RIBBON_CLIPS = {
  slantBoth: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
  slantSm: 'polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)',
  slantRight: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
  slantLeft: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)'
}

const PLATE_TONES = ['paper', 'cobalt', 'obsidian', 'camera', 'amber', 'emerald', 'crimson', 'sky', 'gold']

// ============================================================================
// SHARED FORMATTERS (pure; reused by lower thirds, leaderboards & podium)
// ============================================================================

export function parseTimeToSeconds(value) {
  const seconds = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(String(value ?? '').trim())
  return seconds ? Number(seconds[1] || 0) * 60 + Number(seconds[2]) : 0
}

export function formatBroadcastSeconds(seconds, decimals = 3) {
  const value = Number(seconds)
  return Number.isFinite(value) && value > 0 ? value.toFixed(decimals) : '—'
}

export function formatReactionTime(seconds) {
  const value = Number(seconds)
  return Number.isFinite(value) && value > 0 ? value.toFixed(3) : null
}

export function formatSpeedResult(seconds, status, decimals = 3) {
  const normalized = String(status || '').toUpperCase()
  if (normalized === 'FALSE_START' || normalized === 'FALSE START' || normalized === 'FS') return 'FS'
  if (['DNS', 'DNF', 'DSQ', 'FALL'].includes(normalized)) return normalized === 'FALL' ? 'DNF' : normalized
  if (normalized === 'INVALID') return 'DNF'
  return formatBroadcastSeconds(parseTimeToSeconds(seconds), decimals)
}

export function getSpeedWinners(race) {
  if (race?.matchStatus !== 'FINISHED') return [false, false]
  const lanes = [race.laneA, race.laneB]
  const outcomes = lanes.map((lane) => formatSpeedResult(lane?.finalDuration, lane?.status))
  const times = lanes.map((lane) => (lane?.status === 'FINISHED' ? parseTimeToSeconds(lane.finalDuration) : 0))
  return times.map((time, index) => {
    const other = 1 - index
    if (!time) return false
    return times[other] ? time < times[other] : ['FS', 'DNF', 'DNS', 'DSQ'].includes(outcomes[other])
  })
}

export function formatClockTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function normalizeRoundLabel(round) {
  return String(round ?? '').trim().toUpperCase().replace(/^FINALS$/, 'FINAL')
}

export function broadcastCategoryTitle(title, fallback = '') {
  const cleaned = String(title ?? '')
    .replace(/^(?:(?:SEMI[ -]?FINALS?|FINALS?|QUALIFICATION)\s*[-–—|:]\s*)+/i, '')
    .replace(/(?:\s*[-–—|:]\s*(?:SEMI[ -]?FINALS?|FINALS?|QUALIFICATION))+$/i, '')
    .trim()
  if (!cleaned || cleaned.length < 3) return fallback
  const lower = cleaned.toLowerCase()
  const singleToken = !/\s/.test(lower)
  const uniqueAlpha = new Set(lower.replace(/[^a-z]/g, '')).size
  const looksLikeTestMash =
    /^(?:test|asdf|asdad|qwerty|sample|dummy|xxx)/i.test(lower) ||
    /(.)\1{3,}/i.test(lower) ||
    (singleToken && lower.length >= 6 && uniqueAlpha <= 4)
  return looksLikeTestMash ? fallback : cleaned
}

export function formatBroadcastShortName(name, maxLength = 22) {
  const base = String(name ?? '').replace(/\s*\([^)]+\)\s*$/, '').replace(/\s+/g, ' ').trim()
  if (!base) return ''
  const parts = base.split(' ')
  const toTitle = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  const formatNormal = (words) =>
    words.length === 1
      ? words[0].toUpperCase()
      : [...words.slice(0, -1).map(toTitle), words[words.length - 1].toUpperCase()].join(' ')

  const full = formatNormal(parts)
  if (full.length <= maxLength || parts.length <= 1) return full

  const surname = parts[parts.length - 1].toUpperCase()
  if (parts.length >= 3) {
    const first = toTitle(parts[0])
    const mids = parts.slice(1, -1).map((w) => `${w.charAt(0).toUpperCase()}.`).join(' ')
    const compactMid = `${first} ${mids} ${surname}`
    if (compactMid.length <= maxLength) return compactMid
    const firstAndLast = `${first} ${surname}`
    if (firstAndLast.length <= maxLength) return firstAndLast
  }
  const initials = parts.slice(0, -1).map((w) => `${w.charAt(0).toUpperCase()}.`).join(' ')
  const allInitials = `${initials} ${surname}`
  if (allInitials.length <= maxLength) return allInitials
  return `${parts[0].charAt(0).toUpperCase()}. ${surname}`
}

export function boulderAttempts(score) {
  return Math.max(
    Number(score?.attempts) || 0,
    Number(score?.topAttempts ?? score?.top_attempt) || 0,
    Number(score?.zoneAttempts ?? score?.zone_attempt) || 0
  )
}

export function broadcastPosition(position, fallback = 'top-right') {
  const [vertical, horizontal] = String(position || '').split('-')
  if (!['top', 'bottom'].includes(vertical) || !['left', 'right', 'center'].includes(horizontal)) {
    return position === fallback ? 'broadcast-top broadcast-right' : broadcastPosition(fallback)
  }
  const x = { left: 'broadcast-left', right: 'broadcast-right', center: 'left-1/2 -translate-x-1/2' }
  return `${vertical === 'top' ? 'broadcast-top' : 'broadcast-bottom'} ${x[horizontal] || x.right}`
}

export function extractCleanName(name) {
  if (!name) return ''
  return String(name).replace(/\s*\([^)]+\)\s*$/, '').toUpperCase().trim()
}

export function extractParenTeam(name) {
  if (!name) return null
  const match = String(name).match(/\(([^)]+)\)/)
  return match ? match[1] : null
}

export function resolveBroadcastLogos(branding, fallback = ['/logo.jpeg']) {
  const logos = branding?.headerLogos?.length ? branding.headerLogos : fallback
  return logos.slice(0, 4)
}

// ============================================================================
// PLATE CHASSIS
// ============================================================================

export function BroadcastPlate({ as: Element = 'div', tone = 'paper', className = '', wrapClassName = '', children, ...rest }) {
  const safeTone = PLATE_TONES.includes(tone) ? tone : 'paper'
  if (safeTone === 'camera') {
    return (
      <Element className={`broadcast-plate broadcast-plate--camera ${className}`} {...rest}>
        {children}
      </Element>
    )
  }
  const isInline = Element === 'span'
  const isResults = className.includes('broadcast-results')
  const Wrapper = isInline ? 'span' : 'div'
  const wrapDefaults = isInline ? 'inline-flex' : isResults ? 'flex justify-center w-full max-h-full' : 'w-full'

  return (
    <Wrapper className={`broadcast-plate-wrap ${wrapDefaults} ${wrapClassName}`}>
      <Element className={`broadcast-plate broadcast-plate--${safeTone} ${className}`} {...rest}>
        {children}
      </Element>
    </Wrapper>
  )
}

// ============================================================================
// GEOMETRIC VECTOR ILLUSTRATIONS
// ============================================================================

export function RibbonSlashes({ count = 3, color = '#FFFFFF', className = '', animate = false, delay = 0.28 }) {
  return (
    <span className={`inline-flex items-stretch gap-[4px] flex-shrink-0 ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) =>
        animate ? (
          <motion.span
            key={i}
            className="w-[4px] h-full -skew-x-[24deg]"
            style={{ backgroundColor: color, transformOrigin: 'bottom' }}
            initial={{ scaleY: 0, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ delay: delay + i * 0.045, duration: 0.24, ease: EASE.out }}
          />
        ) : (
          <span
            key={i}
            className="w-[4px] h-full -skew-x-[24deg]"
            style={{ backgroundColor: color }}
          />
        )
      )}
    </span>
  )
}

export function TripleSlashAccent({ color = COBALT, className = 'h-5', size = 'md' }) {
  const barW = size === 'sm' ? 'w-1.5' : size === 'lg' ? 'w-2.5' : 'w-2'
  return (
    <span className={`inline-flex items-stretch gap-1 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`${barW} h-full -skew-x-[24deg]`}
          style={{ backgroundColor: color, opacity: 1 - i * 0.14 }}
        />
      ))}
    </span>
  )
}

/** Faceted hold — non-scaling 1.75 stroke keeps micro and hero sizes surgically crisp. */
export function ClimbingHoldSvg({ className = 'w-6 h-6', color = COBALT }) {
  const stroke = { stroke: color, strokeWidth: 1.75, vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round', strokeLinecap: 'round' }
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path d="M8 14L20 5L33 13L29 31L12 34L6 23Z" fill={color} fillOpacity="0.1" {...stroke} />
      <path d="M20 5L22 20L33 13M22 20L12 34M22 20L6 23M22 20L29 31" {...stroke} strokeOpacity="0.55" />
      <circle cx="22" cy="20" r="2.6" fill={color} />
    </svg>
  )
}

/** Layered alpine ridge: three non-self-intersecting polygons + contour strokes. */
export function MountainPeaksSvg({ className = 'w-64 h-20', color = COBALT }) {
  return (
    <svg viewBox="0 0 360 86" preserveAspectRatio="xMaxYMax meet" className={className} aria-hidden="true" style={{ color }}>
      {/* Far range */}
      <polygon points="0,86 0,62 46,40 82,52 128,22 168,44 204,28 246,8 288,30 322,20 360,38 360,86" fill="currentColor" fillOpacity="0.16" />
      {/* Mid range */}
      <polygon points="0,86 0,70 36,58 74,64 112,40 150,58 188,46 230,24 266,48 300,40 336,56 360,52 360,86" fill="currentColor" fillOpacity="0.32" />
      {/* Near ridge */}
      <polygon points="0,86 0,80 52,72 96,76 140,60 176,72 216,58 258,44 294,62 330,66 360,62 360,86" fill="currentColor" fillOpacity="0.6" />
      {/* Ridge keylines */}
      <polyline
        points="0,62 46,40 82,52 128,22 168,44 204,28 246,8 288,30 322,20 360,38"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {/* Contour hatching on sunlit faces */}
      <g fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeLinecap="round">
        <path d="M128 22 L138 34 M128 22 L122 36" />
        <path d="M246 8 L258 22 M246 8 L240 24 M252 16 L262 30" />
        <path d="M322 20 L332 30" />
      </g>
    </svg>
  )
}

/** Architectural wall panel with bolt grid & hold silhouettes; inherits `color` for light/dark plates. */
export function ClimberWallSvg({ className = 'w-28 h-72', color = COBALT }) {
  const gradId = useId().replace(/:/g, '')
  const holds = [
    { x: 38, y: 300, r: 0 }, { x: 96, y: 262, r: 30 }, { x: 52, y: 220, r: -20 }, { x: 112, y: 176, r: 12 },
    { x: 64, y: 132, r: 40 }, { x: 108, y: 92, r: -8 }, { x: 70, y: 52, r: 22 }
  ]
  return (
    <svg viewBox="0 0 160 370" preserveAspectRatio="xMinYMax meet" className={className} aria-hidden="true" style={{ color }}>
      <defs>
        <linearGradient id={`wall-${gradId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.14" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {/* Overhanging panel */}
      <polygon points="8,366 20,20 152,4 148,366" fill={`url(#wall-${gradId})`} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {/* Panel seams */}
      <g stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" vectorEffect="non-scaling-stroke">
        <line x1="14" y1="190" x2="150" y2="184" />
        <line x1="84" y1="12" x2="80" y2="366" />
      </g>
      {/* T-nut bolt grid */}
      <g fill="currentColor" fillOpacity="0.3">
        {Array.from({ length: 8 }, (_, row) =>
          Array.from({ length: 4 }, (__, col) => (
            <circle key={`${row}-${col}`} cx={32 + col * 32} cy={34 + row * 44} r="1.4" />
          ))
        )}
      </g>
      {/* Holds */}
      <g fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
        {holds.map((h, i) => (
          <path
            key={i}
            transform={`translate(${h.x} ${h.y}) rotate(${h.r})`}
            d="M-10 2 L-4 -8 L7 -7 L11 2 L4 8 L-6 7 Z"
            fillOpacity={i % 3 === 0 ? 0.9 : 0.35}
          />
        ))}
      </g>
      {/* Top-out volume */}
      <polygon points="96,32 132,22 140,48 110,56" fill="currentColor" fillOpacity="0.55" />
    </svg>
  )
}

// ============================================================================
// PILLS
// ============================================================================

export function CategoryBannerPill({ label = 'BOULDER PUTRA' }) {
  return (
    <span
      className="inline-flex h-[30px] items-center px-5 bc-data text-xs font-black uppercase tracking-[0.12em] text-white"
      style={{
        background: RIBBON_PALETTE.cobaltGrad,
        clipPath: RIBBON_CLIPS.slantSm
      }}
    >
      {broadcastCategoryTitle(label, 'BOULDER')}
    </span>
  )
}

export function RoundBadgePill({ round = 'FINAL', active = true }) {
  return (
    <span
      className={`inline-flex h-[30px] items-center px-5 bc-data text-xs font-black uppercase tracking-[0.14em] ${
        active ? 'text-[#1B2028]' : 'text-white'
      }`}
      style={{
        background: active ? RIBBON_PALETTE.goldGrad : RIBBON_PALETTE.gunmetalGrad,
        clipPath: RIBBON_CLIPS.slantSm
      }}
    >
      {normalizeRoundLabel(round)}
    </span>
  )
}

function LiveDot({ className = 'size-2 bg-[#EF4444]', style }) {
  return (
    <span className="relative inline-flex flex-shrink-0" aria-hidden="true">
      <motion.span
        className={`relative rounded-full ${className}`}
        style={{ willChange: 'opacity', ...style }}
        animate={{ opacity: [1, 0.35, 1] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
      />
    </span>
  )
}

export function StatusModePill({ mode = 'live', label = null }) {
  const isLive = mode === 'live'
  const isReplay = mode === 'replay'
  return (
    <span className="relative inline-flex" style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.4))' }}>
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-white translate-x-[3px] translate-y-[3px]"
        style={{ clipPath: RIBBON_CLIPS.slantSm }}
      />
      <span
        className="relative inline-flex h-[30px] items-center gap-2 px-5 bc-data text-xs font-black uppercase tracking-[0.12em]"
        style={{
          background: isLive ? RIBBON_PALETTE.cobaltGrad : RIBBON_PALETTE.goldGrad,
          color: isLive ? '#FFFFFF' : '#1B2028',
          clipPath: RIBBON_CLIPS.slantSm
        }}
      >
        {isLive ? (
          <LiveDot />
        ) : isReplay ? (
          <RotateCcw size={13} className="text-[#DC1C2E] replay-icon-spin" />
        ) : (
          <Star size={13} className="text-[#1B2028] fill-[#1B2028]" />
        )}
        {label || (isLive ? 'LIVE' : isReplay ? 'REPLAY' : 'HIGHLIGHT')}
      </span>
    </span>
  )
}

const ROUND_PHASES = {
  changeover: { bg: RIBBON_PALETTE.goldGrad, ink: '#1B2028', accent: '#1B2028', label: 'PERGANTIAN ATLET' },
  hold: { bg: 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 52.2%, #991B1B 100%)', ink: '#FFFFFF', accent: '#FFFFFF', label: 'TECHNICAL HOLD' },
  official: { bg: 'linear-gradient(118deg, #34D399 0%, #10B981 52%, #059669 52.2%, #047857 100%)', ink: '#04150F', accent: '#04150F', label: 'HASIL RESMI' },
  observation: { bg: RIBBON_PALETTE.gunmetalGrad, ink: '#FFFFFF', accent: '#FFCA14', label: 'OBSERVASI RUTE' },
  climbing: { bg: RIBBON_PALETTE.gunmetalGrad, ink: '#FFFFFF', accent: '#10B981', label: 'SEDANG MEMANJAT' }
}

/** Slanted vector ribbon phase indicator modeled on reference tags. */
export function RoundPhasePill({ roundPhase, phase }) {
  const key = roundPhase ?? phase ?? 'climbing'
  const cfg = ROUND_PHASES[key]
  if (!cfg) return null
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={key}
        className="inline-flex h-[30px] items-center gap-2 px-5 bc-data text-xs font-extrabold tracking-[0.1em] uppercase"
        style={{
          background: cfg.bg,
          color: cfg.ink,
          clipPath: RIBBON_CLIPS.slantSm,
          boxShadow: `inset 0 -3px 0 ${cfg.accent}`
        }}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: DUR.micro, ease: EASE.out }}
      >
        {key === 'hold' || key === 'climbing' ? <LiveDot className="size-1.5" style={{ backgroundColor: cfg.accent }} /> : null}
        {cfg.label}
      </motion.span>
    </AnimatePresence>
  )
}

// ============================================================================
// CHAMPIONSHIP CHROME
// ============================================================================

function useWallClock(enabled) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!enabled) return undefined
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [enabled])
  return now
}

function formatWallClock(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function LiveReplayBadge({ isLive, size = 'md' }) {
  const pad = size === 'sm' ? 'px-5 h-[52px]' : 'px-6 py-2'
  return (
    <AnimatePresence mode="wait" initial={false}>
      {isLive ? (
        <motion.span
          key="live"
          initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.7 }}
          animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DUR.exit, ease: EASE.out }}
          className="relative inline-flex flex-shrink-0"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-white translate-x-[3px] translate-y-[3px]"
            style={{ clipPath: RIBBON_CLIPS.slantBoth }}
          />
          <span
            className={`relative inline-flex items-center gap-2 ${pad} text-white bc-display text-xs font-black tracking-[0.16em] uppercase`}
            style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          >
            <LiveDot className="size-2 bg-[#EF4444]" />
            LIVE
          </span>
        </motion.span>
      ) : (
        <motion.span
          key="replay"
          initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.7 }}
          animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DUR.exit, ease: EASE.out }}
          className="relative inline-flex flex-shrink-0"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-white translate-x-[3px] translate-y-[3px]"
            style={{ clipPath: RIBBON_CLIPS.slantBoth }}
          />
          <span
            className={`relative inline-flex items-center gap-2 ${pad} text-[#1B2028] bc-display text-xs font-black tracking-[0.16em] uppercase`}
            style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          >
            <RotateCcw size={13} className="replay-icon-spin" />
            REPLAY
          </span>
        </motion.span>
      )}
    </AnimatePresence>
  )
}

export function ChampionshipCornerBug({ branding, isLive = true }) {
  const logos = resolveBroadcastLogos(branding)
  const now = useWallClock(Boolean(branding?.showClock))

  return (
    <div
      className="inline-flex h-[52px] max-w-[560px] items-stretch"
      style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.42))' }}
    >
      {/* Left Gunmetal slanted card with crisp 3D offset white backing */}
      <div className="relative inline-flex h-[52px] min-w-0">
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 bg-white"
          style={{ clipPath: RIBBON_CLIPS.slantRight }}
          initial={{ x: -16, y: 3, opacity: 0 }}
          animate={{ x: 3, y: 3, opacity: 1 }}
          transition={{ delay: 0.14, duration: 0.34, ease: EASE.out }}
        />
        <motion.div
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ duration: 0.46, ease: EASE.out }}
          className="relative flex h-[52px] items-center gap-3 pl-3.5 pr-7 min-w-0 text-white"
          style={{
            background: RIBBON_PALETTE.gunmetalGrad,
            clipPath: RIBBON_CLIPS.slantRight,
            boxShadow: 'inset 0 -3px 0 #FFCA14'
          }}
        >
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {logos.map((logoUrl, idx) => (
              <div key={`${logoUrl}-${idx}`} className="size-8 bg-white p-1 flex items-center justify-center overflow-hidden">
                <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
              </div>
            ))}
          </div>

          <div className="min-w-0 leading-tight">
            <div className="bc-data text-[10px] font-bold tracking-[0.18em] uppercase text-[#FFCA14] truncate">
              {branding?.kicker || 'SIRKUIT'} · {branding?.eventSubtitle || 'SOLO RAYA 2026'}
            </div>
            <div className="bc-display text-[15px] font-black italic uppercase tracking-tight text-white truncate">
              {branding?.eventTitle || 'PANJAT TEBING'}
            </div>
          </div>

          {branding?.showClock && (
            <span className="bc-data text-sm font-bold text-white tabular-nums border-l border-white/20 pl-3 min-w-[5ch] text-right">
              {formatWallClock(now)}
            </span>
          )}
        </motion.div>
      </div>

      {/* Interlocked right slanted Cobalt LIVE / Gold REPLAY badge */}
      <motion.div
        className="-ml-2 flex items-center"
        initial={{ x: -24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 0.22, duration: 0.36, ease: EASE.out }}
      >
        <LiveReplayBadge isLive={isLive} size="sm" />
      </motion.div>
    </div>
  )
}

export function ChampionshipHeaderBar({ branding, isLive = true }) {
  const logos = resolveBroadcastLogos(branding)
  const now = useWallClock(Boolean(branding?.showClock))

  return (
    <motion.div
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ duration: 0.5, ease: EASE.out }}
      className="relative w-full h-[58px] flex items-stretch justify-between gap-3 bg-[#1E242C] text-white overflow-hidden pr-3"
      style={{ boxShadow: 'inset 0 -3px 0 #FFCA14' }}
    >
      <div className="flex items-stretch min-w-0 flex-1">
        <div
          className="relative pl-4 pr-8 flex items-center gap-2 flex-shrink-0"
          style={{
            background: RIBBON_PALETTE.gunmetalGrad,
            clipPath: RIBBON_CLIPS.slantRight,
            boxShadow: 'inset 4px 0 0 #FFCA14'
          }}
        >
          {logos.map((logoUrl, idx) => (
            <div key={`${logoUrl}-${idx}`} className="size-9 bg-white p-1 flex items-center justify-center overflow-hidden">
              <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
            </div>
          ))}
        </div>

        <div
          className="-ml-3 flex-1 min-w-0 flex items-center justify-between gap-4 pl-7 pr-8"
          style={{
            background: RIBBON_PALETTE.cobaltGrad,
            clipPath: RIBBON_CLIPS.slantBoth
          }}
        >
          <div className="min-w-0 leading-none py-1">
            <div className="flex items-baseline gap-2.5 min-w-0">
              {branding?.kicker && (
                <span className="bc-data text-xs font-black uppercase tracking-[0.2em] text-[#FFCA14] flex-shrink-0">
                  {branding.kicker}
                </span>
              )}
              <span className="bc-display text-2xl font-black italic uppercase text-white tracking-tight truncate">
                {branding?.eventTitle || 'Panjat Tebing'}
              </span>
            </div>
            {branding?.eventSubtitle && (
              <div className="bc-data text-[11px] font-bold uppercase tracking-[0.16em] text-white/85 mt-0.5 truncate">
                {branding.eventSubtitle}
              </div>
            )}
          </div>
          <RibbonSlashes count={3} color="#FFFFFF" animate delay={0.34} className="h-7 opacity-90 hidden md:inline-flex" />
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-shrink-0 py-1.5">
        {branding?.showClock && (
          <span className="bc-data text-base font-bold text-white tabular-nums min-w-[5ch] text-right">{formatWallClock(now)}</span>
        )}
        <LiveReplayBadge isLive={isLive} />
        {branding?.channelName && (
          <div
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-[#1B2028] bc-data text-xs font-black uppercase tracking-[0.14em]"
            style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <Play size={11} className="fill-[#1B2028] text-[#1B2028]" />
            <span>{branding.channelName}</span>
          </div>
        )}
      </div>
    </motion.div>
  )
}

const BroadcastSvgsAndChrome = {
  COBALT,
  COBALT_DEEP,
  COBALT_MID,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
  BroadcastPlate,
  TripleSlashAccent,
  ClimbingHoldSvg,
  MountainPeaksSvg,
  ClimberWallSvg,
  CategoryBannerPill,
  RoundBadgePill,
  StatusModePill,
  RoundPhasePill,
  ChampionshipCornerBug,
  ChampionshipHeaderBar
}

export default BroadcastSvgsAndChrome
