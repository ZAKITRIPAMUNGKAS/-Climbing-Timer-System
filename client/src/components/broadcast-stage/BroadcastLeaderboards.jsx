import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { Trophy, Users } from 'lucide-react'
import { EASE, DUR, SPRING, BROADCAST_LOCALES } from '../../lib/broadcastMotion'
import {
  BroadcastPlate,
  TripleSlashAccent,
  MountainPeaksSvg,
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

/** Increments a counter every time `value` changes after mount (drives one-shot flash keys). */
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
// TIMER CARD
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

  const overlays = {
    warning: 'linear-gradient(180deg, #D97706 0%, #92400E 100%)',
    danger: 'linear-gradient(180deg, #DC2626 0%, #7F1D1D 100%)',
    expired: 'linear-gradient(180deg, #B91C1C 0%, #450A0A 100%)'
  }

  return (
    <BroadcastPlate
      tone="obsidian"
      wrapClassName={wrapClassName}
      className={`broadcast-clock relative overflow-hidden ${fullWidth ? 'w-full !justify-between' : ''}`}
    >
      {/* Crossfading state fills */}
      {Object.entries(overlays).map(([key, bg]) => (
        <motion.span
          key={key}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: bg }}
          initial={false}
          animate={{ opacity: state === key ? 1 : 0 }}
          transition={{ duration: DUR.plate, ease: EASE.data }}
        />
      ))}
      {/* Pulsing 2px red keyline for danger / time-up */}
      {(state === 'danger' || state === 'expired') && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ boxShadow: 'inset 0 0 0 2px #F87171, inset 0 0 18px rgba(248,113,113,0.55)' }}
          animate={state === 'expired' ? { opacity: 1 } : { opacity: [1, 0.35, 1] }}
          transition={state === 'expired' ? { duration: DUR.micro } : { duration: 1, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      {/* ≤5s per-second tick flash */}
      <AnimatePresence>
        {urgentTick !== null && (
          <motion.span
            key={`tick-${urgentTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] bg-white"
            initial={{ opacity: 0.32 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE.out }}
          />
        )}
      </AnimatePresence>

      <span className="relative z-[3] inline-flex items-center gap-2 text-sky-200">
        {fullWidth && <span className="text-sm font-black tracking-[0.14em] text-sky-100/90 uppercase">BOULDER CLOCK</span>}
        <span className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-sm font-black tracking-wider text-white whitespace-nowrap">
          {label}
        </span>
      </span>
      <motion.strong
        className={`relative z-[3] broadcast-value bc-data inline-block min-w-[4.5ch] text-right ${idle && !(timeLeft > 0) ? 'opacity-75' : ''}`}
        animate={urgent ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={urgent ? { duration: 0.4, ease: EASE.out } : { duration: DUR.micro }}
        key={urgent ? `u-${urgentTick}` : 'steady'}
      >
        {expired ? '0:00' : displayClock}
      </motion.strong>
    </BroadcastPlate>
  )
}

// ============================================================================
// BOULDER ATTEMPT TILE (34×30)
// ============================================================================

export function BoulderAttemptTile({ score }) {
  const isDq = Boolean(score?.isDisqualified)
  const isTop = Boolean(score?.isTop)
  const isZone = Boolean(score?.isZone)
  const attempts = boulderAttempts(score)
  const topAtt = Number(score?.topAttempts ?? score?.top_attempt) || attempts
  const zoneAtt = Number(score?.zoneAttempts ?? score?.zone_attempt) || attempts
  const base = 'relative inline-flex items-center justify-center w-[34px] h-[30px] rounded-[4px] overflow-hidden bc-data font-bold mx-auto'

  if (isDq) return <span className={`${base} bg-red-600 text-white text-sm`}>DQ</span>
  if (isTop) {
    return (
      <span className={`${base} bg-[#0A2472] text-white text-base shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]`} title={`Top in ${topAtt}`}>
        T{topAtt ? <sup className="text-[11px] leading-none ml-px -mt-2">{topAtt}</sup> : null}
      </span>
    )
  }
  if (isZone) {
    return (
      <span className={`${base} border border-amber-500/70 bg-white text-[#624100] text-sm`} title={`Zone in ${zoneAtt}`}>
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-amber-400" />
        <span className="relative">Z{zoneAtt ? <sup className="text-[10px] leading-none ml-px">{zoneAtt}</sup> : null}</span>
      </span>
    )
  }
  if (attempts > 0) {
    return <span className={`${base} border border-slate-300 bg-slate-50 text-slate-500 text-sm`}>{attempts}</span>
  }
  return <span className={`${base} border border-dashed border-slate-300 text-slate-400 text-sm`}>—</span>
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

  return (
    <motion.div
      layout="position"
      transition={{ layout: SPRING.rank }}
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0, transition: { delay: index * 0.04, duration: DUR.micro, ease: EASE.data } }}
      exit={{ opacity: 0, x: 14, transition: { duration: DUR.exit, ease: EASE.in } }}
      className={`relative broadcast-dock-row ${columns} ${active ? 'broadcast-dock-row--active' : ''}`}
      style={active ? { background: 'transparent', boxShadow: 'none' } : undefined}
    >
      {active && (
        <motion.span
          layoutId="dock-active"
          aria-hidden="true"
          className="absolute inset-0 z-0"
          style={{ background: 'linear-gradient(90deg, rgba(29,78,216,0.9) 0%, rgba(10,36,114,0.96) 100%)', boxShadow: 'inset 4px 0 0 #38BDF8' }}
          transition={SPRING.rank}
        />
      )}
      <FlashLayer count={rankUp} className="inset-y-0 left-0 w-1.5 z-[1] bg-emerald-400" duration={1.4} />
      <span className="relative z-[2] bc-data font-bold text-base text-sky-300">{row.rank ?? '—'}</span>
      <span className="relative z-[2] broadcast-name !text-base" title={row.name}>
        {formatBroadcastShortName(row.name, isSpeed ? 22 : 17)}
      </span>
      {!isSpeed && (
        <>
          <span className="relative z-[2] bc-data font-bold text-base text-center">{tops}</span>
          <span className="relative z-[2] bc-data font-bold text-base text-center">{zones}</span>
        </>
      )}
      <strong className="relative z-[2] bc-data broadcast-score-cell text-right rounded-sm">
        <FlashLayer count={scorePulse} className="-inset-x-1 inset-y-0 bg-cyan-400/50 rounded-sm" />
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
        <Trophy size={21} aria-hidden="true" />
        <h2>{title || t.leaderboard}</h2>
        {isLoading && (
          <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-sm font-bold uppercase tracking-wider text-sky-100">
            <span className="size-1.5 rounded-full bg-sky-300 animate-ping" />
            Sync
          </span>
        )}
        <TripleSlashAccent color="#38BDF8" className="ml-auto h-5" />
      </div>
      {!matches && (
        <div className={`broadcast-dock-row ${columns} broadcast-column-head !text-sm`}>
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
        <div className="divide-y divide-sky-300/10" aria-label={t.loading}>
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
          {leaderboard.length === 0 && <p className="px-5 py-6 text-base font-semibold text-sky-100/80">{t.awaiting}</p>}
          <LayoutGroup id="dock-leaderboard">
            <AnimatePresence initial={true}>
              {rows.map((row, index) =>
                row.match ? (
                  <motion.div
                    key={row.id}
                    layout="position"
                    transition={{ layout: SPRING.rank }}
                    initial={{ opacity: 0, x: -14 }}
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
      <div className="broadcast-ridge-footer">
        <MountainPeaksSvg color="rgba(147, 197, 253, 0.55)" className="h-8 w-44" />
      </div>
    </BroadcastPlate>
  )
}

// ============================================================================
// FULL LEADERBOARD CARD
// ============================================================================

function FullRow({ item, index, boulder, routes, gridStyle }) {
  const score = boulder ? Number(item.totalScore || 0).toFixed(1) : formatSpeedResult(item.total_time, item.status)
  const scorePulse = useChangeCounter(score)
  const rankUp = useChangeCounter(item.rank, rankImproved)
  return (
    <motion.div
      layout="position"
      transition={{ layout: SPRING.rank }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { delay: index * 0.04, duration: DUR.micro, ease: EASE.data } }}
      exit={{ opacity: 0, transition: { duration: DUR.exit } }}
      className="relative broadcast-result-row"
      style={gridStyle}
    >
      <FlashLayer count={rankUp} className="inset-y-0 left-0 w-1.5 bg-emerald-500" duration={1.4} />
      <span className="bc-data font-bold text-xl">{item.rank || '—'}</span>
      <div className="min-w-0">
        <div className="broadcast-name !text-base whitespace-nowrap truncate">{item.name}</div>
        {(item.bib_number || item.team) && (
          <div className="broadcast-team !text-sm truncate">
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
      <strong className="relative bc-data font-bold text-xl text-right">
        <FlashLayer count={scorePulse} className="-inset-x-1 inset-y-0 bg-cyan-300/60 rounded-sm" />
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
  const gridStyle = boulder ? { gridTemplateColumns: `30px minmax(0, 1fr) repeat(${count}, 34px) 72px` } : undefined
  const midpoint = Math.ceil(visible.length / 2)
  const groups = visible.length > 4 ? [visible.slice(0, midpoint), visible.slice(midpoint)] : [visible]
  const heading = title || `${boulder ? 'BOULDER' : 'SPEED'} ${t.leaderboard}`

  const columnHead = (routeList, style) => (
    <div className="broadcast-result-row broadcast-column-head !text-sm" style={style}>
      <span>#</span>
      <span>{t.athlete}</span>
      {routeList.map((route) => (
        <span key={route} className="text-center">B{route}</span>
      ))}
      <span className="text-right">{boulder ? t.score : t.time}</span>
    </div>
  )

  return (
    <BroadcastPlate as="section" className="broadcast-results" aria-busy={isLoading || undefined}>
      <header className="broadcast-results-heading">
        {logos.map((logo, index) => (
          <img key={`${logo}-${index}`} src={logo} alt="" className="size-8 bg-white object-contain" />
        ))}
        <Trophy size={21} aria-hidden="true" />
        <h2>{heading}</h2>
        {isLoading && (
          <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider text-sky-100">
            <span className="size-1.5 rounded-full bg-sky-300 animate-ping" />
            {t.loading}
          </span>
        )}
        <span className="ml-auto text-right text-sm font-semibold truncate">{broadcastCategoryTitle(subtitle)}</span>
      </header>
      {showSkeleton ? (
        <div className="broadcast-results-group broadcast-results-group--two" aria-label={t.loading}>
          {[0, 1].map((colIdx) => {
            const skelStyle = boulder ? { gridTemplateColumns: '30px minmax(0, 1fr) repeat(4, 34px) 72px' } : undefined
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
                    {boulder && [1, 2, 3, 4].map((r) => <span key={r} className="skeleton-shimmer mx-auto h-[30px] w-[34px] rounded" />)}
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
                  <div key={groupIndex} className="min-w-0">
                    {!medals && columnHead(routes, gridStyle)}
                    <AnimatePresence initial={true}>
                      {group.map((item, i) => {
                        const index = groupIndex * midpoint + i
                        return medals ? (
                          <motion.div
                            key={item.id}
                            layout="position"
                            transition={{ layout: SPRING.rank }}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0, transition: { delay: index * 0.04, duration: DUR.micro, ease: EASE.data } }}
                            exit={{ opacity: 0 }}
                            className="broadcast-finals-result"
                          >
                            {item.stage && <div className="broadcast-team !text-sm">{item.stage}</div>}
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
        <footer className="broadcast-results-legend">
          <span><BoulderAttemptTile score={{ isTop: true, attempts: 1 }} /> Top</span>
          <span><BoulderAttemptTile score={{ isZone: true, attempts: 2 }} /> Zone</span>
          <span><BoulderAttemptTile score={{ attempts: 3 }} /> Attempt</span>
        </footer>
      )}
    </BroadcastPlate>
  )
}

// ============================================================================
// START LIST
// ============================================================================

const QUEUE_BADGE = {
  onMat: 'bg-emerald-600 text-white',
  next: 'bg-amber-400 text-[#1A1200]',
  onDeck: 'bg-sky-100 border border-sky-500/50 text-[#0A2472]'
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

  // Queue derivation: climbers after the last on-mat athlete become NEXT, then ON DECK.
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
    <BroadcastPlate as="section" className="broadcast-results">
      <header className="broadcast-results-heading">
        {logos.map((logo, index) => (
          <img key={`${logo}-${index}`} src={logo} alt="" className="size-8 bg-white object-contain" />
        ))}
        <Users size={21} aria-hidden="true" />
        <h2>{title || t.startList}</h2>
        {activeRoute ? <span className="broadcast-route-tag !text-sm ml-1">B{activeRoute}</span> : null}
        <span className="ml-auto text-right text-sm font-semibold truncate">{broadcastCategoryTitle(subtitle)}</span>
      </header>

      {!list.length ? (
        <p className="px-7 py-10 text-lg font-semibold">Belum ada daftar atlet terdaftar.</p>
      ) : (
        <div className={`broadcast-results-group ${columns.length > 1 ? 'broadcast-results-group--two' : ''}`}>
          {columns.map((group, gIdx) => (
            <div key={gIdx} className="min-w-0">
              <div className="grid grid-cols-[44px_64px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#0A2472]/20 px-3 py-1.5 text-sm font-extrabold uppercase tracking-wider text-[#0A2472]/70">
                <span>ORD</span>
                <span>BIB</span>
                <span>{t.athlete}</span>
                <span className="text-right">STATUS</span>
              </div>
              <div className="divide-y divide-[#0A2472]/15">
                {group.map((c, idx) => {
                  const globalIndex = gIdx === 0 ? idx : mid + idx
                  const badge = badgeFor(c)
                  const hasBib = c.bib_number !== undefined && c.bib_number !== null && c.bib_number !== ''
                  return (
                    <motion.div
                      key={c.id ?? globalIndex}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: globalIndex * 0.03, duration: DUR.micro, ease: EASE.data }}
                      className="grid grid-cols-[44px_64px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-[#0A2472]"
                    >
                      <span className="bc-data text-lg font-bold">{globalIndex + 1}.</span>
                      <span
                        className={`inline-flex items-center justify-center rounded px-2 py-0.5 text-sm font-bold bc-data ${
                          hasBib ? 'bg-[#0A2472] text-white' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {hasBib ? `#${String(c.bib_number).padStart(2, '0')}` : '—'}
                      </span>
                      <div className="min-w-0">
                        <div className="broadcast-name !text-base whitespace-nowrap truncate">{c.name}</div>
                        {c.team && <div className="broadcast-team !text-sm truncate">{c.team}</div>}
                      </div>
                      {badge ? (
                        <span className={`rounded px-2.5 py-0.5 text-sm font-black uppercase whitespace-nowrap ${badge.cls}`}>{badge.text}</span>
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
