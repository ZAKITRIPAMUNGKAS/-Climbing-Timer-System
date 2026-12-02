import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { io } from '../utils/realtimeSocket'
import {
  Radio,
  Tv,
  Layers,
  Zap,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Upload,
  Trash2,
  Pin,
  PinOff,
  Play,
  Square,
  RotateCcw,
  Film,
  Wifi,
  WifiOff,
  Eye,
  EyeOff,
  LayoutGrid,
  Columns2,
  Monitor,
  Clock,
  Award,
  Megaphone,
  Pencil,
  Palette,
  Image as ImageIcon,
  UserCheck,
  Pause,
  ListChecks,
  Medal,
  Clapperboard,
  Star,
  BookOpen,
  X,
  Maximize2,
  Minimize2,
  ChevronDown
} from 'lucide-react'
import ObsWebSocketClient from '../utils/obsWebSocket'

function LayoutThumbIcon({ id, active }) {
  const stroke = active ? 'rgba(255,255,255,0.9)' : '#64748B'
  const fillSoft = active ? 'rgba(255,255,255,0.22)' : '#E2E8F0'
  return (
    <svg width="22" height="16" viewBox="0 0 26 18" fill="none" aria-hidden="true" className="flex-shrink-0">
      <rect x="0.75" y="0.75" width="24.5" height="16.5" rx="2.5" stroke={stroke} strokeWidth="1.2" />
      {id === 'frame-leaderboard' && (
        <>
          <rect x="2.5" y="2.5" width="14" height="13" rx="1" fill={fillSoft} />
          <rect x="18" y="2.5" width="5.5" height="13" rx="1" stroke={stroke} strokeWidth="1" />
        </>
      )}
      {id === 'single' && (
        <>
          <rect x="2.5" y="2.5" width="21" height="9.5" rx="1" fill={fillSoft} />
          <rect x="2.5" y="13.2" width="14" height="2.2" rx="0.8" stroke={stroke} strokeWidth="0.9" />
        </>
      )}
      {id === 'observation' && (
        <>
          <circle cx="13" cy="8.5" r="4" stroke={stroke} strokeWidth="1.1" />
          <rect x="4" y="13.5" width="18" height="2" rx="0.8" fill={fillSoft} />
        </>
      )}
      {id === 'split-2' && (
        <>
          <rect x="2.5" y="2.5" width="9.8" height="13" rx="1" fill={fillSoft} />
          <rect x="13.7" y="2.5" width="9.8" height="13" rx="1" fill={fillSoft} />
        </>
      )}
      {id === 'split-3' && (
        <>
          <rect x="2.5" y="2.5" width="12.5" height="13" rx="1" fill={fillSoft} />
          <rect x="16.5" y="2.5" width="7" height="5.8" rx="1" fill={fillSoft} />
          <rect x="16.5" y="9.7" width="7" height="5.8" rx="1" fill={fillSoft} />
        </>
      )}
      {id === 'split-4' && (
        <>
          <rect x="2.5" y="2.5" width="9.8" height="5.8" rx="0.8" fill={fillSoft} />
          <rect x="13.7" y="2.5" width="9.8" height="5.8" rx="0.8" fill={fillSoft} />
          <rect x="2.5" y="9.7" width="9.8" height="5.8" rx="0.8" fill={fillSoft} />
          <rect x="13.7" y="9.7" width="9.8" height="5.8" rx="0.8" fill={fillSoft} />
        </>
      )}
      {id === 'pip-leaderboard' && (
        <>
          <rect x="2.5" y="2.5" width="13.5" height="9" rx="1" fill={fillSoft} />
          <rect x="17.2" y="2.5" width="6.3" height="13" rx="1" stroke={stroke} strokeWidth="1" />
          <rect x="2.5" y="12.7" width="13.5" height="2.8" rx="0.8" fill={fillSoft} />
        </>
      )}
    </svg>
  )
}

function ToggleSwitch({ checked, onChange, label, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-full"
    >
      {label && <span className="text-xs font-semibold text-slate-600 group-hover:text-slate-900">{label}</span>}
      <span
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#167BFF]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          }`}
          style={{ transform: checked ? 'translateX(18px)' : 'translateX(3px)' }}
        />
      </span>
    </button>
  )
}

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

