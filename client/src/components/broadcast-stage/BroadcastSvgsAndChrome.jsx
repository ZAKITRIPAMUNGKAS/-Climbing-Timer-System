import { useEffect, useId, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw, Star, Play } from 'lucide-react'
import { EASE, DUR } from '../../lib/broadcastMotion'

// ============================================================================
// BRAND TOKENS
// ============================================================================

export const COBALT = '#0A2472'
export const COBALT_DEEP = '#06184D'
export const COBALT_MID = '#12369E'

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

export function TripleSlashAccent({ color = COBALT, className = 'h-5', size = 'md' }) {
  const barW = size === 'sm' ? 'w-1.5' : size === 'lg' ? 'w-2.5' : 'w-2'
  return (
    <span className={`inline-flex items-stretch gap-1 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`${barW} h-full -skew-x-[24deg] rounded-[1px]`}
          style={{ backgroundColor: color, opacity: 1 - i * 0.18 }}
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
    <BroadcastPlate as="span" tone="cobalt" className="broadcast-pill !text-sm">
      {broadcastCategoryTitle(label, 'BOULDER')}
    </BroadcastPlate>
  )
}

export function RoundBadgePill({ round = 'FINAL', active = true }) {
  return (
    <BroadcastPlate as="span" tone={active ? 'paper' : 'obsidian'} className="broadcast-pill !text-sm">
      {normalizeRoundLabel(round)}
    </BroadcastPlate>
  )
}

function LiveDot({ className = 'size-2.5 bg-red-500' }) {
  return (
    <span className="relative inline-flex flex-shrink-0" aria-hidden="true">
      <motion.span
        className={`absolute inset-0 rounded-full ${className}`}
        style={{ willChange: 'transform, opacity' }}
        animate={{ scale: [1, 2.2], opacity: [0.6, 0] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
      />
      <motion.span
        className={`relative rounded-full ${className}`}
        style={{ willChange: 'opacity' }}
        animate={{ opacity: [1, 0.55, 1] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
      />
    </span>
  )
}

export function StatusModePill({ mode = 'live', label = null }) {
  const isLive = mode === 'live'
  const isReplay = mode === 'replay'
  return (
    <BroadcastPlate as="span" tone={isLive ? 'cobalt' : 'paper'} className="broadcast-pill !text-sm">
      {isLive ? (
        <LiveDot />
      ) : isReplay ? (
        <RotateCcw size={15} className="text-red-600 replay-icon-spin" />
      ) : (
        <Star size={15} className="text-amber-500 fill-amber-400" />
      )}
      {label || (isLive ? 'LIVE' : isReplay ? 'REPLAY' : 'HIGHLIGHT')}
    </BroadcastPlate>
  )
}

const ROUND_PHASES = {
  changeover: { tone: 'amber', label: 'PERGANTIAN ATLET' },
  hold: { tone: 'crimson', label: 'TECHNICAL HOLD' },
  official: { tone: 'emerald', label: 'HASIL RESMI' },
  observation: { tone: 'sky', label: 'OBSERVASI RUTE' },
  climbing: { tone: 'cobalt', label: 'SEDANG MEMANJAT' }
}

/** Explicit phase → plate tone (fixes navy text on cobalt). Accepts legacy `phase` prop too. */
export function RoundPhasePill({ roundPhase, phase }) {
  const key = roundPhase ?? phase ?? 'climbing'
  const cfg = ROUND_PHASES[key]
  if (!cfg) return null
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={key}
        className="inline-flex"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: DUR.micro, ease: EASE.out }}
      >
        <BroadcastPlate as="span" tone={cfg.tone} className="broadcast-pill !text-sm !font-extrabold !tracking-[0.08em] uppercase">
          {key === 'hold' || key === 'climbing' ? <LiveDot className="size-2 bg-white" /> : null}
          {cfg.label}
        </BroadcastPlate>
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
  const pad = size === 'sm' ? 'px-2.5 py-1' : 'px-3 py-1.5'
  return (
    <AnimatePresence mode="wait" initial={false}>
      {isLive ? (
        <motion.span
          key="live"
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.88 }}
          transition={{ duration: DUR.exit, ease: EASE.out }}
          className={`inline-flex items-center gap-2 ${pad} rounded bg-red-600 text-white text-sm font-black tracking-[0.12em] uppercase flex-shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]`}
        >
          <LiveDot className="size-2 bg-white" />
          LIVE
        </motion.span>
      ) : (
        <motion.span
          key="replay"
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.88 }}
          transition={{ duration: DUR.exit, ease: EASE.out }}
          className={`inline-flex items-center gap-2 ${pad} rounded bg-amber-400 text-[#06184D] text-sm font-black tracking-[0.12em] uppercase flex-shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]`}
        >
          <RotateCcw size={13} className="replay-icon-spin" />
          REPLAY
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function BevelHighlight() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-px z-[3]"
      style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7) 18%, rgba(186,230,253,0.55) 60%, transparent)' }}
    />
  )
}

