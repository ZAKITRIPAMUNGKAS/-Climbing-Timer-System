import { useState, useEffect, useRef } from 'react'
import { X, Save, Mountain, Lock, Unlock, ChevronLeft, ChevronRight } from 'lucide-react'
import Swal from 'sweetalert2'
import { formatTimeMMSSmmm, parseTimeMMSSmmm, isValidTimeFormat } from '../utils/timeFormat'
import { queueBoulderScoreUpdate } from '../utils/requestQueue'
import { createCommandId, triggerHaptic, NEW_BOULDER_ACTIONS } from '../utils/judgeOutbox'

/**
 * Auto-format input waktu speed ke MM:SS.mmm.
 * Menerima: "6.5" / "6,5" (SS.mmm), "6500" (SSmmm), "1:02.3" / "01:02.300" (MM:SS.mmm).
 */
function autoFormatSpeedTime(raw) {
  if (raw == null) return ''
  const v = String(raw).trim().replace(',', '.')
  if (v === '') return ''
  let m = v.match(/^(\d{1,2}):(\d{1,2})(?:\.(\d{0,3}))?$/)
  if (m) {
    const mm = m[1].padStart(2, '0')
    const ss = m[2].padStart(2, '0')
    const ms = (m[3] || '').padEnd(3, '0')
    if (parseInt(ss, 10) > 59) return v
    return `${mm}:${ss}.${ms}`
  }
  m = v.match(/^(\d+)\.(\d{0,3})$/)
  if (m) return formatTimeMMSSmmm(parseFloat(`${m[1]}.${(m[2] || '0')}`))
  if (/^\d+$/.test(v)) {
    // ≥4 digit tanpa titik → 3 digit terakhir = milidetik (mis. 6500 → 00:06.500)
    if (v.length >= 4) return formatTimeMMSSmmm(parseInt(v, 10) / 1000)
    return formatTimeMMSSmmm(parseInt(v, 10))
  }
  return v
}

const sanitizeTimeTyping = (value) => value.replace(/[^0-9:.,]/g, '').slice(0, 9)

