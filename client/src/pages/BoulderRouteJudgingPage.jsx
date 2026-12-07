import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, Lock, Unlock, Mountain, List, X, Search, RotateCcw } from 'lucide-react'
import Swal from 'sweetalert2'
import { socketManager } from '../utils/socketManager'
import { LEGACY_EVENTS } from '../constants/socketEvents'
import {
  submitCommand,
  getPendingForKey,
  useOutboxStatus,
  triggerHaptic,
  useWakeLock
} from '../utils/judgeOutbox'

const TOAST_MS = 5000
const HOLD_MS = 800

const toBool = (v) => v === 1 || v === true || v === '1'

function emptyScore(competitionId, climberId, routeNum) {
  return {
    id: null,
    competition_id: parseInt(competitionId),
    climber_id: climberId,
    boulder_number: routeNum,
    attempts: 0,
    reached_zone: false,
    reached_top: false,
    zone_attempt: null,
    top_attempt: null,
    is_finalized: false,
    is_disqualified: false,
    is_dns: false,
    is_locked: false
  }
}

function normalizeScore(raw, competitionId, climberId, routeNum) {
  if (!raw) return emptyScore(competitionId, climberId, routeNum)
  const status = typeof raw.status === 'string' ? raw.status.toUpperCase() : ''
  return {
    ...raw,
    attempts: Number(raw.attempts) || 0,
    reached_zone: toBool(raw.reached_zone),
    reached_top: toBool(raw.reached_top),
    is_finalized: toBool(raw.is_finalized),
    is_locked: toBool(raw.is_locked),
    is_disqualified: toBool(raw.is_disqualified) || status === 'DSQ',
    is_dns: toBool(raw.is_dns) || toBool(raw.dns) || status === 'DNS'
  }
}

/** Optimistic local reducer — mirrors server semantics. Returns null if the action is invalid. */
function applyAction(score, action) {
  const s = { ...score }
  switch (action) {
    case 'attempt':
      s.attempts += 1
      return s
    case 'undo_attempt': {
      const min = s.reached_zone || s.reached_top ? 1 : 0
      if (s.attempts <= min) return null
      s.attempts -= 1
      if (s.zone_attempt > s.attempts) s.zone_attempt = s.attempts
      if (s.top_attempt > s.attempts) s.top_attempt = s.attempts
      return s
    }
    case 'zone':
      if (s.reached_zone || s.attempts === 0) return null
      s.reached_zone = true
      s.zone_attempt = s.attempts
      return s
    case 'top':
      if (s.reached_top || s.attempts === 0) return null
      s.reached_top = true
      s.top_attempt = s.attempts
      if (!s.reached_zone) {
        s.reached_zone = true
        s.zone_attempt = s.attempts
      }
      s.is_finalized = true
      return s
    case 'undo_zone':
      if (!s.reached_zone || s.reached_top) return null
      s.reached_zone = false
      s.zone_attempt = null
      return s
    case 'undo_top':
      if (!s.reached_top) return null
      s.reached_top = false
      s.top_attempt = null
      s.is_finalized = false
      return s
    case 'finalize':
      s.is_finalized = true
      return s
    case 'reopen':
      s.is_finalized = false
      s.is_dns = false
      return s
    case 'dns':
      s.is_dns = true
      s.is_disqualified = false
      s.is_finalized = true
      s.attempts = 0
      s.reached_zone = false
      s.reached_top = false
      s.zone_attempt = null
      s.top_attempt = null
      return s
    case 'disqualify':
      s.is_disqualified = !s.is_disqualified
      s.is_finalized = s.is_disqualified
      if (s.is_disqualified) {
        s.is_dns = false
        s.attempts = 0
        s.reached_zone = false
        s.reached_top = false
        s.zone_attempt = null
        s.top_attempt = null
      }
      return s
    default:
      return s
  }
}

const STATUS_STYLES = {
  BELUM: 'bg-gray-100 text-gray-600 border-gray-200',
  SEDANG: 'bg-blue-50 text-blue-700 border-blue-200',
  FINAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DNS: 'bg-amber-50 text-amber-800 border-amber-200',
  DSQ: 'bg-red-50 text-red-700 border-red-200',
  ANTRE: 'bg-orange-50 text-orange-700 border-orange-300',
  'DIKUNCI ADMIN': 'bg-slate-800 text-white border-slate-800'
}

