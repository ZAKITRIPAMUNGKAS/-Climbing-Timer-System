import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { EASE, DUR, SPRING } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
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

function LeadingSlash({ color = '#EF4444', accent = '#38BDF8' }) {
  return (
    <motion.span
      aria-hidden="true"
      className="absolute -left-2 top-0 bottom-0 z-[4] flex gap-1 origin-left pointer-events-none"
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ ...BUILD.slash, ease: EASE.out }}
    >
      <span className="w-2 h-full -skew-x-[18deg]" style={{ background: color }} />
      <span className="w-1 h-full -skew-x-[18deg]" style={{ background: accent }} />
    </motion.span>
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
      className={`broadcast-bib ${compact ? '!min-w-[64px] !px-3.5 !text-[26px]' : ''}`}
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ ...BUILD.bib, ease: EASE.out }}
    >
      {climber.photo && <img src={climber.photo} alt="" className="size-11 rounded-full object-cover border border-white/50" />}
      <span className="bc-data">{padBib(climber.bib_number)}</span>
    </motion.div>
  )
}

function NameLockup({ climber, routeNumber, showRouteBadge, maxChars = 28, compact = false }) {
  return (
    <motion.div
      className={`min-w-0 flex flex-col justify-center overflow-hidden ${compact ? 'px-3 py-1.5' : 'px-4 py-2'}`}
      initial={{ clipPath: 'inset(0 100% 0 0)', x: 8 }}
      animate={{ clipPath: 'inset(0 0% 0 0)', x: 0 }}
      transition={{ ...BUILD.name, ease: EASE.out }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {showRouteBadge && routeNumber ? <span className={`broadcast-route-tag ${compact ? '!text-xs' : '!text-sm'}`}>B{routeNumber}</span> : null}
        <div className={`bc-display font-extrabold leading-[1.1] whitespace-nowrap truncate text-white min-w-0 ${compact ? 'text-[22px]' : 'text-[26px]'}`}>
          {formatBroadcastShortName(climber.name, compact ? 20 : maxChars)}
        </div>
      </div>
      {climber.team && (
        <div className={`font-bold tracking-[0.06em] uppercase text-sky-300 truncate mt-0.5 ${compact ? 'text-[13px]' : 'text-[15px]'}`}>{climber.team}</div>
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
    ['TOP', totalTops ?? Number(route.hasTop)],
    ['ZONE', totalZones ?? Number(route.hasZone)],
    ['ATT', totalAttempts ?? route.attempts]
  ]
  if (totalScore !== undefined && totalScore !== null) stats.push(['SCORE', Number(totalScore).toFixed(1)])
  const routeTone =
    route.key === 'top'
      ? 'bg-emerald-500 text-white'
      : route.key === 'zone'
      ? 'bg-amber-400 text-[#1A1200]'
      : 'bg-slate-200 text-slate-700'
  const showStamp = matchesFlash(flashEvent, climber)
  const stampLabel = String(flashEvent?.type || flashEvent?.label || 'TOP').toUpperCase()
  const stampKey = flashEvent?.ts ?? flashEvent?.timestamp ?? flashEvent?.at ?? stampLabel

  return (
    <div className="relative">
      {!compact && <LeadingSlash />}
      <ChassisReveal>
        <BroadcastPlate tone="obsidian" className={`broadcast-boulder-lower ${compact ? '!min-h-[72px]' : ''}`}>
          <BibBlock climber={climber} compact={compact} />
          <NameLockup climber={climber} routeNumber={routeNumber} showRouteBadge={showRouteBadge} compact={compact} />
          <dl className={`broadcast-stats !pr-0 ${compact ? '!px-1.5' : ''}`}>
            {stats.map(([label, value], i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: BUILD.statsStart + i * BUILD.statsStep, duration: BUILD.stat, ease: EASE.data }}
                className={compact ? '!min-w-[56px] !px-2' : ''}
              >
                <dt className={`opacity-70 ${compact ? '!text-[11px]' : '!text-sm'}`}>{label}</dt>
                <dd className={`bc-data ${compact ? '!text-[22px]' : ''}`}><TickValue value={value} /></dd>
              </motion.div>
            ))}
            {/* Live current-route cell — the ONLY cell that changes colour */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: BUILD.statsStart + stats.length * BUILD.statsStep, duration: BUILD.stat, ease: EASE.data }}
              className={`relative overflow-hidden transition-colors duration-300 ${compact ? '!min-w-[74px] !px-2' : '!min-w-[96px]'} ${routeTone}`}
            >
              <dt className={`${compact ? '!text-[11px]' : '!text-sm'} opacity-80`}>B{routeNumber || 1}</dt>
              <dd className={`bc-data whitespace-nowrap ${compact ? '!text-[18px]' : '!text-[22px]'}`}><TickValue value={route.label} /></dd>
              {route.key !== 'att' && (
                <span
                  key={`sheen-${route.key}`}
                  aria-hidden="true"
                  className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                />
              )}
            </motion.div>
          </dl>
        </BroadcastPlate>
      </ChassisReveal>
      <AnimatePresence>
        {showStamp && (
          <motion.span
            key={`stamp-${stampKey}`}
            initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: -8 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={SPRING.stamp}
            className={`absolute -top-5 right-4 z-10 px-4 py-1 rounded-md border-2 border-white bc-display text-xl font-black tracking-[0.14em] shadow-xl ${
              stampLabel === 'FLASH' ? 'bg-amber-400 text-[#1A1200]' : stampLabel === 'ZONE' ? 'bg-amber-500 text-[#1A1200]' : 'bg-emerald-500 text-white'
            }`}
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
    <div className="relative max-w-[780px]">
      <LeadingSlash />
      <ChassisReveal>
        <BroadcastPlate tone="obsidian" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch min-h-[72px]">
          <BibBlock climber={climber} />
          <NameLockup climber={climber} />
          {routeNumber ? (
            <motion.div
              className="flex items-center pr-5"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: BUILD.statsStart, duration: BUILD.stat, ease: EASE.data }}
            >
              <span className="broadcast-route-tag !text-sm !px-3 !py-1.5">B{routeNumber}</span>
            </motion.div>
          ) : <span />}
        </BroadcastPlate>
      </ChassisReveal>
    </div>
  )
}

