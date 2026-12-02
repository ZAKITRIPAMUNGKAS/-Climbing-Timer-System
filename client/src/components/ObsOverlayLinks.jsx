import { useState, useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Monitor, ExternalLink, Copy, Check, Sparkles, Radio } from 'lucide-react'
import ModalDialog from './ModalDialog'

/**
 * Fallback copy helper for insecure HTTP contexts (e.g. local LAN IP access).
 */
function legacyCopy(text) {
  const previousFocus = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text })
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0'
  document.body.append(field)
  field.select()
  try {
    return document.execCommand('copy')
  } finally {
    field.remove()
    previousFocus?.focus({ preventScroll: true })
  }
}

async function copyTextToClipboard(text) {
  if (!text) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
    throw new Error('Clipboard API unavailable')
  } catch {
    return legacyCopy(text)
  }
}

function buildOverlayUrl(origin, path, paramsObj, chromaKey) {
  const params = new URLSearchParams()
  Object.entries(paramsObj || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  })
  if (chromaKey) {
    params.set('chroma', 'true')
  }
  const qs = params.toString()
  return qs ? `${origin}${path}?${qs}` : `${origin}${path}`
}

/**
 * Reusable single overlay link card with inline copy feedback (no alert popups)
 * and direct preview link.
 */
function OverlayLinkCard({
  title,
  description,
  url,
  accentClass = 'from-blue-50 to-indigo-50',
  buttonClass = 'bg-indigo-600 hover:bg-indigo-700',
  controls = null,
  helperText = null,
  disabled = false
}) {
  const [copyState, setCopyState] = useState('idle') // 'idle' | 'copied' | 'failed'
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (disabled || !url) return
    const ok = await copyTextToClipboard(url)
    if (timerRef.current) clearTimeout(timerRef.current)
    setCopyState(ok ? 'copied' : 'failed')
    timerRef.current = setTimeout(() => {
      setCopyState('idle')
    }, 2000)
  }

  return (
    <div className={`p-4 border border-gray-200 rounded-lg bg-gradient-to-br ${accentClass} flex flex-col justify-between gap-3`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="font-semibold text-gray-900 text-sm">{title}</div>
        </div>
        <p className="text-xs text-gray-600 mb-3">{description}</p>

        {controls && <div className="mb-3 space-y-2">{controls}</div>}
      </div>

      <div className="space-y-2">
        <input
          type="text"
          readOnly
          value={url}
          title={url}
          aria-label={`URL ${title}`}
          className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-md font-mono text-gray-800"
          onClick={(e) => e.target.select()}
        />
        <div className="flex items-center justify-between gap-2">
          {!disabled && url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="Buka preview overlay di tab baru"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:text-gray-950 px-3 py-1.5 rounded-md bg-white/85 hover:bg-white border border-gray-300 transition-colors"
            >
              <ExternalLink size={13} />
              <span>Preview</span>
            </a>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={disabled}
            aria-label={`Copy URL ${title}`}
            className={`inline-flex items-center justify-center gap-1.5 min-w-[92px] min-h-[34px] px-3 py-1.5 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              disabled
                ? 'bg-gray-400 cursor-not-allowed'
                : copyState === 'copied'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : copyState === 'failed'
                ? 'bg-red-600 hover:bg-red-700'
                : buttonClass
            }`}
          >
            {copyState === 'copied' ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={14} aria-hidden="true" />
                <span>{copyState === 'failed' ? 'Failed' : 'Copy Link'}</span>
              </>
            )}
          </button>
          <span className="sr-only" role="status">
            {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : ''}
          </span>
        </div>
        {helperText && <div className="text-xs text-gray-600 pt-0.5">{helperText}</div>}
      </div>
    </div>
  )
}

/**
 * ObsOverlayLinks - Generates ready-to-copy OBS overlay URLs per event.
 *
 * Props:
 * - lockedEvent: optional { type: 'boulder' | 'speed', competition: object }
 *   When omitted, renders an event type & event selector so operators can pick any event.
 * - boulderCompetitions / speedCompetitions: optional preloaded lists (fetches automatically if omitted).
 */
