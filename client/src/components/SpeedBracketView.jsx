import React, { useState, useRef, useLayoutEffect, useMemo } from 'react'
import { Trophy, Lock, Unlock, Pencil, Crosshair } from 'lucide-react'

/**
 * Format time from seconds (decimal) to MM:SS.mmm format
 */
function formatTimeMMSSmmm(seconds) {
  if (seconds === null || seconds === undefined || isNaN(seconds)) {
    return '-'
  }

  const totalSeconds = Math.floor(seconds)
  const minutes = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  const milliseconds = Math.floor((seconds - totalSeconds) * 1000)

  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(milliseconds).padStart(3, '0')}`
}

const STAGE_ORDER = ['Round of 16', 'Quarter Final', 'Semi Final', 'Small Final', 'Big Final']

const STATUS_SHORT = { FALL: 'FALL', FALSE_START: 'FS', DNS: 'DNS' }

function toTime(value) {
  if (value === null || value === undefined || value === '') return null
  const n = parseFloat(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * One run cell: the time when VALID, otherwise a short status chip (FALL / FS / DNS)
 */
function RunCell({ time, status, highlight }) {
  if (status && status !== 'VALID') {
    return (
      <span className="px-1 rounded-sm bg-red-500/20 text-red-300 font-bold">
        {STATUS_SHORT[status] || status}
      </span>
    )
  }
  if (time === null) return <span className="text-zinc-600">-</span>
  return (
    <span className={`tabular-nums ${highlight ? 'text-green-300' : 'text-zinc-300'}`}>
      {formatTimeMMSSmmm(time)}
    </span>
  )
}

function getClimberTimes(match, side) {
  const run1 = toTime(match[`climber_${side}_run1_time`])
  const run2 = toTime(match[`climber_${side}_run2_time`])
  const s1 = match[`climber_${side}_run1_status`]
  const s2 = match[`climber_${side}_run2_status`]
  const dbTotal = toTime(match[`climber_${side}_total_time`])
  const bothValid = (s1 || 'VALID') === 'VALID' && (s2 || 'VALID') === 'VALID'
  const total = dbTotal ?? (run1 !== null && run2 !== null && bothValid ? run1 + run2 : null)
  return { run1, run2, s1, s2, total }
}

function ClimberRow({ match, side, isWinner }) {
  const name = match[`climber_${side}_name`] || (side === 'b' ? 'BYE' : '-')
  const rank = match[`climber_${side}_rank`]
  const bib = match[`climber_${side}_bib`]
  const team = match[`climber_${side}_team`]
  const { run1, run2, s1, s2, total } = getClimberTimes(match, side)
  const hasAny = run1 !== null || run2 !== null || (s1 && s1 !== 'VALID') || (s2 && s2 !== 'VALID')

  return (
    <div className={`p-1.5 sm:p-2 rounded-sm ${isWinner ? 'bg-green-500/20 border border-green-500/40' : 'bg-zinc-800/50 border border-zinc-700/50'}`}>
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex-1 min-w-0">
          <div className={`font-semibold text-xs sm:text-sm flex items-center gap-1 min-w-0 ${isWinner ? 'text-green-400' : 'text-zinc-100'}`}>
            {isWinner && <Trophy size={12} className="flex-shrink-0" aria-label="Pemenang" />}
            <span className="truncate">{name}</span>
            {Boolean(rank) && (
              <span className="text-[10px] sm:text-xs text-[#FFB800] font-normal flex-shrink-0">(#{rank})</span>
            )}
          </div>
          <div className="text-[10px] sm:text-xs text-zinc-500 truncate">
            {bib ? `#${bib}` : ''} {team ? `• ${team}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs flex-shrink-0">
          {hasAny ? (
            <>
              <RunCell time={run1} status={s1} highlight={isWinner} />
              <span className="text-zinc-600">+</span>
              <RunCell time={run2} status={s2} highlight={isWinner} />
              {total !== null && (
                <span className={`ml-1 font-bold tabular-nums ${isWinner ? 'text-green-400' : 'text-zinc-200'}`}>
                  = {formatTimeMMSSmmm(total)}
                </span>
              )}
            </>
          ) : (
            <span className="text-zinc-600">-</span>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Match Node Component - Displays a single match with two climbers
 */
const MatchNode = React.forwardRef(({ match, onClick, onUnlock, isActive, judgeMode }, ref) => {
  // Winner highlight is driven by winner_id alone, so it still shows when a run is FALL / FS / DNS
  const winnerId = match.winner_id ?? null
  const isAWinner = winnerId !== null && winnerId === match.climber_a_id
  const isBWinner = winnerId !== null && match.climber_b_id != null && winnerId === match.climber_b_id
  const isFinalized = Boolean(match.is_finalized)

  const handleKeyDown = (e) => {
    if (!onClick) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick()
    }
  }

  return (
    <div
      ref={ref}
      id={`match-${match.id}`}
      className="match-wrapper"
    >
      {/* Match Card */}
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        className={`match-card bg-zinc-900 border-2 rounded-sm p-2 sm:p-3 ${onClick ? 'cursor-pointer hover:border-[#FFB800]/50 hover:shadow-lg' : ''} transition-all duration-200 relative z-10 ${
          isActive ? 'border-[#FFB800] ring-2 ring-[#FFB800]/40' : 'border-zinc-700'
        }`}
      >
        {/* Stage Badge and Lock Status */}
        <div className="mb-1.5 sm:mb-2 flex items-center justify-center gap-2 flex-wrap">
          <span className="inline-block px-1.5 sm:px-2 py-0.5 bg-[#121212] border border-zinc-800 rounded-sm text-[10px] sm:text-xs font-semibold text-[#FFB800] uppercase">
            {match.stage}{match.match_order ? ` · M${match.match_order}` : ''}
          </span>
          {isActive && !isFinalized && (
            <span className="px-1.5 sm:px-2 py-0.5 bg-[#FFB800] rounded-sm text-[10px] sm:text-xs font-bold text-black uppercase">
              Berikutnya
            </span>
          )}
          {isFinalized && (
            <>
              <span className="px-1.5 sm:px-2 py-0.5 bg-red-500/20 border border-red-500/30 rounded-sm text-[10px] sm:text-xs font-semibold text-red-400 flex items-center gap-1">
                <Lock size={10} />
                Finalized
              </span>
              {onUnlock && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onUnlock(match.id)
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="min-h-[44px] min-w-[44px] px-3 bg-blue-600/25 border border-blue-500/50 rounded-sm text-xs font-semibold text-blue-300 hover:bg-blue-600/40 transition-colors flex items-center justify-center gap-1.5"
                  title="Unlock untuk revisi"
                  aria-label={`Unlock ${match.stage} match ${match.match_order || ''} untuk revisi`}
                >
                  <Unlock size={14} />
                  Unlock
                </button>
              )}
            </>
          )}
        </div>

        <div className="mb-1.5 sm:mb-2">
          <ClimberRow match={match} side="a" isWinner={isAWinner} />
        </div>

        {/* VS Divider */}
        <div className="text-center text-zinc-600 text-[10px] sm:text-xs font-semibold my-0.5 sm:my-1">VS</div>

        <ClimberRow match={match} side="b" isWinner={isBWinner} />

        {judgeMode && onClick && !isFinalized && match.climber_b_id && (
          <div className="mt-2 min-h-[44px] flex items-center justify-center gap-1.5 rounded-sm border border-dashed border-zinc-600 text-xs font-semibold text-zinc-200">
            <Pencil size={14} />
            {winnerId !== null ? 'Edit Skor' : 'Input Skor'}
          </div>
        )}
      </div>
    </div>
  )
})