function ClubLowerThird({ climber, routeNumber }) {
  const club = climber.team || extractParenTeam(climber.name)
  return (
    <div className="relative max-w-[860px]">
      <LeadingSlash color="#38BDF8" accent="#FFFFFF" />
      <ChassisReveal>
        <BroadcastPlate tone="obsidian" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch min-h-[80px]">
          <motion.div
            className="flex items-center justify-center px-5 bg-gradient-to-b from-[#1D4ED8] to-[#0A2472]"
            style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)' }}
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ...BUILD.bib, ease: EASE.out }}
          >
            {climber.clubLogo || climber.team_logo ? (
              <img src={climber.clubLogo || climber.team_logo} alt="" className="size-12 rounded bg-white object-contain p-0.5" />
            ) : (
              <span className="size-12 rounded-full border-2 border-white/70 bg-white/10 flex items-center justify-center bc-display text-base font-black text-white">
                {initialsOf(club || climber.name)}
              </span>
            )}
          </motion.div>
          <motion.div
            className="min-w-0 px-4 py-2 flex flex-col justify-center"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ ...BUILD.name, ease: EASE.out }}
          >
            <div className="bc-display text-[24px] font-extrabold uppercase tracking-tight text-white whitespace-nowrap truncate">
              {club || 'INDEPENDENT'}
            </div>
            <div className="flex items-center gap-2 mt-0.5 min-w-0">
              <span className="bc-data px-2 py-0.5 rounded bg-white/10 border border-white/20 text-sm font-bold text-sky-100 flex-shrink-0">
                #{padBib(climber.bib_number)}
              </span>
              <span className="text-[17px] font-semibold text-sky-100 whitespace-nowrap truncate">
                {formatBroadcastShortName(climber.name, 28)}
              </span>
            </div>
          </motion.div>
          <motion.div
            className="flex items-center gap-3 pr-5"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: BUILD.statsStart, duration: BUILD.stat, ease: EASE.data }}
          >
            {routeNumber ? <span className="broadcast-route-tag !text-sm !px-3 !py-1.5">B{routeNumber}</span> : null}
            <TripleSlashAccent color="#38BDF8" className="h-6" size="sm" />
          </motion.div>
        </BroadcastPlate>
      </ChassisReveal>
    </div>
  )
}

