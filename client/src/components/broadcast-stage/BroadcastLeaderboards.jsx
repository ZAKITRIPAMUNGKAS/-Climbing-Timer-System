import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { Trophy, Users } from 'lucide-react'
import { EASE, DUR, SPRING, BROADCAST_LOCALES } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
  RIBBON_PALETTE,
  RIBBON_CLIPS,
  RibbonSlashes,
  formatBroadcastShortName,
  formatSpeedResult,
  formatClockTime,
  boulderAttempts,
  broadcastCategoryTitle
} from './BroadcastSvgsAndChrome'

// ============================================================================
// HELPERS
// ============================================================================

function resolveLocale(branding) {
  return BROADCAST_LOCALES[branding?.locale] || BROADCAST_LOCALES.id
}

function useChangeCounter(value, predicate = (prev, next) => prev !== next) {
  const prev = useRef(value)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (predicate(prev.current, value)) setCount((c) => c + 1)
    prev.current = value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return count
}

const rankImproved = (prev, next) =>
  prev !== undefined && prev !== null && next !== undefined && next !== null && Number(next) < Number(prev)

function FlashLayer({ count, className, duration = 1.1 }) {
  if (!count) return null
  return (
    <motion.span
      key={count}
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
      initial={{ opacity: 0.9 }}
      animate={{ opacity: 0 }}
      transition={{ duration, ease: EASE.data }}
    />
  )
}

// ============================================================================
// TIMER CARD — IFSC / FIFA PRECISION CLOCK
// ============================================================================

