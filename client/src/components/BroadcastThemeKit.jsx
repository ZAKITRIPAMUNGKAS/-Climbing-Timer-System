import { useId, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw, Star, Trophy, Play, Medal, MapPin, Calendar, QrCode, Users, Sparkles } from 'lucide-react'

export const COBALT = '#0A2472'
export const COBALT_DEEP = '#06184D'
export const COBALT_MID = '#12369E'

// ============================================================================
// TIME & NAME HELPERS (SHARED ACROSS ALL OVERLAYS)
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
  const outcomes = lanes.map(lane => formatSpeedResult(lane?.finalDuration, lane?.status))
  const times = lanes.map(lane => lane?.status === 'FINISHED' ? parseTimeToSeconds(lane.finalDuration) : 0)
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

export function BroadcastPlate({ as: Element = 'div', tone = 'paper', className = '', wrapClassName = '', children }) {
  if (tone === 'camera') {
    return <Element className={`broadcast-plate broadcast-plate--camera ${className}`}>{children}</Element>
  }
  const isInline = Element === 'span'
  const isResults = className.includes('broadcast-results')
  const Wrapper = isInline ? 'span' : 'div'
  const wrapDefaults = isInline
    ? 'inline-flex'
    : isResults
    ? 'flex justify-center w-full max-h-full'
    : 'w-full'

  return (
    <Wrapper className={`broadcast-plate-wrap ${wrapDefaults} ${wrapClassName}`}>
      <Element className={`broadcast-plate broadcast-plate--${tone} ${className}`}>{children}</Element>
    </Wrapper>
  )
}

export function normalizeRoundLabel(round) {
  return String(round).trim().toUpperCase().replace(/^FINALS$/, 'FINAL')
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
  return Math.max(Number(score?.attempts) || 0, Number(score?.topAttempts ?? score?.top_attempt) || 0,
    Number(score?.zoneAttempts ?? score?.zone_attempt) || 0)
}

export function broadcastPosition(position, fallback = 'top-right') {
  const [vertical, horizontal] = position.split('-')
  if (!['top', 'bottom'].includes(vertical) || !['left', 'right', 'center'].includes(horizontal)) return broadcastPosition(fallback)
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

// ============================================================================
// CUSTOM CLIMBING VECTOR ILLUSTRATIONS (SOLO RAYA 2026 IDENTITY)
// ============================================================================

export function TripleSlashAccent({ color = COBALT, className = 'h-5', size = 'md' }) {
  const barW = size === 'sm' ? 'w-1.5' : size === 'lg' ? 'w-2.5' : 'w-2'
  return (
    <span className={`inline-flex items-stretch gap-1 ${className}`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`${barW} h-full -skew-x-[24deg] rounded-[1px]`}
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  )
}

export function ClimbingHoldSvg({ className = 'w-6 h-6', color = COBALT }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 14L20 5L33 13L29 31L12 34L6 23Z"
        fill="#FFFFFF"
        stroke={color}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M20 5L22 20L33 13M22 20L12 34" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="22" cy="20" r="2.5" fill={color} />
    </svg>
  )
}

export function MountainPeaksSvg({ className = 'w-64 h-20', color = COBALT }) {
  return (
    <svg viewBox="0 0 360 86" preserveAspectRatio="xMaxYMax meet" className={className} aria-hidden="true">
      <path d="M0 85 38 68 61 65 101 48 127 56 162 41 184 48 210 32 229 26 258 6 279 9 302 31 322 37 360 62V86H0Z" fill="white" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m61 65 40-17 13 9-22 5-9 10-20 3 36-4 28-15 18-5-15 13-7 18-24 4H22Zm100-23 23 6-18 7-9 13-24 16h31l25-27 23-12 14-17 18-11-15 24-8 19-28 23h36l22-12 6-15 22-21-13-6-6-18 17 2 24 20 20 6 39 25v24h-44l-8-15-29-8-14 7-12 16Z" fill={color} />
      <path d="m38 68 16 1-19 10m156-26 23-9 11-13m44-10 22 18 32 8 15 13m-102 7 21-13 8-12" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ClimberWallSvg({ className = 'w-28 h-72', color = COBALT }) {
  const holdId = useId()
  return (
    <svg viewBox="0 0 160 370" preserveAspectRatio="xMinYMax meet" className={className} aria-hidden="true">
      <defs>
        <path id={holdId} d="M-9 2Q-10-3-4-6L2-10Q7-11 9-5L11 3Q11 9 4 8L-5 7Q-9 7-9 2ZM1 0h.1" />
      </defs>
      <path d="M1 74 70 28 100 45 74 111 45 189 40 253 24 314 42 369H1Z" fill="white" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M2 120 40 95 74 111m-34-16-5 65 10 29M2 259l37-8m-15 63-23 15" fill="none" stroke={color} strokeWidth="1.4" />
      <g fill="white" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        <use href={`#${holdId}`} x="30" y="130" />
        <use href={`#${holdId}`} x="17" y="190" />
        <use href={`#${holdId}`} x="21" y="288" />
        <path d="m77 147 20-28 14-38 3-12 7-8 6 3 1 7-7 12-9 42-16 37-17 12-9-16Z" />
        <path d="m62 157-16-12-8-26-8-6-4 4 3 9 9 32 17 24 14-8Z" />
        <path d="M57 214c-5 19-10 33-18 49l-17 37 7 7 11-11 22-28 19-39Z" />
        <path d="m78 222 21-20c9-8 16-4 16 7l-5 36 4 5-5 9-10-4-4-9 5-20-18 17Z" />
        <path d="m23 298 8 6-2 8-8 12-10-1-3-4 6-7Z" fill={color} />
        <path d="m99 249 11 4 7-5 9 4-1 6-15 6-11-3Z" fill={color} />
        <path d="m55 208 26-4 11 16-10 21-17-4-10 7-11-9Z" fill={color} />
        <path d="m63 148 9-5 10 2 9 14-7 15-2 30-7 8-25 6 1-19-2-22 5-19Z" />
        <path d="m57 150 0-13 6-12 12-4 10 8 3 11-6 4-4 7-8 2-7-6Z" />
        <path d="m55 136 2-11 9-7 13 1 8 7-8 4-9-1-6 10Z" fill={color} />
        <path d="m54 168 8 12m-3 18 8-9m13-16-4 12m41-106 5-4m-50 147-10 6" fill="none" strokeWidth="1.6" />
      </g>
    </svg>
  )
}

export function CategoryBannerPill({ label = 'BOULDER PUTRA' }) {
  return (
    <BroadcastPlate as="span" tone="cobalt" className="broadcast-pill">
      {broadcastCategoryTitle(label, 'BOULDER')}
    </BroadcastPlate>
  )
}

export function RoundBadgePill({ round = 'FINAL', active = true }) {
  return (
    <BroadcastPlate as="span" tone={active ? 'paper' : 'obsidian'} className="broadcast-pill">
      {normalizeRoundLabel(round)}
    </BroadcastPlate>
  )
}

export function StatusModePill({ mode = 'live', label = null }) {
  const isLive = mode === 'live'
  const isReplay = mode === 'replay'
  return (
    <BroadcastPlate as="span" tone={isLive ? 'cobalt' : 'paper'} className="broadcast-pill">
      {isLive ? (
        <span className="size-2.5 rounded-full bg-red-500 animate-pulse" />
      ) : isReplay ? (
        <RotateCcw size={15} className="text-red-600 replay-icon-spin" />
      ) : (
        <Star size={15} className="text-amber-500 fill-amber-400" />
      )}
      {label || (isLive ? 'LIVE' : isReplay ? 'REPLAY' : 'HIGHLIGHT')}
    </BroadcastPlate>
  )
}

export function ChampionshipCornerBug({ branding, isLive = true }) {
  const logos = (branding?.headerLogos && branding.headerLogos.length > 0
    ? branding.headerLogos
    : ['/logo.jpeg']
  ).slice(0, 4)

  return (
    <BroadcastPlate
      as="div"
      tone="obsidian"
      wrapClassName="!w-auto max-w-[480px]"
      className="px-3.5 py-2 flex items-center gap-3"
    >
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {logos.map((logoUrl, idx) => (
          <div
            key={`${logoUrl}-${idx}`}
            className="w-8 h-8 rounded bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-sm"
          >
            <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
          </div>
        ))}
      </div>

      <div className="min-w-0 leading-tight pr-1">
        <div className="text-[10px] font-extrabold tracking-[0.18em] uppercase text-sky-300 truncate">
          {branding?.kicker || 'Sirkuit'} • {branding?.eventSubtitle || 'Solo Raya 2026'}
        </div>
        <div
          className="text-base font-extrabold uppercase tracking-tight text-white truncate"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          {branding?.eventTitle || 'Panjat Tebing'}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {isLive ? (
          <motion.span
            key="corner-live"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.22 }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-black tracking-wider uppercase flex-shrink-0 shadow"
          >
            <span className="size-2 rounded-full bg-white animate-pulse" />
            LIVE
          </motion.span>
        ) : (
          <motion.span
            key="corner-replay"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.22 }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-400 text-[#06184D] text-[11px] font-black tracking-wider uppercase flex-shrink-0 shadow"
          >
            <RotateCcw size={11} className="replay-icon-spin" />
            REPLAY
          </motion.span>
        )}
      </AnimatePresence>
    </BroadcastPlate>
  )
}

export function ChampionshipHeaderBar({ branding, isLive = true }) {
  const logos = (branding?.headerLogos && branding.headerLogos.length > 0
    ? branding.headerLogos
    : ['/logo.jpeg']
  ).slice(0, 4)

  return (
    <div className="w-full flex items-center justify-between gap-4 bg-white border-b-2 border-[#0A2472] pr-4">
      {/* Left: Cobalt Slanted Logo Dock + Event Title */}
      <div className="flex items-center gap-4 min-w-0">
        <div
          className="bg-[#0A2472] pl-4 pr-8 py-2 flex items-center gap-2.5 flex-shrink-0"
          style={{
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%)'
          }}
        >
          {logos.map((logoUrl, idx) => (
            <div
              key={`${logoUrl}-${idx}`}
              className="w-8 h-8 rounded-md bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-sm"
            >
              <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
            </div>
          ))}
        </div>

        {/* Event Title */}
        <div className="flex items-center gap-2 py-1 min-w-0">
          <div className="min-w-0 leading-none">
            <div className="flex items-baseline gap-2 flex-wrap">
              {branding?.kicker && (
                <span
                  className="text-[13px] font-extrabold italic text-[#0A2472] uppercase tracking-wider"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  {branding.kicker}
                </span>
              )}
              <span
                className="text-2xl font-black italic text-[#0A2472] tracking-tight truncate"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {branding?.eventTitle || 'Panjat Tebing'}
              </span>
            </div>
            {branding?.eventSubtitle && (
              <div
                className="text-[13px] font-extrabold italic text-[#12369E] tracking-wide mt-0.5"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                — {branding.eventSubtitle}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: LIVE / REPLAY Pill + Channel Pill + Triple Slash */}
      <div className="flex items-center gap-2.5 flex-shrink-0">
        <AnimatePresence mode="wait">
          <motion.span
            key={isLive ? 'header-live' : 'header-replay'}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.2 }}
            className="inline-flex"
          >
            <StatusModePill mode={isLive ? 'live' : 'replay'} />
          </motion.span>
        </AnimatePresence>
        {branding?.channelName && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white border-2 border-[#0A2472] text-[#0A2472] text-xs font-bold shadow-sm">
            <Play size={11} className="fill-[#0A2472]" />
            <span>{branding.channelName}</span>
          </div>
        )}
        <TripleSlashAccent color={COBALT} className="h-6" />
      </div>
    </div>
  )
}

