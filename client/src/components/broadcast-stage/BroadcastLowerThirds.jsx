import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { EASE, DUR, SPRING } from '../../lib/broadcastMotion'
import {
  TripleSlashAccent,
  formatBroadcastShortName,
  formatSpeedResult,
  formatReactionTime,
  getSpeedWinners,
  parseTimeToSeconds,
  boulderAttempts,
  extractCleanName,
  extractParenTeam,
  broadcastCategoryTitle,
  normalizeRoundLabel
} from './BroadcastSvgsAndChrome'

// Re-export shared helpers so overlays can import everything lower-third related from one module.
export {
  formatBroadcastShortName,
  formatSpeedResult,
  formatReactionTime,
  getSpeedWinners,
  parseTimeToSeconds,
  boulderAttempts,
  extractCleanName,
  extractParenTeam
}

// ============================================================================
// SHARED PRIMITIVES
// ============================================================================

const truthy = (value) => value === 1 || value === true || value === '1'

function resolveRouteState(score) {
  const hasTop = truthy(score?.reached_top ?? score?.isTop)
  const hasZone = truthy(score?.reached_zone ?? score?.isZone)
  const attempts = boulderAttempts(score)
  if (hasTop) return { key: 'top', label: 'TOP', hasTop, hasZone, attempts }
  if (hasZone) return { key: 'zone', label: 'ZONE', hasTop, hasZone, attempts }
  return { key: 'att', label: `${attempts} ATT`, hasTop, hasZone, attempts }
}

