import React from 'react'
import { Lock, Unlock, Edit } from 'lucide-react'

/**
 * Format time from seconds (decimal) to MM:SS.mmm format
 * @param {number} seconds - Time in seconds (e.g., 1.439)
 * @returns {string} Formatted time (e.g., "00:01.439")
 */
function formatTimeMMSSmmm(seconds) {
  if (seconds === null || seconds === undefined || seconds === '' || isNaN(seconds)) {
    return '-'
  }

  const value = parseFloat(seconds)
  const totalSeconds = Math.floor(value)
  const minutes = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  const milliseconds = Math.round((value - totalSeconds) * 1000) % 1000

  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(milliseconds).padStart(3, '0')}`
}

const STATUS_CHIP = {
  VALID: { label: 'VALID', cls: 'bg-green-100 text-green-800 border-green-300' },
  FALL: { label: 'FALL', cls: 'bg-red-100 text-red-800 border-red-300' },
  FALSE_START: { label: 'FS', cls: 'bg-red-100 text-red-800 border-red-300' },
  DNS: { label: 'DNS', cls: 'bg-slate-200 text-slate-800 border-slate-400' }
}

function LaneCell({ lane, time, status }) {
  const hasTime = time !== null && time !== undefined && time !== '' && !isNaN(time)
  const effectiveStatus = status || (hasTime ? 'VALID' : null)
  const chip = effectiveStatus ? (STATUS_CHIP[effectiveStatus] || { label: effectiveStatus, cls: 'bg-slate-100 text-slate-800 border-slate-300' }) : null
  const isValid = effectiveStatus === 'VALID'

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600">Lane {lane}</span>
        {chip && (
          <span className={`px-1.5 py-0.5 rounded border text-[11px] font-bold leading-none ${chip.cls}`}>
            {chip.label}
          </span>
        )}
      </div>
      <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${isValid && hasTime ? 'text-slate-900' : 'text-slate-400'}`}>
        {isValid || !effectiveStatus ? formatTimeMMSSmmm(time) : '—'}
      </div>
    </div>
  )
}

/**
 * QualificationCard Component - high-contrast light work card (admin-shell aligned)
 *
 * Layout:
 * - Left: Rank number
 * - Center: Climber name, team, bib number
 * - Right: Lane A / Lane B time + status, total time, actions
 *
 * Props: score, index, onUnlock?, onEdit?  (both callbacks optional — the public
 * SpeedScorePage renders the card read-only).
 */
function QualificationCard({ score, index, onUnlock, onEdit }) {
  const isInvalid = score.status === 'INVALID' || score.total_time === null || score.total_time === undefined
  const isFinalized = score.is_finalized === 1 || score.is_finalized === true

  return (
    <div className={`bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-5 text-slate-900 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 ${
      isFinalized ? 'border-l-4 border-l-slate-500' : ''
    }`}>
      {/* Rank + identity */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        <div className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center">
          <span className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${score.rank ? 'text-slate-900' : 'text-slate-400'}`}>
            {score.rank || '-'}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="px-2 py-0.5 bg-slate-900 text-white rounded text-xs font-bold tabular-nums">
              #{score.bib_number}
            </span>
            {isFinalized && (
              <span className="px-2 py-0.5 bg-slate-200 text-slate-800 border border-slate-300 rounded text-xs font-bold flex items-center gap-1">
                <Lock size={12} />
                Finalized
              </span>
            )}
          </div>
          <div className="font-bold text-base sm:text-lg text-slate-900 leading-tight break-words">
            {score.name}
          </div>
          {score.team && (
            <div className="text-sm text-slate-600 break-words">
              {score.team}
            </div>
          )}
        </div>
      </div>

      {/* Lane times + total */}
      <div className="w-full sm:w-auto sm:min-w-[320px]">
        <div className="grid grid-cols-2 gap-2">
          <LaneCell lane="A" time={score.lane_a_time} status={score.lane_a_status} />
          <LaneCell lane="B" time={score.lane_b_time} status={score.lane_b_status} />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3 rounded-lg border-2 border-slate-200 px-3 py-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">Total</span>
          <span className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
            isInvalid ? 'text-red-700' : 'text-blue-800'
          }`}>
            {isInvalid ? 'INVALID' : formatTimeMMSSmmm(score.total_time)}
          </span>
        </div>

        {(onEdit || (isFinalized && onUnlock)) && (
          <div className="mt-2 flex items-stretch gap-2">
            {isFinalized && onUnlock && (
              <button
                type="button"
                onClick={() => onUnlock(score.id)}
                className="flex-1 min-h-[44px] min-w-[44px] px-3 rounded-lg border-2 border-blue-700 bg-white text-blue-800 text-sm font-bold hover:bg-blue-50 transition-colors flex items-center justify-center gap-1.5"
                title="Unlock untuk revisi"
                aria-label={`Unlock skor ${score.name} untuk revisi`}
              >
                <Unlock size={16} />
                Unlock
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(score)}
                className="flex-1 min-h-[44px] min-w-[44px] px-3 rounded-lg bg-blue-700 text-white text-sm font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-1.5"
                title="Input/Edit Score Manual"
                aria-label={`${isFinalized ? 'Edit' : 'Input/Edit'} skor ${score.name}`}
              >
                <Edit size={16} />
                {isFinalized ? 'Edit Skor' : 'Input / Edit Skor'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default QualificationCard