function CategoryStrap({ climber, routeNumber, categoryLabel, roundLabel }) {
  const category = broadcastCategoryTitle(categoryLabel || climber.category, 'BOULDER')
  const round = roundLabel ? normalizeRoundLabel(roundLabel) : null
  return (
    <div className="relative max-w-[900px]">
      <LeadingSlash color="#FFFFFF" accent="#EF4444" />
      <ChassisReveal>
        <BroadcastPlate tone="obsidian" className="flex items-stretch min-h-[56px]">
          <motion.span
            className="relative flex items-center px-5 bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-white bc-display text-base font-black uppercase tracking-[0.1em] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
            style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 12px) 100%, 0 100%)' }}
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ...BUILD.bib, ease: EASE.out }}
          >
            {category}
          </motion.span>
          <motion.div
            className="flex items-center gap-3 px-4 min-w-0"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ ...BUILD.name, ease: EASE.out }}
          >
            {round && <span className="text-sm font-extrabold tracking-[0.1em] text-sky-300 uppercase flex-shrink-0">{round}</span>}
            <span className="bc-display text-lg font-black uppercase tracking-[0.06em] text-white flex-shrink-0">
              BOULDER {routeNumber ? `B${routeNumber}` : 'FINAL'}
            </span>
            <span className="h-6 w-px bg-white/20 flex-shrink-0" />
            <span className="bc-data text-sm font-bold text-sky-100 flex-shrink-0">#{padBib(climber.bib_number)}</span>
            <span className="text-base font-semibold text-white whitespace-nowrap truncate min-w-0">
              {formatBroadcastShortName(climber.name, 28)}
            </span>
          </motion.div>
        </BroadcastPlate>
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
    win: 'bg-emerald-500 text-white',
    pb: 'bg-sky-500 text-white',
    record: 'bg-gradient-to-b from-[#F5C542] to-[#C9971C] text-[#1A1200]',
    next: 'bg-amber-400/20 border border-amber-300/50 text-amber-200',
    run: 'bg-sky-500/25 border border-sky-400/50 text-sky-200'
  }
  const sheen = tone === 'pb' || tone === 'record'
  return (
    <motion.span
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.6, opacity: 0 }}
      transition={SPRING.stamp}
      className={`relative overflow-hidden inline-flex px-2 py-0.5 rounded text-sm font-black tracking-wider uppercase ${tones[tone]}`}
    >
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
  const clockRef = useRef(null)
  useRafStopwatch(clockRef, climber.runningSince, isRunning, serverOffsetMs)

  const result = climber.result || '—'
  const isStandby = !climber.name
  const isPB = Boolean(climber.isPB || climber.isPersonalBest)
  const isRecord = Boolean(climber.isRecord)
  const laneIdentityKey = `${lane}-${climber.name || 'standby'}-${climber.isNextPreview ? 'next' : 'live'}`

  return (
    <motion.div
      className={`broadcast-speed-lane broadcast-speed-lane--${lane.toLowerCase()}`}
      animate={{ opacity: dimmed ? 0.6 : 1 }}
      transition={{ duration: DUR.plate, ease: EASE.data }}
    >
      <div className="min-w-0 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={laneIdentityKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: DUR.micro, ease: EASE.data }}
            className="min-w-0"
          >
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <span className="broadcast-route-tag !text-sm">LANE {lane}</span>
              <AnimatePresence>
                {climber.isNextPreview && <SpeedBadge key="next" tone="next">NEXT HEAT</SpeedBadge>}
                {climber.isWinner && <SpeedBadge key="win" tone="win">WIN</SpeedBadge>}
                {isRecord && <SpeedBadge key="record" tone="record">RECORD</SpeedBadge>}
                {isPB && !isRecord && <SpeedBadge key="pb" tone="pb">PB</SpeedBadge>}
                {isRunning && <SpeedBadge key="run" tone="run">ON COURSE</SpeedBadge>}
              </AnimatePresence>
            </div>
            <div
              className={`bc-display font-extrabold text-[clamp(17px,1.35vw,25px)] whitespace-nowrap truncate ${
                isStandby ? 'text-slate-300/75' : climber.isNextPreview ? 'text-sky-100' : 'text-white'
              }`}
            >
              {climber.name ? formatBroadcastShortName(climber.name, 28) : 'STANDBY LANE'}
            </div>
            {climber.team && <div className="broadcast-team !text-sm truncate">{climber.team}</div>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="text-right min-w-[110px]">
        <div
          className={`bc-data font-bold text-[clamp(24px,1.9vw,36px)] leading-none inline-block min-w-[5ch] text-right transition-colors duration-300 ${
            climber.isWinner ? 'text-[#F5C542]' : isRunning ? 'text-sky-300' : 'text-white'
          }`}
        >
          {isRunning ? <span ref={clockRef}>0.00</span> : <TickValue value={result} />}
        </div>
        {climber.reactionFormatted && <div className="bc-data text-sm text-sky-300">RT {climber.reactionFormatted}</div>}
        {climber.previousFormatted && <div className="bc-data text-sm text-amber-300">RUN 1 {climber.previousFormatted}</div>}
        {!isRunning && result === '—' && !climber.previousFormatted && (
          <div className="text-sm font-bold tracking-wider uppercase text-sky-200/80">READY</div>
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
    <BroadcastPlate tone="obsidian" className="broadcast-speed-lower">
      <SpeedLane lane="A" climber={a} dimmed={decided && !a.isWinner} serverOffsetMs={serverOffsetMs} />
      <div className="broadcast-speed-heading min-w-0">
        <span className="text-sm font-bold uppercase tracking-wider text-sky-300 truncate">
          {broadcastCategoryTitle(categoryLabel, 'Speed Climbing')}
        </span>
        <strong className="bc-display text-base uppercase tracking-wider mt-0.5 truncate">{normalizeRoundLabel(roundLabel)}</strong>
      </div>
      <SpeedLane lane="B" climber={b} dimmed={decided && !b.isWinner} serverOffsetMs={serverOffsetMs} />
    </BroadcastPlate>
  )
}

// ============================================================================
// ATHLETE INTRO SPOTLIGHT — obsidian bevel chassis
// ============================================================================

export function AthleteIntroSpotlight({ data, branding }) {
  if (!data?.climber) return null
  const { climber, rank, totalTops, totalZones, totalAttempts, totalScore } = data
  const team = climber.team || extractParenTeam(climber.name)
  const matrix = [
    ['TOP', totalTops ?? 0],
    ['ZONE', totalZones ?? 0],
    ['ATT', totalAttempts ?? 0],
    ['PTS', Number(totalScore || 0).toFixed(1)]
  ]

  return (
    <motion.div
      key={`intro-${climber.id}`}
      initial={{ x: -70, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -70, opacity: 0 }}
      transition={{ duration: DUR.card, ease: EASE.out }}
      className="fixed broadcast-left bottom-[108px] z-20 w-[480px]"
    >
      <div className="relative">
        <LeadingSlash />
        <BroadcastPlate tone="obsidian" className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-[#B91C1C] via-[#0A2472] to-transparent">
            <span className="bc-display text-sm font-black italic uppercase tracking-[0.12em] text-white truncate">
              ATHLETE SPOTLIGHT • {branding?.eventSubtitle || 'SOLO RAYA 2026'}
            </span>
            <TripleSlashAccent color="#38BDF8" className="h-4" size="sm" />
          </div>
          <div className="p-4 flex items-center gap-4">
            <motion.div
              className="relative w-20 h-20 rounded-full border-2 border-sky-400/70 bg-[#071642] overflow-hidden flex items-center justify-center flex-shrink-0"
              initial={{ clipPath: 'circle(0% at 50% 50%)' }}
              animate={{ clipPath: 'circle(75% at 50% 50%)' }}
              transition={{ delay: 0.15, duration: 0.5, ease: EASE.out }}
            >
              {climber.photo ? (
                <img src={climber.photo} alt={climber.name} className="w-full h-full object-cover" />
              ) : (
                <span className="bc-data text-2xl font-bold text-white">#{padBib(climber.bib_number)}</span>
              )}
            </motion.div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="bc-data px-2 py-0.5 rounded bg-white/10 border border-white/20 text-sm font-bold text-sky-100">
                  BIB {padBib(climber.bib_number)}
                </span>
                {rank ? (
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ ...SPRING.stamp, delay: 0.35 }}
                    className="px-2 py-0.5 rounded bg-[#F5C542] text-[#1A1200] text-sm font-black"
                  >
                    RANK #{rank}
                  </motion.span>
                ) : null}
              </div>
              <div className="bc-display text-[22px] font-extrabold text-white mt-1 whitespace-nowrap truncate">
                {formatBroadcastShortName(climber.name, 28)}
              </div>
              {team && <div className="text-[15px] font-bold tracking-[0.06em] uppercase text-sky-300 truncate">{team}</div>}
            </div>
          </div>
          <dl className="grid grid-cols-4 border-t border-sky-300/15 bg-black/20">
            {matrix.map(([label, value], i) => (
              <motion.div
                key={label}
                className={`flex flex-col items-center py-2 ${i ? 'border-l border-sky-300/15' : ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + i * 0.05, duration: BUILD.stat, ease: EASE.data }}
              >
                <dt className="text-sm font-extrabold tracking-wider text-sky-300/80">{label}</dt>
                <dd className="bc-data text-2xl font-bold text-white leading-tight"><TickValue value={value} /></dd>
              </motion.div>
            ))}
          </dl>
        </BroadcastPlate>
      </div>
    </motion.div>
  )
}

const BroadcastLowerThirds = { SoloRayaBoulderLowerThird, SoloRayaSpeedLowerThird, AthleteIntroSpotlight, TickValue }
export default BroadcastLowerThirds
