import { useState, useEffect } from 'react'
import { X, Save, Lock, Unlock } from 'lucide-react'
import Swal from 'sweetalert2'
import { formatTimeMMSSmmm } from '../utils/timeFormat'

const STATUS_OPTIONS = [
  { value: 'VALID', label: 'VALID' },
  { value: 'FALL', label: 'FALL' },
  { value: 'FALSE_START', label: 'FS' },
  { value: 'DNS', label: 'DNS' }
]

const STATUS_LABEL = { VALID: 'VALID', FALL: 'FALL', FALSE_START: 'False Start', DNS: 'DNS' }

/**
 * Parse a judge-typed time into seconds. Accepts:
 *  - "6512"      -> 6.512  (4+ digits: last 3 digits are milliseconds)
 *  - "106512"    -> 66.512 (MSSmmm when more than 5 digits)
 *  - "06.512" / "6.5" / "6,512" -> decimal seconds
 *  - "00:06.512" / "1:02.3"     -> MM:SS.mmm
 * Returns null when empty or unparseable.
 */
function parseFlexibleTime(raw) {
  if (raw === null || raw === undefined) return null
  const str = String(raw).trim().replace(',', '.')
  if (str === '') return null

  let m = str.match(/^(\d{1,2}):(\d{1,2})(?:\.(\d{0,3}))?$/)
  if (m) {
    const secs = parseInt(m[2], 10)
    if (secs >= 60) return null
    const ms = parseInt((m[3] || '').padEnd(3, '0'), 10)
    return round3(parseInt(m[1], 10) * 60 + secs + ms / 1000)
  }

  m = str.match(/^(\d+)\.(\d{0,3})$/)
  if (m) {
    const ms = parseInt((m[2] || '').padEnd(3, '0'), 10)
    return round3(parseInt(m[1], 10) + ms / 1000)
  }

  if (/^\d+$/.test(str)) {
    // "6"/"12" -> whole seconds, "651" -> 6.51 (S + hundredths)
    if (str.length <= 2) return round3(parseInt(str, 10))
    if (str.length === 3) return round3(parseInt(str[0], 10) + parseInt(str.slice(1), 10) / 100)
    const ms = parseInt(str.slice(-3), 10)
    const rest = str.slice(0, -3)
    if (rest.length <= 2) return round3(parseInt(rest, 10) + ms / 1000)
    const secs = parseInt(rest.slice(-2), 10)
    if (secs >= 60) return null
    const mins = parseInt(rest.slice(0, -2), 10)
    return round3(mins * 60 + secs + ms / 1000)
  }

  return null
}

function round3(n) {
  return Number.isFinite(n) ? parseFloat(n.toFixed(3)) : null
}

/** Normalise the typed value to MM:SS.mmm on blur; leave it untouched when unparseable. */
function normaliseTimeInput(raw) {
  const secs = parseFlexibleTime(raw)
  if (secs === null || secs <= 0) return raw
  return formatTimeMMSSmmm(secs)
}

/** Keep only characters that can form a time while the judge is typing. */
function sanitiseTyping(value) {
  return value.replace(/[^0-9.:,]/g, '').slice(0, 9)
}

function liveTotal(score, side) {
  const s1 = score[`climber_${side}_run1_status`]
  const s2 = score[`climber_${side}_run2_status`]
  if (s1 !== 'VALID' || s2 !== 'VALID') {
    const bad = s1 !== 'VALID' ? s1 : s2
    return { invalid: true, label: STATUS_LABEL[bad] || bad, seconds: null }
  }
  const r1 = parseFlexibleTime(score[`climber_${side}_run1_time`])
  const r2 = parseFlexibleTime(score[`climber_${side}_run2_time`])
  if (r1 === null || r2 === null || r1 <= 0 || r2 <= 0) {
    return { invalid: false, label: null, seconds: null }
  }
  return { invalid: false, label: null, seconds: round3(r1 + r2) }
}

/**
 * One climber's run: time input + status toggle.
 */