export function ChampionshipCornerBug({ branding, isLive = true }) {
  const logos = resolveBroadcastLogos(branding)
  const now = useWallClock(Boolean(branding?.showClock))

  return (
    <BroadcastPlate
      as="div"
      tone="obsidian"
      wrapClassName="!w-auto max-w-[520px]"
      className="relative px-3.5 py-2 flex items-center gap-3"
    >
      <BevelHighlight />
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {logos.map((logoUrl, idx) => (
          <div key={`${logoUrl}-${idx}`} className="w-9 h-9 rounded bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-sm">
            <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
          </div>
        ))}
      </div>

      <div className="min-w-0 leading-tight pr-1">
        <div className="text-sm font-extrabold tracking-[0.14em] uppercase text-sky-300 truncate">
          {branding?.kicker || 'Sirkuit'} • {branding?.eventSubtitle || 'Solo Raya 2026'}
        </div>
        <div className="bc-display text-lg font-extrabold uppercase tracking-tight text-white truncate">
          {branding?.eventTitle || 'Panjat Tebing'}
        </div>
      </div>

      {branding?.showClock && (
        <span className="bc-data text-base font-bold text-sky-100 tabular-nums min-w-[5ch] text-right">{formatWallClock(now)}</span>
      )}
      <LiveReplayBadge isLive={isLive} size="sm" />
    </BroadcastPlate>
  )
}

export function ChampionshipHeaderBar({ branding, isLive = true }) {
  const logos = resolveBroadcastLogos(branding)
  const now = useWallClock(Boolean(branding?.showClock))

  return (
    <div className="relative w-full flex items-center justify-between gap-4 bg-white border-b-2 border-[#0A2472] pr-4 overflow-hidden">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{ background: 'linear-gradient(90deg, #0A2472, #38BDF8 45%, rgba(255,255,255,0.9) 70%, #0A2472)' }}
      />
      <div className="flex items-center gap-4 min-w-0">
        <div
          className="relative bg-[#0A2472] pl-4 pr-8 py-2 flex items-center gap-2.5 flex-shrink-0"
          style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%)' }}
        >
          <BevelHighlight />
          {logos.map((logoUrl, idx) => (
            <div key={`${logoUrl}-${idx}`} className="w-9 h-9 rounded-md bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-sm">
              <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
            </div>
          ))}
        </div>

        <div className="min-w-0 leading-none py-1">
          <div className="flex items-baseline gap-2 min-w-0">
            {branding?.kicker && (
              <span className="bc-display text-sm font-extrabold italic text-[#0A2472] uppercase tracking-wider flex-shrink-0">
                {branding.kicker}
              </span>
            )}
            <span className="bc-display text-2xl font-black italic text-[#0A2472] tracking-tight truncate">
              {branding?.eventTitle || 'Panjat Tebing'}
            </span>
          </div>
          {branding?.eventSubtitle && (
            <div className="bc-display text-sm font-extrabold italic text-[#12369E] tracking-wide mt-1 truncate">
              — {branding.eventSubtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-shrink-0">
        {branding?.showClock && (
          <span className="bc-data text-lg font-bold text-[#0A2472] tabular-nums min-w-[5ch] text-right">{formatWallClock(now)}</span>
        )}
        <LiveReplayBadge isLive={isLive} />
        {branding?.channelName && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white border-2 border-[#0A2472] text-[#0A2472] text-sm font-bold shadow-sm">
            <Play size={12} className="fill-[#0A2472]" />
            <span>{branding.channelName}</span>
          </div>
        )}
        <TripleSlashAccent color={COBALT} className="h-6" />
      </div>
    </div>
  )
}

const BroadcastSvgsAndChrome = {
  COBALT,
  COBALT_DEEP,
  COBALT_MID,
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