/** Odometer-style numeric tick: new value pops in from below, old value lifts out. */
export function TickValue({ value, className = '' }) {
  const display = value === undefined || value === null || value === '' ? '—' : String(value)
  return (
    <span className={`relative inline-flex overflow-hidden justify-center ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={display}
          initial={{ y: '70%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-70%', opacity: 0 }}
          transition={{ duration: DUR.tick, ease: EASE.data }}
          className="inline-block"
        >
          {display}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function padBib(bib) {
  return bib !== undefined && bib !== null && bib !== '' ? String(bib).padStart(2, '0') : '—'
}

function initialsOf(text) {
  const words = String(text || '').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '—'
  return (words.length === 1 ? words[0].slice(0, 3) : words.slice(0, 3).map((w) => w[0]).join('')).toUpperCase()
}

// Entrance build timings (seconds) — total ≈ 720ms
const BUILD = {
  slash: { delay: 0, duration: 0.16 },
  chassis: { delay: 0.08, duration: 0.3 },
  bib: { delay: 0.2, duration: 0.24 },
  name: { delay: 0.3, duration: 0.26 },
  statsStart: 0.4,
  statsStep: 0.05,
  stat: 0.18
}

// International broadcast palette
const C = {
  obsidian: '#090E1A',
  carbon: '#0F172A',
  cobalt: '#2563EB',
  cyan: '#22D3EE',
  gold: '#F5C542',
  emerald: '#10B981',
  crimson: '#DC2626'
}

const CHAMFER = 'polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 18px 100%, 0 calc(100% - 18px))'
const CHAMFER_SM = 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)'
const SKEW_RIGHT = 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)'

/** Sharp sport accent bar: crimson + cyan skewed blades on the leading edge. */
function LeadingSlash({ color = C.crimson, accent = C.cyan }) {
  return (
    <motion.span
      aria-hidden="true"
      className="absolute -left-3 top-0 bottom-0 z-[4] flex gap-1 origin-left pointer-events-none"
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ ...BUILD.slash, ease: EASE.out }}
    >
      <span className="w-2.5 h-full -skew-x-[18deg]" style={{ background: color }} />
      <span className="w-1 h-full -skew-x-[18deg]" style={{ background: accent }} />
    </motion.span>
  )
}

/** Carbon chassis with chamfered corners, hairline top highlight and base rail. */
function Chassis({ children, className = '', clip = CHAMFER, rail = C.cobalt }) {
  return (
    <div
      className={`relative text-white ${className}`}
      style={{
        clipPath: clip,
        background: `linear-gradient(180deg, ${C.carbon} 0%, ${C.obsidian} 100%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -3px 0 ${rail}`
      }}
    >
      {children}
    </div>
  )
}

function ChassisReveal({ children, className = '' }) {
  return (
    <motion.div
      className={`relative ${className}`}
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ ...BUILD.chassis, ease: EASE.out }}
    >
      {children}
    </motion.div>
  )
}

function BibBlock({ climber, compact = false }) {
  return (
    <motion.div
      className={`flex items-center gap-2.5 self-stretch text-white ${compact ? 'pl-3.5' : 'pl-5'}`}
      style={{ clipPath: SKEW_RIGHT, background: `linear-gradient(180deg, ${C.cobalt}, #1E3A8A)`, paddingRight: compact ? 24 : 32 }}
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ ...BUILD.bib, ease: EASE.out }}
    >
      {climber.photo && <img src={climber.photo} alt="" className={`${compact ? 'size-9' : 'size-12'} rounded-sm object-cover border border-white/60`} />}
      <div className="flex flex-col items-center leading-none">
        <span className="text-[10px] font-black tracking-[0.2em] text-cyan-200">BIB</span>
        <span className={`bc-data font-black tabular-nums ${compact ? 'text-[26px]' : 'text-[34px]'}`}>{padBib(climber.bib_number)}</span>
      </div>
    </motion.div>
  )
}

function NameLockup({ climber, routeNumber, showRouteBadge, maxChars = 28, compact = false }) {
  return (
    <motion.div
      className={`min-w-0 flex flex-col justify-center overflow-hidden ${compact ? 'px-3 py-1.5' : 'px-5 py-2'}`}
      initial={{ clipPath: 'inset(0 100% 0 0)', x: 8 }}
      animate={{ clipPath: 'inset(0 0% 0 0)', x: 0 }}
      transition={{ ...BUILD.name, ease: EASE.out }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {showRouteBadge && routeNumber ? (
          <span className="flex-shrink-0 px-2 py-0.5 bg-cyan-400 text-[#06101F] text-sm font-black bc-data" style={{ clipPath: CHAMFER_SM }}>B{routeNumber}</span>
        ) : null}
        <div className={`bc-display font-black uppercase tracking-[0.02em] leading-[1.05] whitespace-nowrap truncate text-white min-w-0 ${compact ? 'text-[24px]' : 'text-[32px]'}`}>
          {formatBroadcastShortName(climber.name, compact ? 20 : maxChars)}
        </div>
      </div>
      {climber.team && (
        <div className={`flex items-center gap-2 mt-1 min-w-0 ${compact ? 'text-[13px]' : 'text-[15px]'}`}>
          <span className="h-3 w-1 bg-cyan-400 flex-shrink-0" />
          <span className="font-bold tracking-[0.12em] uppercase text-cyan-300 truncate">{climber.team}</span>
        </div>
      )}
    </motion.div>
  )
}

function matchesFlash(flashEvent, climber) {
  if (!flashEvent || !climber) return false
  const id = flashEvent.climberId ?? flashEvent.climber_id ?? flashEvent.id
  return id !== undefined && id !== null && String(id) === String(climber.id)
}

// ============================================================================
// BOULDER LOWER THIRD — 4 STUDIO VARIANTS
// ============================================================================

export function SoloRayaBoulderLowerThird({
  climber,
  score,
  totalTops,
  totalZones,
  totalAttempts,
  totalScore,
  routeNumber,
  showRouteBadge = false,
  competitionId = null,
  variant = 'lt-default',
  flashEvent = null,
  categoryLabel,
  roundLabel,
  compact = false
}) {
  if (!climber) return null
  const identityKey = `${variant}-${competitionId || 'c'}-${routeNumber || 'r'}-${climber.id ?? climber.name}`

  return (
    <AnimatePresence initial={true}>
      <motion.div
        key={identityKey}
        className="relative w-full"
        exit={{ opacity: 0, x: -24, transition: { duration: DUR.exit, ease: EASE.in } }}
      >
        {variant === 'lt-simple' ? (
          <SimpleLowerThird climber={climber} routeNumber={routeNumber} />
        ) : variant === 'lt-club' ? (
          <ClubLowerThird climber={climber} routeNumber={routeNumber} />
        ) : variant === 'lt-category' ? (
          <CategoryStrap climber={climber} routeNumber={routeNumber} categoryLabel={categoryLabel} roundLabel={roundLabel} />
        ) : (
          <DefaultLowerThird
            climber={climber}
            score={score}
            totalTops={totalTops}
            totalZones={totalZones}
            totalAttempts={totalAttempts}
            totalScore={totalScore}
            routeNumber={routeNumber}
            showRouteBadge={showRouteBadge}
            flashEvent={flashEvent}
            compact={compact}
          />
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function DefaultLowerThird({ climber, score, totalTops, totalZones, totalAttempts, totalScore, routeNumber, showRouteBadge, flashEvent, compact = false }) {
  const route = resolveRouteState(score)
  const stats = [
    ['TOP', totalTops ?? Number(route.hasTop), C.gold],
    ['ZONE', totalZones ?? Number(route.hasZone), C.emerald],
    ['ATT', totalAttempts ?? route.attempts, '#94A3B8']
  ]
  if (totalScore !== undefined && totalScore !== null) stats.push(['SCORE', Number(totalScore).toFixed(1), C.cyan])
  const routeStyle =
    route.key === 'top'
      ? { background: `linear-gradient(180deg, #FBD34D, ${C.gold})`, color: '#1A1200' }
      : route.key === 'zone'
      ? { background: `linear-gradient(180deg, #34D399, ${C.emerald})`, color: '#02130C' }
      : { background: '#1E293B', color: '#E2E8F0' }
  const showStamp = matchesFlash(flashEvent, climber)
  const stampLabel = String(flashEvent?.type || flashEvent?.label || 'TOP').toUpperCase()
  const stampKey = flashEvent?.ts ?? flashEvent?.timestamp ?? flashEvent?.at ?? stampLabel
  const stampStyle =
    stampLabel === 'FLASH' || stampLabel === 'TOP'
      ? { background: C.gold, color: '#1A1200' }
      : stampLabel === 'ZONE'
      ? { background: C.emerald, color: '#02130C' }
      : { background: C.crimson, color: '#fff' }

  return (
    <div className="relative">
      {!compact && <LeadingSlash />}
      <ChassisReveal>
        <Chassis className={`flex items-stretch ${compact ? 'min-h-[72px]' : 'min-h-[92px]'}`}>
          <BibBlock climber={climber} compact={compact} />
          <NameLockup climber={climber} routeNumber={routeNumber} showRouteBadge={showRouteBadge} compact={compact} />
          <dl className="flex items-stretch ml-auto m-0">
            {stats.map(([label, value, tint], i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: BUILD.statsStart + i * BUILD.statsStep, duration: BUILD.stat, ease: EASE.data }}
                className={`flex flex-col items-center justify-center border-l border-white/10 ${compact ? 'min-w-[56px] px-2' : 'min-w-[76px] px-3'}`}
              >
                <dt className={`font-black tracking-[0.18em] ${compact ? 'text-[11px]' : 'text-[13px]'}`} style={{ color: tint }}>{label}</dt>
                <dd className={`bc-data font-black leading-none tabular-nums text-white m-0 ${compact ? 'text-[24px]' : 'text-[32px]'}`}><TickValue value={value} /></dd>
              </motion.div>
            ))}
            {/* Live current-route cell — the ONLY cell that changes colour */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: BUILD.statsStart + stats.length * BUILD.statsStep, duration: BUILD.stat, ease: EASE.data }}
              className={`relative overflow-hidden flex flex-col items-center justify-center transition-colors duration-300 ${compact ? 'min-w-[84px] pr-8' : 'min-w-[116px] pr-8'}`}
              style={{ ...routeStyle, clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)', paddingLeft: 24 }}
            >
              <dt className={`font-black tracking-[0.18em] opacity-80 ${compact ? 'text-[11px]' : 'text-[13px]'}`}>BOULDER {routeNumber || 1}</dt>
              <dd className={`bc-display font-black leading-none whitespace-nowrap m-0 ${compact ? 'text-[22px]' : 'text-[30px]'}`}><TickValue value={route.label} /></dd>
              {route.key !== 'att' && (
                <span
                  key={`sheen-${route.key}`}
                  aria-hidden="true"
                  className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                />
              )}
            </motion.div>
          </dl>
        </Chassis>
      </ChassisReveal>
      <AnimatePresence>
        {showStamp && (
          <motion.span
            key={`stamp-${stampKey}`}
            initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: -6 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={SPRING.stamp}
            className="absolute -top-6 right-6 z-10 px-5 py-1 border-2 border-white bc-display text-2xl font-black italic tracking-[0.16em] shadow-2xl"
            style={{ ...stampStyle, clipPath: CHAMFER_SM }}
          >
            {stampLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

function SimpleLowerThird({ climber, routeNumber }) {
  return (
    <div className="relative max-w-[820px]">
      <LeadingSlash />
      <ChassisReveal>
        <Chassis className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch min-h-[80px]">
          <BibBlock climber={climber} />
          <NameLockup climber={climber} />
          {routeNumber ? (
            <motion.div
              className="flex items-center pr-8"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: BUILD.statsStart, duration: BUILD.stat, ease: EASE.data }}
            >
              <span className="px-3 py-1.5 bg-cyan-400 text-[#06101F] text-base font-black bc-data tracking-wider" style={{ clipPath: CHAMFER_SM }}>B{routeNumber}</span>
            </motion.div>
          ) : <span />}
        </Chassis>
      </ChassisReveal>
    </div>
  )
}

function ClubLowerThird({ climber, routeNumber }) {
  const club = climber.team || extractParenTeam(climber.name)
  return (
    <div className="relative max-w-[900px]">
      <LeadingSlash color={C.cyan} accent="#FFFFFF" />
      <ChassisReveal>
        <Chassis className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch min-h-[88px]">
          <motion.div
            className="flex items-center justify-center pl-5 pr-8 bg-gradient-to-b from-[#2563EB] to-[#1E3A8A]"
            style={{ clipPath: SKEW_RIGHT }}
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ...BUILD.bib, ease: EASE.out }}
          >
            {climber.clubLogo || climber.team_logo ? (
              <img src={climber.clubLogo || climber.team_logo} alt="" className="size-14 rounded-sm bg-white object-contain p-0.5" />
            ) : (
              <span className="size-14 rounded-sm border-2 border-white/70 bg-white/10 flex items-center justify-center bc-display text-lg font-black text-white">
                {initialsOf(club || climber.name)}
              </span>
            )}
          </motion.div>
          <motion.div
            className="min-w-0 px-5 py-2 flex flex-col justify-center"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ ...BUILD.name, ease: EASE.out }}
          >
            <div className="bc-display text-[28px] font-black uppercase tracking-[0.02em] text-white whitespace-nowrap truncate leading-tight">
              {club || 'INDEPENDENT'}
            </div>
            <div className="flex items-center gap-2 mt-1 min-w-0">
              <span className="bc-data px-2 py-0.5 bg-cyan-400 text-[#06101F] text-sm font-black flex-shrink-0" style={{ clipPath: CHAMFER_SM }}>
                #{padBib(climber.bib_number)}
              </span>
              <span className="text-[18px] font-bold uppercase tracking-[0.06em] text-slate-200 whitespace-nowrap truncate">
                {formatBroadcastShortName(climber.name, 28)}
              </span>
            </div>
          </motion.div>
          <motion.div
            className="flex items-center gap-3 pr-8"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: BUILD.statsStart, duration: BUILD.stat, ease: EASE.data }}
          >
            {routeNumber ? <span className="px-3 py-1.5 bg-white/10 border border-white/25 text-white text-base font-black bc-data" style={{ clipPath: CHAMFER_SM }}>B{routeNumber}</span> : null}
            <TripleSlashAccent color={C.cyan} className="h-6" size="sm" />
          </motion.div>
        </Chassis>
      </ChassisReveal>
    </div>
  )
}

function CategoryStrap({ climber, routeNumber, categoryLabel, roundLabel }) {
  const category = broadcastCategoryTitle(categoryLabel || climber.category, 'BOULDER')
  const round = roundLabel ? normalizeRoundLabel(roundLabel) : null
  return (
    <div className="relative max-w-[960px]">
      <LeadingSlash color="#FFFFFF" accent={C.crimson} />
      <ChassisReveal>
        <Chassis className="flex items-stretch min-h-[60px]" clip={CHAMFER_SM} rail={C.crimson}>
          <motion.span
            className="relative flex items-center pl-5 pr-8 bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-white bc-display text-lg font-black italic uppercase tracking-[0.1em]"
            style={{ clipPath: SKEW_RIGHT }}
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ...BUILD.bib, ease: EASE.out }}
          >
            {category}
          </motion.span>
          <motion.div
            className="flex items-center gap-3 px-5 min-w-0"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ ...BUILD.name, ease: EASE.out }}
          >
            {round && <span className="text-sm font-black tracking-[0.16em] text-cyan-300 uppercase flex-shrink-0">{round}</span>}
            <span className="bc-display text-xl font-black uppercase tracking-[0.06em] text-white flex-shrink-0">
              BOULDER {routeNumber ? `B${routeNumber}` : 'FINAL'}
            </span>
            <span className="h-7 w-px bg-white/25 flex-shrink-0" />
            <span className="bc-data text-base font-black text-cyan-300 flex-shrink-0">#{padBib(climber.bib_number)}</span>
            <span className="text-lg font-bold uppercase tracking-[0.04em] text-white whitespace-nowrap truncate min-w-0">
              {formatBroadcastShortName(climber.name, 28)}
            </span>
          </motion.div>
        </Chassis>
      </ChassisReveal>
    </div>
  )
}