MatchNode.displayName = "MatchNode"

/**
 * First match that still needs judging (not finalized, not BYE, no winner yet),
 * ordered by stage then match_order.
 */
function findActiveMatch(matches) {
  const pending = matches.filter(m =>
    !m.is_finalized &&
    m.climber_b_id &&
    (m.winner_id === null || m.winner_id === undefined)
  )
  const stageIndex = (s) => {
    const i = STAGE_ORDER.indexOf(s)
    return i === -1 ? 99 : i
  }
  pending.sort((a, b) =>
    (stageIndex(a.stage) - stageIndex(b.stage)) || ((a.match_order || 0) - (b.match_order || 0))
  )
  return pending[0] || null
}

/**
 * Bracket Round Component - Displays matches for a single round
 */
function BracketRound({ stage, matches, onMatchClick, matchRefs, onUnlock, activeMatchId, judgeMode }) {
  // Sort matches by match_order
  const sortedMatches = [...matches].sort((a, b) => (a.match_order || 0) - (b.match_order || 0))

  return (
    <div className="bracket-column">
      <div className="text-center mb-4 sm:mb-6">
        <h3 className="stage-header font-bold text-goldenrod uppercase tracking-wider">{stage}</h3>
        <div className="stage-count text-gray-400 mt-1">
          {matches.length} Match{matches.length !== 1 ? 'es' : ''}
        </div>
      </div>
      {sortedMatches.map((match) => (
        <MatchNode
          key={match.id}
          match={match}
          onClick={onMatchClick ? () => onMatchClick(match) : undefined}
          onUnlock={onUnlock}
          isActive={activeMatchId !== null && match.id === activeMatchId}
          judgeMode={judgeMode}
          ref={el => {
            if (el && match.id) {
              matchRefs.current[match.id] = el
            }
          }}
        />
      ))}
    </div>
  )
}

