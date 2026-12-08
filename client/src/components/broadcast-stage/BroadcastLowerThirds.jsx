import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { EASE, DUR, SPRING } from '../../lib/broadcastMotion'
import {
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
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
// SHARED PRIMITIVES — SLANTED BROADCAST RIBBON VECTOR SYSTEM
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

/** Odometer-style numeric tick: new value rises from baseline while old exits above. */
export function TickValue({ value, className = '' }) {
  const display = value === undefined || value === null || value === '' ? '—' : String(value)
  return (
    <span className={`relative inline-flex overflow-hidden justify-center ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={display}
          initial={{ y: '78%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-78%', opacity: 0 }}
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

// Kinetic 5-stage broadcast choreography helpers
function LeadingSlash({ primary = RIBBON_PALETTE.gold, secondary = RIBBON_PALETTE.white, delay = 0 }) {
  return (
    <motion.span
      aria-hidden="true"
      className="absolute -left-3.5 top-4 bottom-2 z-[5] flex gap-1 origin-left pointer-events-none"
      initial={{ scaleX: 0, x: -18, opacity: 0 }}
      animate={{ scaleX: 1, x: 0, opacity: 1 }}
      transition={{ delay, duration: 0.34, ease: EASE.out }}
    >
      <span className="w-2 h-full -skew-x-[22deg]" style={{ backgroundColor: primary }} />
      <span className="w-1 h-full -skew-x-[22deg]" style={{ backgroundColor: secondary }} />
    </motion.span>
  )
}

/** Gunmetal slanted bib card (Stage 1 slam-in). */
function BibBlock({ climber, compact = false, delay = 0 }) {
  return (
    <motion.div
      className={`relative flex items-center gap-2.5 self-stretch text-white ${compact ? 'pl-5 pr-6' : 'pl-6 pr-7'}`}
      style={{
        background: RIBBON_PALETTE.gunmetalGrad,
        clipPath: RIBBON_CLIPS.slantBoth,
        boxShadow: 'inset 0 -3px 0 #FFCA14'
      }}
      initial={{ x: -48, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ delay, duration: 0.34, ease: EASE.out }}
    >
      {climber.photo && (
        <img
          src={climber.photo}
          alt=""
          className={`${compact ? 'size-9' : 'size-11'} bg-white object-cover border border-white/25`}
        />
      )}
      <div className="flex flex-col items-center leading-none">
        <span className={`bc-data font-black tabular-nums text-white ${compact ? 'text-[24px]' : 'text-[30px]'}`}>
          {padBib(climber.bib_number)}
        </span>
        <span className="bc-data text-[9px] font-extrabold tracking-[0.22em] text-[#FFCA14] mt-0.5">BIB</span>
      </div>
    </motion.div>
  )
}

function matchesFlash(flashEvent, climber) {
  if (!flashEvent || !climber) return false
  const id = flashEvent.climberId ?? flashEvent.climber_id ?? flashEvent.id
  return id !== undefined && id !== null && String(id) === String(climber.id)
}

// ============================================================================
// BOULDER LOWER THIRD — 4 STUDIO VARIANTS (SLANTED VECTOR RIBBONS)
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
  compact = false,
  delayOffset = 0
}) {
  if (!climber) return null
  const identityKey = `${variant}-${competitionId || 'c'}-${routeNumber || 'r'}-${climber.id ?? climber.name}`

  return (
    <AnimatePresence initial={true}>
      <motion.div
        key={identityKey}
        className="relative w-full"
        exit={{ x: -64, clipPath: 'inset(0 100% 0 0)', opacity: 0, transition: { duration: 0.3, ease: EASE.in } }}
      >
        {variant === 'lt-simple' ? (
          <SimpleLowerThird climber={climber} routeNumber={routeNumber} compact={compact} delayOffset={delayOffset} />
        ) : variant === 'lt-club' ? (
          <ClubLowerThird
            climber={climber}
            score={score}
            routeNumber={routeNumber}
            compact={compact}
            delayOffset={delayOffset}
          />
        ) : variant === 'lt-category' ? (
          <CategoryStrap climber={climber} routeNumber={routeNumber} categoryLabel={categoryLabel} roundLabel={roundLabel} compact={compact} delayOffset={delayOffset} />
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
            delayOffset={delayOffset}
          />
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function DefaultLowerThird({ climber, score, totalTops, totalZones, totalAttempts, totalScore, routeNumber, showRouteBadge, flashEvent, compact = false, delayOffset = 0 }) {
  const d = delayOffset
  const route = resolveRouteState(score)
  const stats = [
    ['TOP', totalTops ?? Number(route.hasTop), RIBBON_PALETTE.gold],
    ['ZONE', totalZones ?? Number(route.hasZone), RIBBON_PALETTE.emerald],
    ['ATT', totalAttempts ?? route.attempts, '#CBD5E1']
  ]
  if (totalScore !== undefined && totalScore !== null) stats.push(['SCORE', Number(totalScore).toFixed(1), '#FFFFFF'])

  const showTensor = matchesFlash(flashEvent, climber)
  const flashType = showTensor ? String(flashEvent?.type || flashEvent?.label || 'TOP').toUpperCase() : null
  const rightTagBg =
    flashType === 'TOP' || flashType === 'FLASH' || route.key === 'top'
      ? 'linear-gradient(118deg, #34D399 0%, #10B981 52%, #059669 52.2%, #047857 100%)'
      : flashType === 'ZONE' || route.key === 'zone'
      ? RIBBON_PALETTE.goldGrad
      : showTensor
      ? 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 52.2%, #991B1B 100%)'
      : RIBBON_PALETTE.white

  const rightTagInk =
    flashType === 'TOP' || flashType === 'FLASH' || route.key === 'top'
      ? '#04150F'
      : showTensor && flashType !== 'ZONE'
      ? '#FFFFFF'
      : '#1B2028'

  const rightTagText = showTensor
    ? `${flashType}! · B${routeNumber || 1}`
    : `BOULDER ${routeNumber || 1} · ${route.label}`

  return (
    <div
      className={`relative ${compact ? 'w-full' : 'max-w-[1020px]'}`}
      style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))' }}
    >
      {!compact && <LeadingSlash delay={d} />}

      <div className="flex flex-col">
        {/* Stage 4: Perched shoulder tags emerge upward cleanly */}
        <motion.div
          className="relative z-[3] flex items-end justify-between pl-14 pr-3 -mb-[2px]"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: d + 0.28, duration: 0.32, ease: EASE.out }}
        >
          {showRouteBadge && routeNumber ? (
            <span
              className="inline-flex h-[22px] items-center px-4 bc-data text-[10px] font-black tracking-[0.18em] uppercase text-[#1B2028]"
              style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
            >
              ROUTE B{routeNumber}
            </span>
          ) : <span />}

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={rightTagText}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: DUR.micro, ease: EASE.out }}
              className="inline-flex h-[24px] items-center gap-1.5 px-5 bc-data text-[11px] font-black tracking-[0.16em] uppercase"
              style={{
                background: rightTagBg,
                color: rightTagInk,
                clipPath: RIBBON_CLIPS.slantSm
              }}
            >
              {showTensor && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
              {rightTagText}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        {/* Primary slanted row: Stage 1 BibBlock + Stage 2 Cobalt Wipe & Sheen + Stage 3 Name & Slashes */}
        <div className={`relative z-[2] flex items-stretch ${compact ? 'min-h-[58px]' : 'min-h-[68px]'}`}>
          <BibBlock climber={climber} compact={compact} delay={d} />

          <motion.div
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ delay: d + 0.1, duration: 0.42, ease: EASE.out }}
            className={`relative overflow-hidden -ml-2.5 flex-1 min-w-0 flex items-center justify-between gap-4 text-white ${
              compact ? 'pl-6 pr-5 py-1.5' : 'pl-8 pr-7 py-2'
            }`}
            style={{
              background: RIBBON_PALETTE.cobaltGrad,
              clipPath: RIBBON_CLIPS.slantBoth
            }}
          >
            <span
              aria-hidden="true"
              className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              style={{ animationDelay: `${d + 0.16}s` }}
            />
            <div className="relative z-[2] min-w-0 flex-1 overflow-hidden">
              <div className="overflow-hidden">
                <motion.div
                  className={`bc-display font-black uppercase tracking-[-0.02em] leading-[1.06] whitespace-nowrap truncate text-white ${
                    compact ? 'text-[20px]' : 'text-[27px]'
                  }`}
                  initial={{ y: '115%' }}
                  animate={{ y: '0%' }}
                  transition={{ delay: d + 0.22, duration: 0.34, ease: EASE.out }}
                >
                  {formatBroadcastShortName(climber.name, compact ? 18 : 24)}
                </motion.div>
              </div>
              {climber.team && (
                <motion.div
                  className={`bc-data font-bold tracking-[0.14em] uppercase text-white/85 truncate mt-0.5 ${
                    compact ? 'text-[11px]' : 'text-xs'
                  }`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: d + 0.3, duration: DUR.micro, ease: EASE.out }}
                >
                  {climber.team}
                </motion.div>
              )}
            </div>

            <RibbonSlashes count={4} color="#FFFFFF" animate delay={d + 0.32} className={`relative z-[2] ${compact ? 'h-7' : 'h-9'} opacity-95`} />
          </motion.div>
        </div>

        {/* Stage 5: Bottom interlocked slanted meta strip slides out smoothly */}
        <motion.div
          initial={{ y: -22, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: d + 0.32, duration: 0.34, ease: EASE.out }}
          className="relative z-[1] flex items-stretch -mt-[1px] pl-6 pr-4"
        >
          <div
            className="inline-flex h-[28px] items-center gap-2 px-5 text-[#1B2028] bc-data text-[11px] font-black uppercase tracking-[0.14em]"
            style={{ background: RIBBON_PALETTE.white, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <span>#{padBib(climber.bib_number)}</span>
            <span className="text-[#0E63D9]">/</span>
            <span>{route.label}</span>
          </div>

          <dl
            className="-ml-2 inline-flex h-[28px] items-center gap-4 px-6 m-0 text-white"
            style={{ background: RIBBON_PALETTE.gunmetalDarkGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            {stats.map(([label, value, tint], i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: d + 0.36 + i * 0.045, duration: 0.2, ease: EASE.data }}
                className="inline-flex items-baseline gap-1.5"
              >
                {i > 0 && <span className="text-white/25 mr-2 bc-data font-black">/</span>}
                <dt className="bc-data text-[10px] font-extrabold tracking-[0.16em] text-[#94A3B8]">{label}</dt>
                <dd className="bc-data text-[15px] font-black tabular-nums m-0" style={{ color: tint }}>
                  <TickValue value={value} />
                </dd>
              </motion.div>
            ))}
          </dl>
        </motion.div>
      </div>
    </div>
  )
}

function SimpleLowerThird({ climber, routeNumber, compact = false, delayOffset = 0 }) {
  const d = delayOffset
  return (
    <div
      className={`relative ${compact ? 'w-full' : 'max-w-[720px]'}`}
      style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.42))' }}
    >
      {!compact && <LeadingSlash delay={d} />}
      <div className={`flex items-stretch ${compact ? 'min-h-[54px]' : 'min-h-[62px]'}`}>
        <BibBlock climber={climber} compact={compact} delay={d} />
        <motion.div
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ delay: d + 0.1, duration: 0.42, ease: EASE.out }}
          className={`relative overflow-hidden -ml-2.5 flex-1 min-w-0 flex items-center justify-between gap-4 text-white ${
            compact ? 'pl-6 pr-5 py-1.5' : 'pl-7 pr-6 py-2'
          }`}
          style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
        >
          <span
            aria-hidden="true"
            className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
            style={{ animationDelay: `${d + 0.16}s` }}
          />
          <div className="relative z-[2] min-w-0 flex-1 overflow-hidden">
            <motion.div
              className={`bc-display font-black uppercase tracking-[-0.02em] whitespace-nowrap truncate text-white leading-tight ${
                compact ? 'text-[19px]' : 'text-[24px]'
              }`}
              initial={{ y: '115%' }}
              animate={{ y: '0%' }}
              transition={{ delay: d + 0.22, duration: 0.34, ease: EASE.out }}
            >
              {formatBroadcastShortName(climber.name, compact ? 18 : 22)}
            </motion.div>
            {climber.team && (
              <div className="bc-data text-[11px] font-bold tracking-[0.14em] uppercase text-white/85 truncate">
                {climber.team}
              </div>
            )}
          </div>
          <div className="relative z-[2] flex items-center gap-3 flex-shrink-0">
            {routeNumber && (
              <span
                className="px-3.5 py-0.5 bc-data text-xs font-black tracking-[0.14em] text-[#1B2028]"
                style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
              >
                B{routeNumber}
              </span>
            )}
            <RibbonSlashes count={3} color="#FFFFFF" animate delay={d + 0.32} className="h-6 opacity-95" />
          </div>
        </motion.div>
      </div>
    </div>
  )
}

function ClubLowerThird({ climber, score, routeNumber, compact = false, delayOffset = 0 }) {
  const d = delayOffset
  const club = climber.team || extractParenTeam(climber.name)
  const route = resolveRouteState(score)

  return (
    <div
      className={`relative ${compact ? 'w-full pt-2.5' : 'max-w-[820px] pt-3'}`}
      style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.44))' }}
    >
      <div className="flex flex-col">
        {/* Stage 4: Perched top-right Gold boulder tag */}
        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: d + 0.28, duration: 0.32, ease: EASE.out }}
          className="relative z-[3] flex items-end justify-end pr-3 -mb-[2px]"
        >
          <span
            className="inline-flex h-[20px] items-center px-4 bc-data text-[10px] font-black tracking-[0.16em] uppercase text-[#1B2028]"
            style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            BOULDER {routeNumber || 1}
          </span>
        </motion.div>

        {/* Upper main slanted ribbon: Stage 1 Club Badge + Stage 2 Cobalt Wipe & Sheen + Stage 3 Name & Slashes */}
        <div className={`relative z-[2] flex items-stretch ${compact ? 'min-h-[48px]' : 'min-h-[54px]'}`}>
          <motion.div
            className={`flex items-center justify-center ${compact ? 'pl-4 pr-5' : 'pl-5 pr-6'}`}
            style={{
              background: RIBBON_PALETTE.gunmetalGrad,
              clipPath: RIBBON_CLIPS.slantBoth,
              boxShadow: 'inset 0 -3px 0 #FFCA14'
            }}
            initial={{ x: -42, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: d, duration: 0.34, ease: EASE.out }}
          >
            {climber.clubLogo || climber.team_logo ? (
              <img
                src={climber.clubLogo || climber.team_logo}
                alt=""
                className={`${compact ? 'size-8' : 'size-9'} bg-white object-contain p-0.5`}
              />
            ) : (
              <span className="bc-display text-base font-black text-white tracking-tight">
                {initialsOf(club || climber.name)}
              </span>
            )}
          </motion.div>

          <motion.div
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            transition={{ delay: d + 0.1, duration: 0.42, ease: EASE.out }}
            className={`relative overflow-hidden -ml-2.5 flex-1 min-w-0 flex items-center justify-between gap-3 text-white ${
              compact ? 'pl-5 pr-4 py-1.5' : 'pl-6 pr-5 py-1.5'
            }`}
            style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          >
            <span
              aria-hidden="true"
              className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              style={{ animationDelay: `${d + 0.16}s` }}
            />
            <div className="relative z-[2] min-w-0 flex-1 overflow-hidden">
              <motion.div
                className={`bc-display font-black uppercase tracking-[-0.02em] text-white whitespace-nowrap truncate leading-tight ${
                  compact ? 'text-[19px]' : 'text-[23px]'
                }`}
                initial={{ y: '115%' }}
                animate={{ y: '0%' }}
                transition={{ delay: d + 0.22, duration: 0.34, ease: EASE.out }}
              >
                {formatBroadcastShortName(climber.name, compact ? 18 : 24)}
              </motion.div>
            </div>
            <RibbonSlashes count={3} color="#FFFFFF" animate delay={d + 0.32} className="relative z-[2] h-6 opacity-95" />
          </motion.div>
        </div>

        {/* Stage 5: Lower interlocked sub-ribbon slides out cleanly */}
        <motion.div
          initial={{ y: -22, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: d + 0.32, duration: 0.34, ease: EASE.out }}
          className="relative z-[1] flex items-stretch -mt-[1px] pl-4 pr-2"
        >
          <div
            className="-mr-1 flex-1 min-w-0 flex items-center gap-2 pl-5 pr-6 h-[28px] text-[#1B2028]"
            style={{ background: RIBBON_PALETTE.white, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <span className="bc-data text-xs font-black text-[#0E63D9] flex-shrink-0">
              #{padBib(climber.bib_number)}
            </span>
            <span className="bc-data text-xs font-black text-[#94A3B8] flex-shrink-0">/</span>
            <span className="bc-data text-xs font-bold uppercase tracking-[0.1em] text-[#1B2028] whitespace-nowrap truncate">
              {club || 'INDEPENDENT'}
            </span>
          </div>

          <div
            className="-ml-2 flex items-center gap-2.5 pl-5 pr-5 h-[28px] text-white flex-shrink-0"
            style={{ background: RIBBON_PALETTE.gunmetalDarkGrad, clipPath: RIBBON_CLIPS.slantSm }}
          >
            <span className="bc-data text-[11px] font-bold tracking-[0.14em] text-[#CBD5E1] tabular-nums">
              ATT <strong className="text-[#FFCA14] font-black"><TickValue value={route.attempts} /></strong>
            </span>
            <span
              className={`size-[18px] flex items-center justify-center bc-data text-[10px] font-black ${
                route.hasZone ? 'bg-[#FFCA14] text-[#1B2028]' : 'bg-white/10 text-[#94A3B8]'
              }`}
            >
              Z
            </span>
            <span
              className={`size-[18px] flex items-center justify-center bc-data text-[10px] font-black ${
                route.hasTop ? 'bg-[#10B981] text-[#04150F]' : 'bg-white/10 text-[#94A3B8]'
              }`}
            >
              T
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

function CategoryStrap({ climber, routeNumber, categoryLabel, roundLabel, compact = false, delayOffset = 0 }) {
  const d = delayOffset
  const category = broadcastCategoryTitle(categoryLabel || climber.category, 'BOULDER')
  const round = roundLabel ? normalizeRoundLabel(roundLabel) : null
  return (
    <div
      className={`relative ${compact ? 'w-full' : 'max-w-[820px]'}`}
      style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.42))' }}
    >
      {!compact && <LeadingSlash delay={d} />}
      <div className="flex items-stretch min-h-[52px]">
        <motion.span
          className="relative flex items-center pl-6 pr-8 text-[#1B2028] bc-display text-sm font-black italic uppercase tracking-[0.12em]"
          style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          initial={{ x: -42, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: d, duration: 0.34, ease: EASE.out }}
        >
          {category}
        </motion.span>
        <motion.div
          className="relative overflow-hidden -ml-2.5 flex-1 min-w-0 flex items-center justify-between gap-3 pl-7 pr-6 text-white"
          style={{ background: RIBBON_PALETTE.cobaltGrad, clipPath: RIBBON_CLIPS.slantBoth }}
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ delay: d + 0.1, duration: 0.42, ease: EASE.out }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {round && <span className="bc-data text-xs font-black tracking-[0.18em] text-[#FFCA14] uppercase flex-shrink-0">{round}</span>}
            <span className="bc-display text-base font-black uppercase tracking-[0.04em] text-white flex-shrink-0">
              B{routeNumber || 1}
            </span>
            <span className="text-white/40 bc-data font-black">/</span>
            <span className="bc-data text-sm font-bold text-[#FFCA14] flex-shrink-0">#{padBib(climber.bib_number)}</span>
            <span className="bc-display text-base font-black uppercase tracking-tight text-white whitespace-nowrap truncate min-w-0">
              {formatBroadcastShortName(climber.name, 24)}
            </span>
          </div>
          <RibbonSlashes count={3} color="#FFFFFF" animate delay={d + 0.32} className="h-6 opacity-95" />
        </motion.div>
      </div>
    </div>
  )
}

// ============================================================================
// SPEED LOWER THIRD — SLANTED DUAL-LANE SCOREBUG + rAF STOPWATCHES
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
  const styles = {
    win: { bg: 'linear-gradient(118deg, #34D399 0%, #10B981 52%, #059669 100%)', ink: '#04150F' },
    pb: { bg: '#FFFFFF', ink: '#1B2028' },
    record: { bg: RIBBON_PALETTE.goldGrad, ink: '#1B2028' },
    fs: { bg: 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 100%)', ink: '#FFFFFF' },
    next: { bg: RIBBON_PALETTE.white, ink: '#1B2028' },
    run: { bg: RIBBON_PALETTE.cobaltGrad, ink: '#FFFFFF' }
  }
  const s = styles[tone] || styles.next
  const sheen = tone === 'pb' || tone === 'record'
  return (
    <motion.span
      initial={{ scale: 0.72, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.85, opacity: 0 }}
      transition={SPRING.stamp}
      className="relative overflow-hidden inline-flex h-[22px] items-center px-4 bc-data text-[10px] font-black tracking-[0.14em] uppercase"
      style={{ background: s.bg, color: s.ink, clipPath: RIBBON_CLIPS.slantSm }}
    >
      {tone === 'run' && <span className="size-1.5 rounded-full bg-[#EF4444] animate-pulse mr-1.5" />}
      {children}
      {sheen && (
        <span aria-hidden="true" className="bc-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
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
  const laneBg =
    lane === 'A'
      ? RIBBON_PALETTE.cobaltGrad
      : 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 52.2%, #991B1B 100%)'

  const isLaneA = lane === 'A'
  const laneInit = isLaneA
    ? { clipPath: 'inset(0 0 0 100%)', x: 32, opacity: 0.7 }
    : { clipPath: 'inset(0 100% 0 0)', x: -32, opacity: 0.7 }

  return (
    <motion.div
      className="relative flex flex-col min-w-0"
      animate={{ opacity: dimmed ? 0.56 : 1 }}
      transition={{ duration: DUR.plate, ease: EASE.data }}
    >
      {/* Stage 3: Perched status tags pop in */}
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.36, duration: 0.28, ease: EASE.out }}
        className="relative z-[3] flex items-center gap-1.5 pl-14 pr-4 -mb-[2px] min-h-[22px]"
      >
        <AnimatePresence>
          {climber.isNextPreview && <SpeedBadge key="next" tone="next">NEXT HEAT</SpeedBadge>}
          {climber.isWinner && <SpeedBadge key="win" tone="win">WINNER</SpeedBadge>}
          {isRecord && <SpeedBadge key="record" tone="record">RECORD</SpeedBadge>}
          {isPB && !isRecord && <SpeedBadge key="pb" tone="pb">PB</SpeedBadge>}
          {isFalseStart && <SpeedBadge key="fs" tone="fs">FALSE START</SpeedBadge>}
          {isRunning && <SpeedBadge key="run" tone="run">LIVE</SpeedBadge>}
        </AnimatePresence>
      </motion.div>

      {/* Stage 2: Main slanted lane ribbon wipes outward from center */}
      <motion.div
        initial={laneInit}
        animate={{ clipPath: 'inset(0 0% 0 0%)', x: 0, opacity: 1 }}
        transition={{ delay: 0.12, duration: 0.46, ease: EASE.out }}
        className="relative z-[2] grid grid-cols-[auto_minmax(0,1fr)] items-stretch min-h-[76px]"
      >
        <div
          className="flex flex-col items-center justify-center pl-5 pr-6 text-white"
          style={{
            background: laneBg,
            clipPath: RIBBON_CLIPS.slantBoth
          }}
        >
          <span className="bc-data text-[10px] font-bold tracking-[0.22em] opacity-85">LANE</span>
          <span className="bc-display text-[30px] font-black italic leading-none">{lane}</span>
        </div>

        <div
          className="-ml-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-6 pr-6 py-2 text-white"
          style={{
            background: RIBBON_PALETTE.gunmetalGrad,
            clipPath: RIBBON_CLIPS.slantBoth,
            boxShadow: climber.isWinner ? 'inset 0 -3px 0 #FFCA14' : undefined
          }}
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
                <div
                  className={`bc-display font-black uppercase tracking-[-0.02em] text-[clamp(18px,1.35vw,25px)] leading-tight whitespace-nowrap truncate ${
                    isStandby ? 'text-[#94A3B8]' : climber.isNextPreview ? 'text-[#E2E8F0]' : 'text-white'
                  }`}
                >
                  {climber.name ? formatBroadcastShortName(climber.name, 18) : 'STANDBY LANE'}
                </div>
                {climber.team && (
                  <div className="bc-data text-xs font-bold tracking-[0.12em] uppercase text-[#FFCA14] truncate mt-0.5">
                    {climber.team}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="flex flex-col items-end justify-center min-w-[116px] text-right">
              <div
                className={`bc-data font-bold text-[clamp(28px,2.2vw,40px)] leading-none inline-block min-w-[4.5ch] text-right tabular-nums transition-colors duration-300 ${
                  climber.isWinner ? 'text-[#FFCA14]' : isFalseStart ? 'text-[#EF4444]' : isRunning ? 'text-[#10B981]' : 'text-white'
                }`}
              >
                {isRunning ? <span ref={clockRef}>0.00</span> : <TickValue value={result} />}
              </div>
              {climber.reactionFormatted && (
                <div className="bc-data text-[11px] font-bold text-[#CBD5E1] tracking-[0.12em]">RT {climber.reactionFormatted}</div>
              )}
              {climber.previousFormatted && <div className="bc-data text-[11px] font-bold text-[#FFCA14]">RUN 1 {climber.previousFormatted}</div>}
              {!isRunning && result === '—' && !climber.previousFormatted && (
                <div className="bc-data text-[10px] font-bold tracking-[0.2em] uppercase text-[#94A3B8]">READY</div>
              )}
            </div>
            <RibbonSlashes count={3} color={lane === 'A' ? '#FFCA14' : '#FFFFFF'} animate delay={0.38} className="h-9 opacity-90" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function SoloRayaSpeedLowerThird({ climberA, climberB, categoryLabel, roundLabel, serverOffsetMs = 0 }) {
  const a = climberA || {}
  const b = climberB || {}
  const decided = Boolean(a.isWinner) !== Boolean(b.isWinner)
  return (
    <div
      className="relative w-full"
      style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))' }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-0">
        <SpeedLane lane="A" climber={a} dimmed={decided && !a.isWinner} serverOffsetMs={serverOffsetMs} />
        {/* Stage 1: Center Gold VS chevron slams in */}
        <motion.div
          initial={{ scale: 1.2, y: -20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: 0.34, ease: EASE.out }}
          className="-mx-2 z-[4] flex flex-col items-center justify-center px-6 min-w-[168px] max-w-[228px] min-h-[76px]"
          style={{
            background: RIBBON_PALETTE.goldGrad,
            clipPath: RIBBON_CLIPS.slantBoth
          }}
        >
          <span className="bc-data text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#1B2028]/80 truncate max-w-full">
            {broadcastCategoryTitle(categoryLabel, 'Speed Climbing')}
          </span>
          <strong className="bc-display text-sm font-black italic uppercase tracking-[0.06em] text-[#1B2028] truncate max-w-full mt-0.5">
            {normalizeRoundLabel(roundLabel)}
          </strong>
          <span
            className="mt-1 px-3 py-0.5 bg-[#1B2028] text-white bc-data text-[10px] font-black tracking-[0.24em]"
            style={{ clipPath: RIBBON_CLIPS.slantSm }}
          >
            VS
          </span>
        </motion.div>
        <SpeedLane lane="B" climber={b} dimmed={decided && !b.isWinner} serverOffsetMs={serverOffsetMs} />
      </div>
    </div>
  )
}

// ============================================================================
// ATHLETE INTRO SPOTLIGHT — SLANTED LINEUP PROFILE CARD
// ============================================================================

export function AthleteIntroSpotlight({ data, branding }) {
  if (!data?.climber) return null
  const { climber, rank, totalTops, totalZones, totalAttempts, totalScore } = data
  const team = climber.team || extractParenTeam(climber.name)
  const matrix = [
    ['TOP', totalTops ?? 0, RIBBON_PALETTE.gold],
    ['ZONE', totalZones ?? 0, RIBBON_PALETTE.emerald],
    ['ATT', totalAttempts ?? 0, '#CBD5E1'],
    ['PTS', Number(totalScore || 0).toFixed(1), '#FFFFFF']
  ]

  return (
    <motion.div
      key={`intro-${climber.id}`}
      initial={{ x: -70, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -70, opacity: 0 }}
      transition={{ duration: DUR.card, ease: EASE.out }}
      className="fixed broadcast-left bottom-[114px] z-20 w-[540px]"
      style={{ filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.48))' }}
    >
      <div className="relative">
        <LeadingSlash />
        <motion.div
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ duration: 0.42, ease: EASE.out }}
        >
          <div className="overflow-hidden bg-white text-[#1B2028]">
            <div
              className="flex items-center justify-between px-5 py-2.5 text-white"
              style={{
                background: RIBBON_PALETTE.cobaltGrad,
                boxShadow: 'inset 0 -3px 0 #FFCA14'
              }}
            >
              <span className="bc-display text-xs font-black italic uppercase tracking-[0.18em] truncate">
                ATHLETE PROFILE · {branding?.eventSubtitle || 'SOLO RAYA 2026'}
              </span>
              <RibbonSlashes count={3} color="#FFFFFF" className="h-4" />
            </div>

            <div className="flex items-stretch gap-5 p-5 bg-white">
              <motion.div
                className="relative w-26 h-30 bg-[#2E3640] overflow-hidden flex items-center justify-center flex-shrink-0"
                initial={{ clipPath: 'inset(0 100% 0 0)' }}
                animate={{ clipPath: 'inset(0 0% 0 0)' }}
                transition={{ delay: 0.14, duration: 0.42, ease: EASE.out }}
              >
                {climber.photo ? (
                  <img src={climber.photo} alt={climber.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="bc-data text-3xl font-bold text-white">{initialsOf(climber.name)}</span>
                )}
                <span className="absolute bottom-0 inset-x-0 bg-[#FFCA14] text-center bc-data text-xs font-black text-[#1B2028] tracking-[0.16em] py-0.5">
                  BIB {padBib(climber.bib_number)}
                </span>
              </motion.div>

              <div className="min-w-0 flex-1 flex flex-col justify-center">
                {rank ? (
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="px-3.5 py-0.5 bc-data text-xs font-black tracking-[0.14em] text-[#1B2028]"
                      style={{ background: RIBBON_PALETTE.goldGrad, clipPath: RIBBON_CLIPS.slantSm }}
                    >
                      RANK #{rank}
                    </span>
                  </div>
                ) : null}
                <div className="overflow-hidden">
                  <motion.div
                    initial={{ y: '108%' }}
                    animate={{ y: '0%' }}
                    transition={{ delay: 0.2, duration: 0.35, ease: EASE.out }}
                    className="bc-display text-[30px] font-black uppercase tracking-[-0.02em] leading-[1.02] text-[#1B2028] whitespace-nowrap truncate"
                  >
                    {formatBroadcastShortName(climber.name, 26)}
                  </motion.div>
                </div>
                {team && (
                  <div className="flex items-center gap-2 mt-1.5 min-w-0">
                    <span className="h-3.5 w-1 bg-[#0E63D9] flex-shrink-0" />
                    <span className="bc-data text-sm font-bold tracking-[0.12em] uppercase text-[#475569] truncate">{team}</span>
                  </div>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-4 text-white m-0" style={{ background: RIBBON_PALETTE.gunmetalDarkGrad }}>
              {matrix.map(([label, value, tint], i) => (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.34 + i * 0.045, duration: 0.2, ease: EASE.data }}
                key={label}
                className={`flex flex-col items-center py-2.5 ${i ? 'border-l border-white/10' : ''}`}
              >
                <dt className="bc-data text-[11px] font-bold tracking-[0.2em]" style={{ color: tint }}>{label}</dt>
                <dd className="bc-data text-2xl font-bold text-white leading-tight tabular-nums m-0">
                  <TickValue value={value} />
                </dd>
              </motion.div>
              ))}
            </dl>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}

const BroadcastLowerThirds = { SoloRayaBoulderLowerThird, SoloRayaSpeedLowerThird, AthleteIntroSpotlight, TickValue }
export default BroadcastLowerThirds