// ============================================================================
// SPEED LOWER THIRD — rAF-driven lane stopwatches
// ============================================================================

function useRafStopwatch(ref, runningSince, isRunning, serverOffsetMs) {
  useEffect(() => {
    if (!isRunning || !ref.current) return undefined
    let frame = 0
    let last = ''
    const start = Number(runningSince)
    const loop = () => {
      const elapsed = Math.max(0, (Date.now() + (Number(serverOffsetMs) || 0) - start) / 1000)
      const text = elapsed.toFixed(2)
      if (text !== last && ref.current) {
        ref.current.textContent = text
        last = text
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [ref, runningSince, isRunning, serverOffsetMs])
}

function SpeedBadge({ tone, children }) {
  const tones = {
    win: 'bg-emerald-500 text-[#02130C]',
    pb: 'bg-cyan-400 text-[#06101F]',
    record: 'bg-gradient-to-b from-[#FBD34D] to-[#C9971C] text-[#1A1200]',
    fs: 'bg-red-600 text-white',
    next: 'bg-amber-400/20 border border-amber-300/50 text-amber-200',
    run: 'bg-red-600/25 border border-red-500/60 text-red-200'
  }
  const sheen = tone === 'pb' || tone === 'record'
  return (
    <motion.span
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.6, opacity: 0 }}
      transition={SPRING.stamp}
      className={`relative overflow-hidden inline-flex items-center px-2.5 py-0.5 text-sm font-black tracking-[0.12em] uppercase ${tones[tone]}`}
      style={{ clipPath: CHAMFER_SM }}
    >
      {tone === 'run' && <span className="size-1.5 rounded-full bg-red-500 animate-pulse mr-1.5" />}
      {children}
      {sheen && (
        <span aria-hidden="true" className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      )}
    </motion.span>
  )
}

function SpeedLane({ lane, climber = {}, dimmed = false, serverOffsetMs = 0 }) {
  const status = String(climber.status || '').toUpperCase()
  const isRunning = status === 'RUNNING' && Boolean(climber.runningSince)
  const isFalseStart = status === 'FALSE_START' || status === 'FALSE START' || status === 'FS' || Boolean(climber.falseStart)
  const clockRef = useRef(null)
  useRafStopwatch(clockRef, climber.runningSince, isRunning, serverOffsetMs)

  const result = climber.result || '—'
  const isStandby = !climber.name
  const isPB = Boolean(climber.isPB || climber.isPersonalBest)
  const isRecord = Boolean(climber.isRecord)
  const laneIdentityKey = `${lane}-${climber.name || 'standby'}-${climber.isNextPreview ? 'next' : 'live'}`
  const laneColor = lane === 'A' ? C.cobalt : C.crimson

  return (
    <motion.div
      className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch min-w-0"
      animate={{ opacity: dimmed ? 0.55 : 1 }}
      transition={{ duration: DUR.plate, ease: EASE.data }}
      style={climber.isWinner ? { boxShadow: `inset 0 0 0 2px ${C.gold}` } : undefined}
    >
      <div
        className="flex flex-col items-center justify-center pl-4 text-white"
        style={{ background: laneColor, clipPath: SKEW_RIGHT, paddingRight: 24 }}
      >
        <span className="text-[10px] font-black tracking-[0.2em] opacity-80">LANE</span>
        <span className="bc-display text-[34px] font-black leading-none">{lane}</span>
      </div>
      <div className="min-w-0 overflow-hidden px-4 py-2 flex flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={laneIdentityKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: DUR.micro, ease: EASE.data }}
            className="min-w-0"
          >
            <div className="flex items-center gap-2 mb-1 flex-wrap min-h-[24px]">
              <AnimatePresence>
                {climber.isNextPreview && <SpeedBadge key="next" tone="next">NEXT HEAT</SpeedBadge>}
                {climber.isWinner && <SpeedBadge key="win" tone="win">WINNER</SpeedBadge>}
                {isRecord && <SpeedBadge key="record" tone="record">RECORD</SpeedBadge>}
                {isPB && !isRecord && <SpeedBadge key="pb" tone="pb">PB</SpeedBadge>}
                {isFalseStart && <SpeedBadge key="fs" tone="fs">FALSE START</SpeedBadge>}
                {isRunning && <SpeedBadge key="run" tone="run">LIVE</SpeedBadge>}
              </AnimatePresence>
            </div>
            <div
              className={`bc-display font-black uppercase tracking-[0.02em] text-[clamp(20px,1.7vw,32px)] leading-tight whitespace-nowrap truncate ${
                isStandby ? 'text-slate-400/75' : climber.isNextPreview ? 'text-cyan-100' : 'text-white'
              }`}
            >
              {climber.name ? formatBroadcastShortName(climber.name, 28) : 'STANDBY LANE'}
            </div>
            {climber.team && (
              <div className="text-sm font-bold tracking-[0.12em] uppercase text-cyan-300 truncate">{climber.team}</div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex flex-col items-end justify-center pr-5 pl-2 min-w-[150px] text-right">
        <div
          className={`bc-data font-black text-[clamp(32px,2.7vw,52px)] leading-none inline-block min-w-[5ch] text-right tabular-nums transition-colors duration-300 ${
            climber.isWinner ? 'text-[#F5C542]' : isFalseStart ? 'text-red-500' : isRunning ? 'text-cyan-300' : 'text-white'
          }`}
        >
          {isRunning ? <span ref={clockRef}>0.00</span> : <TickValue value={result} />}
        </div>
        {climber.reactionFormatted && (
          <div className="bc-data text-sm font-bold text-cyan-300 tracking-wider">RT {climber.reactionFormatted}</div>
        )}
        {climber.previousFormatted && <div className="bc-data text-sm font-bold text-amber-300">RUN 1 {climber.previousFormatted}</div>}
        {!isRunning && result === '—' && !climber.previousFormatted && (
          <div className="text-sm font-black tracking-[0.2em] uppercase text-slate-400">READY</div>
        )}
      </div>
    </motion.div>
  )
}

export function SoloRayaSpeedLowerThird({ climberA, climberB, categoryLabel, roundLabel, serverOffsetMs = 0 }) {
  const a = climberA || {}
  const b = climberB || {}
  const decided = Boolean(a.isWinner) !== Boolean(b.isWinner)
  return (
    <div className="relative w-full">
      <Chassis className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch min-h-[104px]" rail={C.cyan}>
        <SpeedLane lane="A" climber={a} dimmed={decided && !a.isWinner} serverOffsetMs={serverOffsetMs} />
        <div className="flex flex-col items-center justify-center px-6 min-w-[190px] max-w-[280px] border-x border-white/10 bg-black/40">
          <span className="text-xs font-black uppercase tracking-[0.18em] text-cyan-300 truncate max-w-full">
            {broadcastCategoryTitle(categoryLabel, 'Speed Climbing')}
          </span>
          <strong className="bc-display text-lg font-black italic uppercase tracking-[0.1em] text-white truncate max-w-full">{normalizeRoundLabel(roundLabel)}</strong>
          <span className="mt-1 px-3 py-0.5 bg-white/10 text-[11px] font-black tracking-[0.3em] text-slate-200" style={{ clipPath: CHAMFER_SM }}>VS</span>
        </div>
        <SpeedLane lane="B" climber={b} dimmed={decided && !b.isWinner} serverOffsetMs={serverOffsetMs} />
      </Chassis>
    </div>
  )
}

// ============================================================================
// ATHLETE INTRO SPOTLIGHT — international athlete profile card
// ============================================================================

export function AthleteIntroSpotlight({ data, branding }) {
  if (!data?.climber) return null
  const { climber, rank, totalTops, totalZones, totalAttempts, totalScore } = data
  const team = climber.team || extractParenTeam(climber.name)
  const matrix = [
    ['TOP', totalTops ?? 0, C.gold],
    ['ZONE', totalZones ?? 0, C.emerald],
    ['ATT', totalAttempts ?? 0, '#94A3B8'],
    ['PTS', Number(totalScore || 0).toFixed(1), C.cyan]
  ]

  return (
    <motion.div
      key={`intro-${climber.id}`}
      initial={{ x: -70, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -70, opacity: 0 }}
      transition={{ duration: DUR.card, ease: EASE.out }}
      className="fixed broadcast-left bottom-[108px] z-20 w-[560px]"
    >
      <div className="relative">
        <LeadingSlash />
        <Chassis className="overflow-hidden">
          <div className="flex items-center justify-between pl-5 pr-6 py-1.5 bg-gradient-to-r from-[#DC2626] via-[#1E3A8A] to-[#0F172A]">
            <span className="bc-display text-sm font-black italic uppercase tracking-[0.18em] text-white truncate">
              ATHLETE PROFILE • {branding?.eventSubtitle || 'SOLO RAYA 2026'}
            </span>
            <TripleSlashAccent color={C.cyan} className="h-4" size="sm" />
          </div>
          <div className="flex items-stretch gap-5 p-5">
            <motion.div
              className="relative w-28 h-32 bg-[#0B1B4D] overflow-hidden flex items-center justify-center flex-shrink-0 border border-cyan-400/60"
              initial={{ clipPath: 'inset(0 100% 0 0)' }}
              animate={{ clipPath: 'inset(0 0% 0 0)' }}
              transition={{ delay: 0.15, duration: 0.5, ease: EASE.out }}
            >
              {climber.photo ? (
                <img src={climber.photo} alt={climber.name} className="w-full h-full object-cover" />
              ) : (
                <span className="bc-data text-4xl font-black text-white">{initialsOf(climber.name)}</span>
              )}
              <span className="absolute bottom-0 inset-x-0 bg-[#2563EB] text-center bc-data text-sm font-black text-white tracking-[0.14em] py-0.5">
                BIB {padBib(climber.bib_number)}
              </span>
            </motion.div>
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              {rank ? (
                <div className="flex items-center gap-2 mb-1">
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ ...SPRING.stamp, delay: 0.35 }}
                    className="px-2.5 py-0.5 bg-[#F5C542] text-[#1A1200] text-sm font-black tracking-[0.1em]"
                    style={{ clipPath: CHAMFER_SM }}
                  >
                    RANK #{rank}
                  </motion.span>
                </div>
              ) : null}
              <div className="bc-display text-[34px] font-black uppercase tracking-[0.01em] leading-[1.05] text-white whitespace-nowrap truncate">
                {formatBroadcastShortName(climber.name, 28)}
              </div>
              {team && (
                <div className="flex items-center gap-2 mt-1.5 min-w-0">
                  <span className="h-4 w-1 bg-cyan-400 flex-shrink-0" />
                  <span className="text-base font-bold tracking-[0.14em] uppercase text-cyan-300 truncate">{team}</span>
                </div>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-4 border-t border-white/10 bg-black/40 m-0">
            {matrix.map(([label, value, tint], i) => (
              <motion.div
                key={label}
                className={`flex flex-col items-center py-2.5 ${i ? 'border-l border-white/10' : ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + i * 0.05, duration: BUILD.stat, ease: EASE.data }}
              >
                <dt className="text-xs font-black tracking-[0.2em]" style={{ color: tint }}>{label}</dt>
                <dd className="bc-data text-3xl font-black text-white leading-tight tabular-nums m-0"><TickValue value={value} /></dd>
              </motion.div>
            ))}
          </dl>
        </Chassis>
      </div>
    </motion.div>
  )
}

const BroadcastLowerThirds = { SoloRayaBoulderLowerThird, SoloRayaSpeedLowerThird, AthleteIntroSpotlight, TickValue }
export default BroadcastLowerThirds