async function copyToClipboard(text) {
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

const DEFAULT_STAGE_STATE = {
  activeCategory: 'boulder',
  competitionId: null,
  speedRound: 'qualification',
  layoutMode: 'frame-leaderboard',
  splitRoutes: [1, 2, 3, 4],
  boulderFormat: 'rotation-single',
  boulderFocusMode: 'route',
  boulderFocusRoute: 1,
  boulderFocusClimberId: null,
  boulderRotation: {
    roundPhase: 'climbing',
    routeAssignments: { 1: null, 2: null, 3: null, 4: null }
  },
  branding: {
    kicker: 'Sirkuit',
    eventTitle: 'Panjat Tebing',
    eventSubtitle: 'Solo Raya 2026',
    channelName: 'Solo Raya Climbing',
    categoryBanner: '',
    roundBadge: '',
    headerLogos: ['/logo.jpeg']
  },
  layers: {
    headerBar: { visible: true },
    lowerThird: { visible: true },
    timer: { visible: true, position: 'top-right' },
    leaderboard: { visible: false },
    startList: { visible: false, title: 'OFFICIAL START LIST', routeFilter: 0 },
    podium: { visible: false, title: 'OFFICIAL PODIUM', subtitle: 'JUARA KEJUARAAN RESMI' },
    athleteIntro: { visible: false },
    splitHud: { visible: false },
    sponsorBug: { visible: true, position: 'top-left', rotationSeconds: 18, pinnedSponsorId: null },
    sponsorShowcase: {
      visible: false,
      mode: 'slate',
      heading: 'DIDUKUNG OLEH SPONSOR & MITRA RESMI',
      subheading: 'Terima kasih atas dukungan penuh bagi panjat tebing Indonesia',
      columns: 3,
      rotateSeconds: 8,
      accent: 'cobalt',
      showQrNote: '',
      autoCycle: true
    },
    introSlate: {
      visible: false,
      durationSec: 12,
      theme: 'cobalt-rush',
      eyebrow: 'SIRKUIT PANJAT TEBING',
      headline: 'SOLO RAYA 2026',
      subheadline: 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP',
      venue: 'FPTI KARANGANYAR • JAWA TENGAH',
      dateLabel: 'LIVE STREAMING RESMI',
      ctaBadge: 'PERTANDINGAN SEGERA DIMULAI',
      showLogos: true,
      showSponsors: true
    },
    ticker: { visible: false, text: 'SIRKUIT PANJAT TEBING SOLO RAYA 2026 — LIVE STREAMING RESMI FPTI KARANGANYAR', showSponsors: true },
    bumper: { visible: false, title: 'SEGERA DIMULAI', subtitle: 'Sirkuit Panjat Tebing Solo Raya 2026', countdownEndTime: null, showSponsors: true },
    replay: { active: false, mode: 'replay', label: 'INSTANT REPLAY', sublabel: '', speedLabel: 'SLOW-MO', savedPath: '', clipTimestamp: null, durationSec: 0 }
  },
  stinger: {
    nonce: 0,
    style: 'diagonal-wipe',
    label: 'SOLO RAYA 2026',
    sublabel: 'LIVE BROADCAST',
    accent: 'cobalt',
    speed: 'normal',
    autoOnLayout: true,
    mode: 'wipe'
  },
  obsSettings: {
    host: 'ws://127.0.0.1:4455',
    liveScene: 'Live',
    split2Scene: 'Boulder 2-Split',
    split4Scene: 'Boulder 4-Split',
    replayScene: 'Instant Replay',
    replayInputName: 'Replay Media',
    autoClipOnTop: false,
    autoClipOnSpeedFinish: false
  }
}

function BroadcastControlPage() {
  const [socketConnected, setSocketConnected] = useState(false)
  const [stageState, setStageState] = useState(DEFAULT_STAGE_STATE)
  const [speedCompetitions, setSpeedCompetitions] = useState([])
  const [boulderCompetitions, setBoulderCompetitions] = useState([])
  const [boulderClimbers, setBoulderClimbers] = useState([])
  const [sponsors, setSponsors] = useState([])

  // UI & Inspector state
  const [activeTab, setActiveTab] = useState('controls') // 'controls' | 'intro-sponsor' | 'branding' | 'sponsors' | 'obs'
  const [chromaPreview, setChromaPreview] = useState(false)
  const [monitorBg, setMonitorBg] = useState('dark') // 'dark' | 'wall' | 'chroma'
  const [copyStatus, setCopyStatus] = useState('idle')
  const [previewNonce, setPreviewNonce] = useState(0)
  const [monitorScale, setMonitorScale] = useState(0.4)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [fullStudioMode, setFullStudioMode] = useState(false)
  const [pgmExpanded, setPgmExpanded] = useState(false)
  const [showGuideModal, setShowGuideModal] = useState(false)

  useEffect(() => {
    if (!fullStudioMode) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFullStudioMode(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullStudioMode])

  // Local text drafts (applied cleanly to state)
  const [tickerDraft, setTickerDraft] = useState('')
  const [bumperTitleDraft, setBumperTitleDraft] = useState('')
  const [bumperSubtitleDraft, setBumperSubtitleDraft] = useState('')
  const [stingerLabelDraft, setStingerLabelDraft] = useState('SOLO RAYA 2026')
  const [stingerSublabelDraft, setStingerSublabelDraft] = useState('LIVE BROADCAST')
  const [stingerStyle, setStingerStyle] = useState('diagonal-wipe')
  const [stingerSpeed, setStingerSpeed] = useState('normal')
  const [stingerAccent, setStingerAccent] = useState('cobalt')
  const [stingerAutoOnLayout, setStingerAutoOnLayout] = useState(true)
  const [brandingDraft, setBrandingDraft] = useState(DEFAULT_STAGE_STATE.branding)
  const [introDraft, setIntroDraft] = useState(DEFAULT_STAGE_STATE.layers.introSlate)
  const [sponsorShowcaseDraft, setSponsorShowcaseDraft] = useState(DEFAULT_STAGE_STATE.layers.sponsorShowcase)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [brandingFeedback, setBrandingFeedback] = useState(null)

  // Sponsor form
  const [sponsorForm, setSponsorForm] = useState({
    id: null,
    name: '',
    tagline: '',
    logo_url: '',
    placement: 'all',
    tier: 'official',
    display_order: 0,
    is_active: true
  })
  const [sponsorFile, setSponsorFile] = useState(null)
  const [savingSponsor, setSavingSponsor] = useState(false)
  const [sponsorFeedback, setSponsorFeedback] = useState(null)

  // OBS WebSocket state
  const [obsUrl, setObsUrl] = useState('ws://127.0.0.1:4455')
  const [obsPassword, setObsPassword] = useState('')
  const [obsConnected, setObsConnected] = useState(false)
  const [obsConnecting, setObsConnecting] = useState(false)
  const [obsError, setObsError] = useState('')
  const [obsScenes, setObsScenes] = useState([])
  const [currentObsScene, setCurrentObsScene] = useState('')
  const [replayBufferActive, setReplayBufferActive] = useState(false)
  const [replayDurationSec, setReplayDurationSec] = useState(12)
  const [savedClips, setSavedClips] = useState([])
  const [highlights, setHighlights] = useState([])
  const [highlightFilter, setHighlightFilter] = useState('all')
  const [manualClipTag, setManualClipTag] = useState('')
  const [recapRunning, setRecapRunning] = useState(false)
  const [obsFeedback, setObsFeedback] = useState('')

  const socketRef = useRef(null)
  const obsClientRef = useRef(null)
  const monitorContainerRef = useRef(null)
  const replayReturnTimerRef = useRef(null)
  const recapStepTimerRef = useRef(null)
  const recapCancelRef = useRef(false)
  const autoClipTimersRef = useRef([])
  const pendingClipMetaRef = useRef([])
  const stageStateRef = useRef(stageState)
  const boulderClimbersRef = useRef(boulderClimbers)
  const replayDurationRef = useRef(replayDurationSec)

  useEffect(() => {
    stageStateRef.current = stageState
  }, [stageState])

  useEffect(() => {
    boulderClimbersRef.current = boulderClimbers
  }, [boulderClimbers])

  useEffect(() => {
    replayDurationRef.current = replayDurationSec
  }, [replayDurationSec])

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const masterStageUrl = `${origin}/overlay/stage${chromaPreview ? '?chroma=true' : ''}`
  const previewStageUrl =
    monitorBg === 'chroma'
      ? `${origin}/overlay/stage?chroma=true&v=${previewNonce}`
      : `${origin}/overlay/stage?v=${previewNonce}`

  useEffect(() => {
    setPreviewLoading(true)
  }, [previewStageUrl])

  // Responsive 1920x1080 preview scaling
  useEffect(() => {
    const el = monitorContainerRef.current
    if (!el) return
    const updateScale = () => {
      const width = el.clientWidth
      if (width > 0) setMonitorScale(width / 1920)
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(el)
    return () => observer.disconnect()
  }, [pgmExpanded, fullStudioMode])

  const fetchSponsors = useCallback(async () => {
    try {
      const res = await fetch('/api/broadcast/sponsors')
      if (res.ok) {
        const data = await res.json()
        setSponsors(Array.isArray(data) ? data : [])
      }
    } catch (err) {
      console.error('[BROADCAST] Error fetching sponsors:', err)
    }
  }, [])

  const fetchHighlights = useCallback(async () => {
    try {
      const res = await fetch('/api/broadcast/highlights')
      if (res.ok) {
        const data = await res.json()
        setHighlights(Array.isArray(data) ? data : [])
      }
    } catch (err) {
      console.error('[BROADCAST] Error fetching highlights:', err)
    }
  }, [])

  // Initial load: competitions, sponsors, socket
  useEffect(() => {
    const loadMasterLists = async () => {
      try {
        const [bRes, sRes, stRes] = await Promise.all([
          fetch('/api/competitions'),
          fetch('/api/speed-competitions'),
          fetch('/api/broadcast/state')
        ])
        const bData = bRes.ok ? await bRes.json() : []
        const sData = sRes.ok ? await sRes.json() : []
        const stData = stRes.ok ? await stRes.json() : null

        setBoulderCompetitions(Array.isArray(bData) ? bData : [])
        setSpeedCompetitions(Array.isArray(sData) ? sData : [])

        if (stData) {
          setStageState(stData)
          setTickerDraft(stData.layers?.ticker?.text || '')
          setBumperTitleDraft(stData.layers?.bumper?.title || '')
          setBumperSubtitleDraft(stData.layers?.bumper?.subtitle || '')
          setStingerLabelDraft(stData.stinger?.label || 'SOLO RAYA 2026')
          setStingerSublabelDraft(stData.stinger?.sublabel ?? 'LIVE BROADCAST')
          setStingerStyle(stData.stinger?.style || 'diagonal-wipe')
          setStingerSpeed(stData.stinger?.speed || 'normal')
          setStingerAccent(stData.stinger?.accent || 'cobalt')
          setStingerAutoOnLayout(stData.stinger?.autoOnLayout !== false)
          if (stData.branding) {
            setBrandingDraft({ ...DEFAULT_STAGE_STATE.branding, ...stData.branding })
          }
          if (stData.layers?.introSlate) {
            setIntroDraft({ ...DEFAULT_STAGE_STATE.layers.introSlate, ...stData.layers.introSlate })
          }
          if (stData.layers?.sponsorShowcase) {
            setSponsorShowcaseDraft({ ...DEFAULT_STAGE_STATE.layers.sponsorShowcase, ...stData.layers.sponsorShowcase })
          }
          if (stData.obsSettings?.host) setObsUrl(stData.obsSettings.host)
        }
      } catch (err) {
        console.error('[BROADCAST] Initial fetch error:', err)
      }
    }
    loadMasterLists()
    fetchSponsors()
    fetchHighlights()

    const socket = io()
    socketRef.current = socket
    socket.on('connect', () => setSocketConnected(true))
    socket.on('disconnect', () => setSocketConnected(false))

    socket.on('broadcast-state', (next) => {
      if (!next) return
      setStageState(next)
    })

    socket.on('broadcast-sponsors-updated', () => {
      fetchSponsors()
    })

    socket.on('broadcast-highlights-updated', () => {
      fetchHighlights()
    })

    socket.on('broadcast:flash-event', (event) => {
      if (!event || !obsClientRef.current) return
      const st = stageStateRef.current
      const autoTop = event.discipline === 'boulder' && event.type === 'TOP' && st.obsSettings?.autoClipOnTop
      const autoSpeed = event.discipline === 'speed' && (event.type === 'FINISH' || event.type === 'PB') && st.obsSettings?.autoClipOnSpeedFinish
      if (!autoTop && !autoSpeed) return

      const matchedClimber = event.climberId
        ? boulderClimbersRef.current.find((c) => Number(c.id) === Number(event.climberId))
        : null
      const meta = {
        competitionId: event.competitionId || st.competitionId || null,
        category: event.discipline || st.activeCategory || 'boulder',
        momentType: event.type || 'HIGHLIGHT',
        athleteName: event.athleteName || matchedClimber?.name || 'ATLET',
        routeOrLane: event.routeNumber ? `B${event.routeNumber}` : event.lane ? `LANE ${event.lane}` : '',
        metricValue: event.value || (event.attempts ? `${event.attempts} ATT` : ''),
        isStarred: event.type === 'TOP' || event.type === 'PB'
      }

      const timer = setTimeout(async () => {
        if (!obsClientRef.current) return
        try {
          pendingClipMetaRef.current.push(meta)
          await obsClientRef.current.call('SaveReplayBuffer')
          setObsFeedback(`Auto-Clip ${meta.momentType} (${meta.athleteName}) dikirim ke OBS...`)
        } catch (err) {
          pendingClipMetaRef.current.pop()
          setObsError(`Auto-Clip gagal: ${err.message}`)
        }
      }, 1800)
      autoClipTimersRef.current.push(timer)
    })

    return () => {
      if (replayReturnTimerRef.current) clearTimeout(replayReturnTimerRef.current)
      if (recapStepTimerRef.current) clearTimeout(recapStepTimerRef.current)
      autoClipTimersRef.current.forEach((t) => clearTimeout(t))
      autoClipTimersRef.current = []
      socket.disconnect()
      obsClientRef.current?.disconnect()
    }
  }, [fetchSponsors, fetchHighlights])

  // Fetch boulder climbers when selected competition is boulder
  useEffect(() => {
    if (stageState.activeCategory !== 'boulder' || !stageState.competitionId) {
      setBoulderClimbers([])
      return
    }
    fetch(`/api/competitions/${stageState.competitionId}/climbers`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setBoulderClimbers(Array.isArray(data) ? data : []))
      .catch(() => setBoulderClimbers([]))
  }, [stageState.activeCategory, stageState.competitionId])

  const emitUpdate = useCallback((patch) => {
    socketRef.current?.emit('broadcast:update', patch)
  }, [])

  const toggleLayer = useCallback((layerName, explicitVisible = undefined) => {
    socketRef.current?.emit('broadcast:toggle-layer', {
      layer: layerName,
      visible: explicitVisible
    })
  }, [])

  const triggerStinger = useCallback((override = {}) => {
    socketRef.current?.emit('broadcast:trigger-stinger', {
      style: override.style || stingerStyle || 'diagonal-wipe',
      label: override.label || stingerLabelDraft || 'SOLO RAYA 2026',
      sublabel: override.sublabel ?? stingerSublabelDraft,
      accent: override.accent || stingerAccent || 'cobalt',
      speed: override.speed || stingerSpeed || 'normal',
      mode: 'wipe',
      ephemeral: Boolean(override.ephemeral),
      variant: override.variant || ''
    })
  }, [stingerStyle, stingerLabelDraft, stingerSublabelDraft, stingerAccent, stingerSpeed])

  const handleSaveIntro = (showNow = false) => {
    emitUpdate({
      layers: {
        introSlate: {
          ...introDraft,
          ...(showNow ? { visible: true } : {})
        }
      }
    })
  }

  const handleSaveSponsorShowcase = (showNow = false) => {
    emitUpdate({
      layers: {
        sponsorShowcase: {
          ...sponsorShowcaseDraft,
          ...(showNow ? { visible: true } : {})
        }
      }
    })
  }

  const handleTimerPreset = (payload) => {
    socketRef.current?.emit('broadcast:timer-preset', payload)
  }

  const handleNextRotationRoute = () => {
    const nextRoute = ((stageState.boulderFocusRoute || 1) % totalBoulders) + 1
    emitUpdate({
      boulderFocusRoute: nextRoute,
      boulderRotation: { roundPhase: 'climbing' }
    })
  }

  const handleSaveBranding = (e) => {
    e?.preventDefault()
    emitUpdate({ branding: brandingDraft })
    setBrandingFeedback({ type: 'success', text: 'Branding kejuaraan disimpan & disiarkan ke semua overlay.' })
    setTimeout(() => setBrandingFeedback(null), 3000)
  }

  const handleUploadHeaderLogo = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingLogo(true)
    setBrandingFeedback(null)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/upload-image', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || 'Gagal mengunggah logo')
      }
      const nextLogos = [...(brandingDraft.headerLogos || []), data.url].slice(0, 4)
      const nextBranding = { ...brandingDraft, headerLogos: nextLogos }
      setBrandingDraft(nextBranding)
      emitUpdate({ branding: nextBranding })
      setBrandingFeedback({ type: 'success', text: 'Logo header ditambahkan (maks. 4 logo).' })
    } catch (err) {
      setBrandingFeedback({ type: 'error', text: err.message })
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleRemoveHeaderLogo = (idx) => {
    const nextLogos = (brandingDraft.headerLogos || []).filter((_, i) => i !== idx)
    const nextBranding = { ...brandingDraft, headerLogos: nextLogos }
    setBrandingDraft(nextBranding)
    emitUpdate({ branding: nextBranding })
  }

  const selectedBoulderComp = useMemo(() => {
    return boulderCompetitions.find((c) => Number(c.id) === Number(stageState.competitionId)) || null
  }, [boulderCompetitions, stageState.competitionId])

  const totalBoulders = Math.max(1, parseInt(selectedBoulderComp?.total_boulders, 10) || 4)

  // Handle layout switching (+ optional atomic Stinger + OBS scene sync)
  const handleSelectLayout = async (mode) => {
    const splitActive = mode === 'split-2' || mode === 'split-3' || mode === 'split-4' || mode === 'pip-leaderboard'
    const willTriggerStinger = Boolean(stingerAutoOnLayout && stageState.layoutMode !== mode)

    // Optimistic UI update so layout button highlight stays steady without flickering
    setStageState((prev) => ({
      ...prev,
      layoutMode: mode,
      layers: {
        ...prev.layers,
        splitHud: {
          ...(prev.layers?.splitHud || {}),
          visible: splitActive
        }
      }
    }))

    emitUpdate({
      layoutMode: mode,
      layers: {
        splitHud: { visible: splitActive }
      },
      ...(willTriggerStinger
        ? {
            _triggerStinger: {
              style: stingerStyle || 'diagonal-wipe',
              label: stingerLabelDraft || 'SOLO RAYA 2026',
              sublabel: stingerSublabelDraft,
              accent: stingerAccent || 'cobalt',
              speed: stingerSpeed || 'normal',
              mode: 'wipe'
            }
          }
        : {})
    })

    if (obsConnected && obsClientRef.current) {
      const targetScene =
        mode === 'split-2'
          ? stageState.obsSettings?.split2Scene
          : mode === 'split-4' || mode === 'split-3'
          ? stageState.obsSettings?.split4Scene
          : stageState.obsSettings?.liveScene
      if (targetScene && obsScenes.some((s) => s.sceneName === targetScene)) {
        try {
          await obsClientRef.current.call('SetCurrentProgramScene', { sceneName: targetScene })
        } catch (err) {
          setObsError(err.message)
        }
      }
    }
  }

  // Copy Master Stage URL
  const handleCopyStageUrl = async () => {
    const ok = await copyToClipboard(masterStageUrl)
    setCopyStatus(ok ? 'copied' : 'failed')
    setTimeout(() => setCopyStatus('idle'), 2000)
  }

  // Sponsor CRUD
  const handleSaveSponsor = async (e) => {
    e.preventDefault()
    if (!sponsorForm.name.trim()) return
    setSavingSponsor(true)
    setSponsorFeedback(null)

    try {
      const fd = new FormData()
      fd.append('name', sponsorForm.name.trim())
      fd.append('tagline', sponsorForm.tagline || '')
      fd.append('placement', sponsorForm.placement)
      fd.append('tier', sponsorForm.tier)
      fd.append('display_order', String(sponsorForm.display_order || 0))
      fd.append('is_active', sponsorForm.is_active ? 'true' : 'false')
      if (sponsorFile) {
        fd.append('logo', sponsorFile)
      } else if (sponsorForm.logo_url.trim()) {
        fd.append('logo_url', sponsorForm.logo_url.trim())
      }

      const url = sponsorForm.id
        ? `/api/broadcast/sponsors/${sponsorForm.id}`
        : '/api/broadcast/sponsors'
      const method = sponsorForm.id ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        credentials: 'include',
        body: fd
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan sponsor')
      }

      setSponsorForm({
        id: null,
        name: '',
        tagline: '',
        logo_url: '',
        placement: 'all',
        tier: 'official',
        display_order: 0,
        is_active: true
      })
      setSponsorFile(null)
      setSponsorFeedback({ ok: true, text: sponsorForm.id ? 'Sponsor diperbarui' : 'Sponsor ditambahkan' })
      await fetchSponsors()
    } catch (err) {
      setSponsorFeedback({ ok: false, text: err.message })
    } finally {
      setSavingSponsor(false)
    }
  }

  const handleDeleteSponsor = async (id) => {
    try {
      const res = await fetch(`/api/broadcast/sponsors/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      if (res.ok) {
        await fetchSponsors()
      }
    } catch (err) {
      console.error('[BROADCAST] Delete sponsor error:', err)
    }
  }

  // OBS WebSocket Connection
  const handleConnectObs = async (e) => {
    e?.preventDefault()
    setObsConnecting(true)
    setObsError('')
    try {
      const client = new ObsWebSocketClient()
      await client.connect(obsUrl, obsPassword)
      obsClientRef.current = client
      setObsConnected(true)
      emitUpdate({ obsSettings: { host: obsUrl } })

      const [sceneRes, replayRes] = await Promise.all([
        client.call('GetSceneList'),
        client.call('GetReplayBufferStatus').catch(() => ({ outputActive: false }))
      ])
      setObsScenes(sceneRes.scenes || [])
      setCurrentObsScene(sceneRes.currentProgramSceneName || '')
      setReplayBufferActive(Boolean(replayRes.outputActive))

      client.on('CurrentProgramSceneChanged', (data) => {
        if (data?.sceneName) setCurrentObsScene(data.sceneName)
      })
      client.on('ReplayBufferStateChanged', (data) => {
        setReplayBufferActive(Boolean(data?.outputActive))
      })
      client.on('ReplayBufferSaved', async (data) => {
        const savedPath = data?.savedReplayPath || 'Clip saved'
        const clip = {
          path: savedPath,
          time: new Date().toLocaleTimeString('id-ID')
        }
        setSavedClips((prev) => [clip, ...prev.slice(0, 7)])
        setObsFeedback(`Klip tersimpan: ${savedPath}`)

        if (savedPath && savedPath !== 'Clip saved') {
          const queuedMeta = pendingClipMetaRef.current.shift()
          const st = stageStateRef.current
          const fallbackClimber =
            st.activeCategory === 'boulder' && st.boulderFocusClimberId
              ? boulderClimbersRef.current.find((c) => Number(c.id) === Number(st.boulderFocusClimberId))
              : null
          const payload = {
            competition_id: queuedMeta?.competitionId ?? st.competitionId ?? null,
            category: queuedMeta?.category ?? st.activeCategory ?? 'boulder',
            moment_type: queuedMeta?.momentType || 'HIGHLIGHT',
            athlete_name: queuedMeta?.athleteName || fallbackClimber?.name || null,
            route_or_lane: queuedMeta?.routeOrLane || (st.activeCategory === 'boulder' ? `B${st.boulderFocusRoute || 1}` : null),
            metric_value: queuedMeta?.metricValue || null,
            clip_path: savedPath,
            duration_sec: replayDurationRef.current || 12,
            is_starred: queuedMeta?.isStarred ?? false
          }
          try {
            const res = await fetch('/api/broadcast/highlights', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(payload)
            })
            if (res.ok) await fetchHighlights()
          } catch (saveErr) {
            console.error('[BROADCAST] Persist highlight failed:', saveErr)
          }
        }
      })
      client.on('ConnectionClosed', () => {
        setObsConnected(false)
      })
    } catch (err) {
      setObsError(err.message)
      setObsConnected(false)
    } finally {
      setObsConnecting(false)
    }
  }

  const handleDisconnectObs = () => {
    obsClientRef.current?.disconnect()
    obsClientRef.current = null
    setObsConnected(false)
  }

  const handleSaveReplayClip = async () => {
    if (!obsConnected || !obsClientRef.current) {
      setObsError('Hubungkan ke OBS WebSocket terlebih dahulu untuk menyimpan klip.')
      return
    }
    try {
      setObsError('')
      const st = stageStateRef.current
      const lockedClimber =
        st.activeCategory === 'boulder' && st.boulderFocusClimberId
          ? boulderClimbersRef.current.find((c) => Number(c.id) === Number(st.boulderFocusClimberId))
          : null
      pendingClipMetaRef.current.push({
        competitionId: st.competitionId || null,
        category: st.activeCategory || 'boulder',
        momentType: manualClipTag.trim() ? manualClipTag.trim().toUpperCase() : 'HIGHLIGHT',
        athleteName: lockedClimber?.name || (manualClipTag.trim() || null),
        routeOrLane: st.activeCategory === 'boulder' ? `B${st.boulderFocusRoute || 1}` : 'SPEED',
        isStarred: true
      })
      setManualClipTag('')
      await obsClientRef.current.call('SaveReplayBuffer')
      setObsFeedback('Perintah SaveReplayBuffer dikirim ke OBS...')
    } catch (err) {
      pendingClipMetaRef.current.pop()
      setObsError(err.message)
    }
  }

  const handleToggleStarHighlight = async (clip) => {
    try {
      await fetch(`/api/broadcast/highlights/${clip.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_starred: !clip.is_starred })
      })
      await fetchHighlights()
    } catch (err) {
      setObsError(err.message)
    }
  }

  const handleDeleteHighlight = async (clipId) => {
    try {
      await fetch(`/api/broadcast/highlights/${clipId}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      await fetchHighlights()
    } catch (err) {
      setObsError(err.message)
    }
  }

  const bindAndPlayClipOnObs = async (clipPath, replayPayload, triggerTransition = true) => {
    if (triggerTransition) {
      const isHighlightMode = replayPayload.mode === 'highlight'
      triggerStinger({
        ephemeral: true,
        style: 'replay-wipe',
        variant: 'replay-enter',
        label: replayPayload.label || (isHighlightMode ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY'),
        sublabel: replayPayload.sublabel || (isHighlightMode ? 'MOMEN PILIHAN' : 'SLOW MOTION • 0.5×'),
        accent: isHighlightMode ? 'gold' : 'crimson',
        speed: 'normal'
      })
    }

    setTimeout(async () => {
      socketRef.current?.emit('broadcast:trigger-replay', {
        active: true,
        speedLabel: 'SLOW-MO',
        savedPath: clipPath || '',
        ...replayPayload
      })

      if (obsConnected && obsClientRef.current) {
        const rInput = stageStateRef.current.obsSettings?.replayInputName
        if (clipPath && rInput) {
          try {
            await obsClientRef.current.call('SetInputSettings', {
              inputName: rInput,
              inputSettings: { local_file: clipPath },
              overlay: true
            })
            setObsFeedback(`Memutar klip OBS "${rInput}": ${clipPath}`)
          } catch (err) {
            setObsError(`Media source "${rInput}" gagal diperbarui: ${err.message}`)
          }
        }
        const rScene = stageStateRef.current.obsSettings?.replayScene
        if (rScene && obsScenes.some((s) => s.sceneName === rScene)) {
          try {
            await obsClientRef.current.call('SetCurrentProgramScene', { sceneName: rScene })
          } catch (err) {
            setObsError(err.message)
          }
        }
      }
    }, triggerTransition ? 340 : 0)
  }

  const handlePlayHighlightClip = async (clip) => {
    recapCancelRef.current = true
    setRecapRunning(false)
    if (recapStepTimerRef.current) clearTimeout(recapStepTimerRef.current)
    if (replayReturnTimerRef.current) clearTimeout(replayReturnTimerRef.current)

    const durationSec = Math.max(4, parseInt(clip?.duration_sec, 10) || replayDurationSec || 12)
    await bindAndPlayClipOnObs(
      clip.clip_path,
      {
        mode: clip.moment_type === 'TOP' || clip.moment_type === 'PB' ? 'highlight' : 'replay',
        label: clip.moment_type === 'TOP' || clip.moment_type === 'PB' ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY',
        sublabel: [clip.route_or_lane, clip.athlete_name].filter(Boolean).join(' • ') || 'REPLAY CLIP',
        metricLabel: clip.metric_value ? `${clip.moment_type} • ${clip.metric_value}` : clip.moment_type,
        durationSec,
        recapCurrent: 0,
        recapTotal: 0
      },
      true
    )

    replayReturnTimerRef.current = setTimeout(() => {
      handleStopInstantReplay()
    }, durationSec * 1000)
  }

  const handleStartRecapReel = async () => {
    const starred = highlights.filter((h) => h.is_starred)
    const reel = (starred.length > 0 ? starred : highlights).slice(0, 10)
    if (reel.length === 0) {
      setObsError('Belum ada klip highlight tersimpan untuk diputar sebagai rekap.')
      return
    }
    if (replayReturnTimerRef.current) clearTimeout(replayReturnTimerRef.current)
    if (recapStepTimerRef.current) clearTimeout(recapStepTimerRef.current)

    recapCancelRef.current = false
    setRecapRunning(true)

    const playStep = async (index) => {
      if (recapCancelRef.current || index >= reel.length) {
        setRecapRunning(false)
        if (!recapCancelRef.current) {
          handleStopInstantReplay()
        }
        return
      }
      const clip = reel[index]
      const durSec = Math.max(4, parseInt(clip.duration_sec, 10) || replayDurationSec || 10)
      const durMs = durSec * 1000
      await bindAndPlayClipOnObs(
        clip.clip_path,
        {
          mode: 'highlight',
          label: 'REKAP HIGHLIGHT',
          sublabel: [clip.route_or_lane, clip.athlete_name].filter(Boolean).join(' • ') || `KLIP #${index + 1}`,
          metricLabel: clip.metric_value ? `${clip.moment_type} • ${clip.metric_value}` : clip.moment_type,
          durationSec: durSec,
          recapCurrent: index + 1,
          recapTotal: reel.length
        },
        index === 0
      )

      recapStepTimerRef.current = setTimeout(() => {
        playStep(index + 1)
      }, durMs)
    }

    await playStep(0)
  }

  const handleStartReplayBuffer = async () => {
    if (!obsConnected || !obsClientRef.current) return
    try {
      setObsError('')
      await obsClientRef.current.call('StartReplayBuffer')
      setReplayBufferActive(true)
      setObsFeedback('Replay Buffer OBS aktif.')
    } catch (err) {
      setObsError(err.message)
    }
  }

  // One-Click Instant Replay Choreography (Stinger -> Replay Scene + Badge -> Auto return to Live)
  const handleOneClickInstantReplay = async () => {
    recapCancelRef.current = true
    setRecapRunning(false)
    if (recapStepTimerRef.current) clearTimeout(recapStepTimerRef.current)
    if (replayReturnTimerRef.current) clearTimeout(replayReturnTimerRef.current)

    const latestClip =
      (savedClips[0]?.path && savedClips[0].path !== 'Clip saved' ? savedClips[0].path : '') ||
      highlights[0]?.clip_path ||
      ''
    const durationSec = Math.max(4, parseInt(replayDurationSec, 10) || 12)

    await bindAndPlayClipOnObs(
      latestClip,
      {
        mode: stageState.layers?.replay?.mode || 'replay',
        label: stageState.layers?.replay?.mode === 'highlight' ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY',
        sublabel:
          stageState.activeCategory === 'speed'
            ? 'SPEED CLIMBING HIGHLIGHT'
            : `BOULDER ${stageState.boulderFocusRoute || 1}`,
        durationSec,
        recapCurrent: 0,
        recapTotal: 0
      },
      true
    )

    replayReturnTimerRef.current = setTimeout(() => {
      handleStopInstantReplay()
    }, durationSec * 1000)
  }

  const handleStopInstantReplay = async () => {
    recapCancelRef.current = true
    setRecapRunning(false)
    if (recapStepTimerRef.current) {
      clearTimeout(recapStepTimerRef.current)
      recapStepTimerRef.current = null
    }
    if (replayReturnTimerRef.current) {
      clearTimeout(replayReturnTimerRef.current)
      replayReturnTimerRef.current = null
    }

    triggerStinger({
      ephemeral: true,
      style: 'replay-wipe',
      variant: 'live-return',
      label: 'BACK TO LIVE',
      sublabel: stageStateRef.current.branding?.channelName || 'LIVE CAMERA FEED',
      accent: 'cobalt',
      speed: 'fast'
    })

    setTimeout(async () => {
      socketRef.current?.emit('broadcast:trigger-replay', {
        active: false,
        durationSec: 0,
        recapCurrent: 0,
        recapTotal: 0,
        metricLabel: ''
      })
      if (obsConnected && obsClientRef.current) {
        const lScene = stageStateRef.current.obsSettings?.liveScene
        if (lScene && obsScenes.some((s) => s.sceneName === lScene)) {
          try {
            await obsClientRef.current.call('SetCurrentProgramScene', { sceneName: lScene })
          } catch (err) {
            setObsError(err.message)
          }
        }
      }
    }, 230)
  }

  const handleToggleReplayQuick = () => {
    const currentlyActive = Boolean(stageState.layers?.replay?.active)
    if (currentlyActive) {
      handleStopInstantReplay()
      return
    }
    const mode = stageState.layers?.replay?.mode || 'replay'
    const isHighlightMode = mode === 'highlight'
    const label = isHighlightMode ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY'
    const sublabel =
      stageState.activeCategory === 'speed'
        ? 'SPEED CLIMBING REPLAY'
        : `BOULDER ${stageState.boulderFocusRoute || 1}`

    triggerStinger({
      ephemeral: true,
      style: 'replay-wipe',
      variant: 'replay-enter',
      label,
      sublabel,
      accent: isHighlightMode ? 'gold' : 'crimson',
      speed: 'normal'
    })

    setTimeout(() => {
      socketRef.current?.emit('broadcast:trigger-replay', {
        active: true,
        mode,
        label,
        sublabel,
        speedLabel: 'SLOW-MO',
        durationSec: 0,
        recapCurrent: 0,
        recapTotal: 0
      })
    }, 340)
  }

  const startBumperCountdown = (minutes) => {
    const endTime = Date.now() + minutes * 60 * 1000
    emitUpdate({
      layers: {
        bumper: {
          visible: true,
          title: bumperTitleDraft || 'SEGERA DIMULAI',
          subtitle: bumperSubtitleDraft || 'FPTI Karanganyar Climbing Championship',
          countdownEndTime: endTime
        }
      }
    })
  }

  const activeEventsList =
    stageState.activeCategory === 'speed' ? speedCompetitions : boulderCompetitions

  const layerTallyItems = [
    { key: 'introSlate', label: 'Intro Video', desc: 'Pembuka kejuaraan animasi', icon: Clapperboard },
    { key: 'startList', label: 'Start List', desc: 'Urutan atlet & rotasi', icon: ListChecks },
    { key: 'headerBar', label: 'Header Logo', desc: 'Logo event atas kanan', icon: ImageIcon },
    { key: 'lowerThird', label: 'Lower Third', desc: 'Nama atlet & skor live', icon: Tv },
    { key: 'timer', label: 'Live Timer', desc: 'Countdown Boulder', icon: Clock },
    { key: 'leaderboard', label: 'Leaderboard', desc: 'Klasemen penuh', icon: Award },
    { key: 'podium', label: 'Podium Juara', desc: 'Seremoni 1-2-3 resmi', icon: Medal },
    { key: 'athleteIntro', label: 'Athlete Intro', desc: 'Kartu profil atlet', icon: UserCheck },
    { key: 'splitHud', label: 'Split HUD', desc: 'Bingkai multi-kamera', icon: LayoutGrid },
    { key: 'sponsorShowcase', label: 'Sponsor Board', desc: 'Layar/strip sponsor custom', icon: Sparkles },
    { key: 'sponsorBug', label: 'Sponsor Bug', desc: 'Logo rotasi pojok', icon: Pin },
    { key: 'ticker', label: 'Ticker Bar', desc: 'Teks berjalan bawah', icon: Megaphone },
    { key: 'bumper', label: 'Break Bumper', desc: 'Layar jeda & countdown', icon: Monitor }
  ]

  const handleClearOverlays = () => {
    emitUpdate({
      layers: {
        introSlate: { visible: false },
        startList: { visible: false },
        leaderboard: { visible: false },
        podium: { visible: false },
        sponsorShowcase: { visible: false },
        bumper: { visible: false, countdownEndTime: null },
        replay: { active: false }
      }
    })
  }

  const activeBlockingLabel = stageState.layers?.bumper?.visible
    ? 'Break Bumper'
    : stageState.layers?.introSlate?.visible
    ? 'Intro Video'
    : stageState.layers?.leaderboard?.visible
    ? 'Leaderboard'
    : stageState.layers?.sponsorShowcase?.visible
    ? 'Sponsor Board'
    : stageState.layers?.startList?.visible
    ? 'Start List'
    : stageState.layers?.podium?.visible
    ? 'Podium Juara'
    : null

  const pgmMonitorCard = (
    <div className="rounded-2xl bg-[#041029] border border-slate-800/90 p-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-md bg-[#E11D23] text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
            PGM
          </span>
          <span className="text-xs font-semibold text-slate-200">
            Live Output 1920×1080{pgmExpanded ? ' (Theater)' : ''}
          </span>
          {activeBlockingLabel && (
            <button
              type="button"
              onClick={handleClearOverlays}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-extrabold cursor-pointer transition-colors"
              title="Tutup layar penuh dan kembali ke tampilan kamera"
            >
              <span>Tayang: {activeBlockingLabel}</span>
              <span className="px-1 rounded bg-slate-950 text-amber-300">Tutup</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-[#0B1C3E] p-1 border border-white/10 text-[11px]">
            {[
              { id: 'dark', label: 'Studio' },
              { id: 'wall', label: 'Sim Wall' },
              { id: 'chroma', label: 'Green' }
            ].map((bgOpt) => (
              <button
                key={bgOpt.id}
                type="button"
                onClick={() => setMonitorBg(bgOpt.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  monitorBg === bgOpt.id
                    ? 'bg-[#167BFF] text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {bgOpt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPreviewNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1C3E] hover:bg-[#132954] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer transition-colors"
          >
            <RotateCcw size={12} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            onClick={() => setPgmExpanded((v) => !v)}
            title={pgmExpanded ? 'Kembalikan ukuran normal' : 'Perbesar PGM Monitor (Mode Theater)'}
            className={`hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
              pgmExpanded
                ? 'bg-[#167BFF] border-[#167BFF] text-white hover:bg-blue-600'
                : 'bg-[#0B1C3E] hover:bg-[#132954] border-white/15 text-slate-200'
            }`}
          >
            {pgmExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            {pgmExpanded && <span>Normal</span>}
          </button>
        </div>
      </div>

      <div
        ref={monitorContainerRef}
        className={`relative w-full aspect-video rounded-xl overflow-hidden border border-white/10 transition-colors duration-200 ${
          monitorBg === 'studio' ? 'broadcast-preview' : 'bg-[#0A1833]'
        }`}
        style={
          monitorBg === 'wall'
            ? {
                backgroundImage: `linear-gradient(rgba(15,23,42,0.28), rgba(15,23,42,0.38)), url('/simwall.jpg?v=${previewNonce}')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }
            : undefined
        }
      >
        <iframe
          title="Live Broadcast Stage Preview"
          src={previewStageUrl}
          onLoad={() => setPreviewLoading(false)}
          className={`transition-opacity duration-300 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
          style={{
            width: '1920px',
            height: '1080px',
            transform: `scale(${monitorScale})`,
            transformOrigin: 'top left',
            border: 'none',
            pointerEvents: 'none'
          }}
        />
        {previewLoading && (
          <div
            className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#06132B]/90 backdrop-blur-xs p-6"
            aria-live="polite"
          >
            <div className="w-full max-w-md space-y-4">
              <div className="flex items-center justify-center gap-3">
                <span className="size-7 rounded-full border-2 border-sky-400/25 border-t-sky-400 animate-spin" />
                <div className="text-left">
                  <div className="text-xs font-extrabold uppercase tracking-widest text-white">
                    Memuat Live Preview 1920×1080
                  </div>
                  <div className="text-[11px] text-sky-300/80">
                    Menyinkronkan overlay & data leaderboard...
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                <div className="col-span-2 h-24 rounded-xl skeleton-shimmer-dark border border-white/10" />
                <div className="h-24 rounded-xl skeleton-shimmer-dark border border-white/10" />
              </div>
              <div className="h-8 rounded-xl skeleton-shimmer-dark border border-white/10" />
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div
      className={
        fullStudioMode
          ? 'fixed inset-0 z-50 bg-[#F3F6FC] overflow-y-auto p-3 sm:p-4 space-y-3'
          : 'space-y-3.5'
      }
    >
      {/* Top Broadcast Console Header */}
      <div className="rounded-2xl bg-[#041029] text-white p-3.5 border border-slate-800/90 shadow-lg">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center flex-shrink-0 shadow-inner">
              <Radio className="text-red-500" size={18} />
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight uppercase whitespace-nowrap" style={{ fontFamily: "'Montserrat', sans-serif" }}>
                Broadcast Control Desk
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
                  socketConnected
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/15 text-red-300 border border-red-500/30'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
                {socketConnected ? 'Synced' : 'Offline'}
              </span>
              {obsConnected && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 whitespace-nowrap">
                  <Wifi size={10} />
                  {`OBS: ${currentObsScene || 'Connected'}`}
                </span>
              )}
            </div>
          </div>

          {/* Master Stage Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1C3E] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer hover:border-white/30 transition-colors whitespace-nowrap">
              <input
                type="checkbox"
                checked={chromaPreview}
                onChange={(e) => setChromaPreview(e.target.checked)}
                className="rounded border-slate-600 text-emerald-500 focus:ring-0"
              />
              <span>Chroma</span>
            </label>

            <button
              type="button"
              onClick={handleCopyStageUrl}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                copyStatus === 'copied'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0B1C3E] hover:bg-[#132954] text-slate-100 border border-white/15'
              }`}
            >
              {copyStatus === 'copied' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copyStatus === 'copied' ? 'URL Disalin' : 'Copy Stage URL'}</span>
            </button>

            <a
              href={masterStageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0B1C3E] hover:bg-[#132954] text-slate-100 border border-white/15 transition-colors whitespace-nowrap"
            >
              <ExternalLink size={13} />
              <span>Buka Stage</span>
            </a>

            <button
              type="button"
              onClick={() => triggerStinger()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-[#EF2B35] to-[#DC1E28] hover:brightness-110 text-white shadow-lg shadow-red-600/25 transition-all cursor-pointer whitespace-nowrap"
            >
              <Zap size={13} />
              <span>Stinger</span>
            </button>

            <button
              type="button"
              onClick={() => setFullStudioMode((v) => !v)}
              title={fullStudioMode ? 'Keluar Mode Full Studio (Esc)' : 'Buka Mode Full Studio (Layar Penuh)'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                fullStudioMode
                  ? 'bg-[#167BFF] border-[#167BFF] text-white'
                  : 'bg-[#0B1C3E] hover:bg-[#132954] text-slate-100 border-white/15'
              }`}
            >
              {fullStudioMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span className="hidden sm:inline">{fullStudioMode ? 'Keluar Full' : 'Full Studio'}</span>
            </button>
          </div>
        </div>

        {/* Event Source Selector Strip */}
        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#0B1C3E] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => emitUpdate({ activeCategory: 'speed', competitionId: speedCompetitions[0]?.id || null })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                stageState.activeCategory === 'speed'
                  ? 'bg-[#14C4A5] text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Kecepatan
            </button>
            <button
              type="button"
              onClick={() => emitUpdate({ activeCategory: 'boulder', competitionId: boulderCompetitions[0]?.id || null })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                stageState.activeCategory === 'boulder'
                  ? 'bg-[#14C4A5] text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Boulder
            </button>
          </div>

          <select
            aria-label="Pilih Event Siaran"
            value={stageState.competitionId || ''}
            onChange={(e) => emitUpdate({ competitionId: e.target.value ? parseInt(e.target.value, 10) : null })}
            className="min-w-[200px] flex-1 max-w-md px-3.5 py-2 rounded-xl bg-[#0B1C3E] border border-white/15 text-xs sm:text-sm text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#14C4A5]/50"
          >
            <option value="">Otomatis (Event Aktif)</option>
            {activeEventsList.map((comp) => (
              <option key={comp.id} value={comp.id}>
                {comp.name} (ID #{comp.id} — {comp.status})
              </option>
            ))}
          </select>

          {stageState.activeCategory === 'speed' ? (
            <div className="inline-flex rounded-xl bg-[#0B1C3E] p-1 border border-white/10">
              {['qualification', 'finals'].map((roundKey) => (
                <button
                  key={roundKey}
                  type="button"
                  onClick={() => emitUpdate({ speedRound: roundKey })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer transition-all ${
                    stageState.speedRound === roundKey
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {roundKey}
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex rounded-xl bg-[#0B1C3E] p-1 border border-white/10" title="Format rotasi lomba Boulder">
              {[
                { id: 'rotation-single', label: 'Bergantian (Final)' },
                { id: 'concurrent', label: 'Serentak (Multi-Wall)' }
              ].map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => emitUpdate({ boulderFormat: fmt.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    (stageState.boulderFormat || 'rotation-single') === fmt.id
                      ? 'bg-[#14C4A5] text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          )}

          <span className="ml-auto px-3 py-1.5 rounded-xl bg-[#0B1C3E] border border-white/10 text-xs font-mono text-slate-400 hidden md:inline-flex items-center gap-1.5">
            <span>OBS</span>
            <span className="text-[#38BDF8] font-bold">1920×1080</span>
          </span>
        </div>
      </div>

      {/* Main 12-Column Broadcast Desk Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
        {pgmExpanded && <div className="xl:col-span-12">{pgmMonitorCard}</div>}

        {/* LEFT/CENTER: 16:9 Live Preview + Layout Switcher + Layer Tally Bus */}
        <div className="xl:col-span-7 space-y-3.5">
          {!pgmExpanded && pgmMonitorCard}

          {/* Layout & Split Screen Switcher */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <Columns2 size={17} className="text-indigo-600" />
                  Mode Layout & Split Screen
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih tata letak HUD kamera (otomatis sinkron ke scene OBS jika terhubung).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'frame-leaderboard', label: 'Frame + Standings', sub: 'Layout utama Solo Raya', span: 'sm:col-span-2' },
                { id: 'single', label: 'Single Focus', sub: 'Full kamera + lower', },
                { id: 'observation', label: 'Observation', sub: 'Route reading & B1–B4' },
                { id: 'split-2', label: '2-Split Screen', sub: '2 jalur / dual lane' },
                { id: 'split-3', label: '3-Split (1+2)', sub: '1 utama + 2 panel' },
                { id: 'split-4', label: '4-Split Screen', sub: 'Quad grid + matrix' },
                { id: 'pip-leaderboard', label: 'PiP + Standings', sub: 'Kamera + klasemen' }
              ].map((preset) => {
                const active = stageState.layoutMode === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectLayout(preset.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      preset.span || ''
                    } ${
                      active
                        ? 'bg-gradient-to-r from-[#0A3D91] to-[#1455C0] text-white border-[#0A3D91] shadow-md shadow-blue-900/20'
                        : 'bg-[#F8FAFD] hover:bg-slate-100 text-slate-800 border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5">
                        <LayoutThumbIcon id={preset.id} active={active} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-extrabold uppercase leading-tight">{preset.label}</span>
                          {active && <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9] flex-shrink-0" />}
                        </div>
                        <div className={`text-[10px] mt-0.5 truncate ${active ? 'text-blue-100/90' : 'text-slate-500'}`}>
                          {preset.sub}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Route mapping for split screen */}
            {stageState.activeCategory === 'boulder' &&
              (stageState.layoutMode === 'split-2' || stageState.layoutMode === 'split-3' || stageState.layoutMode === 'split-4') && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Pemetaan Rute ke Slot Kamera Split-Screen:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[0, 1, ...(stageState.layoutMode === 'split-3' ? [2] : stageState.layoutMode === 'split-4' ? [2, 3] : [])].map((slotIdx) => (
                      <label key={slotIdx} className="text-xs">
                        <span className="block text-slate-500 mb-1 font-medium">Slot Kamera {slotIdx + 1}</span>
                        <select
                          value={(stageState.splitRoutes || [1, 2, 3, 4])[slotIdx] || slotIdx + 1}
                          onChange={(e) => {
                            const updated = [...(stageState.splitRoutes || [1, 2, 3, 4])]
                            updated[slotIdx] = parseInt(e.target.value, 10)
                            emitUpdate({ splitRoutes: updated })
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 font-semibold"
                        >
                          {Array.from({ length: totalBoulders }, (_, i) => i + 1).map((r) => (
                            <option key={r} value={r}>
                              Boulder {r}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <label className="mt-2.5 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs">
                    <span className="font-semibold text-slate-700">
                      Isi Slot Tanpa Kamera dengan Desain Studio (Standby Card)
                    </span>
                    <input
                      type="checkbox"
                      checked={stageState.layers?.splitHud?.maskEmptySlots !== false}
                      onChange={(e) =>
                        emitUpdate({ layers: { splitHud: { maskEmptySlots: e.target.checked } } })
                      }
                      className="rounded text-[#0A2472]"
                    />
                  </label>
                </div>
              )}
          </div>

          {/* Layer Tally Bus (Instant On/Off Controls) */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <Layers size={17} className="text-[#E11D23]" />
                  Tally Bus — Layer Grafis On-Air
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik untuk menampilkan atau menyembunyikan grafis secara live.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearOverlays}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                title="Matikan semua layar penuh, leaderboard, sponsor board, bumper, dan replay"
              >
                <Pencil size={12} className="text-slate-500" />
                <span>Bersihkan Overlay</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {layerTallyItems.map((item) => {
                const Icon = item.icon
                const isOn = Boolean(stageState.layers?.[item.key]?.visible)
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleLayer(item.key)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                      isOn
                        ? 'bg-gradient-to-br from-[#F02A33] to-[#D61922] text-white border-[#C4141C] shadow-md shadow-red-500/20'
                        : 'bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon size={16} className={isOn ? 'text-white' : 'text-slate-500'} />
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                          isOn ? 'bg-white text-red-600' : 'bg-slate-200/90 text-slate-600'
                        }`}
                      >
                        {isOn ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-bold leading-tight">{item.label}</div>
                      <div className={`text-[10px] truncate mt-0.5 ${isOn ? 'text-red-100' : 'text-slate-500'}`}>
                        {item.desc}
                      </div>
                    </div>
                  </button>
                )
              })}

              {/* Instant Replay Badge Quick Toggle */}
              <button
                type="button"
                onClick={handleToggleReplayQuick}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  stageState.layers?.replay?.active
                    ? 'bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] text-slate-950 border-amber-500 shadow-md shadow-amber-500/20'
                    : 'bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 border-slate-200/90'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <Film size={16} className={stageState.layers?.replay?.active ? 'text-slate-900' : 'text-slate-500'} />
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                      stageState.layers?.replay?.active
                        ? 'bg-slate-950 text-amber-400'
                        : 'bg-slate-200/90 text-slate-600'
                    }`}
                  >
                    {stageState.layers?.replay?.active
                      ? (stageState.layers?.replay?.mode === 'highlight' ? 'HIGHLIGHT' : 'REPLAY')
                      : 'OFF'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold leading-tight">Replay / Highlight</div>
                  <div className={`text-[10px] truncate mt-0.5 ${stageState.layers?.replay?.active ? 'text-slate-900/80' : 'text-slate-500'}`}>
                    Label: Siaran Ulang
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT RACK: Tabbed Inspector (Focus | Intro & Ads | Branding | Sponsors | OBS) */}
        <div className={`xl:col-span-5 ${fullStudioMode ? 'xl:sticky xl:top-3' : 'xl:sticky xl:top-16'} flex flex-col rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden`}>
          <div className="flex items-stretch border-b border-slate-200 bg-white flex-shrink-0 overflow-x-auto">
            {[
              { id: 'controls', label: 'Focus' },
              { id: 'intro-sponsor', label: 'Intro & Ads' },
              { id: 'branding', label: 'Branding' },
              { id: 'sponsors', label: `Logo (${sponsors.length})` },
              { id: 'obs', label: 'OBS' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex-1 py-2.5 px-2.5 text-[11px] font-bold uppercase tracking-normal transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-[#167BFF] bg-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <motion.span
                    layoutId="broadcast-inspector-tab"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#167BFF]"
                  />
                )}
              </button>
            ))}
          </div>

          <div className="p-3.5 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
            {/* TAB 1: FOCUS, TICKER, BUMPER, STINGER */}
            {activeTab === 'controls' && (
              <>
                {/* Boulder Focus Control */}
                {stageState.activeCategory === 'boulder' ? (
                  <div className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                          Fokus Lower Third Boulder
                        </span>
                        <ToggleSwitch
                          checked={Boolean(stageState.layers?.lowerThird?.visible)}
                          onChange={(nextVal) => toggleLayer('lowerThird', nextVal)}
                          label={stageState.layers?.lowerThird?.visible ? 'Aktif' : 'Mati'}
                          ariaLabel="Toggle Lower Third Boulder"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'route', label: 'Auto per Jalur' },
                          { id: 'climber', label: 'Kunci Atlet' }
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => emitUpdate({ boulderFocusMode: m.id })}
                            className={`py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                              stageState.boulderFocusMode === m.id
                                ? 'bg-[#167BFF] text-white shadow-sm shadow-blue-500/20'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="text-xs">
                          <span className="block text-slate-500 font-medium mb-1">Jalur Aktif</span>
                          <select
                            value={stageState.boulderFocusRoute || 1}
                            onChange={(e) => emitUpdate({ boulderFocusRoute: parseInt(e.target.value, 10) })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          >
                            {Array.from({ length: totalBoulders }, (_, i) => i + 1).map((r) => (
                              <option key={r} value={r}>
                                Boulder {r}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="text-xs">
                          <span className="block text-slate-500 font-medium mb-1">Posisi Timer</span>
                          <select
                            value={stageState.layers?.timer?.position || 'top-right'}
                            onChange={(e) => emitUpdate({ layers: { timer: { position: e.target.value } } })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          >
                            <option value="top-right">Top Right</option>
                            <option value="top-left">Top Left</option>
                            <option value="bottom-right">Bottom Right</option>
                            <option value="bottom-left">Bottom Left</option>
                          </select>
                        </label>
                      </div>

                      {stageState.boulderFocusMode === 'climber' && (
                        <select
                          value={stageState.boulderFocusClimberId || ''}
                          onChange={(e) =>
                            emitUpdate({
                              boulderFocusClimberId: e.target.value ? parseInt(e.target.value, 10) : null
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                        >
                          <option value="">Pilih Atlet...</option>
                          {boulderClimbers.map((c) => (
                            <option key={c.id} value={c.id}>
                              #{c.bib_number} — {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Status Babak + Rotasi Bergantian + Timer Presets */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                          Status Babak & Timer
                        </span>
                        <button
                          type="button"
                          onClick={handleNextRotationRoute}
                          className="px-3 py-1 rounded-lg bg-[#167BFF] hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          Rotasi B{stageState.boulderFocusRoute || 1} → B{((stageState.boulderFocusRoute || 1) % totalBoulders) + 1}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: 'observation', label: 'Observasi' },
                          { id: 'climbing', label: 'Panjat Live' },
                          { id: 'changeover', label: 'Changeover' },
                          { id: 'hold', label: 'Tech Hold' },
                          { id: 'official', label: 'Official' }
                        ].map((ph) => {
                          const activePhase = (stageState.boulderRotation?.roundPhase || 'climbing') === ph.id
                          return (
                            <button
                              key={ph.id}
                              type="button"
                              onClick={() => emitUpdate({ boulderRotation: { roundPhase: ph.id } })}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                                activePhase
                                  ? 'bg-[#0D9488] text-white shadow-sm'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {ph.label}
                            </button>
                          )
                        })}
                      </div>

                      <div className="grid grid-cols-5 gap-1.5">
                        {[
                          { preset: 'observation-2m', label: 'Obs 2m' },
                          { preset: 'observation-8m', label: 'Obs 8m' },
                          { preset: 'qual-5m', label: 'Qual 5m' },
                          { preset: 'final-4m', label: 'Final 4m' }
                        ].map((p) => (
                          <button
                            key={p.preset}
                            type="button"
                            onClick={() => handleTimerPreset({ preset: p.preset })}
                            className="py-1.5 px-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            {p.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => handleTimerPreset({ action: 'changeover-15s' })}
                          className="py-1.5 px-1 rounded-lg bg-[#F59E0B] hover:bg-amber-600 text-[11px] font-bold text-slate-950 cursor-pointer transition-colors"
                        >
                          15s Rest
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => handleTimerPreset({ action: 'start' })}
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <Play size={13} /> Start
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTimerPreset({ action: 'pause' })}
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                        >
                          <Pause size={13} /> Pause
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTimerPreset({ action: 'reset' })}
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <RotateCcw size={13} /> Reset
                        </button>
                      </div>

                      {/* On-Mat Athlete Assignment per Route */}
                      <div className="pt-2 space-y-2">
                        <div className="text-xs font-semibold text-slate-600">Penetapan Atlet On-Mat per Jalur:</div>
                        <div className="grid grid-cols-2 gap-2">
                          {Array.from({ length: Math.min(4, totalBoulders) }, (_, idx) => idx + 1).map((r) => (
                            <select
                              key={r}
                              value={stageState.boulderRotation?.routeAssignments?.[r] || ''}
                              onChange={(e) =>
                                emitUpdate({
                                  boulderRotation: {
                                    routeAssignments: {
                                      [r]: e.target.value ? parseInt(e.target.value, 10) : null
                                    }
                                  }
                                })
                              }
                              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                            >
                              <option value="">B{r}: Auto ({stageState.boulderFormat === 'concurrent' ? 'Serentak' : Number(stageState.boulderFocusRoute || 1) === r ? 'Aktif' : 'Waiting'})</option>
                              {boulderClimbers.map((c) => (
                                <option key={c.id} value={c.id}>
                                  B{r}: #{c.bib_number} {c.name}
                                </option>
                              ))}
                            </select>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                        Mode Siaran Kecepatan (Speed)
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Babak aktif: <span className="font-bold text-slate-700 uppercase">{stageState.speedRound}</span>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={Boolean(stageState.layers?.lowerThird?.visible)}
                      onChange={(nextVal) => toggleLayer('lowerThird', nextVal)}
                      label={stageState.layers?.lowerThird?.visible ? 'Aktif' : 'Mati'}
                      ariaLabel="Toggle Lower Third Speed"
                    />
                  </div>
                )}

                {/* Ticker Editor */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Running Ticker Text
                    </span>
                    <ToggleSwitch
                      checked={Boolean(stageState.layers?.ticker?.showSponsors)}
                      onChange={(nextVal) =>
                        emitUpdate({ layers: { ticker: { showSponsors: nextVal } } })
                      }
                      label="Logo Sponsor"
                      ariaLabel="Tampilkan Logo Sponsor di Ticker"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={tickerDraft}
                    onChange={(e) => setTickerDraft(e.target.value)}
                    placeholder="Tulis pengumuman atau info jadwal..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      emitUpdate({ layers: { ticker: { text: tickerDraft, visible: true } } })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B2249] hover:bg-[#12336B] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <RotateCcw size={13} />
                    <span>Update & Tampilkan Ticker</span>
                  </button>
                </div>

                {/* Break Bumper & Countdown (Collapsible for cleaner live focus) */}
                <details className="group rounded-xl border border-slate-200 bg-slate-50/70 p-3" open={Boolean(stageState.layers?.bumper?.visible)}>
                  <summary className="flex items-center justify-between gap-2 cursor-pointer list-none select-none">
                    <div className="flex items-center gap-2">
                      <ChevronDown size={14} className="text-slate-500 transition-transform group-open:rotate-180" />
                      <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                        Break / Intermission Screen
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        toggleLayer('bumper')
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                        stageState.layers?.bumper?.visible
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {stageState.layers?.bumper?.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                      {stageState.layers?.bumper?.visible ? 'Sedang Tayang' : 'Mati'}
                    </button>
                  </summary>
                  <div className="mt-3 space-y-2">
                    <input
                      type="text"
                      value={bumperTitleDraft}
                      onChange={(e) => setBumperTitleDraft(e.target.value)}
                      placeholder="Judul Layar Jeda (mis. BABAK FINAL)"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={bumperSubtitleDraft}
                      onChange={(e) => setBumperSubtitleDraft(e.target.value)}
                      placeholder="Subjudul (mis. Istirahat Persiapan Jalur)"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                    />
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {[3, 5, 10, 15].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => startBumperCountdown(mins)}
                          className="py-1.5 px-2 rounded-lg bg-[#167BFF] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          +{mins} Menit
                        </button>
                      ))}
                    </div>
                    {stageState.layers?.bumper?.visible && (
                      <button
                        type="button"
                        onClick={() =>
                          emitUpdate({ layers: { bumper: { visible: false, countdownEndTime: null } } })
                        }
                        className="w-full py-2 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Tutup Break Bumper
                      </button>
                    )}
                  </div>
                </details>

                {/* Stinger & Flash Controls (Collapsible) */}
                <details className="group rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <summary className="flex items-center justify-between gap-2 cursor-pointer list-none select-none">
                    <div className="flex items-center gap-2">
                      <ChevronDown size={14} className="text-slate-500 transition-transform group-open:rotate-180" />
                      <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                        Transisi Stinger & Test Flash
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200/80 text-slate-600">
                      {stingerAutoOnLayout ? 'Auto' : 'Manual'}
                    </span>
                  </summary>
                  <div className="mt-3 space-y-2.5">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stingerAutoOnLayout}
                        onChange={(e) => {
                          setStingerAutoOnLayout(e.target.checked)
                          emitUpdate({ stinger: { autoOnLayout: e.target.checked } })
                        }}
                        className="rounded border-slate-300 text-[#167BFF]"
                      />
                      <span>Putar stinger otomatis saat ganti layout</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select
                        value={stingerStyle}
                        onChange={(e) => {
                          setStingerStyle(e.target.value)
                          emitUpdate({ stinger: { style: e.target.value } })
                        }}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
                      >
                        <option value="diagonal-wipe">Style: Diagonal Wipe</option>
                        <option value="replay-wipe">Style: Instant Replay Kinetic Wipe</option>
                        <option value="shutter-split">Style: Shutter Split</option>
                        <option value="peak-reveal">Style: Mountain Peak Reveal</option>
                        <option value="kinetic-slam">Style: Kinetic Brand Slam</option>
                      </select>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={stingerSpeed}
                          onChange={(e) => {
                            setStingerSpeed(e.target.value)
                            emitUpdate({ stinger: { speed: e.target.value } })
                          }}
                          className="px-2 py-2 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
                        >
                          <option value="fast">Fast 0.55s</option>
                          <option value="normal">Normal</option>
                          <option value="cinematic">Slow 1.25s</option>
                        </select>
                        <select
                          value={stingerAccent}
                          onChange={(e) => {
                            setStingerAccent(e.target.value)
                            emitUpdate({ stinger: { accent: e.target.value } })
                          }}
                          className="px-2 py-2 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
                        >
                          <option value="cobalt">Cobalt</option>
                          <option value="crimson">Crimson</option>
                          <option value="gold">Gold</option>
                          <option value="emerald">Emerald</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={stingerLabelDraft}
                        onChange={(e) => setStingerLabelDraft(e.target.value)}
                        placeholder="Judul Transisi (mis. SOLO RAYA 2026)"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                      />
                      <input
                        type="text"
                        value={stingerSublabelDraft}
                        onChange={(e) => setStingerSublabelDraft(e.target.value)}
                        placeholder="Sublabel Badge (mis. LIVE BROADCAST)"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => triggerStinger()}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#0A2472] hover:bg-[#06184D] text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Putar Transisi Sekarang
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          socketRef.current?.emit('broadcast:flash-event', {
                            discipline: stageState.activeCategory,
                            type: stageState.activeCategory === 'speed' ? 'PB' : 'TOP',
                            routeNumber: stageState.boulderFocusRoute || 1,
                            lane: 'A',
                            attempts: 1,
                            athleteName: 'HIGHLIGHT MOMENT',
                            value: '05.840'
                          })
                        }
                        className="py-2.5 px-3 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Test Flash
                      </button>
                    </div>
                  </div>
                </details>
              </>
            )}

            {/* TAB 1A: CUSTOM GENERATOR INTRO & SPONSOR SHOWCASE */}
            {activeTab === 'intro-sponsor' && (
              <div className="space-y-4">
                {/* Generator Video Intro Animasi */}
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0A2472] uppercase tracking-wider flex items-center gap-1.5">
                      <Clapperboard size={15} />
                      Generator Intro Pembuka (Custom)
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleLayer('introSlate')}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        stageState.layers?.introSlate?.visible
                          ? 'bg-red-600 text-white'
                          : 'bg-white text-[#0A2472] border border-blue-300'
                      }`}
                    >
                      {stageState.layers?.introSlate?.visible ? 'ON AIR' : 'MATI'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Tema Visual Intro</span>
                      <select
                        value={introDraft.theme || 'cobalt-rush'}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, theme: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white font-semibold"
                      >
                        <option value="cobalt-rush">Cobalt Rush (Solo Raya)</option>
                        <option value="championship-gold">Championship Gold</option>
                        <option value="midnight-neon">Midnight Neon Cyan</option>
                        <option value="clean-studio">Clean White Studio</option>
                      </select>
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Eyebrow Atas</span>
                      <input
                        type="text"
                        value={introDraft.eyebrow || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-[#0A2472] mb-1">Headline Utama</span>
                      <input
                        type="text"
                        value={introDraft.headline || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, headline: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white font-bold"
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-[#0A2472] mb-1">Subheadline Babak / Kategori</span>
                      <input
                        type="text"
                        value={introDraft.subheadline || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, subheadline: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Lokasi / Venue</span>
                      <input
                        type="text"
                        value={introDraft.venue || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, venue: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Badge Kanan Atas</span>
                      <input
                        type="text"
                        value={introDraft.dateLabel || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, dateLabel: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-[#0A2472] mb-1">Tombol/Pill Aksi Bawah</span>
                      <input
                        type="text"
                        value={introDraft.ctaBadge || ''}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, ctaBadge: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#0A2472] font-semibold">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={introDraft.showLogos !== false}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, showLogos: e.target.checked }))}
                        className="rounded border-blue-300"
                      />
                      <span>Tampilkan Logo Event</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={introDraft.showSponsors !== false}
                        onChange={(e) => setIntroDraft((p) => ({ ...p, showSponsors: e.target.checked }))}
                        className="rounded border-blue-300"
                      />
                      <span>Tampilkan Bar Sponsor</span>
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveIntro(true)}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#0A2472] hover:bg-[#06184D] text-white text-xs font-black uppercase cursor-pointer"
                    >
                      Terapkan & Tayangkan Intro
                    </button>
                    {stageState.layers?.introSlate?.visible && (
                      <button
                        type="button"
                        onClick={() => toggleLayer('introSlate', false)}
                        className="py-2 px-3 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold cursor-pointer"
                      >
                        Tutup
                      </button>
                    )}
                  </div>
                </div>

                {/* Generator Sponsor Board Custom */}
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={15} />
                      Generator Sponsor Board (Custom)
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleLayer('sponsorShowcase')}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        stageState.layers?.sponsorShowcase?.visible
                          ? 'bg-red-600 text-white'
                          : 'bg-white text-amber-900 border border-amber-300'
                      }`}
                    >
                      {stageState.layers?.sponsorShowcase?.visible ? 'ON AIR' : 'MATI'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="block font-semibold text-amber-900 mb-1">Mode Tampilan</span>
                      <select
                        value={sponsorShowcaseDraft.mode || 'slate'}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, mode: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold"
                      >
                        <option value="slate">Fullscreen Sponsor Slate</option>
                        <option value="strip">Strip Bawah Kamera</option>
                        <option value="partner-loop">Kartu Rotasi Sudut</option>
                      </select>
                    </label>
                    <label>
                      <span className="block font-semibold text-amber-900 mb-1">Kolom & Warna</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={sponsorShowcaseDraft.columns || 3}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, columns: parseInt(e.target.value, 10) }))}
                          className="px-2 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold"
                        >
                          <option value={2}>2 Kolom</option>
                          <option value={3}>3 Kolom</option>
                          <option value={4}>4 Kolom</option>
                        </select>
                        <select
                          value={sponsorShowcaseDraft.accent || 'cobalt'}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, accent: e.target.value }))}
                          className="px-2 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold"
                        >
                          <option value="cobalt">Terang</option>
                          <option value="dark">Gelap</option>
                        </select>
                      </div>
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-amber-900 mb-1">Judul Sponsor Board</span>
                      <input
                        type="text"
                        value={sponsorShowcaseDraft.heading || ''}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, heading: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-amber-900 mb-1">Subjudul / Pesan Sponsor</span>
                      <input
                        type="text"
                        value={sponsorShowcaseDraft.subheading || ''}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, subheading: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-amber-900 mb-1">Catatan Promo / Instagram</span>
                      <input
                        type="text"
                        value={sponsorShowcaseDraft.showQrNote || ''}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, showQrNote: e.target.value }))}
                        placeholder="mis. @fptikaranganyar"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-amber-900 mb-1">Durasi Rotasi (detik)</span>
                      <input
                        type="number"
                        min="3"
                        max="60"
                        value={sponsorShowcaseDraft.rotateSeconds || 8}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, rotateSeconds: parseInt(e.target.value, 10) || 8 }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveSponsorShowcase(true)}
                      className="flex-1 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase cursor-pointer"
                    >
                      Terapkan & Tayangkan Sponsor
                    </button>
                    {stageState.layers?.sponsorShowcase?.visible && (
                      <button
                        type="button"
                        onClick={() => toggleLayer('sponsorShowcase', false)}
                        className="py-2 px-3 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold cursor-pointer"
                      >
                        Tutup
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1B: BRANDING & HEADER KEJUARAAN */}
            {activeTab === 'branding' && (
              <form onSubmit={handleSaveBranding} className="space-y-4">
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0A2472] uppercase tracking-wider flex items-center gap-1.5">
                      <Palette size={15} />
                      Header & Identitas Kejuaraan
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0A2472] text-white">
                      Solo Raya Theme
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Kicker Atas</span>
                      <input
                        type="text"
                        value={brandingDraft.kicker || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, kicker: e.target.value }))}
                        placeholder="Sirkuit"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Judul Kejuaraan</span>
                      <input
                        type="text"
                        value={brandingDraft.eventTitle || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventTitle: e.target.value }))}
                        placeholder="Panjat Tebing"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Subjudul / Tahun</span>
                      <input
                        type="text"
                        value={brandingDraft.eventSubtitle || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventSubtitle: e.target.value }))}
                        placeholder="Solo Raya 2026"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Nama Channel Live</span>
                      <input
                        type="text"
                        value={brandingDraft.channelName || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, channelName: e.target.value }))}
                        placeholder="Solo Raya Climbing"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Override Category Pill</span>
                      <input
                        type="text"
                        value={brandingDraft.categoryBanner || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, categoryBanner: e.target.value }))}
                        placeholder="Otomatis dari event"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-[#0A2472] mb-1">Override Round Badge</span>
                      <input
                        type="text"
                        value={brandingDraft.roundBadge || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, roundBadge: e.target.value }))}
                        placeholder="Otomatis (FINAL / QUAL)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white"
                      />
                    </label>
                  </div>

                  {brandingFeedback && (
                    <div
                      className={`text-xs px-3 py-2 rounded-lg font-medium ${
                        brandingFeedback.type === 'error'
                          ? 'bg-red-100 text-red-800 border border-red-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {brandingFeedback.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-[#0A2472] hover:bg-[#06184D] text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Simpan & Terapkan Branding
                  </button>
                </div>

                {/* 4 Header Logo Slots */}
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Logo Header Kanan Atas (Maks. 4)
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0A2472] hover:bg-[#06184D] text-white text-[11px] font-bold cursor-pointer">
                      <Upload size={12} />
                      <span>{uploadingLogo ? 'Mengunggah...' : 'Tambah Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingLogo || (brandingDraft.headerLogos || []).length >= 4}
                        onChange={handleUploadHeaderLogo}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {(brandingDraft.headerLogos || []).map((logoUrl, idx) => (
                      <div
                        key={idx}
                        className="relative group rounded-lg bg-white border border-gray-300 p-2 h-16 flex items-center justify-center"
                      >
                        <img
                          src={logoUrl}
                          alt={`Header Logo ${idx + 1}`}
                          className="max-h-full max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveHeaderLogo(idx)}
                          title="Hapus logo"
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Cocok untuk logo Kemenpora, KONI, FPTI, dan Pemprov/Panitia seperti contoh siaran langsung Solo Raya 2026.
                  </p>
                </div>
              </form>
            )}

            {/* TAB 2: SPONSOR MANAGER */}
            {activeTab === 'sponsors' && (
              <div className="space-y-4">
                {/* Bug Position & Rotation Interval */}
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 grid grid-cols-2 gap-2.5">
                  <label className="text-xs">
                    <span className="block font-semibold text-amber-900 mb-1">Posisi Corner Bug</span>
                    <select
                      value={stageState.layers?.sponsorBug?.position || 'top-left'}
                      onChange={(e) =>
                        emitUpdate({ layers: { sponsorBug: { position: e.target.value } } })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold"
                    >
                      <option value="top-left">Top Left</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                  </label>

                  <label className="text-xs">
                    <span className="block font-semibold text-amber-900 mb-1">Rotasi (detik)</span>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      value={stageState.layers?.sponsorBug?.rotationSeconds || 18}
                      onChange={(e) =>
                        emitUpdate({
                          layers: {
                            sponsorBug: { rotationSeconds: Math.max(5, parseInt(e.target.value, 10) || 18) }
                          }
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold"
                    />
                  </label>
                </div>

                {/* Add/Edit Sponsor Form */}
                <form onSubmit={handleSaveSponsor} className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
                  <div className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    {sponsorForm.id ? 'Edit Sponsor' : 'Tambah Sponsor Baru'}
                  </div>

                  <input
                    type="text"
                    required
                    value={sponsorForm.name}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, name: e.target.value })}
                    placeholder="Nama Sponsor (mis. Eiger Adventure)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-300 bg-white"
                  />
                  <input
                    type="text"
                    value={sponsorForm.tagline}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, tagline: e.target.value })}
                    placeholder="Tagline singkat (opsional)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-300 bg-white"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={sponsorForm.tier}
                      onChange={(e) => setSponsorForm({ ...sponsorForm, tier: e.target.value })}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-300 bg-white font-medium"
                    >
                      <option value="title">Title Sponsor</option>
                      <option value="official">Official Partner</option>
                      <option value="partner">Supported By</option>
                    </select>
                    <select
                      value={sponsorForm.placement}
                      onChange={(e) => setSponsorForm({ ...sponsorForm, placement: e.target.value })}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-300 bg-white font-medium"
                    >
                      <option value="all">Semua Slot</option>
                      <option value="bug">Corner Bug saja</option>
                      <option value="ticker">Ticker saja</option>
                      <option value="bumper">Break Bumper saja</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-medium text-gray-600">
                      Upload Logo (PNG/WebP/JPG transparan) atau URL Logo:
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => setSponsorFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700"
                    />
                    <input
                      type="text"
                      value={sponsorForm.logo_url}
                      onChange={(e) => setSponsorForm({ ...sponsorForm, logo_url: e.target.value })}
                      placeholder="Atau tempel URL logo (/logo.jpeg atau https://...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-300 bg-white"
                    />
                  </div>

                  {sponsorFeedback && (
                    <div
                      className={`text-xs px-2.5 py-1.5 rounded ${
                        sponsorFeedback.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {sponsorFeedback.text}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingSponsor}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <Upload size={14} />
                      <span>{savingSponsor ? 'Menyimpan...' : sponsorForm.id ? 'Simpan Perubahan' : 'Tambah Sponsor'}</span>
                    </button>
                    {sponsorForm.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setSponsorForm({
                            id: null,
                            name: '',
                            tagline: '',
                            logo_url: '',
                            placement: 'all',
                            tier: 'official',
                            display_order: 0,
                            is_active: true
                          })
                          setSponsorFile(null)
                        }}
                        className="px-3 py-2 rounded-lg bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </form>

                {/* Sponsor List */}
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {sponsors.length === 0 ? (
                    <div className="text-center py-6 text-xs text-gray-500 border border-dashed border-gray-300 rounded-xl">
                      Belum ada sponsor. Tambahkan logo sponsor agar tampil di Corner Bug, Ticker, dan Break Screen.
                    </div>
                  ) : (
                    sponsors.map((sp) => {
                      const isPinned = Number(stageState.layers?.sponsorBug?.pinnedSponsorId) === Number(sp.id)
                      return (
                        <div
                          key={sp.id}
                          className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-200 bg-white"
                        >
                          <img
                            src={sp.logo_url}
                            alt={sp.name}
                            className="w-10 h-10 rounded-lg object-contain bg-gray-100 p-1 border border-gray-200 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-gray-900 truncate">{sp.name}</div>
                            <div className="text-[11px] text-gray-500 truncate">
                              {sp.tier} • {sp.placement} {!sp.is_active ? '• Nonaktif' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              title={sp.is_active ? 'Nonaktifkan sponsor' : 'Aktifkan sponsor'}
                              onClick={async () => {
                                const res = await fetch(`/api/broadcast/sponsors/${sp.id}`, {
                                  method: 'PUT',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ is_active: !sp.is_active })
                                })
                                if (res.ok) fetchSponsors()
                              }}
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                sp.is_active
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                              }`}
                            >
                              {sp.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                            </button>
                            <button
                              type="button"
                              title="Edit sponsor"
                              onClick={() => {
                                setSponsorForm({
                                  id: sp.id,
                                  name: sp.name || '',
                                  tagline: sp.tagline || '',
                                  logo_url: sp.logo_url || '',
                                  placement: sp.placement || 'all',
                                  tier: sp.tier || 'official',
                                  display_order: sp.display_order || 0,
                                  is_active: Boolean(sp.is_active)
                                })
                                setSponsorFile(null)
                              }}
                              className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              title={isPinned ? 'Lepas pin sponsor' : 'Pin di Corner Bug'}
                              onClick={() =>
                                emitUpdate({
                                  layers: {
                                    sponsorBug: {
                                      visible: true,
                                      pinnedSponsorId: isPinned ? null : sp.id
                                    }
                                  }
                                })
                              }
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                isPinned
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-gray-100 text-gray-600 hover:bg-amber-100'
                              }`}
                            >
                              {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
                            </button>
                            <button
                              type="button"
                              title="Hapus sponsor"
                              onClick={() => handleDeleteSponsor(sp.id)}
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: OBS WEBSOCKET v5 & INSTANT REPLAY */}
            {activeTab === 'obs' && (
              <div className="space-y-4">
                <form onSubmit={handleConnectObs} className="p-4 rounded-xl bg-slate-950 text-white space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                      Koneksi OBS WebSocket v5
                    </span>
                    <span className="text-[11px] text-slate-400">Port default: 4455</span>
                  </div>
                  <input
                    type="text"
                    value={obsUrl}
                    onChange={(e) => setObsUrl(e.target.value)}
                    placeholder="ws://127.0.0.1:4455"
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                  />
                  <input
                    type="password"
                    value={obsPassword}
                    onChange={(e) => setObsPassword(e.target.value)}
                    placeholder="Password OBS WebSocket (kosongkan jika nonaktif)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-700 text-white"
                  />
                  {obsError && (
                    <div className="text-xs text-red-300 bg-red-950/60 border border-red-800 px-2.5 py-1.5 rounded">
                      {obsError}
                    </div>
                  )}
                  {obsFeedback && (
                    <div className="text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-800 px-2.5 py-1.5 rounded">
                      {obsFeedback}
                    </div>
                  )}
                  <div className="flex gap-2">
                    {!obsConnected ? (
                      <button
                        type="submit"
                        disabled={obsConnecting}
                        className="flex-1 py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {obsConnecting ? 'Menghubungkan...' : 'Hubungkan ke OBS Studio'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleDisconnectObs}
                        className="flex-1 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Putuskan OBS
                      </button>
                    )}
                  </div>
                </form>

                {/* OBS Scene Switcher (when connected) */}
                {obsConnected && obsScenes.length > 0 && (
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                    <div className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Ganti Scene OBS Langsung
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {obsScenes.map((sc) => {
                        const active = sc.sceneName === currentObsScene
                        return (
                          <button
                            key={sc.sceneName}
                            type="button"
                            onClick={() =>
                              obsClientRef.current?.call('SetCurrentProgramScene', {
                                sceneName: sc.sceneName
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              active
                                ? 'bg-red-600 text-white'
                                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                            }`}
                          >
                            {sc.sceneName}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Instant Replay Automation */}
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                      <Film size={15} />
                      Highlight & Instant Replay
                    </span>
                    {obsConnected && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          replayBufferActive
                            ? 'bg-emerald-200 text-emerald-900'
                            : 'bg-amber-200 text-amber-900'
                        }`}
                      >
                        {replayBufferActive ? 'Buffer Aktif' : 'Buffer Mati'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-amber-900 font-medium">Badge Siaran Ulang:</span>
                    {[
                      { id: 'replay', label: 'REPLAY' },
                      { id: 'highlight', label: 'HIGHLIGHT' }
                    ].map((m) => {
                      const activeMode = (stageState.layers?.replay?.mode || 'replay') === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            socketRef.current?.emit('broadcast:trigger-replay', {
                              active: Boolean(stageState.layers?.replay?.active),
                              mode: m.id,
                              label: m.id === 'highlight' ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY'
                            })
                          }
                          className={`px-2.5 py-1 rounded-md font-black cursor-pointer ${
                            activeMode
                              ? 'bg-[#0A2472] text-white'
                              : 'bg-white text-amber-900 border border-amber-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      )
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="block text-amber-900 font-medium mb-1">Scene Live OBS</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.liveScene || 'Live'}
                        onChange={(e) => emitUpdate({ obsSettings: { liveScene: e.target.value } })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                    <label>
                      <span className="block text-amber-900 font-medium mb-1">Scene Replay OBS</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.replayScene || 'Instant Replay'}
                        onChange={(e) => emitUpdate({ obsSettings: { replayScene: e.target.value } })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="block text-amber-900 font-medium mb-1">Nama Media Source OBS (Auto-Bind Klip Terakhir)</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.replayInputName || 'Replay Media'}
                        onChange={(e) => emitUpdate({ obsSettings: { replayInputName: e.target.value } })}
                        placeholder="mis. Replay Media"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                      />
                    </label>
                  </div>

                  {/* Auto-Clip Triggers */}
                  <div className="p-2.5 rounded-lg bg-white/80 border border-amber-200 flex flex-wrap gap-3 text-xs text-amber-950 font-semibold">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(stageState.obsSettings?.autoClipOnTop)}
                        onChange={(e) => emitUpdate({ obsSettings: { autoClipOnTop: e.target.checked } })}
                        className="rounded border-amber-400"
                      />
                      <span>Auto-Clip saat TOP! (+1.8s)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(stageState.obsSettings?.autoClipOnSpeedFinish)}
                        onChange={(e) => emitUpdate({ obsSettings: { autoClipOnSpeedFinish: e.target.checked } })}
                        className="rounded border-amber-400"
                      />
                      <span>Auto-Clip Speed Finish / PB</span>
                    </label>
                  </div>

                  <label className="block text-xs">
                    <span className="text-amber-900 font-medium">
                      Durasi Auto-Return ke Live (detik): <strong>{replayDurationSec}s</strong>
                    </span>
                    <input
                      type="range"
                      min="4"
                      max="30"
                      value={replayDurationSec}
                      onChange={(e) => setReplayDurationSec(parseInt(e.target.value, 10))}
                      className="w-full mt-1"
                    />
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={manualClipTag}
                      onChange={(e) => setManualClipTag(e.target.value)}
                      placeholder="Label klip manual (opsional, mis. DYNO KEREN)"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {obsConnected && !replayBufferActive && (
                      <button
                        type="button"
                        onClick={handleStartReplayBuffer}
                        className="col-span-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Aktifkan Replay Buffer OBS
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveReplayClip}
                      className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Save Highlight Clip
                    </button>

                    {!stageState.layers?.replay?.active ? (
                      <button
                        type="button"
                        onClick={handleOneClickInstantReplay}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer"
                      >
                        <Play size={13} />
                        <span>Play Replay</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopInstantReplay}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
                      >
                        <Square size={13} />
                        <span>Back to Live</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Persistent Highlight Bank & Sequential Rekap Reel */}
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-gray-900 uppercase tracking-wider">
                        Bank Momen & Rekap Highlights
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Tersimpan permanen di DB ({highlights.length} klip • {highlights.filter((h) => h.is_starred).length} ★ favorit)
                      </div>
                    </div>

                    {!recapRunning ? (
                      <button
                        type="button"
                        onClick={handleStartRecapReel}
                        disabled={highlights.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A2472] hover:bg-[#06184D] disabled:opacity-40 text-white text-xs font-black cursor-pointer"
                      >
                        <Play size={12} />
                        <span>Play Rekap</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopInstantReplay}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer"
                      >
                        <Square size={12} />
                        <span>Stop Rekap</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px]">
                    {[
                      { id: 'all', label: `Semua (${highlights.length})` },
                      { id: 'starred', label: `Favorit ★ (${highlights.filter((h) => h.is_starred).length})` }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHighlightFilter(f.id)}
                        className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                          highlightFilter === f.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-gray-600 border border-gray-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {highlights.length === 0 ? (
                    <div className="py-5 text-center text-xs text-gray-500 bg-white rounded-lg border border-dashed border-gray-300">
                      Belum ada klip tersimpan. Aktifkan Replay Buffer OBS lalu klik Save Highlight Clip atau nyalakan Auto-Clip saat TOP.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {(highlightFilter === 'starred' ? highlights.filter((h) => h.is_starred) : highlights).map((clip) => (
                        <div
                          key={clip.id}
                          className="p-2.5 rounded-lg bg-white border border-gray-200 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleStarHighlight(clip)}
                              title="Tandai Favorit untuk Rekap"
                              className={`p-1 rounded cursor-pointer ${
                                clip.is_starred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'
                              }`}
                            >
                              <Star size={14} className={clip.is_starred ? 'fill-amber-400' : ''} />
                            </button>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                    clip.moment_type === 'TOP' || clip.moment_type === 'PB'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-blue-100 text-[#0A2472]'
                                  }`}
                                >
                                  {clip.moment_type}
                                </span>
                                <span className="font-bold text-gray-900 truncate">
                                  {[clip.route_or_lane, clip.athlete_name].filter(Boolean).join(' • ') || 'Clip'}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-gray-400 truncate mt-0.5">
                                {clip.clip_path}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePlayHighlightClip(clip)}
                              className="px-2 py-1 rounded bg-[#0A2472] hover:bg-[#06184D] text-white text-[11px] font-bold cursor-pointer"
                            >
                              Play
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHighlight(clip.id)}
                              title="Hapus dari Bank"
                              className="p-1.5 rounded bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Bottom Broadcast Status Bar & Guide Button */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span>Sistem siap digunakan</span>
          <span>•</span>
          <span>{obsConnected ? 'OBS Terhubung' : 'OBS Stand-by'}</span>
          <span>•</span>
          <span>{socketConnected ? 'Semua layer sinkron' : 'Menghubungkan sinkronisasi...'}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-sm cursor-pointer transition-colors self-start sm:self-auto"
        >
          <BookOpen size={14} className="text-slate-500" />
          <span>Panduan Penggunaan</span>
        </button>
      </div>

      {/* Panduan Penggunaan Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="broadcast-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#041029] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-[#38BDF8]" />
                <h4 id="broadcast-guide-title" className="text-sm font-extrabold uppercase tracking-wide">
                  Panduan Cepat Broadcast Control
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">1. Hubungkan ke OBS Studio</div>
                <p>Klik <strong>Copy Stage URL</strong> lalu tambahkan sebagai <em>Browser Source</em> di OBS dengan resolusi <strong>1920×1080</strong>. Aktifkan opsi <strong>Chroma</strong> jika membutuhkan latar belakang hijau.</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">2. Atur Layout & Tally Bus</div>
                <p>Pilih tata letak pada <strong>Mode Layout & Split Screen</strong>. Klik tile di <strong>Tally Bus</strong> untuk menyalakan (merah <strong>ON</strong>) atau mematikan (<strong>OFF</strong>) layer grafis secara live.</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">3. Kontrol Fokus & Timer</div>
                <p>Gunakan tab <strong>Focus</strong> di panel kanan untuk memilih jalur aktif, fase babak, preset timer, serta memperbarui teks running ticker.</p>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-xl bg-[#0A2472] hover:bg-[#06184D] text-white text-xs font-bold cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BroadcastControlPage