function RunInput({ id, climberLabel, laneLabel, accent, time, status, disabled, onTimeChange, onStatusChange }) {
  const timeDisabled = disabled || status !== 'VALID'
  const parsed = parseFlexibleTime(time)
  const hasError = status === 'VALID' && time !== '' && (parsed === null || parsed <= 0)

  return (
    <div className={`rounded-lg border bg-white p-3 ${accent}`}>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <label htmlFor={id} className="text-sm font-bold text-slate-900 truncate">
          {climberLabel}
        </label>
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 flex-shrink-0">{laneLabel}</span>
      </div>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        value={time}
        onChange={(e) => onTimeChange(sanitiseTyping(e.target.value))}
        onBlur={(e) => onTimeChange(normaliseTimeInput(e.target.value))}
        className={`w-full min-h-[48px] px-3 text-xl font-mono tabular-nums text-slate-900 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed ${
          hasError ? 'border-red-500' : 'border-slate-300'
        }`}
        placeholder={status === 'VALID' ? '6512 / 06.512' : STATUS_LABEL[status]}
        disabled={timeDisabled}
        aria-invalid={hasError}
        aria-describedby={`${id}-hint`}
      />
      <div id={`${id}-hint`} className={`mt-1 text-xs ${hasError ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
        {hasError
          ? 'Format waktu tidak dikenali'
          : status !== 'VALID'
            ? `Waktu tidak dipakai (${STATUS_LABEL[status]})`
            : parsed !== null && parsed > 0
              ? `= ${formatTimeMMSSmmm(parsed)}`
              : 'Ketik 6512 atau 06.512'}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={`Status ${climberLabel} ${laneLabel}`}>
        {STATUS_OPTIONS.map(opt => {
          const active = status === opt.value
          const activeCls = opt.value === 'VALID'
            ? 'bg-green-700 border-green-700 text-white'
            : 'bg-red-700 border-red-700 text-white'
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onStatusChange(opt.value)}
              className={`min-h-[44px] rounded-lg border-2 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                active ? activeCls : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function FinalsMatchInputModal({ isOpen, onClose, match, competition, onSuccess }) {
  const [matchScore, setMatchScore] = useState({
    climber_a_run1_time: '',
    climber_a_run2_time: '',
    climber_a_run1_status: 'VALID',
    climber_a_run2_status: 'VALID',
    climber_b_run1_time: '',
    climber_b_run2_time: '',
    climber_b_run1_status: 'VALID',
    climber_b_run2_status: 'VALID'
  })
  const [loading, setLoading] = useState(false)
  const [unlocking, setUnlocking] = useState(false)

  useEffect(() => {
    if (isOpen && match) {
      const fmt = (v) => (v ? formatTimeMMSSmmm(v) : '')
      setMatchScore({
        climber_a_run1_time: fmt(match.climber_a_run1_time),
        climber_a_run2_time: fmt(match.climber_a_run2_time),
        climber_a_run1_status: match.climber_a_run1_status || 'VALID',
        climber_a_run2_status: match.climber_a_run2_status || 'VALID',
        climber_b_run1_time: fmt(match.climber_b_run1_time),
        climber_b_run2_time: fmt(match.climber_b_run2_time),
        climber_b_run1_status: match.climber_b_run1_status || 'VALID',
        climber_b_run2_status: match.climber_b_run2_status || 'VALID'
      })
    }
  }, [isOpen, match])

  const setTime = (key) => (value) => setMatchScore(prev => ({ ...prev, [key]: value }))

  // Non-VALID status clears and disables the matching time field
  const setStatus = (statusKey, timeKey) => (value) =>
    setMatchScore(prev => ({
      ...prev,
      [statusKey]: value,
      [timeKey]: value === 'VALID' ? prev[timeKey] : ''
    }))

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (match.is_finalized) {
      await Swal.fire({
        icon: 'warning',
        title: 'Match is Finalized',
        text: 'This match is locked. Please unlock it first to make changes.',
        confirmButtonText: 'OK'
      })
      return
    }

    const fields = [
      ['climber_a_run1_time', 'climber_a_run1_status', `${match.climber_a_name} Run 1`],
      ['climber_a_run2_time', 'climber_a_run2_status', `${match.climber_a_name} Run 2`],
      ['climber_b_run1_time', 'climber_b_run1_status', `${match.climber_b_name} Run 1`],
      ['climber_b_run2_time', 'climber_b_run2_status', `${match.climber_b_name} Run 2`]
    ]
    const payload = {}
    for (const [timeKey, statusKey, label] of fields) {
      const status = matchScore[statusKey]
      const raw = matchScore[timeKey]
      let seconds = null
      if (status === 'VALID' && raw !== '') {
        seconds = parseFlexibleTime(raw)
        if (seconds === null || seconds <= 0) {
          await Swal.fire({
            icon: 'error',
            title: 'Format waktu salah',
            text: `${label}: "${raw}" tidak dikenali. Contoh: 6512 atau 06.512`
          })
          return
        }
      }
      payload[timeKey] = seconds
      payload[statusKey] = status
    }

    try {
      setLoading(true)
      const response = await fetch(
        `/api/speed-competitions/${competition.id}/finals/${match.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload)
        }
      )

      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Score Saved',
          timer: 1500,
          showConfirmButton: false
        })
        if (onSuccess) onSuccess()
        onClose()
      } else {
        const error = await response.json().catch(() => ({}))
        await Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error.error || 'Failed to update match score'
        })
      }
    } catch (error) {
      console.error('Error updating match score:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Failed to update match score'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleUnlockMatch = async () => {
    const { isConfirmed } = await Swal.fire({
      title: 'Konfirmasi Unlock Match',
      html: `
        <div class="text-left">
          <p class="mb-4 text-sm text-gray-700">Anda akan membuka kunci match untuk melakukan revisi.</p>
          <label class="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" id="confirm-checkbox" class="mt-1 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
            <span class="text-sm text-gray-800">Saya dengan sadar akan merubah nilai sebagai juri</span>
          </label>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Unlock',
      confirmButtonColor: '#3b82f6',
      cancelButtonText: 'Batal',
      allowOutsideClick: false,
      preConfirm: () => {
        const checkbox = document.getElementById('confirm-checkbox')
        if (!checkbox?.checked) {
          Swal.showValidationMessage('Silakan centang konfirmasi terlebih dahulu')
          return false
        }
        return true
      }
    })

    if (!isConfirmed) return

    try {
      setUnlocking(true)
      const response = await fetch('/api/scores/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reason: 'User mengkonfirmasi perubahan nilai sebagai juri',
          entity_type: 'speed_final',
          entity_id: match.id
        })
      })

      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Match Unlocked',
          text: 'You can now edit this match.',
          timer: 2000,
          showConfirmButton: false
        })
        if (onSuccess) onSuccess()
      } else {
        const error = await response.json().catch(() => ({}))
        await Swal.fire({
          icon: 'error',
          title: 'Unlock Failed',
          text: error.error || 'Failed to unlock match'
        })
      }
    } catch (error) {
      console.error('Error unlocking match:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Failed to unlock match'
      })
    } finally {
      setUnlocking(false)
    }
  }

  if (!isOpen || !match || !competition) return null

  const isBYE = !match.climber_b_id
  const isLocked = Boolean(match.is_finalized)

  const aName = match.climber_a_name || 'Climber A'
  const bName = match.climber_b_name || 'Climber B'
  const aLabel = `A · ${aName}${match.climber_a_bib ? ` (#${match.climber_a_bib})` : ''}`
  const bLabel = `B · ${bName}${match.climber_b_bib ? ` (#${match.climber_b_bib})` : ''}`
  const accentA = 'border-blue-300'
  const accentB = 'border-purple-300'

  const totalA = liveTotal(matchScore, 'a')
  const totalB = liveTotal(matchScore, 'b')
  let liveLeader = null
  if (totalA.seconds !== null && totalB.seconds !== null && totalA.seconds !== totalB.seconds) {
    liveLeader = totalA.seconds < totalB.seconds ? 'a' : 'b'
  } else if (totalA.seconds !== null && totalB.invalid) {
    liveLeader = 'a'
  } else if (totalB.seconds !== null && totalA.invalid) {
    liveLeader = 'b'
  }

  const renderTotal = (side, total, name) => (
    <div className={`rounded-lg border-2 p-3 ${liveLeader === side ? 'border-green-600 bg-green-50' : 'border-slate-200 bg-white'}`}>
      <div className="text-xs font-bold uppercase tracking-wide text-slate-600 truncate">
        Total {side.toUpperCase()} · {name}
      </div>
      <div className={`mt-0.5 text-2xl font-bold font-mono tabular-nums ${
        total.invalid ? 'text-red-700' : total.seconds !== null ? 'text-slate-900' : 'text-slate-400'
      }`}>
        {total.invalid ? total.label : total.seconds !== null ? formatTimeMMSSmmm(total.seconds) : '--:--.---'}
      </div>
      {liveLeader === side && (
        <div className="text-xs font-bold text-green-700">Unggul sementara</div>
      )}
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4 overscroll-contain">
      <div className="bg-white sm:rounded-xl rounded-t-xl shadow-xl max-w-4xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto overscroll-contain text-slate-900">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900">Input Match Score</h3>
            <p className="text-sm text-slate-600 truncate">
              {match.stage} - Match {match.match_order}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Tutup"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {/* Locked Status */}
          {isLocked && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Lock className="text-red-700" size={20} />
                <span className="text-red-800 font-semibold">Match terkunci (Finalized)</span>
              </div>
              <button
                type="button"
                onClick={handleUnlockMatch}
                disabled={unlocking}
                className="min-h-[44px] min-w-[44px] px-4 bg-blue-700 text-white rounded-lg text-sm font-semibold hover:bg-blue-800 transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                <Unlock size={16} />
                {unlocking ? 'Unlocking...' : 'Unlock'}
              </button>
            </div>
          )}

          {/* BYE Match */}
          {isBYE ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
              <div className="text-lg font-semibold text-yellow-800 mb-2">BYE (Walkover)</div>
              <div className="text-2xl font-bold text-slate-900 mb-2">
                {match.climber_a_name} (#{match.climber_a_bib})
              </div>
              <div className="text-sm text-slate-600">
                This climber automatically advances to the next round.
              </div>
              {Boolean(match.winner_id) && (
                <div className="mt-4 text-green-700 font-semibold">
                  ✓ Winner: {match.climber_a_name}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Run 1 */}
              <section>
                <h4 className="text-base font-bold text-slate-900">Run 1</h4>
                <p className="text-xs text-slate-600 mb-2">A: Lane A · B: Lane B</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <RunInput
                    id="final-a-run1"
                    climberLabel={aLabel}
                    laneLabel="Lane A"
                    accent={accentA}
                    time={matchScore.climber_a_run1_time}
                    status={matchScore.climber_a_run1_status}
                    disabled={isLocked}
                    onTimeChange={setTime('climber_a_run1_time')}
                    onStatusChange={setStatus('climber_a_run1_status', 'climber_a_run1_time')}
                  />
                  <RunInput
                    id="final-b-run1"
                    climberLabel={bLabel}
                    laneLabel="Lane B"
                    accent={accentB}
                    time={matchScore.climber_b_run1_time}
                    status={matchScore.climber_b_run1_status}
                    disabled={isLocked}
                    onTimeChange={setTime('climber_b_run1_time')}
                    onStatusChange={setStatus('climber_b_run1_status', 'climber_b_run1_time')}
                  />
                </div>
              </section>

              {/* Run 2 — lanes swap */}
              <section>
                <h4 className="text-base font-bold text-slate-900">Run 2 <span className="font-semibold text-amber-700">(Tukar Lane)</span></h4>
                <p className="text-xs text-slate-600 mb-2">A: Lane B · B: Lane A</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <RunInput
                    id="final-a-run2"
                    climberLabel={aLabel}
                    laneLabel="Lane B"
                    accent={accentA}
                    time={matchScore.climber_a_run2_time}
                    status={matchScore.climber_a_run2_status}
                    disabled={isLocked}
                    onTimeChange={setTime('climber_a_run2_time')}
                    onStatusChange={setStatus('climber_a_run2_status', 'climber_a_run2_time')}
                  />
                  <RunInput
                    id="final-b-run2"
                    climberLabel={bLabel}
                    laneLabel="Lane A"
                    accent={accentB}
                    time={matchScore.climber_b_run2_time}
                    status={matchScore.climber_b_run2_status}
                    disabled={isLocked}
                    onTimeChange={setTime('climber_b_run2_time')}
                    onStatusChange={setStatus('climber_b_run2_status', 'climber_b_run2_time')}
                  />
                </div>
              </section>

              {/* Live totals (computed from what is typed right now) */}
              <section aria-live="polite">
                <h4 className="text-sm font-bold text-slate-900 mb-2">Preview Total (live)</h4>
                <div className="grid grid-cols-2 gap-3">
                  {renderTotal('a', totalA, aName)}
                  {renderTotal('b', totalB, bName)}
                </div>
              </section>

              {/* Saved winner */}
              {Boolean(match.winner_id) && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <div className="text-xs text-slate-600 mb-0.5">Pemenang tersimpan</div>
                  <div className="text-lg font-bold text-green-800">
                    {match.winner_id === match.climber_a_id ? match.climber_a_name : match.climber_b_name}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="sticky bottom-0 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={loading || isLocked}
                  className="flex-1 min-h-[48px] px-4 bg-blue-700 text-white text-base font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  {loading ? 'Saving...' : isLocked ? 'Match Locked' : 'Save Score'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[48px] px-4 bg-slate-200 text-slate-800 text-base font-semibold rounded-lg hover:bg-slate-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default FinalsMatchInputModal