// ============================================================================
// SOLO RAYA LOWER THIRD (BOULDER)
// ============================================================================

export function SoloRayaBoulderLowerThird({
  climber, score, totalTops, totalZones, totalAttempts, totalScore, routeNumber, showRouteBadge = false, competitionId = null
}) {
  if (!climber) return null
  const top = score?.reached_top ?? score?.isTop
  const hasTop = top === 1 || top === true
  const zone = score?.reached_zone ?? score?.isZone
  const hasZone = zone === 1 || zone === true
  const stats = [
    ['TOP', totalTops ?? Number(hasTop)],
    ['ZONE', totalZones ?? Number(hasZone)],
    ['ATTEMPTS', totalAttempts ?? boulderAttempts(score)]
  ]
  if (totalScore !== undefined) stats.push(['SCORE', Number(totalScore).toFixed(1)])
  const identityKey = `${competitionId || 'c'}-${routeNumber || 'r'}-${climber.id ?? climber.name}`

  return (
    <BroadcastPlate tone="obsidian" className="broadcast-boulder-lower">
      <div className="broadcast-bib overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={identityKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-center gap-2.5"
          >
            {climber.photo && <img src={climber.photo} alt="" className="size-11 rounded-full object-cover border border-white/50" />}
            <span>{climber.bib_number ? String(climber.bib_number).padStart(2, '0') : '—'}</span>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="min-w-0 px-3 py-2 flex flex-col justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={identityKey}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0"
          >
            <div className="flex items-center gap-2">
              {showRouteBadge && routeNumber && <span className="broadcast-route-tag">B{routeNumber}</span>}
              <div className="broadcast-name text-[clamp(18px,1.45vw,27px)] text-white">{formatBroadcastShortName(climber.name, 60)}</div>
            </div>
            {climber.team && <div className="broadcast-team">{climber.team}</div>}
          </motion.div>
        </AnimatePresence>
      </div>
      <dl className="broadcast-stats">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className={
              label === 'TOP' && hasTop
                ? 'text-emerald-700'
                : label === 'ZONE' && hasZone
                ? 'text-amber-700'
                : undefined
            }
          >
            <dt className="opacity-70">{label}</dt><dd>{value}</dd>
          </div>
        ))}
      </dl>
    </BroadcastPlate>
  )
}