function ScoreInputModal({ isOpen, onClose, climber, competition, onSuccess, boulderRoute, allClimbers = [], climberScores = {}, onNavigateClimber }) {
  const [boulderScores, setBoulderScores] = useState({})
  const [speedScore, setSpeedScore] = useState({
    id: null,
    lane_a_time: '',
    lane_b_time: '',
    lane_a_status: 'VALID',
    lane_b_status: 'VALID',
    is_finalized: false
  })
  const [loading, setLoading] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  // Lock per-request per jalur: tap berikutnya pada jalur yang sama menunggu request sebelumnya
  // (tidak ada debounce yang menelan tap ganda cepat — tiap tap = satu perintah ber-commandId).
  const inflightRef = useRef(new Set())
  const [busyRoutes, setBusyRoutes] = useState({})

  useEffect(() => {
    if (isOpen && climber && competition) {
      if (competition.type === 'boulder') {
        fetchBoulderScores()
      } else {
        fetchSpeedScore()
      }
    }
  }, [isOpen, climber?.id, competition?.id, boulderRoute]) // Use climber.id and competition.id to ensure re-fetch when climber changes

  const fetchBoulderScores = async () => {
    try {
      // If boulderRoute is specified, only fetch that route
      if (boulderRoute) {
        const scoreRes = await fetch(
          `/api/competitions/${competition.id}/climbers/${climber.id}/boulders/${boulderRoute}`
        )
        if (scoreRes.ok) {
          const score = await scoreRes.json()
          // Normalize MySQL boolean values (0/1) to JavaScript booleans
          const normalizedScore = score ? {
            ...score,
            is_finalized: score.is_finalized === 1 || score.is_finalized === true,
            is_locked: score.is_locked === 1 || score.is_locked === true,
            reached_zone: score.reached_zone === 1 || score.reached_zone === true,
            reached_top: score.reached_top === 1 || score.reached_top === true,
            is_disqualified: score.is_disqualified === 1 || score.is_disqualified === true
          } : {
            attempts: 0,
            reached_zone: false,
            reached_top: false,
            zone_attempt: null,
            top_attempt: null,
            is_finalized: false,
            is_disqualified: false
          }
          setBoulderScores({ [boulderRoute]: normalizedScore })
        } else if (scoreRes.status === 429) {
          console.warn('Rate limited when fetching boulder score, will retry')
          // Don't show error, just log - rate limit should be temporary
        }
      } else {
        // Fetch all routes using batch endpoint (optimized - single request instead of multiple)
        const totalBoulders = competition.total_boulders || 4
        const boulderNumbers = Array.from({ length: totalBoulders }, (_, i) => i + 1).join(',')
        const response = await fetch(
          `/api/competitions/${competition.id}/boulders/batch?climberIds=${climber.id}&boulderNumbers=${boulderNumbers}`
        )
        if (response.ok) {
          const scoreMap = await response.json()
          const scores = {}
          for (let i = 1; i <= totalBoulders; i++) {
            const key = `${climber.id}_${i}`
            const rawScore = scoreMap[key]
            // Normalize MySQL boolean values (0/1) to JavaScript booleans
            scores[i] = rawScore ? {
              ...rawScore,
              is_finalized: rawScore.is_finalized === 1 || rawScore.is_finalized === true,
              is_locked: rawScore.is_locked === 1 || rawScore.is_locked === true,
              reached_zone: rawScore.reached_zone === 1 || rawScore.reached_zone === true,
              reached_top: rawScore.reached_top === 1 || rawScore.reached_top === true,
              is_disqualified: rawScore.is_disqualified === 1 || rawScore.is_disqualified === true
            } : {
              id: null,
              competition_id: competition.id,
              climber_id: climber.id,
              boulder_number: i,
              attempts: 0,
              reached_zone: false,
              reached_top: false,
              zone_attempt: null,
              top_attempt: null,
              is_finalized: false,
              is_disqualified: false,
              is_locked: false
            }
          }
          setBoulderScores(scores)
        } else if (response.status === 429) {
          console.warn('Rate limited when fetching batch scores, will retry')
          // Don't show error, just log - rate limit should be temporary
          // Could implement retry logic here if needed
        } else {
          // Fallback to individual requests if batch endpoint fails
          const scores = {}
          for (let i = 1; i <= totalBoulders; i++) {
            const scoreRes = await fetch(
              `/api/competitions/${competition.id}/climbers/${climber.id}/boulders/${i}`
            )
            if (scoreRes.ok) {
              const score = await scoreRes.json()
              scores[i] = score || {
                attempts: 0,
                reached_zone: false,
                reached_top: false,
                zone_attempt: null,
                top_attempt: null,
                is_finalized: false,
                is_disqualified: false
              }
            } else if (scoreRes.status === 429) {
              console.warn(`Rate limited when fetching boulder ${i} score`)
              // Use default score for this boulder
              scores[i] = {
                attempts: 0,
                reached_zone: false,
                reached_top: false,
                zone_attempt: null,
                top_attempt: null,
                is_finalized: false,
                is_disqualified: false
              }
            }
          }
          setBoulderScores(scores)
        }
      }
    } catch (error) {
      console.error('Error fetching boulder scores:', error)
    }
  }

  const fetchSpeedScore = async () => {
    try {
      // Fetch qualification score if exists
      const response = await fetch(
        `/api/speed-competitions/${competition.id}/qualification`
      )
      if (response.ok) {
        const leaderboard = await response.json()
        const climberScore = leaderboard.find(s => s.climber_id === climber.id)
        if (climberScore) {
          setSpeedScore({
            id: climberScore.id || null,
            lane_a_time: climberScore.lane_a_time ? formatTimeMMSSmmm(climberScore.lane_a_time) : '',
            lane_b_time: climberScore.lane_b_time ? formatTimeMMSSmmm(climberScore.lane_b_time) : '',
            lane_a_status: climberScore.lane_a_status || 'VALID',
            lane_b_status: climberScore.lane_b_status || 'VALID',
            is_finalized: climberScore.is_finalized || false
          })
        } else {
          // Initialize empty score if climber has no score yet
          setSpeedScore({
            id: null,
            lane_a_time: '',
            lane_b_time: '',
            lane_a_status: 'VALID',
            lane_b_status: 'VALID',
            is_finalized: false
          })
        }
      }
    } catch (error) {
      console.error('Error fetching speed score:', error)
    }
  }

  // Reset/Unlock score function
  const handleUnlockScore = async (entityType, entityId) => {
    const isBoulder = entityType === 'boulder_score'
    const title = isBoulder ? 'Reset Score' : 'Konfirmasi Unlock Score'
    const message = isBoulder
      ? 'Semua nilai akan dikembalikan ke 0 (attempts, zone, top). Score akan dibuka untuk input ulang.'
      : 'Anda akan membuka kunci score untuk melakukan revisi.'
    const confirmText = isBoulder ? 'Reset' : 'Unlock'
    const successTitle = isBoulder ? 'Score Direset' : 'Score Unlocked'
    const successMessage = isBoulder
      ? 'Semua nilai telah dikembalikan ke 0. Anda dapat input ulang.'
      : 'You can now edit this score.'

    const { isConfirmed } = await Swal.fire({
      title,
      html: `
        <div class="text-left">
          <p class="mb-4 text-sm text-gray-700">${message}</p>
          <label class="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" id="confirm-checkbox" class="mt-1 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500">
            <span class="text-sm text-gray-800">Saya dengan sadar akan merubah nilai sebagai juri</span>
          </label>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: confirmText,
      confirmButtonColor: isBoulder ? '#ef4444' : '#3b82f6',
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
          entity_type: entityType,
          entity_id: entityId
        })
      })

      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: successTitle,
          text: successMessage,
          timer: 2000,
          showConfirmButton: false
        })

        // Refresh scores
        if (competition.type === 'boulder') {
          await fetchBoulderScores()
        } else {
          await fetchSpeedScore()
        }
      } else {
        const error = await response.json()
        await Swal.fire({
          icon: 'error',
          title: isBoulder ? 'Reset Gagal' : 'Unlock Failed',
          text: error.error || (isBoulder ? 'Failed to reset score' : 'Failed to unlock score')
        })
      }
    } catch (error) {
      console.error('Error resetting/unlocking score:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: isBoulder ? 'Failed to reset score' : 'Failed to unlock score'
      })
    } finally {
      setUnlocking(false)
    }
  }

  const normalize = (raw) => ({
    ...raw,
    is_finalized: raw.is_finalized === 1 || raw.is_finalized === true,
    is_locked: raw.is_locked === 1 || raw.is_locked === true,
    reached_zone: raw.reached_zone === 1 || raw.reached_zone === true,
    reached_top: raw.reached_top === 1 || raw.reached_top === true,
    is_disqualified: raw.is_disqualified === 1 || raw.is_disqualified === true
  })

  const handleBoulderAction = async (boulderNumber, action) => {
    // Konfirmasi hanya untuk aksi berisiko / pembatalan (bukan + Attempt)
    const confirmCopy = {
      top: { title: 'Tandai Top?', text: 'Top otomatis memfinalisasi skor jalur ini.', ok: 'Ya, Top', color: '#10b981' },
      finalize: { title: 'Finalisasi Skor?', text: 'Skor jalur ini akan dikunci (final).', ok: 'Ya, Finalisasi', color: '#10b981' },
      disqualify: { title: 'Ubah status DSQ?', text: 'Status diskualifikasi peserta di jalur ini akan diubah.', ok: 'Ya, Ubah', color: '#ef4444' },
      undo_zone: { title: 'Batalkan Zone?', text: 'Catatan Zone di jalur ini akan dihapus.', ok: 'Ya, Batalkan', color: '#ef4444' },
      undo_top: { title: 'Batalkan Top?', text: 'Catatan Top dihapus dan skor dibuka kembali.', ok: 'Ya, Batalkan', color: '#ef4444' }
    }[action]
    if (confirmCopy) {
      const result = await Swal.fire({
        title: confirmCopy.title,
        text: confirmCopy.text,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: confirmCopy.ok,
        confirmButtonColor: confirmCopy.color,
        cancelButtonText: 'Batal',
        cancelButtonColor: '#6b7280',
        reverseButtons: true
      })
      if (!result.isConfirmed) return
    }

    const lockKey = String(boulderNumber)
    // Lock-per-request: tunggu request sebelumnya pada jalur yang sama, tanpa membuang tap
    while (inflightRef.current.has(lockKey)) {
      await new Promise(r => setTimeout(r, 40))
    }
    inflightRef.current.add(lockKey)
    setBusyRoutes(prev => ({ ...prev, [lockKey]: true }))
    triggerHaptic(action === 'top' ? [20, 30, 20] : 12)
    const commandId = createCommandId()

    try {
      setLoading(true)
      const response = await queueBoulderScoreUpdate(
        competition.id,
        climber.id,
        boulderNumber,
        () => fetch(
          `/api/competitions/${competition.id}/climbers/${climber.id}/boulders/${boulderNumber}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-Command-Id': commandId },
            credentials: 'include',
            body: JSON.stringify({ action, commandId })
          }
        )
      )

      if (response.ok) {
        const updatedScore = normalize(await response.json())
        if (boulderRoute) {
          setBoulderScores({ [boulderRoute]: updatedScore })
        } else {
          setBoulderScores(prev => ({ ...prev, [boulderNumber]: updatedScore }))
        }
        if (onSuccess) onSuccess({ type: 'boulder', action, boulderNumber })
      } else if (response.status === 429) {
        Swal.fire({
          icon: 'warning',
          title: 'Terlalu Banyak Request',
          text: 'Server sedang sibuk. Silakan tunggu sebentar dan coba lagi.',
          timer: 3000
        })
      } else if (NEW_BOULDER_ACTIONS.includes(action) && [400, 404, 405, 422].includes(response.status)) {
        Swal.fire({
          icon: 'info',
          title: 'Belum Didukung Server',
          text: 'Server belum mendukung pembatalan ini. Gunakan Reset Score atau hubungi admin.'
        })
      } else {
        let errorMessage = 'Gagal memperbarui skor'
        try {
          const error = await response.json()
          errorMessage = error.error || errorMessage
        } catch {
          errorMessage = response.statusText || errorMessage
        }
        Swal.fire({ icon: 'error', title: 'Error', text: errorMessage })
        fetchBoulderScores()
      }
    } catch (error) {
      console.error('Error updating boulder score:', error)
      Swal.fire({ icon: 'error', title: 'Error', text: 'Gagal memperbarui skor — periksa koneksi.' })
    } finally {
      inflightRef.current.delete(lockKey)
      setBusyRoutes(prev => ({ ...prev, [lockKey]: false }))
      setLoading(false)
    }
  }

  /** Tombol Zone/Top yang tidak pernah hilang/bergeser: belum tercatat → aksi; tercatat → status ✓ + batal. */
  const renderZoneTop = (boulderNum, score, kind, { compact = false, disabled = false } = {}) => {
    const reached = kind === 'zone' ? score.reached_zone : score.reached_top
    const at = kind === 'zone' ? score.zone_attempt : score.top_attempt
    const label = kind === 'zone' ? 'Zone' : 'Top'
    const size = compact ? 'min-h-[44px] text-xs' : 'min-h-[56px] text-base'
    const tone = kind === 'zone'
      ? (reached ? 'bg-blue-600 text-white border-blue-600' : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200')
      : (reached ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200')
    if (reached) {
      // undo_zone diblok bila Top sudah tercatat (batalkan Top dulu)
      const undoAction = kind === 'zone' ? 'undo_zone' : 'undo_top'
      const undoDisabled = disabled || score.is_locked || (kind === 'zone' && score.reached_top)
      return (
        <button
          type="button"
          onClick={() => handleBoulderAction(boulderNum, undoAction)}
          disabled={undoDisabled}
          title={`Tercatat di attempt ${at} — ketuk untuk membatalkan`}
          className={`w-full ${size} px-3 rounded-lg border font-bold transition-colors flex items-center justify-center gap-2 disabled:cursor-default ${tone}`}
        >
          <span>✓ {label[0]}@{at}</span>
          {!undoDisabled && <span className="text-[11px] font-semibold opacity-80 underline">batal</span>}
        </button>
      )
    }
    return (
      <button
        type="button"
        onClick={() => handleBoulderAction(boulderNum, kind)}
        disabled={disabled || score.attempts === 0 || score.is_finalized || score.is_locked}
        className={`w-full ${size} px-3 rounded-lg border font-bold transition-colors disabled:opacity-40 cursor-pointer ${tone}`}
      >
        {label}
      </button>
    )
  }

  const handleSpeedSubmit = async (e) => {
    e.preventDefault()

    // Check if score is finalized/locked
    if (speedScore.is_finalized) {
      await Swal.fire({
        icon: 'warning',
        title: 'Score is Finalized',
        text: 'This score is locked. Please unlock it first to make changes.',
        confirmButtonText: 'OK'
      })
      return
    }

    // Auto-format sebelum validasi (SS.mmm / SSmmm → MM:SS.mmm)
    const laneA = autoFormatSpeedTime(speedScore.lane_a_time)
    const laneB = autoFormatSpeedTime(speedScore.lane_b_time)
    if (laneA !== speedScore.lane_a_time || laneB !== speedScore.lane_b_time) {
      setSpeedScore(prev => ({ ...prev, lane_a_time: laneA, lane_b_time: laneB }))
    }

    // Validate time formats
    if (laneA && !isValidTimeFormat(laneA)) {
      await Swal.fire({
        icon: 'error',
        title: 'Format Waktu Tidak Valid',
        text: 'Format Lane A Time tidak valid. Gunakan format MM:SS.mmm (contoh: 00:06.500)',
        confirmButtonText: 'OK'
      })
      return
    }
    if (laneB && !isValidTimeFormat(laneB)) {
      await Swal.fire({
        icon: 'error',
        title: 'Format Waktu Tidak Valid',
        text: 'Format Lane B Time tidak valid. Gunakan format MM:SS.mmm (contoh: 00:06.300)',
        confirmButtonText: 'OK'
      })
      return
    }

    try {
      setLoading(true)
      // Convert MM:SS.mmm format to seconds before sending
      const laneATimeSeconds = laneA ? parseTimeMMSSmmm(laneA) : null
      const laneBTimeSeconds = laneB ? parseTimeMMSSmmm(laneB) : null

      const response = await fetch(
        `/api/speed-competitions/${competition.id}/qualification/${climber.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            lane_a_time: laneATimeSeconds,
            lane_b_time: laneBTimeSeconds,
            lane_a_status: speedScore.lane_a_status,
            lane_b_status: speedScore.lane_b_status
          })
        }
      )

      if (response.ok) {
        triggerHaptic(20)
        Swal.fire({
          toast: true,
          position: 'top',
          icon: 'success',
          title: `Tersimpan: #${climber.bib_number} ${climber.name}`,
          timer: 1500,
          showConfirmButton: false
        })
        // Parent menutup modal ini & membuka peserta berikutnya sesuai urutan start
        if (onSuccess) onSuccess({ type: 'speed_saved', climberId: climber.id })
        else onClose()
      } else {
        const error = await response.json()
        await Swal.fire({
          icon: 'error',
          title: 'Error',
          text: error.error || 'Failed to update score'
        })
      }
    } catch (error) {
      console.error('Error updating speed score:', error)
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Failed to update score'
      })
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !climber || !competition) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-2 sm:p-4 overscroll-contain">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-4 sm:p-6 max-h-[95vh] sm:max-h-[90vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Input Score</h3>
            <p className="text-sm text-gray-600">
              {climber.name} - #{climber.bib_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {competition.type === 'boulder' ? (
          <div className="space-y-4">
            {boulderRoute ? (
              // Show only selected route
              (() => {
                const score = boulderScores[boulderRoute] || {
                  attempts: 0,
                  reached_zone: false,
                  reached_top: false,
                  is_finalized: false,
                  is_disqualified: false
                }
                const isDisqualified = score.is_disqualified === 1 || score.is_disqualified === true

                return (
                  <div className="border border-gray-200 rounded-lg p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0 mb-4">
                      <h4 className="text-xl font-semibold text-gray-900">Jalur {boulderRoute}</h4>
                      {(score.is_finalized || score.is_locked) && (
                        <span className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-md text-sm font-medium flex items-center gap-2">
                          <Lock size={14} />
                          <span>Final</span>
                        </span>
                      )}
                    </div>

                    {isDisqualified ? (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                        <p className="text-red-700 font-semibold">DSQ — Peserta Didiskualifikasi</p>
                        <p className="text-sm text-red-600 mt-2">Skor jalur ini tidak dihitung.</p>
                        {!score.is_locked && (
                          <button
                            onClick={() => handleBoulderAction(boulderRoute, 'disqualify')}
                            disabled={loading}
                            className="mt-3 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50"
                          >
                            Hapus Diskualifikasi
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3 mb-4">
                          <div className="text-sm text-gray-600">
                            Attempts: <span className="font-semibold text-lg">{score.attempts}</span>
                          </div>
                          {score.reached_zone && (
                            <div className="text-sm text-blue-600 font-semibold">
                              ✓ Zone: Attempt {score.zone_attempt}
                            </div>
                          )}
                          {score.reached_top && (
                            <div className="text-sm text-green-600 font-semibold">
                              ✓ Top: Attempt {score.top_attempt}
                            </div>
                          )}
                        </div>
                        {(score.is_finalized || score.is_locked) ? (
                          <button
                            onClick={() => handleUnlockScore('boulder_score', score.id)}
                            disabled={unlocking || !score.id}
                            className="w-full mt-4 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all disabled:opacity-50 font-medium text-base flex items-center justify-center gap-2 active:scale-95 border border-gray-300"
                          >
                            <Unlock size={18} />
                            {unlocking ? 'Mereset...' : 'Reset Score'}
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderRoute, 'undo_attempt')}
                              disabled={busyRoutes[boulderRoute] || score.is_locked || score.attempts <= (score.reached_zone || score.reached_top ? 1 : 0)}
                              className="min-h-[56px] px-4 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-40 font-semibold"
                            >
                              &minus; Attempt
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderRoute, 'attempt')}
                              disabled={score.is_locked}
                              className="min-h-[56px] px-4 bg-gray-900 text-white rounded-lg hover:bg-gray-800 active:scale-95 transition-all disabled:opacity-40 font-semibold"
                            >
                              + Attempt
                            </button>
                            {renderZoneTop(boulderRoute, score, 'zone')}
                            {renderZoneTop(boulderRoute, score, 'top')}
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderRoute, 'finalize')}
                              disabled={busyRoutes[boulderRoute] || score.attempts === 0 || score.is_locked}
                              className="min-h-[52px] px-4 bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 active:scale-95 transition-all disabled:opacity-40 font-semibold"
                              title={score.attempts === 0 ? 'Tambahkan attempt terlebih dahulu' : 'Finalisasi skor (boleh tanpa zone/top)'}
                            >
                              Finalisasi
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderRoute, 'disqualify')}
                              disabled={busyRoutes[boulderRoute]}
                              className="min-h-[52px] px-4 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 active:scale-95 transition-all disabled:opacity-40 font-semibold"
                            >
                              DSQ (Diskualifikasi)
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {/* Navigation Buttons for Route-based Mode */}
                    {boulderRoute && allClimbers.length > 1 && (
                      <div className="mt-6 pt-4 border-t border-gray-200 flex items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            if (onNavigateClimber) {
                              onNavigateClimber('prev')
                            }
                          }}
                          disabled={!onNavigateClimber}
                          className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm sm:text-base shadow-sm"
                        >
                          <ChevronLeft size={18} className="sm:w-5 sm:h-5" />
                          <span className="hidden sm:inline">Sebelumnya</span>
                          <span className="sm:hidden">Prev</span>
                        </button>
                        <span className="text-xs sm:text-sm text-gray-600 text-center flex-1">
                          {(() => {
                            const currentIndex = allClimbers.findIndex(c => c.id === climber.id)
                            const totalUnjudged = allClimbers.filter(c => {
                              const score = climberScores[c.id]
                              if (!score) return true
                              const isFinalized = score.is_finalized === 1 || score.is_finalized === true
                              return !isFinalized
                            }).length
                            return (
                              <>
                                <span className="block sm:hidden">{currentIndex + 1}/{allClimbers.length}</span>
                                <span className="hidden sm:block">{currentIndex + 1} / {allClimbers.length} ({totalUnjudged} belum dinilai)</span>
                              </>
                            )
                          })()}
                        </span>
                        <button
                          onClick={() => {
                            if (onNavigateClimber) {
                              onNavigateClimber('next')
                            }
                          }}
                          disabled={!onNavigateClimber}
                          className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm sm:text-base shadow-sm"
                        >
                          <span className="hidden sm:inline">Selanjutnya</span>
                          <span className="sm:hidden">Next</span>
                          <ChevronRight size={18} className="sm:w-5 sm:h-5" />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })()
            ) : (
              // Show all routes (original behavior)
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {Array.from({ length: competition.total_boulders || 4 }, (_, i) => {
                  const boulderNum = i + 1
                  const score = boulderScores[boulderNum] || {
                    attempts: 0,
                    reached_zone: false,
                    reached_top: false,
                    is_finalized: false,
                    is_disqualified: false
                  }
                  const isLocked = Boolean(score.is_finalized || score.is_locked)

                  return (
                    <div
                      key={boulderNum}
                      className={`rounded-xl border p-4 flex flex-col justify-between transition-shadow shadow-sm ${
                        isLocked
                          ? 'border-slate-200 bg-slate-50/80'
                          : 'border-slate-200 bg-white hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <h4 className="font-bold text-sm text-slate-900 whitespace-nowrap">
                            Boulder {boulderNum}
                          </h4>
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0">
                              <Lock size={11} />
                              <span>Terfinalisasi</span>
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5 text-sm">
                          <div className="flex items-center justify-between text-slate-600">
                            <span>Attempts</span>
                            <span className="font-bold text-slate-900 tabular-nums">{score.attempts}</span>
                          </div>
                          {score.reached_zone && (
                            <div className="flex items-center justify-between text-xs font-medium text-blue-700 bg-blue-50/80 px-2 py-1 rounded-md">
                              <span>Zone</span>
                              <span className="tabular-nums">Attempt {score.zone_attempt}</span>
                            </div>
                          )}
                          {score.reached_top && (
                            <div className="flex items-center justify-between text-xs font-medium text-emerald-700 bg-emerald-50/80 px-2 py-1 rounded-md">
                              <span>Top</span>
                              <span className="tabular-nums">Attempt {score.top_attempt}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isLocked ? (
                        <button
                          type="button"
                          onClick={() => handleUnlockScore('boulder_score', score.id)}
                          disabled={unlocking || !score.id}
                          className="w-full mt-4 min-h-[40px] px-3 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg transition-colors disabled:opacity-50 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm cursor-pointer"
                        >
                          <Unlock size={14} className="shrink-0" />
                          <span>{unlocking ? 'Membuka...' : 'Unlock untuk Revisi'}</span>
                        </button>
                      ) : (
                        <div className="flex flex-col gap-2 mt-4">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderNum, 'undo_attempt')}
                              disabled={busyRoutes[boulderNum] || score.attempts <= (score.reached_zone || score.reached_top ? 1 : 0)}
                              aria-label={`Kurangi attempt boulder ${boulderNum}`}
                              className="w-full min-h-[44px] px-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                            >
                              &minus; Att
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBoulderAction(boulderNum, 'attempt')}
                              aria-label={`Tambah attempt boulder ${boulderNum}`}
                              className="w-full min-h-[44px] px-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                            >
                              + Attempt
                            </button>
                            {renderZoneTop(boulderNum, score, 'zone', { compact: true })}
                            {renderZoneTop(boulderNum, score, 'top', { compact: true })}
                          </div>
                          {/* Finalize button - can finalize even with only attempts (no zone/top required) */}
                          <button
                            type="button"
                            onClick={() => handleBoulderAction(boulderNum, 'finalize')}
                            disabled={busyRoutes[boulderNum] || score.attempts === 0}
                            className="w-full min-h-[44px] px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                            title={score.attempts === 0 ? 'Tambahkan attempt terlebih dahulu' : 'Finalisasi skor (boleh tanpa zone/top)'}
                          >
                            Finalisasi
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSpeedSubmit} className="space-y-4">
            {/* Locked Status for Speed */}
            {speedScore.is_finalized && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="text-red-600" size={20} />
                  <span className="text-red-700 font-semibold">Score is Locked</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (speedScore.id) {
                      handleUnlockScore('speed_qualification', speedScore.id)
                    } else {
                      Swal.fire({
                        icon: 'warning',
                        title: 'Score ID Not Found',
                        text: 'Please refresh and try again.',
                        confirmButtonText: 'OK'
                      })
                    }
                  }}
                  disabled={unlocking || !speedScore.id}
                  className="min-h-[44px] px-3 py-1.5 bg-blue-600 text-white rounded text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  <Unlock size={14} />
                  Unlock
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Lane A Time (MM:SS.mmm)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  enterKeyHint="next"
                  value={speedScore.lane_a_time}
                  onChange={(e) => setSpeedScore(prev => ({ ...prev, lane_a_time: sanitizeTimeTyping(e.target.value) }))}
                  onBlur={(e) => setSpeedScore(prev => ({ ...prev, lane_a_time: autoFormatSpeedTime(e.target.value) }))}
                  className="w-full min-h-[48px] px-3 py-2 text-lg border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed font-mono tabular-nums"
                  placeholder="00:06.500"
                  disabled={speedScore.is_finalized}
                />
                <p className="text-xs text-gray-500 mt-1">Ketik 6.5, 6500, atau 00:06.500 — otomatis jadi MM:SS.mmm</p>
                <select
                  value={speedScore.lane_a_status}
                  onChange={(e) => setSpeedScore({ ...speedScore, lane_a_status: e.target.value })}
                  className="w-full mt-2 min-h-[44px] px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  disabled={speedScore.is_finalized}
                >
                  <option value="VALID">VALID</option>
                  <option value="FALL">FALL</option>
                  <option value="FALSE_START">FALSE_START</option>
                  <option value="DNS">DNS</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Lane B Time (MM:SS.mmm)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  enterKeyHint="next"
                  value={speedScore.lane_b_time}
                  onChange={(e) => setSpeedScore(prev => ({ ...prev, lane_b_time: sanitizeTimeTyping(e.target.value) }))}
                  onBlur={(e) => setSpeedScore(prev => ({ ...prev, lane_b_time: autoFormatSpeedTime(e.target.value) }))}
                  className="w-full min-h-[48px] px-3 py-2 text-lg border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed font-mono tabular-nums"
                  placeholder="00:06.300"
                  disabled={speedScore.is_finalized}
                />
                <p className="text-xs text-gray-500 mt-1">Ketik 6.3, 6300, atau 00:06.300 — otomatis jadi MM:SS.mmm</p>
                <select
                  value={speedScore.lane_b_status}
                  onChange={(e) => setSpeedScore({ ...speedScore, lane_b_status: e.target.value })}
                  className="w-full mt-2 min-h-[44px] px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  disabled={speedScore.is_finalized}
                >
                  <option value="VALID">VALID</option>
                  <option value="FALL">FALL</option>
                  <option value="FALSE_START">FALSE_START</option>
                  <option value="DNS">DNS</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-4">
              <button
                type="submit"
                disabled={loading || speedScore.is_finalized}
                className="flex-1 min-h-[48px] px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-semibold"
              >
                <Save size={18} />
                {loading ? 'Menyimpan...' : speedScore.is_finalized ? 'Skor Terkunci' : 'Simpan & Berikutnya ▶'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default ScoreInputModal