function StatusChip({ status }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold tracking-wide whitespace-nowrap ${STATUS_STYLES[status] || STATUS_STYLES.BELUM}`}>
      {status}
    </span>
  )
}

/** Tombol tekan-tahan (default 800ms) untuk aksi berisiko (DNS/DSQ). */
function HoldButton({ onHold, disabled, className = '', fillClassName = 'bg-black/15', children, ariaLabel }) {
  const [holding, setHolding] = useState(false)
  const timerRef = useRef(null)

  const cancel = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    setHolding(false)
  }, [])

  const start = useCallback(() => {
    if (disabled || timerRef.current) return
    setHolding(true)
    triggerHaptic(10)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setHolding(false)
      triggerHaptic([30, 40, 30])
      onHold()
    }, HOLD_MS)
  }, [disabled, onHold])

  useEffect(() => cancel, [cancel])

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={(e) => { e.preventDefault(); start() }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start() } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') cancel() }}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 ${fillClassName}`}
        style={{
          width: holding ? '100%' : '0%',
          transition: holding ? `width ${HOLD_MS}ms linear` : 'width 120ms ease-out'
        }}
      />
      <span className="relative">{children}</span>
    </button>
  )
}

function BoulderRouteJudgingPage() {
  const { competitionId, routeNumber } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const routeNum = parseInt(routeNumber)

  const [competition, setCompetition] = useState(null)
  const [climbers, setClimbers] = useState([])
  const [climberScores, setClimberScores] = useState({})
  const [scoresLoaded, setScoresLoaded] = useState(false)
  const [currentClimberIndex, setCurrentClimberIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [unlocking, setUnlocking] = useState(false)
  const [toast, setToast] = useState(null) // { id, message, tone, undo }
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetQuery, setSheetQuery] = useState('')
  const toastTimerRef = useRef(null)
  const initialPositionedRef = useRef(false)
  const scoresRef = useRef({})

  useWakeLock(true)
  const outbox = useOutboxStatus()

  const resourceKeyFor = useCallback(
    (climberId) => `boulder:${competitionId}:${climberId}:${routeNum}`,
    [competitionId, routeNum]
  )

  const pendingKeys = useMemo(() => {
    const set = new Set()
    outbox.entries.forEach((e) => { if (e.status === 'pending' && e.resourceKey) set.add(e.resourceKey) })
    return set
  }, [outbox.entries])

  useEffect(() => { scoresRef.current = climberScores }, [climberScores])
  const pendingKeysRef = useRef(pendingKeys)
  useEffect(() => { pendingKeysRef.current = pendingKeys }, [pendingKeys])

  const currentClimber = climbers[currentClimberIndex] || null
  const currentScore = currentClimber ? climberScores[currentClimber.id] : null

  // ---------- Data fetching ----------
  const fetchCompetition = useCallback(async () => {
    try {
      const response = await fetch(`/api/competitions/${competitionId}`)
      if (response.ok) setCompetition(await response.json())
    } catch (error) {
      console.error('Error fetching competition:', error)
    }
  }, [competitionId])

  const fetchClimbers = useCallback(async () => {
    try {
      const response = await fetch(`/api/competitions/${competitionId}/climbers`)
      if (response.ok) setClimbers(await response.json())
    } catch (error) {
      console.error('Error fetching climbers:', error)
    } finally {
      setLoading(false)
    }
  }, [competitionId])

  const fetchClimberScores = useCallback(async () => {
    if (!climbers.length) return
    try {
      const climberIds = climbers.map(c => c.id).join(',')
      const response = await fetch(
        `/api/competitions/${competitionId}/boulders/batch?climberIds=${climberIds}&boulderNumbers=${routeNum}`,
        { cache: 'no-store' }
      )
      const scores = {}
      if (response.ok) {
        const scoreMap = await response.json()
        climbers.forEach(climber => {
          scores[climber.id] = normalizeScore(scoreMap[`${climber.id}_${routeNum}`], competitionId, climber.id, routeNum)
        })
      } else {
        const results = await Promise.all(climbers.map(climber =>
          fetch(`/api/competitions/${competitionId}/climbers/${climber.id}/boulders/${routeNum}`, { cache: 'no-store' })
            .then(res => res.ok ? res.json() : null)
            .catch(() => null)
        ))
        climbers.forEach((climber, index) => {
          scores[climber.id] = normalizeScore(results[index], competitionId, climber.id, routeNum)
        })
      }
      // Jangan timpa skor yang masih punya aksi antre (optimistic lebih baru)
      setClimberScores(prev => {
        const merged = { ...scores }
        climbers.forEach(c => {
          if (pendingKeysRef.current.has(resourceKeyFor(c.id)) && prev[c.id]) merged[c.id] = prev[c.id]
        })
        return merged
      })
      setScoresLoaded(true)
    } catch (error) {
      console.error('Error fetching climber scores:', error)
    }
  }, [competitionId, routeNum, climbers, resourceKeyFor])

  const fetchOneScore = useCallback(async (climberId) => {
    try {
      const res = await fetch(`/api/competitions/${competitionId}/climbers/${climberId}/boulders/${routeNum}`, { cache: 'no-store' })
      const raw = res.ok ? await res.json() : null
      // Aksi lain masih antre → biarkan nilai optimistic, server akan disinkron setelah antrean kosong
      if (getPendingForKey(`boulder:${competitionId}:${climberId}:${routeNum}`).length > 0) return
      setClimberScores(prev => ({ ...prev, [climberId]: normalizeScore(raw, competitionId, climberId, routeNum) }))
    } catch (error) {
      console.error('Error refetching score:', error)
    }
  }, [competitionId, routeNum])

  useEffect(() => {
    fetchCompetition()
    fetchClimbers()
  }, [fetchCompetition, fetchClimbers])

  useEffect(() => {
    if (climbers.length > 0) fetchClimberScores()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId, routeNum, climbers.length])

  // Setelah antrean kosong kembali → sinkronkan ulang dari server
  const prevPendingRef = useRef(outbox.pendingCount)
  useEffect(() => {
    if (prevPendingRef.current > 0 && outbox.pendingCount === 0 && climbers.length) fetchClimberScores()
    prevPendingRef.current = outbox.pendingCount
  }, [outbox.pendingCount, climbers.length, fetchClimberScores])

  // Realtime socket updates
  useEffect(() => {
    const socket = socketManager.getSocket()
    if (!socket || !competitionId || !routeNum) return undefined

    const handleBoulderScoreUpdate = (data) => {
      if (data.competition_id === parseInt(competitionId) && data.boulder_number === routeNum && data.score) {
        if (pendingKeysRef.current.has(resourceKeyFor(data.climber_id))) return
        setClimberScores(prev => ({
          ...prev,
          [data.climber_id]: normalizeScore(data.score, competitionId, data.climber_id, routeNum)
        }))
      }
    }

    const reconnectKey = `boulder-route-judging-${competitionId}-${routeNum}`
    const unsubReconnect = socketManager.onReconnect(reconnectKey, () => {
      if (climbers.length > 0) fetchClimberScores()
    })
    const unsub = socketManager.on(LEGACY_EVENTS.SCORE_UPDATED, handleBoulderScoreUpdate)
    return () => { unsub(); unsubReconnect() }
  }, [competitionId, routeNum, climbers.length, fetchClimberScores, resourceKeyFor])

  // ---------- Status helpers ----------
  const statusOf = useCallback((climber) => {
    const s = climberScores[climber.id]
    if (s?.is_locked) return 'DIKUNCI ADMIN'
    if (pendingKeys.has(resourceKeyFor(climber.id))) return 'ANTRE'
    if (!s) return 'BELUM'
    if (s.is_disqualified) return 'DSQ'
    if (s.is_dns) return 'DNS'
    if (s.is_finalized) return 'FINAL'
    if (s.attempts > 0 || (currentClimber && currentClimber.id === climber.id)) return 'SEDANG'
    return 'BELUM'
  }, [climberScores, pendingKeys, resourceKeyFor, currentClimber])

  const isDoneScore = (s) => Boolean(s && (s.is_finalized || s.is_dns || s.is_disqualified || s.is_locked))

  const findNextOpenIndex = useCallback((fromIndex, scores = climberScores) => {
    const n = climbers.length
    for (let step = 1; step < n; step++) {
      const i = (fromIndex + step) % n
      if (!isDoneScore(scores[climbers[i].id])) return i
    }
    return -1
  }, [climbers, climberScores])

  // Posisi awal: ?bib=... atau peserta pertama yang belum FINAL/DNS/DSQ
  useEffect(() => {
    if (initialPositionedRef.current || !scoresLoaded || !climbers.length) return
    initialPositionedRef.current = true
    const bibParam = searchParams.get('bib')
    let idx = bibParam ? climbers.findIndex(c => String(c.bib_number) === bibParam) : -1
    if (idx === -1) idx = climbers.findIndex(c => !isDoneScore(climberScores[c.id]))
    setCurrentClimberIndex(idx === -1 ? 0 : idx)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoresLoaded, climbers])

  // Simpan BIB aktif di URL agar reload kembali ke atlet yang sama
  useEffect(() => {
    if (!initialPositionedRef.current || !currentClimber) return
    const bib = String(currentClimber.bib_number)
    if (searchParams.get('bib') !== bib) {
      const next = new URLSearchParams(searchParams)
      next.set('bib', bib)
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentClimber?.id])

  // ---------- Toast ----------
  const showToast = useCallback((message, { tone = 'info', undo = null } = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    const id = Date.now() + Math.random()
    setToast({ id, message, tone, undo })
    toastTimerRef.current = setTimeout(() => setToast(t => (t && t.id === id ? null : t)), TOAST_MS)
  }, [])

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current) }, [])

  // ---------- Commands ----------
  /**
   * Kirim aksi untuk satu peserta via outbox: optimistic update → antre → sinkron.
   * Return promise hasil outbox.
   */
  const sendAction = useCallback((climberId, action, { silentFail = false } = {}) => {
    const before = scoresRef.current[climberId] || emptyScore(competitionId, climberId, routeNum)
    const optimistic = applyAction(before, action)
    if (!optimistic) return Promise.resolve({ status: 'skipped' })

    setClimberScores(prev => ({ ...prev, [climberId]: optimistic }))
    scoresRef.current = { ...scoresRef.current, [climberId]: optimistic }

    const key = resourceKeyFor(climberId)
    const { promise } = submitCommand({
      url: `/api/competitions/${competitionId}/climbers/${climberId}/boulders/${routeNum}`,
      method: 'PUT',
      body: { action },
      resourceKey: key,
      meta: { action, climberId, routeNum }
    })

    return promise.then((result) => {
      if (result.status === 'synced') {
        const stillPending = getPendingForKey(key).length > 0
        if (!stillPending && result.data) {
          setClimberScores(prev => ({ ...prev, [climberId]: normalizeScore(result.data, competitionId, climberId, routeNum) }))
        }
      } else if (result.status === 'failed') {
        fetchOneScore(climberId)
        if (!silentFail && !result.unsupported) {
          triggerHaptic([60, 40, 60])
          showToast(`Gagal: ${result.error || 'aksi ditolak server'}`, { tone: 'error' })
        }
      } else if (result.status === 'pending' && result.offline) {
        // tetap di antrean; status bar menampilkan Offline/antre
      }
      return result
    })
  }, [competitionId, routeNum, resourceKeyFor, fetchOneScore, showToast])

  const climberLabel = (c) => (c ? `#${c.bib_number} ${c.name}` : '')

  const undoFor = (action) => ({
    attempt: 'undo_attempt',
    zone: 'undo_zone',
    top: 'undo_top',
    finalize: 'reopen'
  }[action])

  const handleUnsupported = useCallback((action) => {
    showToast(
      action === 'reopen'
        ? 'Server belum mendukung "Buka Kembali". Gunakan Reset Score atau hubungi admin.'
        : 'Server belum mendukung pembatalan ini. Gunakan Reset Score atau hubungi admin.',
      { tone: 'error' }
    )
  }, [showToast])

  /** Aksi rutin 1-tap (+Attempt / Zone / Top / Selesai) dengan toast Undo 5 detik. */
  const routineAction = useCallback((action, climber = currentClimber) => {
    if (!climber) return
    triggerHaptic(action === 'top' ? [20, 30, 20] : 15)
    const before = scoresRef.current[climber.id]
    sendAction(climber.id, action)
    const after = scoresRef.current[climber.id]
    if (after === before) return

    const labels = {
      attempt: `Attempt ${after.attempts}`,
      zone: `Zone @${after.zone_attempt}`,
      top: `Top @${after.top_attempt}`,
      finalize: 'Final'
    }
    const undoAction = undoFor(action)
    showToast(`${climberLabel(climber)} — ${labels[action]}`, {
      tone: action === 'top' ? 'success' : 'info',
      undo: undoAction ? () => {
        triggerHaptic(10)
        sendAction(climber.id, undoAction).then(r => { if (r.unsupported) handleUnsupported(undoAction) })
        if (action === 'finalize') {
          const idx = climbers.findIndex(c => c.id === climber.id)
          if (idx !== -1) setCurrentClimberIndex(idx)
        }
        setToast(null)
      } : null
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentClimber, sendAction, showToast, handleUnsupported, climbers])

  const granularUndo = useCallback((action) => {
    if (!currentClimber) return
    triggerHaptic(10)
    sendAction(currentClimber.id, action).then(r => { if (r.unsupported) handleUnsupported(action) })
  }, [currentClimber, sendAction, handleUnsupported])

  const handleDns = useCallback(() => {
    if (!currentClimber) return
    const climber = currentClimber
    const s = scoresRef.current[climber.id]
    if (s?.is_dns) {
      sendAction(climber.id, 'reopen').then(r => { if (r.unsupported) handleUnsupported('reopen') })
      showToast(`${climberLabel(climber)} — DNS dibatalkan`)
      return
    }
    sendAction(climber.id, 'dns', { silentFail: true }).then(r => {
      if (r.status === 'failed' && r.unsupported) {
        // Server lama belum mengenal DNS → catat sebagai N/A (disqualify)
        if (!scoresRef.current[climber.id]?.is_disqualified) sendAction(climber.id, 'disqualify')
        showToast('Server lama: DNS dicatat sebagai N/A (DSQ).', { tone: 'error' })
      } else if (r.status === 'failed') {
        showToast(`Gagal: ${r.error || 'DNS ditolak server'}`, { tone: 'error' })
      }
    })
    showToast(`${climberLabel(climber)} — DNS (tidak start)`)
  }, [currentClimber, sendAction, showToast, handleUnsupported])

  const handleDsq = useCallback(() => {
    if (!currentClimber) return
    const climber = currentClimber
    const wasDsq = scoresRef.current[climber.id]?.is_disqualified
    sendAction(climber.id, 'disqualify')
    showToast(`${climberLabel(climber)} — ${wasDsq ? 'DSQ dibatalkan' : 'DSQ (diskualifikasi)'}`)
  }, [currentClimber, sendAction, showToast])

  const goToIndex = useCallback((idx) => {
    if (idx < 0 || idx >= climbers.length) return
    setCurrentClimberIndex(idx)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [climbers.length])

  const handleResetScore = async () => {
    if (!currentScore?.id) {
      showToast('Skor belum tersimpan di server — tidak ada yang perlu direset.')
      return
    }
    const { isConfirmed } = await Swal.fire({
      title: 'Reset Score',
      html: `
        <div class="text-left">
          <p class="mb-4 text-sm text-gray-700">Semua nilai jalur ini (attempt, zone, top) dikembalikan ke 0 dan skor dibuka untuk input ulang.</p>
          <label class="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" id="confirm-checkbox" class="mt-1 w-5 h-5 text-red-600 border-gray-300 rounded focus:ring-red-500">
            <span class="text-sm text-gray-800">Saya dengan sadar akan merubah nilai sebagai juri</span>
          </label>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Reset',
      confirmButtonColor: '#ef4444',
      cancelButtonText: 'Batal',
      allowOutsideClick: false,
      preConfirm: () => {
        const checkbox = document.getElementById('confirm-checkbox')
        if (!checkbox?.checked) {
          Swal.showValidationMessage('Silakan centang konfirmasi terlebih dahulu')
          return false
        }
        return true
      },
      customClass: { popup: 'text-sm' }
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
          entity_type: 'boulder_score',
          entity_id: currentScore.id
        })
      })
      if (response.ok) {
        showToast('Skor direset. Silakan input ulang.', { tone: 'success' })
        fetchOneScore(currentClimber.id)
      } else {
        const error = await response.json().catch(() => ({}))
        showToast(`Reset gagal: ${error.error || 'Gagal mereset score'}`, { tone: 'error' })
      }
    } catch (error) {
      console.error('Error resetting score:', error)
      showToast('Reset gagal: periksa koneksi.', { tone: 'error' })
    } finally {
      setUnlocking(false)
    }
  }

  // ---------- Derived ----------
  const progress = useMemo(() => {
    const done = climbers.filter(c => isDoneScore(climberScores[c.id])).length
    return { done, total: climbers.length }
  }, [climbers, climberScores])

  const filteredSheet = useMemo(() => {
    const q = sheetQuery.trim().toLowerCase()
    return climbers
      .map((c, index) => ({ c, index }))
      .filter(({ c }) => !q ||
        String(c.bib_number).toLowerCase().includes(q) ||
        c.name?.toLowerCase().includes(q) ||
        c.team?.toLowerCase().includes(q))
  }, [climbers, sheetQuery])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  const isDisqualified = Boolean(currentScore?.is_disqualified)
  const isDns = Boolean(currentScore?.is_dns)
  const isFinalized = Boolean(currentScore?.is_finalized)
  const isLocked = Boolean(currentScore?.is_locked)
  const attempts = currentScore?.attempts || 0
  const minimumAttempts = currentScore?.reached_zone || currentScore?.reached_top ? 1 : 0
  const blocked = !currentScore || isLocked || isDisqualified || isDns
  const isDone = isDoneScore(currentScore)

  const nextIdx = findNextOpenIndex(currentClimberIndex)
  const nextClimber = nextIdx !== -1 ? climbers[nextIdx] : null
  const canFinalize = !isDone && attempts > 0

  let primaryLabel
  if (canFinalize) primaryLabel = nextClimber ? 'SELESAI & LANJUT ▶' : 'SELESAI ✓'
  else primaryLabel = nextClimber ? (isDone ? 'LANJUT ▶' : 'LEWATI ▶') : 'Jalur tuntas ✓'

  const handlePrimary = () => {
    if (canFinalize) routineAction('finalize')
    if (nextClimber) goToIndex(nextIdx)
    else if (!canFinalize) showToast('Semua peserta di jalur ini sudah FINAL/DNS/DSQ.', { tone: 'success' })
  }

  const syncState = !outbox.online
    ? { dot: 'bg-red-500', text: outbox.pendingCount ? `Offline · ${outbox.pendingCount} antre` : 'Offline', cls: 'text-red-700 bg-red-50 border-red-200' }
    : outbox.pendingCount > 0
      ? { dot: 'bg-amber-500 animate-pulse', text: `${outbox.pendingCount} antre`, cls: 'text-amber-800 bg-amber-50 border-amber-200' }
      : { dot: 'bg-emerald-500', text: 'Online', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' }

  const bigBtn = 'min-h-[72px] rounded-2xl font-extrabold text-lg shadow-sm active:scale-[0.97] transition-transform disabled:opacity-40 disabled:active:scale-100 select-none'

  return (
    <div className="min-h-screen bg-gray-50 pb-40">
      {/* Header + status sinkronisasi */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
        <div className="px-3 py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 rounded-lg"
            aria-label="Kembali"
          >
            <ArrowLeft size={22} className="text-gray-700" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-bold text-gray-900 truncate">{competition?.name || 'Penilaian'}</h1>
            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <Mountain size={14} className="text-blue-600" />
              <span>Jalur {routeNum}</span>
              <span className="text-gray-300">•</span>
              <span className="tabular-nums">{progress.done}/{progress.total} final</span>
            </div>
          </div>
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${syncState.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${syncState.dot}`} />
            {syncState.text}
          </span>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-gray-300 bg-white hover:bg-gray-50"
            aria-label="Daftar & lompat BIB"
          >
            <List size={22} className="text-gray-800" />
          </button>
        </div>
        <div className="h-1 bg-gray-100">
          <div
            className="h-1 bg-emerald-500 transition-all duration-300"
            style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {!currentClimber && (
        <div className="p-6 text-center text-gray-500">Belum ada peserta di kompetisi ini.</div>
      )}

      {currentClimber && (
        <>
          {/* Peserta aktif */}
          <div className="bg-white border-b border-gray-200 px-4 py-3">
            <div className="flex items-center gap-2 mb-1">
              <span className="px-3 py-1 bg-blue-600 text-white rounded-full text-base font-extrabold tabular-nums">
                #{currentClimber.bib_number}
              </span>
              <StatusChip status={statusOf(currentClimber)} />
              <span className="ml-auto text-xs text-gray-500 tabular-nums">
                {currentClimberIndex + 1}/{climbers.length}
              </span>
            </div>
            <h2 className="text-xl font-bold text-gray-900 truncate">{currentClimber.name}</h2>
            {currentClimber.team && <p className="text-sm text-gray-600 truncate">{currentClimber.team}</p>}
          </div>

          {currentScore && (
            <div className="px-4 pt-4">
              {/* Ringkasan skor */}
              <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-2xl border border-gray-200 p-3 mb-4">
                <div>
                  <div aria-live="polite" className="text-3xl font-extrabold text-gray-900 tabular-nums">{attempts}</div>
                  <div className="text-xs text-gray-500">Attempt</div>
                </div>
                <div>
                  <div className={`text-3xl font-extrabold tabular-nums ${currentScore.reached_zone ? 'text-blue-600' : 'text-gray-300'}`}>
                    {currentScore.reached_zone ? `Z${currentScore.zone_attempt}` : '—'}
                  </div>
                  <div className="text-xs text-gray-500">Zone</div>
                </div>
                <div>
                  <div className={`text-3xl font-extrabold tabular-nums ${currentScore.reached_top ? 'text-emerald-600' : 'text-gray-300'}`}>
                    {currentScore.reached_top ? `T${currentScore.top_attempt}` : '—'}
                  </div>
                  <div className="text-xs text-gray-500">Top</div>
                </div>
              </div>

              {/* Banner status */}
              {isLocked && (
                <div className="mb-3 rounded-xl bg-slate-800 text-white px-4 py-3 text-sm flex items-center gap-2">
                  <Lock size={16} /> Skor dikunci admin. Input dinonaktifkan.
                </div>
              )}
              {!isLocked && isDisqualified && (
                <div className="mb-3 rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">
                  <b>DSQ</b> — peserta didiskualifikasi. Tahan tombol <b>Batal DSQ</b> di bawah untuk membatalkan.
                </div>
              )}
              {!isLocked && isDns && (
                <div className="mb-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
                  <b>DNS</b> — peserta tidak start. Tahan tombol <b>Batal DNS</b> di bawah untuk membatalkan.
                </div>
              )}
              {!blocked && isFinalized && (
                <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 text-sm flex items-center gap-2">
                  <Lock size={16} className="shrink-0" />
                  <span className="flex-1">Skor sudah final. Attempt terkunci.</span>
                  {!currentScore.reached_top && (
                    <button
                      type="button"
                      onClick={() => granularUndo('reopen')}
                      className="min-h-[44px] px-3 rounded-lg bg-white border border-emerald-300 font-semibold text-emerald-800 flex items-center gap-1"
                    >
                      <RotateCcw size={14} /> Buka Kembali
                    </button>
                  )}
                </div>
              )}

              {/* Thumb-zone 2×2 tetap */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => { triggerHaptic(10); sendAction(currentClimber.id, 'undo_attempt') }}
                  disabled={blocked || isFinalized || attempts <= minimumAttempts}
                  aria-label="Kurangi attempt"
                  className={`${bigBtn} bg-white border-2 border-gray-300 text-gray-800`}
                >
                  &minus; Attempt
                </button>
                <button
                  type="button"
                  onClick={() => routineAction('attempt')}
                  disabled={blocked || isFinalized}
                  aria-label="Tambah attempt"
                  className={`${bigBtn} bg-gray-900 text-white`}
                >
                  + Attempt
                </button>

                {/* Zone — tidak pernah hilang; setelah tercatat jadi status ✓ Z@n */}
                {currentScore.reached_zone ? (
                  <div className={`${bigBtn} relative flex items-center justify-center bg-blue-600 text-white`}>
                    <span>✓ Z@{currentScore.zone_attempt}</span>
                    {!blocked && !currentScore.reached_top && (
                      <button
                        type="button"
                        onClick={() => granularUndo('undo_zone')}
                        aria-label="Batalkan zone"
                        className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[32px] px-2 rounded-full bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <RotateCcw size={12} /> batal
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => routineAction('zone')}
                    disabled={blocked || isFinalized || attempts === 0}
                    className={`${bigBtn} bg-blue-100 text-blue-800 border-2 border-blue-300`}
                  >
                    Zone
                  </button>
                )}

                {/* Top — tidak pernah hilang; setelah tercatat jadi status ✓ T@n */}
                {currentScore.reached_top ? (
                  <div className={`${bigBtn} relative flex items-center justify-center bg-emerald-600 text-white`}>
                    <span>✓ T@{currentScore.top_attempt}</span>
                    {!blocked && (
                      <button
                        type="button"
                        onClick={() => granularUndo('undo_top')}
                        aria-label="Batalkan top"
                        className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[32px] px-2 rounded-full bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <RotateCcw size={12} /> batal
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => routineAction('top')}
                    disabled={blocked || isFinalized || attempts === 0}
                    className={`${bigBtn} bg-emerald-100 text-emerald-800 border-2 border-emerald-300`}
                  >
                    Top
                  </button>
                )}
              </div>
              {!blocked && attempts === 0 && (
                <p className="text-xs text-gray-500 text-center mt-2">Tambah attempt dulu sebelum mencatat Zone/Top.</p>
              )}

              {/* DNS vs DSQ — tekan & tahan */}
              <div className="grid grid-cols-2 gap-3 mt-6">
                <HoldButton
                  onHold={handleDns}
                  disabled={isLocked || isDisqualified}
                  ariaLabel={isDns ? 'Tahan untuk batal DNS' : 'Tahan untuk tandai DNS'}
                  fillClassName="bg-amber-300/60"
                  className="min-h-[52px] rounded-xl border-2 border-amber-300 bg-amber-50 text-amber-900 font-bold text-sm disabled:opacity-40"
                >
                  {isDns ? 'Batal DNS' : 'DNS'} <span className="font-normal text-xs">(tahan)</span>
                </HoldButton>
                <HoldButton
                  onHold={handleDsq}
                  disabled={isLocked || isDns}
                  ariaLabel={isDisqualified ? 'Tahan untuk batal DSQ' : 'Tahan untuk tandai DSQ'}
                  fillClassName="bg-red-300/60"
                  className="min-h-[52px] rounded-xl border-2 border-red-300 bg-red-50 text-red-800 font-bold text-sm disabled:opacity-40"
                >
                  {isDisqualified ? 'Batal DSQ' : 'DSQ'} <span className="font-normal text-xs">(tahan)</span>
                </HoldButton>
              </div>

              {(isFinalized || isLocked) && currentScore.id && (
                <button
                  type="button"
                  onClick={handleResetScore}
                  disabled={unlocking}
                  className="w-full mt-3 min-h-[44px] bg-white hover:bg-gray-50 text-gray-700 rounded-xl disabled:opacity-50 font-medium text-sm flex items-center justify-center gap-2 border border-gray-300"
                >
                  <Unlock size={16} />
                  {unlocking ? 'Mereset...' : 'Reset Score (kembalikan ke 0)'}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Toast Undo 5 detik */}
      {toast && (
        <div className="fixed left-3 right-3 bottom-[96px] z-30" role="status" aria-live="assertive">
          <div className={`relative overflow-hidden rounded-xl shadow-lg px-4 py-3 flex items-center gap-3 text-sm ${
            toast.tone === 'error' ? 'bg-red-700 text-white' : toast.tone === 'success' ? 'bg-emerald-700 text-white' : 'bg-gray-900 text-white'
          }`}>
            <span className="flex-1 min-w-0">{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={toast.undo}
                className="min-h-[44px] px-4 rounded-lg bg-white/15 hover:bg-white/25 font-extrabold tracking-wide"
              >
                BATAL
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center opacity-70"
            >
              <X size={16} />
            </button>
            <span
              key={toast.id}
              aria-hidden="true"
              className="absolute left-0 bottom-0 h-1 bg-white/50"
              style={{ animation: `judgeToastBar ${TOAST_MS}ms linear forwards` }}
            />
          </div>
          <style>{'@keyframes judgeToastBar{from{width:100%}to{width:0%}}'}</style>
        </div>
      )}

      {/* Bar bawah: tombol primer besar */}
      {currentClimber && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-3 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] z-20">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => goToIndex(currentClimberIndex - 1)}
              disabled={currentClimberIndex === 0}
              aria-label="Peserta sebelumnya"
              className="min-w-[56px] min-h-[64px] rounded-xl bg-gray-100 text-gray-700 disabled:opacity-40 flex items-center justify-center"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              onClick={handlePrimary}
              disabled={!nextClimber && !canFinalize}
              className={`flex-1 min-h-[64px] rounded-xl font-extrabold text-white px-3 flex flex-col items-center justify-center leading-tight active:scale-[0.98] disabled:opacity-50 ${
                canFinalize ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              <span className="text-lg">{primaryLabel}</span>
              {nextClimber && (
                <span className="text-xs font-semibold opacity-90 truncate max-w-full">({climberLabel(nextClimber)})</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Bottom sheet: daftar & lompat BIB */}
      {sheetOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Daftar peserta">
          <button type="button" aria-label="Tutup daftar" className="absolute inset-0 bg-black/40" onClick={() => setSheetOpen(false)} />
          <div className="relative bg-white rounded-t-2xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="px-4 pt-3 pb-2 border-b border-gray-200">
              <div className="mx-auto w-10 h-1.5 rounded-full bg-gray-300 mb-3" />
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-bold text-gray-900 flex-1">Jalur {routeNum} · {progress.done}/{progress.total} final</h3>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Tutup"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="relative">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  inputMode="search"
                  autoFocus
                  value={sheetQuery}
                  onChange={(e) => setSheetQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredSheet.length > 0) {
                      goToIndex(filteredSheet[0].index)
                      setSheetOpen(false)
                      setSheetQuery('')
                    }
                  }}
                  placeholder="Cari BIB / nama / tim…"
                  className="w-full min-h-[44px] pl-10 pr-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <ul className="overflow-y-auto overscroll-contain divide-y divide-gray-100 pb-[env(safe-area-inset-bottom)]">
              {filteredSheet.length === 0 && (
                <li className="p-6 text-center text-sm text-gray-500">Tidak ada peserta yang cocok.</li>
              )}
              {filteredSheet.map(({ c, index }) => {
                const s = climberScores[c.id]
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => { goToIndex(index); setSheetOpen(false); setSheetQuery('') }}
                      className={`w-full min-h-[56px] px-4 py-2 flex items-center gap-3 text-left hover:bg-gray-50 ${index === currentClimberIndex ? 'bg-blue-50' : ''}`}
                    >
                      <span className="w-14 shrink-0 font-extrabold text-gray-900 tabular-nums">#{c.bib_number}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold text-gray-900 truncate">{c.name}</span>
                        <span className="block text-xs text-gray-500 tabular-nums">
                          {s ? `${s.attempts} att${s.reached_zone ? ` · Z${s.zone_attempt}` : ''}${s.reached_top ? ` · T${s.top_attempt}` : ''}` : '—'}
                        </span>
                      </span>
                      <StatusChip status={statusOf(c)} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

export default BoulderRouteJudgingPage