export function SoloRayaTimerCard({ timerState = {}, wrapClassName = '!w-auto' }) {
  const { phase, isPaused, timeLeft } = timerState
  const idle = !phase || phase === 'IDLE'
  const climbing = phase === 'CLIMBING'
  const expired = climbing && timeLeft <= 0
  const live = climbing && !isPaused && timeLeft > 0
  const warning = live && timeLeft <= 30
  const danger = live && timeLeft <= 10
  const urgent = live && timeLeft <= 5
  const state = expired ? 'expired' : danger ? 'danger' : warning ? 'warning' : 'normal'
  const label = isPaused ? 'PAUSED' : idle ? 'READY' : expired ? 'TIME UP' : climbing ? 'CLIMB' : String(phase).toUpperCase()

  const rawClock =
    idle && !(timeLeft > 0) ? formatClockTime(timerState?.config?.climbDuration ?? 240) : formatClockTime(timeLeft)
  const displayClock = rawClock.replace(/^0(?=\d:)/, '')
  const fullWidth = wrapClassName.includes('w-full')
  const urgentTick = urgent ? Math.ceil(timeLeft) : null

  const statusColor =
    state === 'expired' || state === 'danger'
      ? '#EF4444'
      : state === 'warning'
      ? '#FFCA14'
      : live
      ? '#10B981'
      : '#FFCA14'

  const primaryBg =
    state === 'expired' || state === 'danger'
      ? 'linear-gradient(118deg, #EF4444 0%, #DC1C2E 52%, #B91C1C 52.2%, #991B1B 100%)'
      : state === 'warning'
      ? RIBBON_PALETTE.goldGrad
      : RIBBON_PALETTE.cobaltGrad

  const primaryInk = state === 'warning' ? '#1B2028' : '#FFFFFF'

  const climbDuration = Number(timerState?.config?.climbDuration) || 0
  const progressRatio =
    climbing && climbDuration > 0 ? Math.max(0, Math.min(1, Number(timeLeft || 0) / climbDuration)) : null

  return (
    <div
      className={`inline-flex ${fullWidth ? 'w-full min-h-[52px]' : 'h-[52px]'} items-stretch relative text-white ${wrapClassName}`}
      style={{ filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.42))' }}
    >
      {/* Left slanted clock chevron (wipes right-to-left) */}
      <motion.div
        initial={{ clipPath: 'inset(0 0 0 100%)' }}
        animate={{ clipPath: 'inset(0 0 0 0%)' }}
        transition={{ duration: 0.44, ease: EASE.out }}
        className={`relative flex items-center justify-center px-6 ${fullWidth ? 'flex-1 py-1.5' : 'min-w-[128px]'} overflow-hidden`}
        style={{
          background: primaryBg,
          color: primaryInk,
          clipPath: RIBBON_CLIPS.slantSm
        }}
      >
        {progressRatio !== null && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-black/25 z-[3]">
            <span
              className="block h-full transition-all duration-300"
              style={{ width: `${progressRatio * 100}%`, backgroundColor: statusColor }}
            />
          </span>
        )}

        <AnimatePresence>
          {urgentTick !== null && (
            <motion.span
              key={`tick-${urgentTick}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[1] bg-white"
              initial={{ opacity: 0.25 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE.out }}
            />
          )}
        </AnimatePresence>

        <motion.strong
          className={`relative z-[2] bc-data text-[32px] font-bold leading-none tabular-nums min-w-[4.2ch] text-center ${
            idle && !(timeLeft > 0) ? 'opacity-90' : 'opacity-100'
          }`}
          animate={urgent ? { scale: [1, 1.05, 1] } : { scale: 1 }}
          transition={urgent ? { duration: 0.35, ease: EASE.out } : { duration: DUR.micro }}
          key={urgent ? `u-${urgentTick}` : 'steady'}
        >
          {expired ? '0:00' : displayClock}
        </motion.strong>
      </motion.div>

      {/* Interlocked right angled Gunmetal status cap */}
      <motion.div
        initial={{ x: 24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 0.18, duration: 0.34, ease: EASE.out }}
        className="-ml-2 flex flex-col items-center justify-center pl-5 pr-5 min-w-[94px]"
        style={{
          background: RIBBON_PALETTE.gunmetalGrad,
          clipPath: RIBBON_CLIPS.slantSm,
          boxShadow: `inset 0 -3px 0 ${statusColor}`
        }}
      >
        {fullWidth && (
          <span className="bc-data text-[9px] font-bold tracking-[0.18em] text-[#94A3B8] uppercase">
            CLOCK
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 bc-data text-xs font-black tracking-[0.16em] uppercase text-white whitespace-nowrap">
          <span className="size-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: statusColor }} />
          {label}
        </span>
      </motion.div>
    </div>
  )
}

// ============================================================================
// BOULDER ATTEMPT TILE (34x30) — IFSC MATRIX
// ============================================================================

export function BoulderAttemptTile({ score }) {
  const isDq = Boolean(score?.isDisqualified)
  const isTop = Boolean(score?.isTop)
  const isZone = Boolean(score?.isZone)
  const attempts = boulderAttempts(score)
  const topAtt = Number(score?.topAttempts ?? score?.top_attempt) || attempts
  const zoneAtt = Number(score?.zoneAttempts ?? score?.zone_attempt) || attempts
  const base = 'relative inline-flex items-center justify-center w-[34px] h-[30px] overflow-hidden bc-data font-bold mx-auto'

  if (isDq) return <span className={`${base} bg-[#DC1C2E] text-white text-xs`}>DQ</span>
  if (isTop) {
    return (
      <span className={`${base} bg-[#08173B] border-t-2 border-[#EAB308] text-white text-base`} title={`Top in ${topAtt}`}>
        T{topAtt ? <sup className="text-[11px] leading-none ml-px -mt-2">{topAtt}</sup> : null}
      </span>
    )
  }
  if (isZone) {
    return (
      <span className={`${base} border border-[#10B981] bg-white text-[#08173B] text-sm`} title={`Zone in ${zoneAtt}`}>
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[44%] bg-[#10B981]/35" />
        <span className="relative">Z{zoneAtt ? <sup className="text-[10px] leading-none ml-px">{zoneAtt}</sup> : null}</span>
      </span>
    )
  }
  if (attempts > 0) {
    return <span className={`${base} border border-[#CBD5E1] bg-[#F4F5F7] text-[#475569] text-sm`}>{attempts}</span>
  }
  return <span className={`${base} border border-dashed border-[#CBD5E1] text-[#94A3B8] text-sm`}>—</span>
}

// ============================================================================
// SPEED MATCH TIMES
// ============================================================================

function MatchTimes({ match }) {
  return (
    <div className="broadcast-match-times">
      {['a', 'b'].map((lane) => {
        const name = match[`climber_${lane}_name`]
        const runStatuses = [match[`climber_${lane}_run1_status`], match[`climber_${lane}_run2_status`]]
        const status =
          match[`climber_${lane}_status`] ||
          runStatuses.find((value) => ['FS', 'FALSE_START', 'DNF', 'DNS', 'DSQ', 'FALL'].includes(value))
        const id = match[`climber_${lane}_id`]
        const won = match.winner_id != null && String(match.winner_id) === String(id)
        return (
          <div key={lane} className={`broadcast-match-lane ${won ? 'broadcast-match-lane--won font-bold' : ''}`}>
            <span className="broadcast-route-tag !text-sm">{lane.toUpperCase()}</span>
            <span className="broadcast-name truncate whitespace-nowrap">{name || (lane === 'b' ? 'BYE' : 'Menunggu atlet')}</span>
            <span className="bc-data font-bold text-right">{formatSpeedResult(match[`climber_${lane}_total_time`], status)}</span>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================================
// DOCKED LEADERBOARD
// ============================================================================

function DockRow({ row, index, columns, isSpeed, active }) {
  const score = isSpeed ? formatSpeedResult(row.totalScore, row.status, 3) : Number(row.totalScore || 0).toFixed(1)
  const scorePulse = useChangeCounter(score)
  const rankUp = useChangeCounter(row.rank, rankImproved)
  const tops = (row.scores || []).filter((s) => s.isTop).length
  const zones = (row.scores || []).filter((s) => s.isZone).length
  const isLeader = !active && Number(row.rank) === 1

  const rowBg = active
    ? RIBBON_PALETTE.cobaltGrad
    : isLeader
    ? RIBBON_PALETTE.goldGrad
    : index % 2 === 0
    ? 'linear-gradient(118deg, #323A45 0%, #2B323C 52%, #242A33 52.2%, #20262E 100%)'
    : 'linear-gradient(118deg, #282F38 0%, #232931 52%, #1D2229 52.2%, #1A1E24 100%)'

  const darkInk = isLeader
  const rankColor = active ? '#FFCA14' : darkInk ? '#1B2028' : '#94A3B8'
  const scoreColor = active ? '#FFFFFF' : darkInk ? '#1B2028' : '#FFCA14'

  return (
    <motion.div
      layout="position"
      transition={{ layout: SPRING.rank }}
      initial={{ opacity: 0, x: 36 }}
      animate={{ opacity: 1, x: 0, transition: { delay: 0.14 + index * 0.055, duration: 0.34, ease: EASE.out } }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.22 } }}
      className={`relative broadcast-dock-row ${columns} !px-4 !min-h-[42px]`}
      style={{
        background: rowBg,
        color: darkInk ? '#1B2028' : '#F4F5F7',
        clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
        boxShadow: active ? 'inset 4px 0 0 #FFCA14' : undefined
      }}
    >
      <FlashLayer count={rankUp} className="inset-y-0 left-0 w-1.5 z-[1] bg-[#10B981]" duration={1.4} />
      <span className="relative z-[2] bc-data font-black text-base" style={{ color: rankColor }}>{row.rank ?? '—'}</span>
      <span className="relative z-[2] broadcast-name !text-[15px] !font-bold uppercase tracking-tight" title={row.name}>
        {formatBroadcastShortName(row.name, isSpeed ? 22 : 17)}
      </span>
      {!isSpeed && (
        <>
          <span className="relative z-[2] bc-data font-bold text-base text-center">{tops}</span>
          <span className="relative z-[2] bc-data font-bold text-base text-center">{zones}</span>
        </>
      )}
      <strong className="relative z-[2] bc-data broadcast-score-cell text-right" style={{ color: scoreColor }}>
        <FlashLayer count={scorePulse} className="-inset-x-1 inset-y-0 bg-[#FFCA14]/40" />
        <span className="relative">{score}</span>
      </strong>
    </motion.div>
  )
}

export function SoloRayaDockedLeaderboard({
  leaderboard = [],
  title,
  category = 'boulder',
  maxRows = 6,
  focusedClimberIds = [],
  wrapClassName = '',
  isLoading = false,
  branding
}) {
  const t = resolveLocale(branding)
  const isSpeed = category === 'speed'
  const matches = isSpeed && leaderboard.some((row) => row.match)
  const columns = isSpeed ? 'broadcast-dock-row--speed' : 'broadcast-dock-row--boulder'
  const showSkeleton = isLoading && leaderboard.length === 0
  const activeSet = new Set((focusedClimberIds || []).filter((id) => id !== null && id !== undefined).map(String))
  const rows = leaderboard.slice(0, maxRows)
  const firstActive = rows.find((row) => !row.match && activeSet.has(String(row.id)))

  return (
    <BroadcastPlate
      as="section"
      tone="obsidian"
      wrapClassName={wrapClassName}
      className="broadcast-dock broadcast-dock--dark flex flex-col min-h-0"
      aria-busy={isLoading || undefined}
    >
      <div className="broadcast-results-heading">
        <Trophy size={19} className="text-[#FFCA14]" aria-hidden="true" />
        <h2>{title || t.leaderboard}</h2>
        <RibbonSlashes count={3} color="#FFFFFF" animate delay={0.3} className="ml-auto h-5 opacity-90" />
        {isLoading && (
          <span className="bc-data text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFCA14]">
            SYNC
          </span>
        )}
      </div>
      {!matches && (
        <div className={`broadcast-dock-row ${columns} broadcast-column-head bc-data`}>
          <span>#</span>
          <span>{t.athlete}</span>
          {!isSpeed && (
            <>
              <span>TOP</span>
              <span>ZONE</span>
            </>
          )}
          <span className="text-right">{isSpeed ? t.time : t.score}</span>
        </div>
      )}
      {showSkeleton ? (
        <div className="divide-y divide-white/10" aria-label={t.loading}>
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
        <div className="min-h-0 overflow-hidden flex flex-col gap-1.5 px-2.5 py-2">
          {leaderboard.length === 0 && <p className="px-3 py-5 text-base font-semibold text-[#94A3B8]">{t.awaiting}</p>}
          <LayoutGroup id="dock-leaderboard">
            <AnimatePresence initial={true}>
              {rows.map((row, index) =>
                row.match ? (
                  <motion.div
                    key={row.id}
                    layout="position"
                    transition={{ layout: SPRING.rank }}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: index * 0.04, duration: DUR.micro, ease: EASE.data } }}
                    exit={{ opacity: 0 }}
                    className="broadcast-dock-match"
                  >
                    <MatchTimes match={row.match} />
                  </motion.div>
                ) : (
                  <DockRow
                    key={row.id}
                    row={row}
                    index={index}
                    columns={columns}
                    isSpeed={isSpeed}
                    active={firstActive ? firstActive === row : false}
                  />
                )
              )}
            </AnimatePresence>
          </LayoutGroup>
        </div>
      )}
    </BroadcastPlate>
  )
}

// ============================================================================
// FULL LEADERBOARD CARD
// ============================================================================

function MedalRankCell({ rank }) {
  if (rank === 1) {
    return <span className="inline-flex size-7 items-center justify-center bg-[#EAB308] text-[#090D16] bc-data font-black text-base">1</span>
  }
  if (rank === 2) {
    return <span className="inline-flex size-7 items-center justify-center bg-[#CBD5E1] text-[#090D16] bc-data font-black text-base">2</span>
  }
  if (rank === 3) {
    return <span className="inline-flex size-7 items-center justify-center bg-[#C8814A] text-white bc-data font-black text-base">3</span>
  }
  return <span className="bc-data font-bold text-lg text-[#475569] pl-1.5">{rank || '—'}</span>
}

function FullRow({ item, index, boulder, routes, gridStyle }) {
  const score = boulder ? Number(item.totalScore || 0).toFixed(1) : formatSpeedResult(item.total_time, item.status)
  const scorePulse = useChangeCounter(score)
  const rankUp = useChangeCounter(item.rank, rankImproved)
  return (
    <motion.div
      layout="position"
      transition={{ layout: SPRING.rank }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { delay: index * 0.035, duration: DUR.micro, ease: EASE.data } }}
      exit={{ opacity: 0, transition: { duration: DUR.exit } }}
      className="relative broadcast-result-row bg-white/80 even:bg-[#F4F5F7]"
      style={gridStyle}
    >
      <FlashLayer count={rankUp} className="inset-y-0 left-0 w-1.5 bg-[#10B981]" duration={1.4} />
      <MedalRankCell rank={Number(item.rank)} />
      <div className="min-w-0">
        <div className="broadcast-name !text-base font-bold text-[#08173B] whitespace-nowrap truncate">{item.name}</div>
        {(item.bib_number || item.team) && (
          <div className="broadcast-team !text-xs truncate">
            {item.bib_number && `#${item.bib_number}`}
            {item.bib_number && item.team && ' · '}
            {item.team}
          </div>
        )}
      </div>
      {boulder &&
        routes.map((route) => (
          <BoulderAttemptTile
            key={route}
            score={item.scores?.find((s, i) => Number(s.boulderIndex ?? i + 1) === route)}
          />
        ))}
      <strong className="relative bc-data font-bold text-xl text-right text-[#08173B]">
        <FlashLayer count={scorePulse} className="-inset-x-1 inset-y-0 bg-[#EAB308]/45" />
        <span className="relative">{score}</span>
      </strong>
    </motion.div>
  )
}

export function SoloRayaFullLeaderboardCard({
  category = 'boulder',
  title,
  subtitle = 'Sirkuit Panjat Tebing Solo Raya 2026',
  list = [],
  speedRound = 'qualification',
  headerLogos = ['/logo.jpeg'],
  isLoading = false,
  branding
}) {
  const t = resolveLocale(branding)
  const boulder = category === 'boulder'
  const medals = !boulder && speedRound === 'finals'
  const visible = (list || []).slice(0, medals ? 12 : 16)
  const showSkeleton = isLoading && !visible.length
  const logos = (branding?.headerLogos?.length ? branding.headerLogos : headerLogos?.length ? headerLogos : ['/logo.jpeg']).slice(0, 4)
  const count = boulder ? Math.max(4, ...visible.map((item) => item.scores?.length || 0)) : 0
  const routes = Array.from({ length: count }, (_, index) => index + 1)
  const gridStyle = boulder ? { gridTemplateColumns: `34px minmax(0, 1fr) repeat(${count}, 34px) 74px` } : undefined
  const midpoint = Math.ceil(visible.length / 2)
  const groups = visible.length > 4 ? [visible.slice(0, midpoint), visible.slice(midpoint)] : [visible]
  const heading = title || `${boulder ? 'BOULDER' : 'SPEED'} ${t.leaderboard}`

  const columnHead = (routeList, style) => (
    <div className="broadcast-result-row broadcast-column-head bc-data" style={style}>
      <span>#</span>
      <span>{t.athlete}</span>
      {routeList.map((route) => (
        <span key={route} className="text-center">B{route}</span>
      ))}
      <span className="text-right">{boulder ? t.score : t.time}</span>
    </div>
  )

  return (
    <motion.div
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ duration: DUR.plate, ease: EASE.out }}
      className="w-full flex justify-center"
    >
      <BroadcastPlate as="section" className="broadcast-results" aria-busy={isLoading || undefined}>
        <header className="broadcast-results-heading">
          {logos.map((logo, index) => (
            <div key={`${logo}-${index}`} className="size-8 bg-white p-1 flex items-center justify-center flex-shrink-0">
              <img src={logo} alt="" className="w-full h-full object-contain" />
            </div>
          ))}
          <Trophy size={20} className="text-[#EAB308]" aria-hidden="true" />
          <h2>{heading}</h2>
          {isLoading && (
            <span className="ml-2 bc-data text-xs font-bold uppercase tracking-[0.16em] text-[#94A3B8]">
              {t.loading}
            </span>
          )}
          <span className="ml-auto text-right bc-data text-xs font-bold tracking-[0.14em] uppercase text-[#94A3B8] truncate">
            {broadcastCategoryTitle(subtitle)}
          </span>
        </header>
        {showSkeleton ? (
          <div className="broadcast-results-group broadcast-results-group--two" aria-label={t.loading}>
            {[0, 1].map((colIdx) => {
              const skelStyle = boulder ? { gridTemplateColumns: '34px minmax(0, 1fr) repeat(4, 34px) 74px' } : undefined
              return (
                <div key={`full-skel-col-${colIdx}`} className="min-w-0">
                  {columnHead(boulder ? [1, 2, 3, 4] : [], skelStyle)}
                  {Array.from({ length: 4 }, (_, rowIdx) => (
                    <div key={`full-skel-${colIdx}-${rowIdx}`} className="broadcast-result-row" style={skelStyle}>
                      <span className="skeleton-shimmer h-5 w-5" />
                      <div className="space-y-1.5 py-0.5">
                        <div className="skeleton-shimmer h-4 w-3/4" />
                        <div className="skeleton-shimmer h-3 w-1/2" />
                      </div>
                      {boulder && [1, 2, 3, 4].map((r) => <span key={r} className="skeleton-shimmer mx-auto h-[30px] w-[34px]" />)}
                      <span className="skeleton-shimmer ml-auto h-5 w-12" />
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        ) : (
          <>
            {!visible.length && <p className="px-7 py-10 text-lg font-semibold">{t.awaiting}</p>}
            {visible.length > 0 && (
              <LayoutGroup id="full-leaderboard">
                <div className={`broadcast-results-group ${groups.length > 1 ? 'broadcast-results-group--two' : ''}`}>
                  {groups.map((group, groupIndex) => (
                    <div key={groupIndex} className="min-w-0 border border-[#08173B]/15">
                      {!medals && columnHead(routes, gridStyle)}
                      <AnimatePresence initial={true}>
                        {group.map((item, i) => {
                          const index = groupIndex * midpoint + i
                          return medals ? (
                            <motion.div
                              key={item.id}
                              layout="position"
                              transition={{ layout: SPRING.rank }}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0, transition: { delay: index * 0.035, duration: DUR.micro, ease: EASE.data } }}
                              exit={{ opacity: 0 }}
                              className="broadcast-finals-result bg-white"
                            >
                              {item.stage && <div className="broadcast-team !text-xs font-bold text-[#DC1C2E]">{item.stage}</div>}
                              <MatchTimes match={item} />
                            </motion.div>
                          ) : (
                            <FullRow
                              key={item.id || item.climber_id}
                              item={item}
                              index={index}
                              boulder={boulder}
                              routes={routes}
                              gridStyle={gridStyle}
                            />
                          )
                        })}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </LayoutGroup>
            )}
          </>
        )}
        {boulder && visible.length > 0 && (
          <footer className="broadcast-results-legend bc-data text-xs tracking-[0.12em] uppercase text-[#475569]">
            <span><BoulderAttemptTile score={{ isTop: true, attempts: 1 }} /> Top</span>
            <span><BoulderAttemptTile score={{ isZone: true, attempts: 2 }} /> Zone</span>
            <span><BoulderAttemptTile score={{ attempts: 3 }} /> Attempt</span>
          </footer>
        )}
      </BroadcastPlate>
    </motion.div>
  )
}

// ============================================================================
// START LIST
// ============================================================================

const QUEUE_BADGE = {
  onMat: 'bg-[#10B981] text-[#04150F]',
  next: 'bg-[#EAB308] text-[#090D16]',
  onDeck: 'bg-[#08173B] text-white'
}

export function StartListOverlayCard({
  title = 'OFFICIAL START LIST',
  subtitle = 'Sirkuit Panjat Tebing Solo Raya 2026',
  climbers = [],
  routeAssignments = {},
  activeRoute = 1,
  headerLogos = ['/logo.jpeg'],
  branding
}) {
  const t = resolveLocale(branding)
  const logos = (headerLogos?.length ? headerLogos : ['/logo.jpeg']).slice(0, 4)
  const list = (climbers || []).slice(0, 16)
  const mid = Math.ceil(list.length / 2)
  const columns = list.length > 5 ? [list.slice(0, mid), list.slice(mid)] : [list]

  const routeByClimber = new Map()
  Object.entries(routeAssignments || {}).forEach(([route, climberId]) => {
    if (climberId !== null && climberId !== undefined) routeByClimber.set(String(climberId), Number(route))
  })

  let lastOnMat = -1
  list.forEach((c, i) => {
    if (routeByClimber.has(String(c.id))) lastOnMat = i
  })
  const queue = new Map()
  let slot = 0
  for (let i = lastOnMat + 1; i < list.length && slot < 2; i += 1) {
    if (routeByClimber.has(String(list[i].id))) continue
    queue.set(String(list[i].id), slot === 0 ? 'next' : 'onDeck')
    slot += 1
  }

  const badgeFor = (c) => {
    const onRoute = routeByClimber.get(String(c.id))
    if (onRoute) return { cls: QUEUE_BADGE.onMat, text: `ON MAT B${onRoute}` }
    const q = queue.get(String(c.id))
    if (q === 'next') return { cls: QUEUE_BADGE.next, text: 'NEXT' }
    if (q === 'onDeck') return { cls: QUEUE_BADGE.onDeck, text: 'ON DECK' }
    return null
  }

  return (
    <motion.div
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ duration: DUR.plate, ease: EASE.out }}
      className="w-full flex justify-center"
    >
      <BroadcastPlate as="section" className="broadcast-results">
        <header className="broadcast-results-heading">
          {logos.map((logo, index) => (
            <div key={`${logo}-${index}`} className="size-8 bg-white p-1 flex items-center justify-center flex-shrink-0">
              <img src={logo} alt="" className="w-full h-full object-contain" />
            </div>
          ))}
          <Users size={20} className="text-[#EAB308]" aria-hidden="true" />
          <h2>{title || t.startList}</h2>
          {activeRoute ? <span className="broadcast-route-tag !text-xs ml-1">B{activeRoute}</span> : null}
          <span className="ml-auto text-right bc-data text-xs font-bold uppercase tracking-[0.14em] text-[#94A3B8] truncate">
            {broadcastCategoryTitle(subtitle)}
          </span>
        </header>

        {!list.length ? (
          <p className="px-7 py-10 text-lg font-semibold">Belum ada daftar atlet terdaftar.</p>
        ) : (
          <div className={`broadcast-results-group ${columns.length > 1 ? 'broadcast-results-group--two' : ''}`}>
            {columns.map((group, gIdx) => (
              <div key={gIdx} className="min-w-0 border border-[#08173B]/15 bg-white">
                <div className="grid grid-cols-[44px_64px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#08173B]/15 bg-[#E5E8EF] px-3 py-2 bc-data text-xs font-extrabold uppercase tracking-[0.12em] text-[#08173B]">
                  <span>ORD</span>
                  <span>BIB</span>
                  <span>{t.athlete}</span>
                  <span className="text-right">STATUS</span>
                </div>
                <div className="divide-y divide-[#08173B]/10">
                  {group.map((c, idx) => {
                    const globalIndex = gIdx === 0 ? idx : mid + idx
                    const badge = badgeFor(c)
                    const hasBib = c.bib_number !== undefined && c.bib_number !== null && c.bib_number !== ''
                    return (
                      <motion.div
                        key={c.id ?? globalIndex}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: globalIndex * 0.025, duration: DUR.micro, ease: EASE.data }}
                        className="grid grid-cols-[44px_64px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-[#08173B] even:bg-[#F4F5F7]"
                      >
                        <span className="bc-data text-base font-bold text-[#475569]">{globalIndex + 1}.</span>
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold bc-data ${
                            hasBib ? 'bg-[#08173B] text-white' : 'bg-[#E5E8EF] text-[#64748B]'
                          }`}
                        >
                          {hasBib ? `#${String(c.bib_number).padStart(2, '0')}` : '—'}
                        </span>
                        <div className="min-w-0">
                          <div className="broadcast-name !text-base font-bold whitespace-nowrap truncate">{c.name}</div>
                          {c.team && <div className="broadcast-team !text-xs truncate">{c.team}</div>}
                        </div>
                        {badge ? (
                          <span className={`px-2.5 py-0.5 bc-data text-xs font-black tracking-wider uppercase whitespace-nowrap ${badge.cls}`}>
                            {badge.text}
                          </span>
                        ) : (
                          <span />
                        )}
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </BroadcastPlate>
    </motion.div>
  )
}

const BroadcastLeaderboards = {
  SoloRayaTimerCard,
  SoloRayaDockedLeaderboard,
  SoloRayaFullLeaderboardCard,
  StartListOverlayCard,
  BoulderAttemptTile
}
export default BroadcastLeaderboards