function ObsOverlayLinks({
  lockedEvent = null,
  boulderCompetitions: propBoulder = null,
  speedCompetitions: propSpeed = null
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const [boulderList, setBoulderList] = useState(propBoulder || [])
  const [speedList, setSpeedList] = useState(propSpeed || [])
  const [loadingEvents, setLoadingEvents] = useState(!lockedEvent && (!propBoulder || !propSpeed))

  const [activeCategory, setActiveCategory] = useState(lockedEvent?.type || 'speed')
  const [selectedSpeedId, setSelectedSpeedId] = useState(
    lockedEvent?.type === 'speed' ? String(lockedEvent.competition.id) : ''
  )
  const [selectedBoulderId, setSelectedBoulderId] = useState(
    lockedEvent?.type === 'boulder' ? String(lockedEvent.competition.id) : ''
  )

  const [chromaKey, setChromaKey] = useState(false)
  const [stageCopied, setStageCopied] = useState(false)

  // Speed options
  const [speedLowerThirdAutoActive, setSpeedLowerThirdAutoActive] = useState(false)
  const [speedRound, setSpeedRound] = useState('qualification')

  // Boulder options
  const [boulderClimbers, setBoulderClimbers] = useState([])
  const [loadingClimbers, setLoadingClimbers] = useState(false)
  const [currentMode, setCurrentMode] = useState('route') // 'route' | 'climber' | 'search'
  const [selectedRoute, setSelectedRoute] = useState('1')
  const [selectedClimberId, setSelectedClimberId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPosition, setCurrentPosition] = useState('bottom-left')
  const [timerPosition, setTimerPosition] = useState('top-right')

  // Sync lockedEvent prop if changed
  useEffect(() => {
    if (lockedEvent) {
      setActiveCategory(lockedEvent.type)
      if (lockedEvent.type === 'speed') {
        setSelectedSpeedId(String(lockedEvent.competition.id))
        setSpeedRound(lockedEvent.competition.status === 'finals' ? 'finals' : 'qualification')
      } else {
        setSelectedBoulderId(String(lockedEvent.competition.id))
      }
    }
  }, [lockedEvent])

  // Fetch competitions when not locked
  useEffect(() => {
    if (lockedEvent) return
    if (propBoulder && propSpeed) {
      setBoulderList(propBoulder)
      setSpeedList(propSpeed)
      setLoadingEvents(false)
      return
    }

    let cancelled = false
    const fetchAllEvents = async () => {
      try {
        const [boulderRes, speedRes] = await Promise.all([
          fetch('/api/competitions'),
          fetch('/api/speed-competitions')
        ])
        const bData = boulderRes.ok ? await boulderRes.json() : []
        const sData = speedRes.ok ? await speedRes.json() : []
        if (cancelled) return

        setBoulderList(Array.isArray(bData) ? bData : [])
        setSpeedList(Array.isArray(sData) ? sData : [])

        // Default select active/first event
        const defaultSpeed =
          sData.find((c) => c.status !== 'finished') || sData[0]
        const defaultBoulder =
          bData.find((c) => c.status === 'active') || bData[0]

        if (defaultSpeed) {
          setSelectedSpeedId(String(defaultSpeed.id))
          setSpeedRound(defaultSpeed.status === 'finals' ? 'finals' : 'qualification')
        }
        if (defaultBoulder) {
          setSelectedBoulderId(String(defaultBoulder.id))
        }
        // If no speed events exist yet but boulder exists, switch default tab
        if (sData.length === 0 && bData.length > 0) {
          setActiveCategory('boulder')
        }
      } catch (err) {
        console.error('[OBS OVERLAY LINKS] Error fetching competitions:', err)
      } finally {
        if (!cancelled) setLoadingEvents(false)
      }
    }

    fetchAllEvents()
    return () => {
      cancelled = true
    }
  }, [lockedEvent, propBoulder, propSpeed])

  const selectedSpeedComp = useMemo(() => {
    if (lockedEvent?.type === 'speed') return lockedEvent.competition
    return speedList.find((c) => String(c.id) === String(selectedSpeedId)) || null
  }, [lockedEvent, speedList, selectedSpeedId])

  const selectedBoulderComp = useMemo(() => {
    if (lockedEvent?.type === 'boulder') return lockedEvent.competition
    return boulderList.find((c) => String(c.id) === String(selectedBoulderId)) || null
  }, [lockedEvent, boulderList, selectedBoulderId])

  // Auto-sync speedRound when user switches Speed competition
  useEffect(() => {
    if (selectedSpeedComp) {
      setSpeedRound(selectedSpeedComp.status === 'finals' ? 'finals' : 'qualification')
    }
  }, [selectedSpeedComp])

  // Fetch climbers for selected Boulder competition (for ?climber=ID dropdown)
  useEffect(() => {
    if (activeCategory !== 'boulder' || !selectedBoulderComp?.id) {
      setBoulderClimbers([])
      return
    }

    let cancelled = false
    const fetchClimbers = async () => {
      setLoadingClimbers(true)
      try {
        const res = await fetch(`/api/competitions/${selectedBoulderComp.id}/climbers`)
        if (!res.ok) throw new Error('Failed to fetch climbers')
        const data = await res.json()
        if (cancelled) return
        const list = Array.isArray(data) ? data : []
        setBoulderClimbers(list)
        if (list.length > 0) {
          setSelectedClimberId(String(list[0].id))
        } else {
          setSelectedClimberId('')
        }
      } catch (err) {
        console.error('[OBS OVERLAY LINKS] Error fetching climbers:', err)
        if (!cancelled) {
          setBoulderClimbers([])
          setSelectedClimberId('')
        }
      } finally {
        if (!cancelled) setLoadingClimbers(false)
      }
    }

    fetchClimbers()
    return () => {
      cancelled = true
    }
  }, [activeCategory, selectedBoulderComp?.id])

  // Reset selectedRoute if exceeds total_boulders
  const totalBoulders = Math.max(1, parseInt(selectedBoulderComp?.total_boulders, 10) || 4)
  useEffect(() => {
    if (parseInt(selectedRoute, 10) > totalBoulders) {
      setSelectedRoute('1')
    }
  }, [totalBoulders, selectedRoute])

  // Built URLs
  const speedLowerThirdUrl = useMemo(() => {
    const params = !speedLowerThirdAutoActive && selectedSpeedComp?.id
      ? { competition: selectedSpeedComp.id }
      : {}
    return buildOverlayUrl(origin, '/overlay/speed-lower-third', params, chromaKey)
  }, [origin, speedLowerThirdAutoActive, selectedSpeedComp?.id, chromaKey])

  const speedLeaderboardUrl = useMemo(() => {
    if (!selectedSpeedComp?.id) return ''
    return buildOverlayUrl(
      origin,
      '/overlay/speed-leaderboard',
      { competition: selectedSpeedComp.id, round: speedRound },
      chromaKey
    )
  }, [origin, selectedSpeedComp?.id, speedRound, chromaKey])

  const boulderCurrentUrl = useMemo(() => {
    if (!selectedBoulderComp?.id) return ''
    const params = {
      competition: selectedBoulderComp.id,
      position: currentPosition
    }
    if (currentMode === 'route') {
      params.route = selectedRoute
    } else if (currentMode === 'climber') {
      if (selectedClimberId) params.climber = selectedClimberId
    } else if (currentMode === 'search') {
      if (searchQuery.trim()) params.search = searchQuery.trim()
    }
    return buildOverlayUrl(origin, '/overlay/boulder-current', params, chromaKey)
  }, [
    origin,
    selectedBoulderComp?.id,
    currentMode,
    selectedRoute,
    selectedClimberId,
    searchQuery,
    currentPosition,
    chromaKey
  ])

  const boulderTimerUrl = useMemo(() => {
    return buildOverlayUrl(
      origin,
      '/overlay/boulder-timer',
      { position: timerPosition },
      chromaKey
    )
  }, [origin, timerPosition, chromaKey])

  const boulderLeaderboardUrl = useMemo(() => {
    if (!selectedBoulderComp?.id) return ''
    return buildOverlayUrl(
      origin,
      '/overlay/boulder-leaderboard',
      { competition: selectedBoulderComp.id },
      chromaKey
    )
  }, [origin, selectedBoulderComp?.id, chromaKey])

  const masterStageUrl = useMemo(() => {
    return buildOverlayUrl(origin, '/overlay/stage', {}, chromaKey)
  }, [origin, chromaKey])

  const formatSpeedStatus = (status) => {
    if (status === 'qualification') return 'Qualification'
    if (status === 'finals') return 'Finals'
    return 'Finished'
  }

  const formatBoulderRound = (round) => {
    if (round === 'qualification') return 'Kualifikasi'
    if (round === 'semifinal') return 'Semifinal'
    if (round === 'final') return 'Final'
    return round || 'Active'
  }

  return (
    <div className="space-y-4">
      {/* Top Bar: Category Tabs & Event Selector (only when not locked) + Chroma Key Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 bg-gray-50 rounded-lg border border-gray-200">
        {!lockedEvent ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            {/* Category Switcher */}
            <div className="inline-flex rounded-lg bg-white p-1 border border-gray-200 shadow-sm self-start">
              <button
                type="button"
                onClick={() => setActiveCategory('speed')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeCategory === 'speed'
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Speed Climbing ({speedList.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('boulder')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeCategory === 'boulder'
                    ? 'bg-teal-600 text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Boulder ({boulderList.length})
              </button>
            </div>

            {/* Event Dropdown */}
            <div className="flex-1 min-w-[220px]">
              {loadingEvents ? (
                <div className="text-xs text-gray-500">Memuat daftar event...</div>
              ) : activeCategory === 'speed' ? (
                <select
                  aria-label="Pilih Event Speed Climbing"
                  value={selectedSpeedId}
                  onChange={(e) => setSelectedSpeedId(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 rounded-lg font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {speedList.length === 0 ? (
                    <option value="">Belum ada event Speed Climbing</option>
                  ) : (
                    speedList.map((comp) => (
                      <option key={comp.id} value={comp.id}>
                        {comp.name} — {formatSpeedStatus(comp.status)} (ID #{comp.id})
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <select
                  aria-label="Pilih Event Boulder"
                  value={selectedBoulderId}
                  onChange={(e) => setSelectedBoulderId(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 rounded-lg font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {boulderList.length === 0 ? (
                    <option value="">Belum ada event Boulder</option>
                  ) : (
                    boulderList.map((comp) => (
                      <option key={comp.id} value={comp.id}>
                        {comp.name} — {formatBoulderRound(comp.round)} ({comp.total_boulders || 4} Jalur, ID #{comp.id})
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Sparkles size={16} className="text-indigo-600 flex-shrink-0" />
            <span>
              Event aktif:{' '}
              <strong className="text-gray-900">{lockedEvent.competition.name}</strong>{' '}
              <span className="text-xs text-gray-500">(ID #{lockedEvent.competition.id})</span>
            </span>
          </div>
        )}

        {/* Chroma Key Toggle */}
        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-gray-700 bg-white px-3 py-2 rounded-lg border border-gray-200 self-start lg:self-auto">
          <input
            type="checkbox"
            checked={chromaKey}
            onChange={(e) => setChromaKey(e.target.checked)}
            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
          />
          <span>Green Screen (</span>
          <code className="bg-green-100 text-green-800 px-1 rounded">?chroma=true</code>
          <span>)</span>
        </label>
      </div>

      {/* Master Stage All-in-One Overlay Highlight */}
      <div className="p-4 rounded-xl bg-slate-950 text-white border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase tracking-wider">
              <Radio size={11} />
              BARU — ALL-IN-ONE STAGE
            </span>
            <h3 className="text-sm font-bold text-white">
              Master Stage Overlay (Split-Screen + Sponsor + Replay + Stinger)
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            Cukup 1 URL di OBS Browser Source, lalu atur tampil/sembunyi, split screen, sponsor, dan replay dari Broadcast Control Desk.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[540px]">
          <input
            type="text"
            readOnly
            value={masterStageUrl}
            aria-label="URL Master Stage Overlay"
            onClick={(e) => e.target.select()}
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-md font-mono text-cyan-300"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextToClipboard(masterStageUrl)
                if (ok) {
                  setStageCopied(true)
                  setTimeout(() => setStageCopied(false), 2000)
                }
              }}
              className={`px-3 py-2 text-white text-xs font-bold rounded-md transition-colors cursor-pointer ${
                stageCopied ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-cyan-600 hover:bg-cyan-500'
              }`}
            >
              {stageCopied ? 'Copied' : 'Copy Stage'}
            </button>
            <Link
              to="/dashboard/broadcast-control"
              className="px-3 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-md transition-colors whitespace-nowrap"
            >
              Buka Control Desk
            </Link>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {activeCategory === 'speed' ? (
        !selectedSpeedComp ? (
          <div className="p-6 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">
            Belum ada event Speed Climbing. Buat event terlebih dahulu di menu Manage Competitions.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Speed Lower Third */}
            <OverlayLinkCard
              title="Speed Lower Third"
              description={`Banner timer & nama atlet live untuk ${selectedSpeedComp.name}.`}
              url={speedLowerThirdUrl}
              accentClass="from-blue-50 to-indigo-50"
              buttonClass="bg-indigo-600 hover:bg-indigo-700"
              controls={
                <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={speedLowerThirdAutoActive}
                    onChange={(e) => setSpeedLowerThirdAutoActive(e.target.checked)}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Ikuti event Speed aktif secara otomatis (tanpa ID)</span>
                </label>
              }
            />

            {/* Speed Leaderboard */}
            <OverlayLinkCard
              title="Speed Leaderboard"
              description={`Klasemen lengkap Speed untuk ${selectedSpeedComp.name}.`}
              url={speedLeaderboardUrl}
              accentClass="from-purple-50 to-pink-50"
              buttonClass="bg-purple-600 hover:bg-purple-700"
              controls={
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-700">Babak:</span>
                  <div className="inline-flex rounded-md bg-white p-0.5 border border-purple-200">
                    <button
                      type="button"
                      onClick={() => setSpeedRound('qualification')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                        speedRound === 'qualification'
                          ? 'bg-purple-600 text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Qualification
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpeedRound('finals')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                        speedRound === 'finals'
                          ? 'bg-purple-600 text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Finals
                    </button>
                  </div>
                </div>
              }
            />
          </div>
        )
      ) : !selectedBoulderComp ? (
        <div className="p-6 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">
          Belum ada event Boulder. Buat event terlebih dahulu di menu Manage Competitions.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Boulder Current Climber */}
          <OverlayLinkCard
            title="Boulder Current Climber"
            description={`Kartu pemanjat & poin real-time untuk ${selectedBoulderComp.name}.`}
            url={boulderCurrentUrl}
            accentClass="from-amber-50 to-orange-50"
            buttonClass="bg-amber-600 hover:bg-amber-700"
            disabled={
              (currentMode === 'climber' && !selectedClimberId) ||
              (currentMode === 'search' && !searchQuery.trim())
            }
            controls={
              <>
                {/* Mode selector */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'route', label: 'Per Jalur (Auto)' },
                    { id: 'climber', label: 'Pilih Atlet' },
                    { id: 'search', label: 'Cari Nama/Bib' }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCurrentMode(mode.id)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
                        currentMode === mode.id
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-gray-700 border-amber-200 hover:bg-amber-50'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Mode-specific input */}
                {currentMode === 'route' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-gray-700 mr-1">Jalur:</span>
                    {Array.from({ length: totalBoulders }, (_, idx) => String(idx + 1)).map((routeNum) => (
                      <button
                        key={routeNum}
                        type="button"
                        onClick={() => setSelectedRoute(routeNum)}
                        className={`px-2.5 py-1 rounded text-xs font-bold border transition-colors ${
                          selectedRoute === routeNum
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-orange-50'
                        }`}
                      >
                        Jalur {routeNum}
                      </button>
                    ))}
                  </div>
                )}

                {currentMode === 'climber' && (
                  <select
                    aria-label="Pilih Atlet Boulder"
                    value={selectedClimberId}
                    onChange={(e) => setSelectedClimberId(e.target.value)}
                    disabled={loadingClimbers || boulderClimbers.length === 0}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-md text-gray-800"
                  >
                    {loadingClimbers ? (
                      <option value="">Memuat daftar atlet...</option>
                    ) : boulderClimbers.length === 0 ? (
                      <option value="">Belum ada peserta di event ini</option>
                    ) : (
                      boulderClimbers.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.bib_number} — {c.name} {c.team ? `(${c.team})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                )}

                {currentMode === 'search' && (
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ketik nama atau nomor bib..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-md text-gray-800"
                  />
                )}

                {/* Position selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-700">Posisi:</span>
                  <select
                    aria-label="Posisi Boulder Current Climber"
                    value={currentPosition}
                    onChange={(e) => setCurrentPosition(e.target.value)}
                    className="flex-1 px-2 py-1 text-xs bg-white border border-gray-300 rounded-md text-gray-800"
                  >
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
              </>
            }
            helperText={
              currentMode === 'route'
                ? 'Otomatis berganti ke pemanjat berikutnya setelah juri mem-finalisasi skor jalur ini.'
                : null
            }
          />

          {/* Boulder Live Timer */}
          <OverlayLinkCard
            title="Boulder Live Timer"
            description="Countdown timer live (CLIMBING / REST) dari sistem timer Boulder."
            url={boulderTimerUrl}
            accentClass="from-green-50 to-emerald-50"
            buttonClass="bg-green-600 hover:bg-green-700"
            controls={
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-700">Posisi:</span>
                <select
                  aria-label="Posisi Boulder Timer"
                  value={timerPosition}
                  onChange={(e) => setTimerPosition(e.target.value)}
                  className="flex-1 px-2 py-1 text-xs bg-white border border-gray-300 rounded-md text-gray-800"
                >
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                </select>
              </div>
            }
          />

          {/* Boulder Leaderboard */}
          <OverlayLinkCard
            title="Boulder Leaderboard"
            description={`Klasemen 2 kolom lengkap untuk ${selectedBoulderComp.name}.`}
            url={boulderLeaderboardUrl}
            accentClass="from-cyan-50 to-teal-50"
            buttonClass="bg-cyan-600 hover:bg-cyan-700"
          />
        </div>
      )}

      {/* OBS Usage Instructions */}
      <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h3 className="font-semibold text-gray-900 mb-2 text-sm">Cara Pakai di OBS Studio:</h3>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>Buka OBS Studio lalu tambahkan source baru: <strong>Browser Source</strong></li>
          <li>Klik <strong>Copy</strong> pada link event yang diinginkan lalu tempel ke kolom URL</li>
          <li>Atur Width: <code className="bg-gray-200 px-1 rounded">1920</code>, Height: <code className="bg-gray-200 px-1 rounded">1080</code></li>
          <li>Centang <em>Shutdown source when not visible</em> dan <em>Refresh browser when scene becomes active</em></li>
        </ol>
      </div>
    </div>
  )
}

/**
 * Modal wrapper for copying OBS Overlay links directly from a specific event card.
 */
export function EventOverlayModal({ isOpen, onClose, event }) {
  if (!event) return null

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={`OBS Overlay Links — ${event.competition.name}`}
      subtitle={`Link sudah otomatis menggunakan ID event #${event.competition.id} (${event.type === 'speed' ? 'Speed Climbing' : 'Boulder'})`}
      icon={<Monitor className="text-indigo-600 flex-shrink-0" size={22} />}
      maxWidthClass="max-w-5xl"
      labelledBy="event-overlay-modal-title"
    >
      <ObsOverlayLinks lockedEvent={event} />
    </ModalDialog>
  )
}

export default ObsOverlayLinks