/**
 * Speed Bracket View Component - Main tournament bracket visualization
 * Displays matches in a horizontal tournament tree structure with SVG connector lines
 */
function SpeedBracketView({ matches = [], onMatchClick, onUnlock }) {
  // All hooks MUST run before any early return (hook order must be stable when a
  // search filters the list down to 0 matches and back).
  const [paths, setPaths] = useState([])
  const containerRef = useRef(null)
  const matchRefs = useRef({})

  const safeMatches = Array.isArray(matches) ? matches : []
  const hasMatches = safeMatches.length > 0

  // Judge context = an unlock handler is supplied (public SpeedScorePage only passes onMatchClick)
  const judgeMode = typeof onUnlock === 'function'
  const activeMatch = useMemo(
    () => (judgeMode ? findActiveMatch(safeMatches) : null),
    [safeMatches, judgeMode]
  )

  // Recalculate paths on resize or data change
  useLayoutEffect(() => {
    if (!hasMatches) {
      setPaths(prev => (prev.length ? [] : prev))
      return undefined
    }

    const calculatePaths = () => {
      if (!containerRef.current) return

      const newPaths = []
      const containerRect = containerRef.current.getBoundingClientRect()

      const matchesByStageLocal = {}
      safeMatches.forEach(match => {
        if (!matchesByStageLocal[match.stage]) {
          matchesByStageLocal[match.stage] = []
        }
        matchesByStageLocal[match.stage].push(match)
      })

      const orderedStagesLocal = STAGE_ORDER.filter(stage => matchesByStageLocal[stage])

      // Loop through each stage except the last one
      for (let i = 0; i < orderedStagesLocal.length - 1; i++) {
        const currentMatches = matchesByStageLocal[orderedStagesLocal[i]]
        const nextMatches = matchesByStageLocal[orderedStagesLocal[i + 1]]

        if (!currentMatches || !nextMatches) continue

        // Standard bracket logic: 2 matches in current stage -> 1 match in next stage
        currentMatches.forEach((match, index) => {
          // Only draw connector if match has a winner
          if (!match.winner_id) return

          const nextMatchIndex = Math.floor(index / 2)
          if (nextMatchIndex >= nextMatches.length) return

          const nextMatch = nextMatches[nextMatchIndex]
          const startEl = matchRefs.current[match.id]
          const endEl = matchRefs.current[nextMatch.id]

          if (startEl && endEl) {
            const startRect = startEl.getBoundingClientRect()
            const endRect = endEl.getBoundingClientRect()

            // Coordinates relative to container
            const startX = startRect.right - containerRect.left
            const startY = startRect.top + (startRect.height / 2) - containerRect.top
            const endX = endRect.left - containerRect.left
            const endY = endRect.top + (endRect.height / 2) - containerRect.top

            const midX = startX + (endX - startX) / 2
            const d = `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`

            newPaths.push({ d, key: `${match.id}-${nextMatch.id}` })
          }
        })
      }

      setPaths(newPaths)
    }

    // Use setTimeout to ensure all refs are attached
    const timer = setTimeout(calculatePaths, 0)

    window.addEventListener('resize', calculatePaths)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', calculatePaths)
    }
  }, [safeMatches, hasMatches])

  if (!hasMatches) {
    return (
      <div className="text-center py-12">
        <Trophy className="mx-auto text-gray-400 mb-4" size={48} />
        <p className="text-gray-400 text-lg font-semibold">No matches found</p>
        <p className="text-gray-500 text-sm mt-2">Generate bracket first from Manage Competitions</p>
      </div>
    )
  }

  // Group matches by stage
  const matchesByStage = {}
  safeMatches.forEach(match => {
    if (!matchesByStage[match.stage]) {
      matchesByStage[match.stage] = []
    }
    matchesByStage[match.stage].push(match)
  })
  const orderedStages = STAGE_ORDER.filter(stage => matchesByStage[stage])

  const scrollToActive = () => {
    if (!activeMatch) return
    const el = matchRefs.current[activeMatch.id]
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
    }
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .bracket-wrapper {
          padding-top: 40px;
          display: flex;
          justify-content: flex-start;
          gap: 24px;
          width: 100%;
          overflow-x: auto;
          padding-bottom: 40px;
          -webkit-overflow-scrolling: touch;
        }

        .bracket-column {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 24px;
          align-items: center;
          min-width: 240px;
          flex-shrink: 0;
        }

        .match-wrapper {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          scroll-margin: 96px;
        }

        .match-card {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 280px;
        }

        .stage-header {
          font-size: 0.75rem;
          margin-bottom: 1rem;
        }

        .stage-count {
          font-size: 0.625rem;
        }

        .connector-svg {
          display: block;
        }

        .connector-path {
          stroke-width: 1.5;
        }

        @media (min-width: 640px) {
          .connector-path {
            stroke-width: 2;
          }
          .bracket-wrapper {
            padding-top: 60px;
            gap: 40px;
            justify-content: center;
          }
          .bracket-column {
            gap: 32px;
            min-width: 260px;
          }
          .match-card {
            max-width: 280px;
          }
          .stage-header {
            font-size: 0.875rem;
          }
        }

        @media (min-width: 768px) {
          .bracket-wrapper {
            padding-top: 80px;
            gap: 60px;
          }
          .bracket-column {
            gap: 40px;
            min-width: 300px;
          }
          .match-card {
            max-width: 300px;
          }
          .stage-header {
            font-size: 1rem;
          }
        }

        @media (min-width: 1024px) {
          .bracket-wrapper {
            gap: 80px;
          }
          .bracket-column {
            gap: 50px;
            min-width: 320px;
          }
          .match-card {
            max-width: 320px;
          }
        }

        @media (min-width: 1280px) {
          .bracket-column {
            min-width: 340px;
          }
          .match-card {
            max-width: 340px;
          }
        }
      `}} />

      {/* Focus banner: jump straight to the next match that still needs a score */}
      {activeMatch ? (
        <div className="mb-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-slate-900">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Match aktif berikutnya · {activeMatch.stage}{activeMatch.match_order ? ` · Match ${activeMatch.match_order}` : ''}
            </div>
            <div className="text-sm sm:text-base font-bold truncate">
              {activeMatch.climber_a_name || '-'} <span className="font-normal text-slate-500">vs</span> {activeMatch.climber_b_name || '-'}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={scrollToActive}
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-100 flex items-center justify-center gap-1.5"
            >
              <Crosshair size={16} />
              Lihat
            </button>
            {onMatchClick && (
              <button
                type="button"
                onClick={() => onMatchClick(activeMatch)}
                className="min-h-[44px] min-w-[44px] px-4 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 flex items-center justify-center gap-1.5"
              >
                <Pencil size={16} />
                Input Skor
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div className="bg-[#121212] border border-zinc-800 rounded-sm p-4 sm:p-6 overflow-x-auto overflow-y-visible">
        <div className="overflow-x-auto overflow-y-visible pb-8 sm:pb-12 -mx-4 sm:mx-0">
          <div
            ref={containerRef}
            className="relative min-w-max mx-auto px-4 sm:px-6 md:px-8 py-4 bracket-wrapper"
          >
            {/* SVG Layer for connector lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0 connector-svg" style={{ minHeight: '100%' }}>
              {paths.map((p) => (
                <path
                  key={p.key}
                  d={p.d}
                  fill="none"
                  stroke="#555"
                  strokeWidth="1.5"
                  className="connector-path opacity-60"
                />
              ))}
            </svg>

            {/* Bracket Columns */}
            {orderedStages.map((stage) => (
              <BracketRound
                key={stage}
                stage={stage}
                matches={matchesByStage[stage]}
                onMatchClick={onMatchClick}
                matchRefs={matchRefs}
                onUnlock={onUnlock}
                activeMatchId={activeMatch ? activeMatch.id : null}
                judgeMode={judgeMode}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

export default SpeedBracketView