function SpeedLane({ lane, climber }) {
  const status = climber.status?.toUpperCase()
  const isRunning = status === 'RUNNING' && Boolean(climber.runningSince)
  const [liveSec, setLiveSec] = useState(0)

  useEffect(() => {
    if (!isRunning) {
      setLiveSec(0)
      return
    }
    const tick = () => setLiveSec(Math.max(0, (Date.now() - climber.runningSince) / 1000))
    tick()
    const timer = setInterval(tick, 50)
    return () => clearInterval(timer)
  }, [isRunning, climber.runningSince])

  const result = isRunning ? liveSec.toFixed(2) : (climber.result || '—')
  const isStandby = !climber.name
  const laneIdentityKey = `${lane}-${climber.name || 'standby'}-${climber.isNextPreview ? 'next' : 'live'}`

  return (
    <div className={`broadcast-speed-lane broadcast-speed-lane--${lane.toLowerCase()}`}>
      <div className="min-w-0 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={laneIdentityKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0"
          >
            <div className="flex items-center gap-2 mb-0.5">
              <span className="broadcast-route-tag">LANE {lane}</span>
              {climber.isNextPreview && (
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[11px] font-black tracking-wider uppercase">
                  NEXT HEAT
                </span>
              )}
              {climber.isWinner && (
                <span className="px-2 py-0.5 rounded bg-emerald-500 text-white text-[11px] font-black tracking-wider">
                  WIN
                </span>
              )}
              {isRunning && (
                <span className="px-2 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-sky-200 text-[11px] font-black tracking-wider uppercase">
                  ON COURSE
                </span>
              )}
            </div>
            <div className={`broadcast-name text-[clamp(17px,1.35vw,25px)] truncate ${isStandby ? 'text-slate-300/75' : climber.isNextPreview ? 'text-sky-100' : 'text-white'}`}>
              {climber.name ? formatBroadcastShortName(climber.name, 48) : 'STANDBY LANE'}
            </div>
            {climber.team && <div className="broadcast-team">{climber.team}</div>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="text-right min-w-[98px]">
        <div className={`broadcast-value text-[clamp(24px,1.9vw,36px)] ${climber.isWinner ? 'text-amber-300' : isRunning ? 'text-sky-300' : 'text-white'}`}>
          {result}
        </div>
        {climber.reactionFormatted && <div className="broadcast-number text-xs text-sky-300">RT {climber.reactionFormatted}</div>}
        {climber.previousFormatted && <div className="broadcast-number text-xs text-amber-300">RUN 1 {climber.previousFormatted}</div>}
        {result === '—' && !climber.previousFormatted && (
          <div className="text-[12px] font-bold tracking-wider uppercase text-sky-200/80">
            {status === 'RUNNING' ? 'ON COURSE' : 'READY'}
          </div>
        )}
      </div>
    </div>
  )
}

export function SoloRayaSpeedLowerThird({ climberA, climberB, categoryLabel, roundLabel }) {
  return (
    <BroadcastPlate tone="obsidian" className="broadcast-speed-lower">
      <SpeedLane lane="A" climber={climberA} />
      <div className="broadcast-speed-heading">
        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
          {broadcastCategoryTitle(categoryLabel, 'Speed Climbing')}
        </span>
        <strong className="text-base uppercase tracking-wider mt-0.5">{normalizeRoundLabel(roundLabel)}</strong>
      </div>
      <SpeedLane lane="B" climber={climberB} />
    </BroadcastPlate>
  )
}

export function SoloRayaTimerCard({ timerState, wrapClassName = '!w-auto' }) {
  const { phase, isPaused, timeLeft } = timerState
  const idle = !phase || phase === 'IDLE'
  const expired = phase === 'CLIMBING' && timeLeft <= 0
  const warning = phase === 'CLIMBING' && !isPaused && timeLeft > 0 && timeLeft <= (timerState.config?.warningTime ?? 60)
  const danger = warning && timeLeft <= 10
  const label = isPaused ? 'PAUSED' : idle ? 'READY' : expired ? 'TIME UP' : phase === 'CLIMBING' ? 'CLIMB' : phase
  const rawClock = idle && !(timeLeft > 0)
    ? formatClockTime(timerState?.config?.climbDuration ?? 240)
    : formatClockTime(timeLeft)
  const displayClock = rawClock.replace(/^0(?=\d:)/, '')
  const fullWidth = wrapClassName.includes('w-full')
  return (
    <BroadcastPlate
      tone="obsidian"
      wrapClassName={wrapClassName}
      className={`broadcast-clock ${fullWidth ? 'w-full !justify-between' : ''} ${danger || expired ? 'broadcast-clock--danger' : warning ? 'broadcast-clock--warning' : ''}`}
    >
      <span className="inline-flex items-center gap-2 text-sky-200">
        {fullWidth && <span className="text-[13px] font-black tracking-[0.14em] text-sky-300/90 uppercase">BOULDER CLOCK</span>}
        <span className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-[12px] font-black tracking-wider text-white">
          {label}
        </span>
      </span>
      <strong className={`broadcast-value ${idle && !(timeLeft > 0) ? 'opacity-75' : ''}`}>{displayClock}</strong>
    </BroadcastPlate>
  )
}

function MatchTimes({ match }) {
  return (
    <div className="broadcast-match-times">
      {['a', 'b'].map((lane) => {
        const name = match[`climber_${lane}_name`]
        const runStatuses = [match[`climber_${lane}_run1_status`], match[`climber_${lane}_run2_status`]]
        const status = match[`climber_${lane}_status`] || runStatuses.find(value => ['FS', 'FALSE_START', 'DNF', 'DNS', 'DSQ', 'FALL'].includes(value))
        const id = match[`climber_${lane}_id`]
        const won = match.winner_id != null && String(match.winner_id) === String(id)
        return (
          <div key={lane} className={`broadcast-match-lane ${won ? 'broadcast-match-lane--won font-bold' : ''}`}>
            <span className="broadcast-route-tag">{lane.toUpperCase()}</span>
            <span className="broadcast-name">{name || (lane === 'b' ? 'BYE' : 'Menunggu atlet')}</span>
            <span className="broadcast-number text-right">{formatSpeedResult(match[`climber_${lane}_total_time`], status)}</span>
          </div>
        )
      })}
    </div>
  )
}

export function SoloRayaDockedLeaderboard({
  leaderboard = [],
  title = 'LEADERBOARD',
  category = 'boulder',
  maxRows = 6,
  focusedClimberIds = [],
  wrapClassName = '',
  isLoading = false
}) {
  const isSpeed = category === 'speed'
  const matches = isSpeed && leaderboard.some(row => row.match)
  const columns = isSpeed ? 'broadcast-dock-row--speed' : 'broadcast-dock-row--boulder'
  const showSkeleton = isLoading && leaderboard.length === 0
  const activeSet = new Set((focusedClimberIds || []).filter((id) => id !== null && id !== undefined).map((id) => String(id)))

  return (
    <BroadcastPlate
      as="section"
      tone="obsidian"
      wrapClassName={wrapClassName}
      className="broadcast-dock broadcast-dock--dark flex flex-col min-h-0"
      aria-busy={isLoading || undefined}
    >
      <div className="broadcast-results-heading">
        <Trophy size={21} aria-hidden="true" /><h2>{title}</h2>
        {isLoading && (
          <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-100">
            <span className="size-1.5 rounded-full bg-sky-300 animate-ping" />
            Sync
          </span>
        )}
        <TripleSlashAccent color="#38BDF8" className="ml-auto h-5" />
      </div>
      {!matches && (
        <div className={`broadcast-dock-row ${columns} broadcast-column-head`}>
          <span>#</span><span>ATHLETE</span>
          {!isSpeed && <><span>TOP</span><span>ZONE</span></>}
          <span className="text-right">{isSpeed ? 'TIME' : 'SCORE'}</span>
        </div>
      )}
      {showSkeleton ? (
        <div className="divide-y divide-sky-300/10" aria-label="Loading standings">
          {Array.from({ length: maxRows }, (_, idx) => (
            <div key={`dock-skel-${idx}`} className={`broadcast-dock-row ${columns} items-center`}>
              <span className="skeleton-shimmer-dark h-4 w-5" />
              <span className="skeleton-shimmer-dark h-4 w-[78%]" />
              {!isSpeed && (
                <>
                  <span className="skeleton-shimmer-dark mx-auto h-4 w-5" />
                  <span className="skeleton-shimmer-dark mx-auto h-4 w-5" />
                </>
              )}
              <span className="skeleton-shimmer-dark ml-auto h-4 w-12" />
            </div>
          ))}
        </div>
      ) : (
        <div className="min-h-0 overflow-hidden">
          {leaderboard.length === 0 && <p className="px-5 py-6 font-semibold text-sky-100/80">Awaiting results</p>}
          {leaderboard.slice(0, maxRows).map(row => row.match ? (
            <div key={row.id} className="broadcast-dock-match">
              <MatchTimes match={row.match} />
            </div>
          ) : (
            <div
              key={row.id}
              className={`broadcast-dock-row ${columns} ${activeSet.has(String(row.id)) ? 'broadcast-dock-row--active' : ''}`}
            >
              <span className="broadcast-number text-sky-300">{row.rank}</span>
              <span className="broadcast-name" title={row.name}>{formatBroadcastShortName(row.name, isSpeed ? 22 : 17)}</span>
              {!isSpeed && (
                <>
                  <span className="broadcast-number text-center">{(row.scores || []).filter(score => score.isTop).length}</span>
                  <span className="broadcast-number text-center">{(row.scores || []).filter(score => score.isZone).length}</span>
                </>
              )}
              <strong className="broadcast-number broadcast-score-cell text-right">
                {isSpeed ? formatSpeedResult(row.totalScore, row.status, 3) : Number(row.totalScore || 0).toFixed(1)}
              </strong>
            </div>
          ))}
        </div>
      )}
      <div className="broadcast-ridge-footer"><MountainPeaksSvg color="rgba(147, 197, 253, 0.35)" className="h-8 w-44" /></div>
    </BroadcastPlate>
  )
}

function BoulderResultMark({ score }) {
  const state = score?.isDisqualified ? 'dq' : score?.isTop ? 'top' : score?.isZone ? 'zone' : boulderAttempts(score) > 0 ? 'attempt' : 'empty'
  const symbols = { top: 'T', zone: 'Z', attempt: '•', empty: '—', dq: 'DQ' }
  return <span className={`broadcast-result-mark broadcast-result-mark--${state}`}>{symbols[state]}</span>
}

export function SoloRayaFullLeaderboardCard({
  category = 'boulder', title = 'BOULDER LEADERBOARD', subtitle = 'Sirkuit Panjat Tebing Solo Raya 2026',
  list = [], speedRound = 'qualification', headerLogos = ['/logo.jpeg'], isLoading = false
}) {
  const boulder = category === 'boulder'
  const medals = !boulder && speedRound === 'finals'
  const visible = (list || []).slice(0, medals ? 12 : 16)
  const showSkeleton = isLoading && !visible.length
  const logos = headerLogos?.length ? headerLogos : ['/logo.jpeg']
  const count = boulder ? Math.max(4, ...visible.map(item => item.scores?.length || 0)) : 0
  const routes = Array.from({ length: count }, (_, index) => index + 1)
  const columns = { '--broadcast-route-count': count }
  const midpoint = Math.ceil(visible.length / 2)
  const groups = visible.length > 4 ? [visible.slice(0, midpoint), visible.slice(midpoint)] : [visible]

  return (
    <BroadcastPlate as="section" className="broadcast-results" aria-busy={isLoading || undefined}>
      <header className="broadcast-results-heading">
        {logos.slice(0, 4).map((logo, index) => (
          <img key={`${logo}-${index}`} src={logo} alt="" className="size-8 bg-white object-contain" />
        ))}
        <Trophy size={21} aria-hidden="true" /><h2>{title}</h2>
        {isLoading && (
          <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-100">
            <span className="size-1.5 rounded-full bg-sky-300 animate-ping" />
            Memuat
          </span>
        )}
        <span className="ml-auto text-right text-sm font-semibold">{broadcastCategoryTitle(subtitle)}</span>
      </header>
      {showSkeleton ? (
        <div className="broadcast-results-group broadcast-results-group--two" aria-label="Memuat papan klasemen">
          {[0, 1].map((colIdx) => (
            <div key={`full-skel-col-${colIdx}`} className="min-w-0">
              <div className={`broadcast-result-row broadcast-column-head ${boulder ? 'broadcast-result-row--boulder' : ''}`} style={boulder ? { '--broadcast-route-count': 4 } : undefined}>
                <span>#</span><span>ATLET</span>
                {boulder && [1, 2, 3, 4].map((r) => <span key={r} className="text-center">B{r}</span>)}
                <span className="text-right">{boulder ? 'SKOR' : 'WAKTU'}</span>
              </div>
              {Array.from({ length: 4 }, (_, rowIdx) => (
                <div key={`full-skel-${colIdx}-${rowIdx}`} className={`broadcast-result-row ${boulder ? 'broadcast-result-row--boulder' : ''}`} style={boulder ? { '--broadcast-route-count': 4 } : undefined}>
                  <span className="skeleton-shimmer h-5 w-5" />
                  <div className="space-y-1.5 py-0.5">
                    <div className="skeleton-shimmer h-4 w-3/4" />
                    <div className="skeleton-shimmer h-3 w-1/2" />
                  </div>
                  {boulder && [1, 2, 3, 4].map((r) => <span key={r} className="skeleton-shimmer mx-auto h-6 w-6 rounded" />)}
                  <span className="skeleton-shimmer ml-auto h-5 w-12" />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <>
          {!visible.length && <p className="px-7 py-10 text-lg font-semibold">Menunggu hasil</p>}
          {visible.length > 0 && (
            <div className={`broadcast-results-group ${groups.length > 1 ? 'broadcast-results-group--two' : ''}`}>
          {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="min-w-0">
              {!medals && (
                <div className={`broadcast-result-row broadcast-column-head ${boulder ? 'broadcast-result-row--boulder' : ''}`} style={columns}>
                  <span>#</span><span>ATLET</span>
                  {routes.map(route => <span key={route} className="text-center">B{route}</span>)}
                  <span className="text-right">{boulder ? 'SKOR' : 'WAKTU'}</span>
                </div>
              )}
              {group.map(item => medals ? (
                <div key={item.id} className="broadcast-finals-result">
                  {item.stage && <div className="broadcast-team">{item.stage}</div>}
                  <MatchTimes match={item} />
                </div>
              ) : (
                <div key={item.id || item.climber_id} className={`broadcast-result-row ${boulder ? 'broadcast-result-row--boulder' : ''}`} style={columns}>
                  <span className="broadcast-number">{item.rank || '—'}</span>
                  <div className="min-w-0">
                    <div className="broadcast-name">{item.name}</div>
                    {(item.bib_number || item.team) && <div className="broadcast-team">{item.bib_number && `#${item.bib_number}`}{item.bib_number && item.team && ' · '}{item.team}</div>}
                  </div>
                  {routes.map(route => <BoulderResultMark key={route} score={item.scores?.find((score, index) => Number(score.boulderIndex ?? index + 1) === route)} />)}
                  <strong className="broadcast-number text-right">{boulder ? Number(item.totalScore || 0).toFixed(1) : formatSpeedResult(item.total_time, item.status)}</strong>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
        </>
      )}
      {boulder && visible.length > 0 && (
        <footer className="broadcast-results-legend">
          <span><BoulderResultMark score={{ isTop: true }} /> Top</span>
          <span><BoulderResultMark score={{ isZone: true }} /> Zone</span>
          <span><BoulderResultMark score={{ attempts: 1 }} /> Attempt</span>
        </footer>
      )}
    </BroadcastPlate>
  )
}

// ============================================================================
// START LIST / RUNNING ORDER OVERLAY CARD (PRE-SHOW & ROTATION)
// ============================================================================

export function StartListOverlayCard({
  title = 'OFFICIAL START LIST',
  subtitle = 'Sirkuit Panjat Tebing Solo Raya 2026',
  climbers = [],
  routeAssignments = {},
  activeRoute = 1,
  headerLogos = ['/logo.jpeg']
}) {
  const logos = headerLogos?.length ? headerLogos : ['/logo.jpeg']
  const list = (climbers || []).slice(0, 16)
  const mid = Math.ceil(list.length / 2)
  const columns = list.length > 5 ? [list.slice(0, mid), list.slice(mid)] : [list]

  // Map climberId -> active route badge if currently assigned on-mat
  const assignedRouteForClimber = (climberId) => {
    for (const [r, cId] of Object.entries(routeAssignments || {})) {
      if (Number(cId) === Number(climberId)) return Number(r)
    }
    return null
  }

  return (
    <BroadcastPlate as="section" className="broadcast-results">
      <header className="broadcast-results-heading">
        {logos.slice(0, 4).map((logo, index) => (
          <img key={`${logo}-${index}`} src={logo} alt="" className="size-8 bg-white object-contain" />
        ))}
        <Users size={21} aria-hidden="true" />
        <h2>{title}</h2>
        <span className="ml-auto text-right text-sm font-semibold">{broadcastCategoryTitle(subtitle)}</span>
      </header>

      {!list.length ? (
        <p className="px-7 py-10 text-lg font-semibold">Belum ada daftar atlet terdaftar.</p>
      ) : (
        <div className={`broadcast-results-group ${columns.length > 1 ? 'broadcast-results-group--two' : ''}`}>
          {columns.map((group, gIdx) => (
            <div key={gIdx} className="min-w-0">
              <div className="grid grid-cols-[44px_64px_1fr_auto] items-center gap-2 border-b border-[#0A2472]/20 pb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0A2472]/70">
                <span>ORD</span>
                <span>BIB</span>
                <span>ATLET / KONTINGEN</span>
                <span className="text-right">STATUS</span>
              </div>
              <div className="divide-y divide-[#0A2472]/15">
                {group.map((c, idx) => {
                  const globalOrder = gIdx === 0 ? idx + 1 : mid + idx + 1
                  const onRoute = assignedRouteForClimber(c.id)
                  return (
                    <div
                      key={c.id}
                      className="grid grid-cols-[44px_64px_1fr_auto] items-center gap-2 py-2.5 text-[#0A2472]"
                    >
                      <span className="broadcast-number text-lg font-black">{globalOrder}.</span>
                      <span className="inline-flex items-center justify-center rounded bg-[#0A2472] px-2 py-0.5 text-xs font-black text-white tabular-nums">
                        #{String(c.bib_number || globalOrder).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="broadcast-name">{c.name}</div>
                        {c.team && <div className="broadcast-team">{c.team}</div>}
                      </div>
                      <span
                        className={`rounded px-2.5 py-0.5 text-[11px] font-black uppercase ${
                          onRoute
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#F4F8FF] border border-[#0A2472]/30 text-[#0A2472]'
                        }`}
                      >
                        {onRoute ? `ON-MAT B${onRoute}` : `ROTASI ${activeRoute}`}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </BroadcastPlate>
  )
}

// ============================================================================
// PODIUM / MEDALIS ANNOUNCEMENT CARD
// ============================================================================

export function PodiumCelebrationCard({
  title = 'OFFICIAL PODIUM',
  subtitle = 'JUARA KEJUARAAN RESMI',
  category = 'boulder',
  list = [],
  speedRound = 'finals',
  branding
}) {
  const logos = branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']
  // Resolve Top 3 cleanly for both Boulder leaderboard & Speed matches/leaderboard
  let top3 = []
  if (category === 'boulder' || speedRound !== 'finals') {
    top3 = (list || []).slice(0, 3)
  } else {
    const bigFinal = (list || []).find((m) => String(m.stage || '').toLowerCase().includes('big'))
    const smallFinal = (list || []).find((m) => String(m.stage || '').toLowerCase().includes('small'))
    if (bigFinal) {
      const winnerIsA = bigFinal.winner_id === bigFinal.climber_a_id
      top3.push({
        id: winnerIsA ? bigFinal.climber_a_id : bigFinal.climber_b_id,
        rank: 1,
        name: (winnerIsA ? bigFinal.climber_a_name : bigFinal.climber_b_name) || 'JUARA 1',
        bib_number: winnerIsA ? bigFinal.climber_a_bib : bigFinal.climber_b_bib,
        total_time: winnerIsA ? bigFinal.climber_a_total_time : bigFinal.climber_b_total_time
      })
      top3.push({
        id: winnerIsA ? bigFinal.climber_b_id : bigFinal.climber_a_id,
        rank: 2,
        name: (winnerIsA ? bigFinal.climber_b_name : bigFinal.climber_a_name) || 'JUARA 2',
        bib_number: winnerIsA ? bigFinal.climber_b_bib : bigFinal.climber_a_bib,
        total_time: winnerIsA ? bigFinal.climber_b_total_time : bigFinal.climber_a_total_time
      })
    }
    if (smallFinal) {
      const wA = smallFinal.winner_id === smallFinal.climber_a_id
      top3.push({
        id: wA ? smallFinal.climber_a_id : smallFinal.climber_b_id,
        rank: 3,
        name: (wA ? smallFinal.climber_a_name : smallFinal.climber_b_name) || 'JUARA 3',
        bib_number: wA ? smallFinal.climber_a_bib : smallFinal.climber_b_bib,
        total_time: wA ? smallFinal.climber_a_total_time : smallFinal.climber_b_total_time
      })
    }
  }

  // Order display as Silver (#2) | Gold (#1) | Bronze (#3)
  const displaySlots = [
    { item: top3[1], medal: 'SILVER', rankLabel: '2ND', ring: 'border-slate-300 bg-slate-100 text-slate-800', accentBg: 'bg-slate-600', heightClass: 'mt-8' },
    { item: top3[0], medal: 'GOLD CHAMPION', rankLabel: '1ST', ring: 'border-amber-400 bg-amber-50 text-amber-900', accentBg: 'bg-amber-500', heightClass: 'mt-0' },
    { item: top3[2], medal: 'BRONZE', rankLabel: '3RD', ring: 'border-orange-300 bg-orange-50 text-orange-900', accentBg: 'bg-orange-600', heightClass: 'mt-12' }
  ]

  return (
    <BroadcastPlate as="section" className="broadcast-results">
      <header className="broadcast-results-heading">
        {logos.slice(0, 4).map((logo, idx) => (
          <img key={`${logo}-${idx}`} src={logo} alt="" className="size-8 bg-white object-contain" />
        ))}
        <Medal size={22} className="text-amber-300" />
        <h2>{title}</h2>
        <span className="ml-auto text-right text-sm font-semibold">{subtitle}</span>
      </header>

      <div className="p-7 grid grid-cols-3 gap-5 items-end bg-gradient-to-b from-white to-[#F4F8FF]">
        {displaySlots.map(({ item, medal, rankLabel, ring, accentBg, heightClass }, idx) => (
          <div
            key={idx}
            className={`${heightClass} rounded-xl border-2 border-[#0A2472] bg-white p-5 shadow-lg flex flex-col items-center text-center gap-3`}
          >
            <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest text-white ${accentBg}`}>
              {rankLabel} • {medal}
            </span>
            <div className={`w-20 h-20 rounded-full border-4 ${ring} flex items-center justify-center overflow-hidden shadow`}>
              {item?.photo ? (
                <img src={item.photo} alt={item.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-black text-[#0A2472] tabular-nums">
                  {item?.bib_number ? `#${item.bib_number}` : rankLabel}
                </span>
              )}
            </div>
            <div className="min-w-0 w-full">
              <div className="text-lg font-black text-[#0A2472] uppercase leading-snug">
                {item?.name || 'Menunggu Pengesahan Juri'}
              </div>
              {item?.team && (
                <div className="text-xs font-bold text-[#12369E] uppercase mt-0.5">{item.team}</div>
              )}
            </div>
            {item && (
              <div className="w-full pt-3 border-t border-[#0A2472]/15 flex items-center justify-center gap-4 text-[#0A2472]">
                {category === 'boulder' ? (
                  <>
                    <div className="text-xs font-bold">
                      TOP <strong className="text-lg font-black tabular-nums">{(item.scores || []).filter((s) => s.isTop).length}</strong>
                    </div>
                    <div className="text-xs font-bold">
                      ZONE <strong className="text-lg font-black tabular-nums">{(item.scores || []).filter((s) => s.isZone).length}</strong>
                    </div>
                    <div className="text-xs font-bold">
                      SKOR <strong className="text-lg font-black tabular-nums">{Number(item.totalScore || 0).toFixed(1)}</strong>
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-bold">
                    TIME <strong className="text-xl font-black tabular-nums">{formatSpeedResult(item.total_time, item.status || 'VALID')}</strong>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </BroadcastPlate>
  )
}

// ============================================================================
// CUSTOMIZABLE GENERATED ANIMATED INTRO SLATE (VIDEO-STYLE OPENER)
// ============================================================================

export function GeneratedIntroSlate({ intro, branding, sponsors = [] }) {
  const logos = (branding?.headerLogos?.length ? branding.headerLogos : ['/logo.jpeg']).slice(0, 4)
  const activeSponsors = (sponsors || []).filter((s) => s.is_active)

  const THEME_STYLES = {
    'cobalt-rush': {
      canvas: 'from-[#06184D] via-[#0A2472] to-[#12369E]',
      panel: 'bg-white text-[#0A2472] border-[#0A2472]',
      titleColor: 'text-[#0A2472]',
      subColor: 'text-[#12369E]',
      accentBar: 'bg-[#0A2472] text-white',
      slashColor: COBALT
    },
    'championship-gold': {
      canvas: 'from-slate-950 via-[#0A2472] to-amber-900',
      panel: 'bg-slate-950/95 text-white border-amber-400',
      titleColor: 'text-amber-300',
      subColor: 'text-white/90',
      accentBar: 'bg-amber-400 text-slate-950',
      slashColor: '#F59E0B'
    },
    'midnight-neon': {
      canvas: 'from-slate-950 via-slate-900 to-cyan-950',
      panel: 'bg-slate-900/95 text-white border-cyan-400',
      titleColor: 'text-cyan-300',
      subColor: 'text-slate-200',
      accentBar: 'bg-cyan-500 text-slate-950',
      slashColor: '#22D3EE'
    },
    'clean-studio': {
      canvas: 'from-slate-100 via-white to-blue-100',
      panel: 'bg-white text-[#0A2472] border-[#0A2472]',
      titleColor: 'text-[#0A2472]',
      subColor: 'text-[#12369E]',
      accentBar: 'bg-[#0A2472] text-white',
      slashColor: COBALT
    }
  }
  const t = THEME_STYLES[intro?.theme] || THEME_STYLES['cobalt-rush']

  return (
    <motion.div
      key={`intro-${intro?.theme || 'cobalt-rush'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      className={`fixed inset-0 z-30 bg-gradient-to-br ${t.canvas} flex flex-col items-center justify-center p-10 overflow-hidden`}
    >
      {/* Animated Kinetic Light Streaks */}
      <motion.div
        initial={{ x: '-45%', opacity: 0.1 }}
        animate={{ x: '45%', opacity: [0.1, 0.28, 0.1] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -inset-y-24 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />
      <motion.div
        initial={{ scale: 1.06, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.22 }}
        transition={{ duration: 1.1 }}
        className="pointer-events-none absolute bottom-0 left-0"
      >
        <ClimberWallSvg className="w-44 h-[520px]" color="#FFFFFF" />
      </motion.div>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 0.24 }}
        transition={{ duration: 0.9, delay: 0.2 }}
        className="pointer-events-none absolute bottom-0 right-0"
      >
        <MountainPeaksSvg className="w-[540px] h-40" color="#FFFFFF" />
      </motion.div>

      {/* Main Kinetic Opener Card */}
      <motion.div
        initial={{ y: 36, scale: 0.94, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className={`relative z-10 w-full max-w-5xl rounded-2xl border-2 p-10 shadow-[0_30px_90px_rgba(0,0,0,0.45)] ${t.panel}`}
      >
        {/* Top Row: Event Logos + Live Pill */}
        <div className="flex items-center justify-between gap-4 border-b border-current/15 pb-5">
          {intro?.showLogos !== false ? (
            <div className="flex items-center gap-3">
              {logos.map((logoUrl, idx) => (
                <motion.div
                  key={`${logoUrl}-${idx}`}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15 + idx * 0.08 }}
                  className="w-12 h-12 rounded-xl bg-white border-2 border-[#0A2472]/25 p-1 flex items-center justify-center shadow"
                >
                  <img src={logoUrl} alt={`Logo ${idx + 1}`} className="w-full h-full object-contain" />
                </motion.div>
              ))}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3">
            <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${t.accentBar}`}>
              {intro?.dateLabel || 'LIVE STREAMING RESMI'}
            </span>
            <TripleSlashAccent color={t.slashColor} className="h-6" />
          </div>
        </div>

        {/* Center Hero Typography */}
        <div className="py-10 text-center space-y-4">
          <motion.div
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-sm font-black uppercase tracking-[0.28em] opacity-80"
            style={{ fontFamily: "'Montserrat', sans-serif" }}
          >
            {intro?.eyebrow || 'SIRKUIT PANJAT TEBING'}
          </motion.div>

          <motion.h1
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.55 }}
            className={`text-6xl sm:text-7xl font-black italic uppercase tracking-tight leading-none ${t.titleColor}`}
            style={{ fontFamily: "'Montserrat', sans-serif" }}
          >
            {intro?.headline || 'SOLO RAYA 2026'}
          </motion.h1>

          <motion.p
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.42 }}
            className={`text-2xl font-bold uppercase tracking-wider ${t.subColor}`}
          >
            {intro?.subheadline || 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP'}
          </motion.p>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55 }}
            className="pt-2 flex flex-wrap items-center justify-center gap-4 text-sm font-bold opacity-85"
          >
            {intro?.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} /> {intro.venue}
              </span>
            )}
            {intro?.ctaBadge && (
              <span className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider ${t.accentBar}`}>
                <Sparkles size={13} /> {intro.ctaBadge}
              </span>
            )}
          </motion.div>
        </div>

        {/* Bottom Sponsor Lineup */}
        {intro?.showSponsors !== false && activeSponsors.length > 0 && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.65 }}
            className="pt-5 border-t border-current/15 flex flex-col items-center gap-3"
          >
            <div className="text-[11px] font-black uppercase tracking-[0.22em] opacity-70">
              OFFICIAL SPONSORS & PARTNERS
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {activeSponsors.map((sp) => (
                <div
                  key={sp.id}
                  className="bg-white text-[#0A2472] rounded-xl border border-[#0A2472]/25 px-4 py-2 flex items-center gap-2.5 shadow-sm"
                >
                  <img src={sp.logo_url} alt={sp.name} className="h-8 w-auto object-contain" />
                  <span className="text-xs font-black uppercase">{sp.name}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  )
}

// ============================================================================
// CUSTOMIZABLE GENERATED SPONSOR BOARD (SLATE / STRIP / ROTATING PARTNER LOOP)
// ============================================================================

export function GeneratedSponsorBoard({ showcase, sponsors = [], branding, hasTicker = false }) {
  const activeSponsors = (sponsors || []).filter((s) => s.is_active)
  const [idx, setIdx] = useState(0)
  const rotateMs = Math.max(3, Number(showcase?.rotateSeconds) || 8) * 1000

  useEffect(() => {
    if (activeSponsors.length <= 1 || showcase?.autoCycle === false) return
    const timer = setInterval(() => setIdx((p) => (p + 1) % activeSponsors.length), rotateMs)
    return () => clearInterval(timer)
  }, [activeSponsors.length, rotateMs, showcase?.autoCycle])

  const mode = showcase?.mode || 'slate'
  const accent = showcase?.accent || 'cobalt'
  const darkCard = accent === 'dark'
  const colClass =
    Number(showcase?.columns) === 4
      ? 'grid-cols-2 md:grid-cols-4'
      : Number(showcase?.columns) === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-3'

  if (mode === 'strip') {
    return (
      <motion.div
        key="sponsor-strip"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ duration: 0.4 }}
        className={`fixed broadcast-left broadcast-right z-20 ${hasTicker ? 'broadcast-stage-with-ticker' : 'broadcast-bottom'}`}
      >
        <BroadcastPlate as="div" className="mx-auto max-w-6xl px-5 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <span className="px-3 py-1 rounded bg-[#0A2472] text-white text-xs font-black uppercase tracking-wider">
              {showcase?.heading || 'OFFICIAL SPONSORS'}
            </span>
            <TripleSlashAccent color={COBALT} className="h-5" size="sm" />
          </div>
          <div className="flex-1 flex items-center gap-4 overflow-hidden justify-center">
            {activeSponsors.length === 0 ? (
              <span className="text-sm font-bold text-[#0A2472]/70">
                {showcase?.subheading || branding?.eventSubtitle || 'Sirkuit Panjat Tebing Solo Raya 2026'}
              </span>
            ) : (
              activeSponsors.slice(0, 6).map((sp) => (
                <div key={sp.id} className="flex items-center gap-2 bg-[#F4F8FF] border border-[#0A2472]/20 rounded-lg px-3 py-1.5 flex-shrink-0">
                  <img src={sp.logo_url} alt={sp.name} className="h-7 w-auto object-contain" />
                  <span className="text-xs font-black text-[#0A2472] uppercase">{sp.name}</span>
                </div>
              ))
            )}
          </div>
          {showcase?.showQrNote && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#12369E] flex-shrink-0">
              <QrCode size={14} /> {showcase.showQrNote}
            </span>
          )}
        </BroadcastPlate>
      </motion.div>
    )
  }

  if (mode === 'partner-loop') {
    const current = activeSponsors[idx % Math.max(1, activeSponsors.length)]
    return (
      <motion.div
        key="sponsor-partner-loop"
        initial={{ x: -50, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -50, opacity: 0 }}
        className={`fixed left-24 z-20 ${hasTicker ? 'bottom-28' : 'bottom-20'}`}
      >
        <BroadcastPlate as="div" className="w-[340px] p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#0A2472]/15 pb-2 mb-3">
            <span className="text-[11px] font-black uppercase tracking-widest text-[#0A2472]">
              {showcase?.heading || 'SPONSOR SPOTLIGHT'}
            </span>
            <TripleSlashAccent color={COBALT} className="h-4" size="sm" />
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={current?.id || 'empty'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-3.5"
            >
              {current ? (
                <>
                  <img src={current.logo_url} alt={current.name} className="w-16 h-16 rounded-lg object-contain bg-white border border-[#0A2472]/20 p-1" />
                  <div className="min-w-0">
                    <div className="text-xs font-black uppercase text-amber-600">{current.tier || 'PARTNER'}</div>
                    <div className="text-lg font-black text-[#0A2472] leading-tight">{current.name}</div>
                    {current.tagline && <div className="text-xs font-semibold text-[#12369E] mt-0.5">{current.tagline}</div>}
                  </div>
                </>
              ) : (
                <div className="text-xs font-bold text-[#0A2472]/70">Tambahkan sponsor aktif di tab Sponsors untuk rotasi otomatis.</div>
              )}
            </motion.div>
          </AnimatePresence>
          {showcase?.showQrNote && (
            <div className="mt-3 pt-2 border-t border-[#0A2472]/15 text-[11px] font-bold text-[#12369E] flex items-center gap-1.5">
              <QrCode size={13} /> {showcase.showQrNote}
            </div>
          )}
        </BroadcastPlate>
      </motion.div>
    )
  }

  // Default: 'slate' (Fullscreen Championship Sponsor Board)
  return (
    <motion.div
      key="sponsor-slate-full"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`fixed inset-0 z-20 flex items-center justify-center p-10 ${
        darkCard ? 'bg-slate-950/95' : 'bg-[#F4F8FF]/96'
      }`}
    >
      <div className="relative z-10 w-full max-w-6xl rounded-2xl border-2 border-[#0A2472] bg-white p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b-2 border-[#0A2472] pb-4">
          <div>
            <div className="text-xs font-black uppercase tracking-[0.25em] text-[#12369E]">
              {branding?.kicker || 'Sirkuit'} {branding?.eventTitle || 'Panjat Tebing'} {branding?.eventSubtitle || 'Solo Raya 2026'}
            </div>
            <h2 className="text-3xl font-black italic uppercase text-[#0A2472] mt-1" style={{ fontFamily: "'Montserrat', sans-serif" }}>
              {showcase?.heading || 'DIDUKUNG OLEH SPONSOR & MITRA RESMI'}
            </h2>
            {showcase?.subheading && (
              <p className="text-sm font-semibold text-[#12369E] mt-1">{showcase.subheading}</p>
            )}
          </div>
          <TripleSlashAccent color={COBALT} className="h-8" size="lg" />
        </div>

        {activeSponsors.length === 0 ? (
          <div className="py-16 text-center text-base font-bold text-[#0A2472]/70 uppercase">
            Belum ada sponsor aktif — tambahkan logo & nama sponsor melalui tab Sponsors.
          </div>
        ) : (
          <div className={`grid ${colClass} gap-4`}>
            {activeSponsors.map((sp) => (
              <div
                key={sp.id}
                className={`rounded-xl border-2 p-5 flex items-center gap-4 shadow-sm ${
                  sp.tier === 'title'
                    ? 'border-amber-400 bg-amber-50/60'
                    : 'border-[#0A2472]/25 bg-[#F4F8FF]/60'
                }`}
              >
                <div className="w-20 h-16 rounded-lg bg-white border border-[#0A2472]/20 p-1.5 flex items-center justify-center flex-shrink-0">
                  <img src={sp.logo_url} alt={sp.name} className="max-w-full max-h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase mb-1 ${
                    sp.tier === 'title'
                      ? 'bg-amber-400 text-slate-950'
                      : sp.tier === 'official'
                      ? 'bg-[#0A2472] text-white'
                      : 'bg-white border border-[#0A2472]/30 text-[#0A2472]'
                  }`}>
                    {sp.tier || 'PARTNER'}
                  </span>
                  <div className="text-lg font-black text-[#0A2472] leading-tight">{sp.name}</div>
                  {sp.tagline && <div className="text-xs font-semibold text-[#12369E] mt-0.5">{sp.tagline}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {showcase?.showQrNote && (
          <div className="pt-4 border-t border-[#0A2472]/15 flex items-center justify-between text-sm font-bold text-[#0A2472]">
            <span className="inline-flex items-center gap-2"><QrCode size={16} /> {showcase.showQrNote}</span>
            <MountainPeaksSvg className="w-40 h-10" />
          </div>
        )}
      </div>
    </motion.div>
  )
}

// ============================================================================
// NON-CAMERA STUDIO FILL CARDS (SIDEBAR STACK & SPLIT-SCREEN STANDBY SLATE)
// ============================================================================

export function BroadcastSidebarRail({
  leaderboard = [],
  dockedTitle = 'LEADERBOARD',
  category = 'boulder',
  maxRows = 6,
  climbers = [],
  focusedClimberId = null,
  activeClimberIds = [],
  timerState = null,
  showTimer = false,
  sponsors = [],
  branding = {},
  competition = null,
  roundBadge = 'FINAL',
  isLoading = false
}) {
  const isBoulder = category === 'boulder'
  const logos = (branding?.headerLogos && branding.headerLogos.length > 0
    ? branding.headerLogos
    : ['/logo.jpeg']
  ).slice(0, 3)

  const highlightedIds = [
    ...(focusedClimberId ? [focusedClimberId] : []),
    ...(activeClimberIds || [])
  ]

  // Determine next up climbers after focusedClimberId (or top unranked / next in start order)
  const upcomingClimbers = (() => {
    if (!climbers || climbers.length === 0) return []
    const focusedIdx = focusedClimberId
      ? climbers.findIndex((c) => Number(c.id) === Number(focusedClimberId))
      : -1
    const ordered =
      focusedIdx >= 0
        ? [...climbers.slice(focusedIdx + 1), ...climbers.slice(0, focusedIdx)]
        : climbers
    return ordered
      .filter((c) => Number(c.id) !== Number(focusedClimberId))
      .slice(0, 3)
  })()

  // Aggregate live stats for fallback/telemetry footer
  const totalTops = isBoulder
    ? (leaderboard || []).reduce((acc, r) => acc + (r.scores || []).filter((s) => s.isTop).length, 0)
    : 0
  const totalZones = isBoulder
    ? (leaderboard || []).reduce((acc, r) => acc + (r.scores || []).filter((s) => s.isZone).length, 0)
    : 0

  const partnerSponsors = (sponsors || []).slice(0, 4)
  const crestSubtitle = broadcastCategoryTitle(competition?.name, branding?.eventSubtitle || 'SOLO RAYA 2026')

  return (
    <div className="h-full min-h-0 flex flex-col justify-start gap-3">
      {/* 0. Boulder Live Timer Docked in Sidebar Top (Never blocks camera aperture) */}
      {showTimer && timerState && (
        <SoloRayaTimerCard timerState={timerState} wrapClassName="w-full flex-shrink-0" />
      )}

      {/* 1. Primary Docked Leaderboard */}
      <SoloRayaDockedLeaderboard
        leaderboard={leaderboard}
        category={category}
        title={dockedTitle}
        maxRows={maxRows}
        focusedClimberIds={highlightedIds}
        wrapClassName="min-h-0 flex-shrink overflow-hidden"
        isLoading={isLoading}
      />

      {/* 2. On Deck / Rotation Queue Card */}
      <BroadcastPlate as="section" tone="obsidian" wrapClassName="flex-shrink-0" className="p-0 overflow-hidden">
        <div className="px-3.5 py-2 bg-[#12369E]/90 border-b border-sky-300/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users size={15} className="text-sky-300 flex-shrink-0" aria-hidden="true" />
            <span
              className="text-[13px] font-black italic uppercase tracking-wider text-white truncate"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              {isBoulder ? 'ON DECK • UP NEXT' : 'HEAT & START ORDER'}
            </span>
          </div>
          <TripleSlashAccent color="#38BDF8" className="h-3.5" size="sm" />
        </div>

        <div className="p-2.5 space-y-1.5">
          {isLoading && upcomingClimbers.length === 0 ? (
            Array.from({ length: 3 }, (_, idx) => (
              <div
                key={`deck-skel-${idx}`}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded bg-white/5 border border-sky-300/15"
              >
                <span className="skeleton-shimmer-dark h-5 w-8 flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="skeleton-shimmer-dark h-3.5 w-3/4" />
                  <div className="skeleton-shimmer-dark h-3 w-1/2" />
                </div>
                <span className="skeleton-shimmer-dark h-3.5 w-12 flex-shrink-0" />
              </div>
            ))
          ) : upcomingClimbers.length > 0 ? (
            upcomingClimbers.map((c, idx) => (
              <div
                key={c.id || idx}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded bg-white/5 border border-sky-300/15"
              >
                <span
                  className="px-2 py-0.5 rounded bg-sky-400/20 border border-sky-300/40 text-[13px] font-black text-sky-200 tabular-nums flex-shrink-0"
                  style={{ fontFamily: "'Chakra Petch', monospace" }}
                >
                  #{String(c.bib_number || idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-white truncate leading-tight">
                    {formatBroadcastShortName(c.name, 24)}
                  </div>
                  {c.team && (
                    <div className="text-[12px] font-semibold text-sky-200/85 uppercase tracking-wide truncate mt-0.5">
                      {c.team}
                    </div>
                  )}
                </div>
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-amber-300 flex-shrink-0">
                  {idx === 0 ? 'NEXT' : idx === 1 ? '2ND' : '3RD'}
                </span>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-3 gap-2 py-1 text-center">
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-[11px] font-bold text-sky-300 uppercase">ATHLETES</div>
                <div className="text-lg font-black text-white broadcast-number">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-[11px] font-bold text-sky-300 uppercase">{isBoulder ? 'TOP' : 'ROUND'}</div>
                <div className="text-lg font-black text-emerald-400 broadcast-number">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 6)}
                </div>
              </div>
              <div className="rounded bg-white/5 border border-sky-300/15 py-1.5 px-1">
                <div className="text-[11px] font-bold text-sky-300 uppercase">{isBoulder ? 'ZONE' : 'STATUS'}</div>
                <div className="text-lg font-black text-amber-300 broadcast-number">
                  {isBoulder ? totalZones : 'LIVE'}
                </div>
              </div>
            </div>
          )}
        </div>
      </BroadcastPlate>

      {/* 3. Studio Partner / Championship Crest Card (Fills remaining rail flush to bottom safe area) */}
      <BroadcastPlate
        as="section"
        tone="cobalt"
        wrapClassName="flex-1 min-h-[116px] flex"
        className="relative w-full h-full p-3.5 overflow-hidden flex flex-col justify-between"
      >
        <MountainPeaksSvg
          color="rgba(255,255,255,0.2)"
          className="pointer-events-none absolute -bottom-1 -right-2 w-[78%] h-20 opacity-45"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {logos.map((logoUrl, idx) => (
              <div
                key={`${logoUrl}-${idx}`}
                className="w-8 h-8 rounded bg-white p-0.5 flex items-center justify-center overflow-hidden shadow flex-shrink-0"
              >
                <img src={logoUrl} alt="" className="w-full h-full object-contain" />
              </div>
            ))}
            <span className="ml-0.5 text-[13px] font-black tracking-[0.12em] uppercase text-sky-200 truncate">
              {partnerSponsors.length > 0 ? 'OFFICIAL PARTNERS' : 'OFFICIAL BROADCAST'}
            </span>
          </div>
          <TripleSlashAccent color="#FFFFFF" className="h-3.5 flex-shrink-0" size="sm" />
        </div>

        {partnerSponsors.length > 0 ? (
          <div className="relative z-10 grid grid-cols-2 gap-2 my-auto py-1.5">
            {partnerSponsors.map((sp) => (
              <div
                key={sp.id}
                className="h-10 rounded bg-white/95 border border-[#0A2472]/30 px-2 py-1 flex items-center gap-2 shadow-sm"
              >
                <img src={sp.logo_url} alt={sp.name} className="h-7 w-7 object-contain flex-shrink-0" />
                <span className="text-[12px] font-black text-[#0A2472] uppercase truncate leading-tight">
                  {sp.name}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="relative z-10 my-auto py-1 space-y-2.5">
            <div>
              <div
                className="text-lg font-black italic uppercase tracking-tight text-white leading-tight truncate"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {branding?.kicker || 'SIRKUIT'} {branding?.eventTitle || 'PANJAT TEBING'}
              </div>
              <div className="text-[13px] font-bold text-sky-200 uppercase tracking-wider mt-0.5 truncate">
                {crestSubtitle}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-[11px] font-bold text-sky-200 uppercase">ATHLETES</div>
                <div className="text-lg font-black text-white leading-tight broadcast-number">{climbers.length || leaderboard.length || 0}</div>
              </div>
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-[11px] font-bold text-sky-200 uppercase">{isBoulder ? 'TOPS' : 'ROUND'}</div>
                <div className="text-lg font-black text-emerald-300 leading-tight broadcast-number">
                  {isBoulder ? totalTops : normalizeRoundLabel(roundBadge).slice(0, 5)}
                </div>
              </div>
              <div className="rounded bg-white/10 border border-white/15 px-2 py-1.5 text-center">
                <div className="text-[11px] font-bold text-sky-200 uppercase">{isBoulder ? 'ZONES' : 'FEED'}</div>
                <div className="text-lg font-black text-amber-300 leading-tight broadcast-number">
                  {isBoulder ? totalZones : 'LIVE'}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 flex items-center justify-between pt-1.5 border-t border-white/15 text-[13px] font-bold uppercase tracking-wider text-sky-100/90">
          <span className="truncate">{branding?.channelName || 'Solo Raya Climbing'}</span>
          <span className="text-sky-200/80 flex-shrink-0">{normalizeRoundLabel(roundBadge)}</span>
        </div>
      </BroadcastPlate>
    </div>
  )
}

export function SplitSlotStandbySlate({
  routeNum,
  nextClimber = null,
  statusLabel = 'MENUNGGU ROTASI',
  branding = {}
}) {
  return (
    <div className="absolute inset-0 z-0 broadcast-studio-standby overflow-hidden flex flex-col items-center justify-center p-4 text-center">
      <ClimberWallSvg
        color="rgba(147, 197, 253, 0.25)"
        className="pointer-events-none absolute -left-2 bottom-0 h-[78%] w-24 opacity-60"
      />
      <MountainPeaksSvg
        color="rgba(147, 197, 253, 0.22)"
        className="pointer-events-none absolute right-0 bottom-0 w-56 h-16 opacity-65"
      />
      <div className="relative z-10 flex flex-col items-center gap-2 max-w-[92%]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-sky-300/35 text-[10px] font-black tracking-[0.18em] text-sky-200 uppercase">
          <ClimbingHoldSvg className="w-3.5 h-3.5" color="#38BDF8" />
          <span>BOULDER {routeNum} • {statusLabel}</span>
        </div>
        {nextClimber ? (
          <div className="mt-1 px-3.5 py-2 rounded-lg bg-[#051030]/85 border border-sky-300/25 shadow">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              BERIKUTNYA DI JALUR B{routeNum}
            </div>
            <div
              className="text-sm font-black text-white uppercase truncate max-w-[260px]"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              {nextClimber.bib_number ? `#${String(nextClimber.bib_number).padStart(2, '0')} • ` : ''}
              {extractCleanName(nextClimber.name)}
            </div>
          </div>
        ) : (
          <div
            className="text-sm font-black italic uppercase tracking-wider text-white/85"
            style={{ fontFamily: "'Montserrat', sans-serif" }}
          >
            {branding?.eventTitle || 'PANJAT TEBING'} • {branding?.eventSubtitle || 'SOLO RAYA 2026'}
          </div>
        )}
      </div>
    </div>
  )
}

