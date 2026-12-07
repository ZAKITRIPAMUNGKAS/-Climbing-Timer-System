import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import { BroadcastBgmPlayer, NO_COPYRIGHT_TRACKS } from '../lib/broadcastAudio'
import { getCueScene, getObsOutputStatus, getStudioCommand, mergeStudioPatch } from '../utils/broadcastStudio'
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
import StudioHeaderBar from '../components/broadcast-studio/StudioHeaderBar'
import StudioMonitorsPanel from '../components/broadcast-studio/StudioMonitorsPanel'
import StudioSwitcherDeck from '../components/broadcast-studio/StudioSwitcherDeck'
import StudioRightSidebar, { StudioObsAudio } from '../components/broadcast-studio/StudioRightSidebar'
import { useStudioObsAudio } from '../components/broadcast-studio/useStudioObsAudio'
import StudioGraphicsGallery from '../components/broadcast-studio/StudioGraphicsGallery'
import StudioPlaylistPanel from '../components/broadcast-studio/StudioPlaylistPanel'
import StudioStatusFooter from '../components/broadcast-studio/StudioStatusFooter'
import StudioSimpleMode from '../components/broadcast-studio/StudioSimpleMode'
import StudioPreFlightSetup from '../components/broadcast-studio/StudioPreFlightSetup'
import LocalServerModal from '../components/LocalServerModal'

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
      {label && <span className="text-xs font-semibold text-slate-300 group-hover:text-white">{label}</span>}
      <span
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#167BFF]' : 'bg-slate-700'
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
    introSlate: { visible: false },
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

const DEFAULT_RUNDOWN_CUES = [
  { id: 'cue-opening', title: 'Opening (Logo & Title)', duration: '00:30', sceneId: 'opening' },
  { id: 'cue-intro', title: 'Intro Event', duration: '01:00', sceneId: 'opening' },
  { id: 'cue-runner', title: 'Runner Kategori', duration: '00:10', sceneId: 'leaderboard' },
  { id: 'cue-lt', title: 'Lower Third – Atlet', duration: '--:--', sceneId: 'single-athlete' },
  { id: 'cue-break', title: 'Intermission', duration: '00:30', sceneId: 'break' },
  { id: 'cue-closing', title: 'Closing', duration: '00:20', sceneId: 'closing' }
]

const DEFAULT_SPONSOR_FORM = {
  id: null,
  name: '',
  tagline: '',
  logo_url: '',
  placement: 'all',
  tier: 'official',
  display_order: 0,
  is_active: true
}

function BroadcastControlPage() {
  const navigate = useNavigate()
  const [socketConnected, setSocketConnected] = useState(false)
  const [stageState, setStageState] = useState(DEFAULT_STAGE_STATE)
  const [speedCompetitions, setSpeedCompetitions] = useState([])
  const [boulderCompetitions, setBoulderCompetitions] = useState([])
  const [boulderClimbers, setBoulderClimbers] = useState([])
  const [sponsors, setSponsors] = useState([])

  // Studio Workspace UI State
  const [operatorMode, setOperatorMode] = useState(() => {
    try {
      const saved = localStorage.getItem('fpti_studio_operator_mode')
      if (saved === 'simple' || saved === 'advance') return saved
    } catch {
      // ignore storage errors
    }
    return 'simple'
  })
  const [setupPhase, setSetupPhase] = useState(() => {
    try {
      return sessionStorage.getItem('fpti_broadcast_setup_done') === '1' ? 'live' : 'setup'
    } catch {
      return 'setup'
    }
  })
  const [mainView, setMainView] = useState('studio') // 'studio' | 'graphics' | 'assets' | 'playlist'
  const [userLabel, setUserLabel] = useState('Operator')
  const [workTab, setWorkTab] = useState('scenes')
  const [prepared, setPrepared] = useState(null)
  const [splitMapperOpen, setSplitMapperOpen] = useState(false)
  const [obsStream, setStreamActive] = useState(null)
  const [obsRecord, setRecordActive] = useState(null)
  const [obsPending, setObsPending] = useState(null)
  const obsRequestRef = useRef(null)
  const [graphicsTab, setGraphicsTab] = useState('lower-third')
  const [graphicsSearch, setGraphicsSearch] = useState('')
  const [selectedTemplateId, setSelectedTemplateId] = useState('lt-default')
  const [playlistItems, setPlaylistItems] = useState(() => {
    try {
      const saved = localStorage.getItem('fpti_studio_rundown_v1')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_RUNDOWN_CUES
  })
  const [activeCueId, setActiveCueId] = useState(null)
  const [chromaPreview, setChromaPreview] = useState(false)
  const [monitorBg, setMonitorBg] = useState('dark') // 'dark' | 'studio' | 'chroma'
  const [copyStatus, setCopyStatus] = useState('idle')
  const [previewNonce, setPreviewNonce] = useState(0)
  const [monitorScale, setMonitorScale] = useState(0.4)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [fullStudioMode, setFullStudioMode] = useState(false)
  const [pgmExpanded, setPgmExpanded] = useState(false)
  const [showGuideModal, setShowGuideModal] = useState(false)
  const [localServerModalOpen, setLocalServerModalOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem('fpti_studio_operator_mode', operatorMode)
    } catch {
      // ignore storage errors
    }
  }, [operatorMode])

  useEffect(() => {
    try {
      localStorage.setItem('fpti_studio_rundown_v1', JSON.stringify(playlistItems))
    } catch {
      // ignore storage errors
    }
  }, [playlistItems])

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
  const [transitionMode, setTransitionMode] = useState('stinger')
  const [stingerSpeed, setStingerSpeed] = useState('normal')
  const [stingerAccent, setStingerAccent] = useState('cobalt')
  const [stingerAutoOnLayout, setStingerAutoOnLayout] = useState(true)
  const [bgmMonitorLocal, setBgmMonitorLocal] = useState(true)
  const bgmMonitorPlayerRef = useRef(null)
  const [brandingDraft, setBrandingDraft] = useState(DEFAULT_STAGE_STATE.branding)
  const [sponsorShowcaseDraft, setSponsorShowcaseDraft] = useState(DEFAULT_STAGE_STATE.layers.sponsorShowcase)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [brandingFeedback, setBrandingFeedback] = useState(null)

  // Sponsor form
  const [sponsorForm, setSponsorForm] = useState(DEFAULT_SPONSOR_FORM)
  const [sponsorFile, setSponsorFile] = useState(null)
  const [savingSponsor, setSavingSponsor] = useState(false)
  const [sponsorFeedback, setSponsorFeedback] = useState(null)

  // OBS WebSocket state
  const [obsUrl, setObsUrl] = useState('ws://127.0.0.1:4455')
  const [obsPassword, setObsPassword] = useState('')
  const [obsConnected, setObsConnected] = useState(false)
  const [obsTelemetry, setObsTelemetry] = useState(null)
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
  const { streamActive, recordActive, outputUnknown } = getObsOutputStatus(obsConnected, obsStream, obsRecord)
  const showPreFlightSetup = operatorMode === 'simple' && setupPhase === 'setup'
  const studioStatus = streamActive ? 'on-air' : showPreFlightSetup ? 'setup' : outputUnknown ? 'unknown' : 'rehearsal'

  const socketRef = useRef(null)
  const obsClientRef = useRef(null)
  const obsAudio = useStudioObsAudio(obsClientRef, obsConnected)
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
    const client = obsClientRef.current
    if (!obsConnected || !client) {
      setObsTelemetry(null)
      return
    }
    let cancelled = false
    let nextPoll
    let previousStream = null
    const poll = async () => {
      const result = await client.getTelemetry(previousStream)
      if (cancelled || obsClientRef.current !== client) return
      previousStream = result.stream
      setObsTelemetry(result)
      nextPoll = setTimeout(poll, 2000)
    }
    poll()
    return () => {
      cancelled = true
      clearTimeout(nextPoll)
    }
  }, [obsConnected, streamActive])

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

  // Rebind scaling whenever the studio preview is remounted.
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
  }, [operatorMode, setupPhase, mainView, pgmExpanded, fullStudioMode])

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
        const [bRes, sRes, stRes, meRes] = await Promise.all([
          fetch('/api/competitions'),
          fetch('/api/speed-competitions'),
          fetch('/api/broadcast/state'),
          fetch('/api/check-auth', { credentials: 'include' }).catch(() => null)
        ])
        const bData = bRes.ok ? await bRes.json() : []
        const sData = sRes.ok ? await sRes.json() : []
        const stData = stRes.ok ? await stRes.json() : null
        if (meRes?.ok) {
          const meData = await meRes.json().catch(() => null)
          if (meData?.user?.username) setUserLabel(meData.user.username)
        }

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
      const obsClient = obsClientRef.current
      obsClientRef.current = null
      obsClient?.disconnect()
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

  const postProgramPatch = useCallback((patch) => {
    try {
      const frames = document.querySelectorAll('iframe')
      frames.forEach((frame) => {
        const url = new URL(frame.src, window.location.href)
        if (frame.contentWindow && url.origin === window.location.origin &&
          url.pathname === '/overlay/stage' && url.searchParams.get('pv') !== '1') {
          frame.contentWindow.postMessage({ type: 'broadcast-preview-patch', patch }, window.location.origin)
        }
      })
    } catch {}
  }, [])

  const emitUpdate = useCallback((patch) => {
    if (patch && typeof patch === 'object') {
      setStageState((prev) => {
        const mergedLayers = { ...prev.layers }
        if (patch.layers) {
          for (const [k, v] of Object.entries(patch.layers)) {
            mergedLayers[k] = v && typeof v === 'object' ? { ...(prev.layers?.[k] || {}), ...v } : v
          }
        }
        return {
          ...prev,
          ...(patch.activeCategory !== undefined ? { activeCategory: patch.activeCategory } : {}),
          ...(patch.competitionId !== undefined ? { competitionId: patch.competitionId } : {}),
          ...(patch.speedRound !== undefined ? { speedRound: patch.speedRound } : {}),
          ...(patch.layoutMode !== undefined ? { layoutMode: patch.layoutMode } : {}),
          ...(patch.boulderFormat !== undefined ? { boulderFormat: patch.boulderFormat } : {}),
          ...(patch.boulderFocusMode !== undefined ? { boulderFocusMode: patch.boulderFocusMode } : {}),
          ...(patch.boulderFocusRoute !== undefined ? { boulderFocusRoute: patch.boulderFocusRoute } : {}),
          ...(patch.boulderFocusClimberId !== undefined ? { boulderFocusClimberId: patch.boulderFocusClimberId } : {}),
          ...(Array.isArray(patch.splitRoutes) ? { splitRoutes: patch.splitRoutes } : {}),
          ...(patch.boulderRotation && typeof patch.boulderRotation === 'object'
            ? {
                boulderRotation: {
                  ...prev.boulderRotation,
                  ...patch.boulderRotation,
                  routeAssignments: {
                    ...(prev.boulderRotation?.routeAssignments || { 1: null, 2: null, 3: null, 4: null }),
                    ...(patch.boulderRotation.routeAssignments || {})
                  }
                }
              }
            : {}),
          layers: mergedLayers
        }
      })
    }
    if (patch) {
      postProgramPatch(patch)
    }
    socketRef.current?.emit('broadcast:update', patch)
  }, [postProgramPatch])

  const toggleLayer = useCallback((layerName, explicitVisible = undefined) => {
    const current = Boolean(stageState.layers?.[layerName]?.visible)
    const nextVisible = explicitVisible !== undefined ? Boolean(explicitVisible) : !current
    const patch = { layers: { [layerName]: { visible: nextVisible } } }
    postProgramPatch(patch)
    setStageState((prev) => ({
      ...prev,
      layers: {
        ...prev.layers,
        [layerName]: { ...(prev.layers?.[layerName] || {}), visible: nextVisible }
      }
    }))
    socketRef.current?.emit('broadcast:toggle-layer', {
      layer: layerName,
      visible: nextVisible
    })
  }, [postProgramPatch, stageState.layers])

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

  const prepareSponsorShowcase = () => stageGraphics('Layar Sponsor', {
    layers: {
      sponsorShowcase: { ...sponsorShowcaseDraft, visible: true },
      introSlate: { visible: false },
      bumper: { visible: false, countdownEndTime: null }
    }
  })

  const handleTimerPreset = (payload) => {
    if (payload.action === 'reset' &&
        !window.confirm('Reset timer lomba sekarang? Waktu berjalan akan hilang.')) return
    socketRef.current?.emit('broadcast:timer-preset', payload)
  }

  const handleNextRotationRoute = () => {
    const nextRoute = ((stageState.boulderFocusRoute || 1) % totalBoulders) + 1
    editPreview({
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

  const syncObsLayoutScene = useCallback(async (mode) => {
    if (!obsConnected || !obsClientRef.current) return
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
  }, [obsConnected, obsScenes, stageState.obsSettings])

  // Handle layout switching (+ clear blocking slates + optional atomic Stinger + OBS scene sync)
  const handleSelectLayout = async (mode, withStinger = Boolean(stingerAutoOnLayout)) => {
    const isMultiCamSplit = mode === 'split-2' || mode === 'split-3' || mode === 'split-4'
    const splitActive = isMultiCamSplit || mode === 'pip-leaderboard'
    const willTriggerStinger = Boolean(withStinger && stageState.layoutMode !== mode)
    const previewPatch = {
      layoutMode: mode,
      ...(isMultiCamSplit && stageState.boulderFormat !== 'concurrent' ? { boulderFormat: 'concurrent' } : {}),
      layers: {
        splitHud: { visible: splitActive },
        introSlate: { visible: false },
        bumper: { visible: false, countdownEndTime: null },
        podium: { visible: false },
        leaderboard: { visible: false },
        startList: { visible: false },
        sponsorShowcase: { visible: false }
      }
    }

    if (operatorMode === 'advance') {
      setPrepared({ label: `Layout ${mode}`, sceneId: isMultiCamSplit ? 'split-screen' : null, patch: previewPatch })
      return
    }

    emitUpdate({
      ...previewPatch,
      ...(willTriggerStinger
        ? {
            _triggerStinger: {
              clientId: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

    await syncObsLayoutScene(mode)
  }

  // Copy Master Stage URL
  const handleCopyStageUrl = async () => {
    const ok = await copyToClipboard(masterStageUrl)
    setCopyStatus(ok ? 'copied' : 'failed')
    setTimeout(() => setCopyStatus('idle'), 2000)
  }

  // Sponsor CRUD
  const resetSponsorForm = () => {
    setSponsorForm(DEFAULT_SPONSOR_FORM)
    setSponsorFile(null)
  }

  const handleEditSponsor = (sponsor) => {
    setSponsorForm({
      id: sponsor.id,
      name: sponsor.name || '',
      tagline: sponsor.tagline || '',
      logo_url: sponsor.logo_url || '',
      placement: sponsor.placement || 'all',
      tier: sponsor.tier || 'official',
      display_order: sponsor.display_order || 0,
      is_active: Boolean(sponsor.is_active)
    })
    setSponsorFile(null)
  }

  const handleToggleSponsorActive = async (sponsor) => {
    const res = await fetch(`/api/broadcast/sponsors/${sponsor.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !sponsor.is_active })
    })
    if (res.ok) await fetchSponsors()
  }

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

      resetSponsorForm()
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
  const clearObsConnection = (client) => {
    if (obsClientRef.current !== client) return
    obsClientRef.current = null
    setObsConnected(false)
    setObsTelemetry(null)
    setStreamActive(null)
    setRecordActive(null)
    obsRequestRef.current = null
    setObsPending(null)
    setReplayBufferActive(false)
    setCurrentObsScene('')
    setObsScenes([])
    client?.disconnect()
  }

  const handleConnectObs = async (e) => {
    e?.preventDefault()
    setObsConnecting(true)
    setObsError('')
    const client = new ObsWebSocketClient()
    clearObsConnection(obsClientRef.current)
    obsClientRef.current = client
    try {
      await client.connect(obsUrl, obsPassword)
      if (obsClientRef.current !== client) return
      client.on('ConnectionClosed', () => clearObsConnection(client))
      setObsConnected(true)
      emitUpdate({ obsSettings: { host: obsUrl } })

      let sceneChanged = false
      client.on('CurrentProgramSceneChanged', (data) => {
        if (obsClientRef.current === client && data?.sceneName) {
          sceneChanged = true
          setCurrentObsScene(data.sceneName)
        }
      })
      const watchOutput = (eventName, request, setActive) => {
        let eventReceived = false
        const update = (data) => {
          if (obsClientRef.current === client && typeof data?.outputActive === 'boolean') {
            setActive(data.outputActive)
          }
        }
        client.on(eventName, (data) => {
          eventReceived = true
          update(data)
        })
        return client.call(request).then((data) => {
          if (!eventReceived) update(data)
        }).catch(() => {})
      }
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
      await Promise.all([
        client.call('GetSceneList').then((sceneRes) => {
          if (obsClientRef.current !== client) return
          setObsScenes(sceneRes.scenes || [])
          if (!sceneChanged) setCurrentObsScene(sceneRes.currentProgramSceneName || '')
        }).catch(() => {}),
        watchOutput('ReplayBufferStateChanged', 'GetReplayBufferStatus', setReplayBufferActive),
        watchOutput('StreamStateChanged', 'GetStreamStatus', setStreamActive),
        watchOutput('RecordStateChanged', 'GetRecordStatus', setRecordActive)
      ])
    } catch (err) {
      if (obsClientRef.current === client) {
        clearObsConnection(client)
        setObsError(err.message)
      }
    } finally {
      setObsConnecting(false)
    }
  }

  const handleDisconnectObs = () => {
    clearObsConnection(obsClientRef.current)
  }

  const handleSaveReplayClip = async () => {
    if (!obsConnected || !replayBufferActive || !obsClientRef.current || obsRequestRef.current) return
    const client = obsClientRef.current
    const request = { kind: 'replay' }
    obsRequestRef.current = request
    setObsPending('replay')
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
      await client.call('SaveReplayBuffer')
      if (obsClientRef.current === client) setObsFeedback('OBS menerima perintah simpan klip.')
    } catch (err) {
      if (obsClientRef.current === client) {
        pendingClipMetaRef.current.pop()
        setObsError(`Gagal menyimpan klip: ${err.message}`)
      }
    } finally {
      if (obsRequestRef.current === request) {
        obsRequestRef.current = null
        setObsPending(null)
      }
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

  const handleSelectCategory = (category) => {
    const events = category === 'speed' ? speedCompetitions : boulderCompetitions
    emitUpdate({ activeCategory: category, competitionId: events[0]?.id || null })
  }

  const handleSelectCompetition = (id) => emitUpdate({ competitionId: id })

  const activeEventsList =
    stageState.activeCategory === 'speed' ? speedCompetitions : boulderCompetitions

  const layerTallyItems = [
    { key: 'introSlate', label: 'Opening', desc: 'Pembuka kejuaraan animasi', icon: Clapperboard },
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
        ...Object.fromEntries(layerTallyItems.map(({ key }) => [key, { visible: false }])),
        bumper: { visible: false, countdownEndTime: null },
        replay: { active: false }
      }
    })
  }

  const handleCloseBlocking = () => {
    const key = ['bumper', 'introSlate', 'leaderboard', 'sponsorShowcase', 'startList', 'podium']
      .find((name) => stageState.layers?.[name]?.visible)
    if (key) emitUpdate({ layers: { [key]: { visible: false, ...(key === 'bumper' ? { countdownEndTime: null } : {}) } } })
  }

  const liveClock = streamActive && Number.isFinite(obsTelemetry?.stream?.outputDuration)
    ? [3600, 60, 1].map((unit, i) => {
        const value = Math.floor(obsTelemetry.stream.outputDuration / 1000 / unit)
        return String(i ? value % 60 : value).padStart(2, '0')
      }).join(':')
    : '—'

  const activeClimberSample = useMemo(() => {
    const locked = stageState.boulderFocusClimberId
      ? boulderClimbers.find((c) => Number(c.id) === Number(stageState.boulderFocusClimberId))
      : null
    const candidate = locked || boulderClimbers[0] || null
    return {
      name: candidate?.name || 'BAYEM',
      club: candidate?.team || candidate?.club || 'FPTI Karanganyar',
      bib: candidate?.bib_number ? String(candidate.bib_number).padStart(2, '0') : '02',
      routeLabel:
        stageState.activeCategory === 'speed'
          ? `SPEED ${(stageState.speedRound || 'FINALS').toUpperCase()}`
          : `BOULDER ${stageState.boulderFocusRoute || 1}`
    }
  }, [boulderClimbers, stageState.boulderFocusClimberId, stageState.activeCategory, stageState.speedRound, stageState.boulderFocusRoute])

  const studioScenes = useMemo(
    () => [
      { id: 'opening', label: 'Opening', category: 'Intro Slate' },
      { id: 'frame-standings', label: 'Frame + Standings', category: 'Solo Raya' },
      { id: 'single-athlete', label: 'Single Athlete', category: 'Kamera Fokus' },
      { id: 'leaderboard', label: 'Leaderboard', category: 'Klasemen' },
      { id: 'split-screen', label: 'Split Screen', category: 'Multi-Wall' },
      { id: 'break', label: 'Break / Intermission', category: 'Bumper' },
      { id: 'closing', label: 'Closing', category: 'Podium' }
    ],
    []
  )

  const programSceneId = useMemo(() => {
    if (stageState.layers?.introSlate?.visible) return 'opening'
    if (stageState.layers?.bumper?.visible) return 'break'
    if (stageState.layers?.podium?.visible) return 'closing'
    if (stageState.layers?.leaderboard?.visible || stageState.layoutMode === 'pip-leaderboard') return 'leaderboard'
    if (['split-2', 'split-3', 'split-4'].includes(stageState.layoutMode)) return 'split-screen'
    if (stageState.layoutMode === 'single') return 'single-athlete'
    return 'frame-standings'
  }, [stageState.layers, stageState.layoutMode])

  const previewSceneId = prepared?.sceneId || programSceneId
  const programLabel = studioScenes.find(({ id }) => id === programSceneId)?.label

  const buildScenePatch = useCallback((sceneId) => {
    const layers = {
      introSlate: { visible: sceneId === 'opening' },
      bumper: { visible: sceneId === 'break' },
      podium: { visible: sceneId === 'closing' },
      leaderboard: { visible: sceneId === 'leaderboard' },
      startList: { visible: false },
      sponsorShowcase: { visible: false }
    }
    if (sceneId === 'break') {
      layers.bumper.title = bumperTitleDraft || 'SEGERA DIMULAI'
      layers.bumper.subtitle = bumperSubtitleDraft || 'Sirkuit Panjat Tebing Solo Raya 2026'
    }
    if (['opening', 'break', 'closing'].includes(sceneId)) return { layers }
    if (sceneId === 'leaderboard') return { layoutMode: 'frame-leaderboard', layers }
    if (sceneId === 'single-athlete') {
      return {
        layoutMode: 'single',
        layers: { ...layers, lowerThird: { visible: true }, splitHud: { visible: false } }
      }
    }
    if (sceneId === 'split-screen') {
      const layoutMode = ['split-2', 'split-3', 'split-4'].includes(stageState.layoutMode)
        ? stageState.layoutMode
        : 'split-2'
      return { layoutMode, layers: { ...layers, splitHud: { visible: true } } }
    }
    return {
      layoutMode: 'frame-leaderboard',
      layers: {
        ...layers,
        headerBar: { visible: true },
        lowerThird: { visible: true },
        splitHud: { visible: false }
      }
    }
  }, [bumperTitleDraft, bumperSubtitleDraft, stageState.layoutMode])

  const preparedPatch = useMemo(() => prepared && (prepared.patch || buildScenePatch(prepared.sceneId)), [prepared, buildScenePatch])
  const previewPatch = useMemo(() => preparedPatch ? mergeStudioPatch(stageState, preparedPatch) : stageState, [preparedPatch, stageState])

  const commitProgram = useCallback(async (patch, transitionStyle, sceneId) => {
    patch = { ...patch }
    if (transitionStyle) {
      patch._triggerStinger = {
        clientId: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        style: transitionStyle,
        label: stingerLabelDraft || 'SOLO RAYA 2026',
        sublabel: stingerSublabelDraft,
        accent: stingerAccent || 'cobalt',
        speed: stingerSpeed || 'normal',
        mode: 'wipe'
      }
    }
    if (sceneId === 'split-screen') setSplitMapperOpen(true)
    emitUpdate(patch)
    if (patch.layoutMode && sceneId !== 'leaderboard') {
      await syncObsLayoutScene(patch.layoutMode)
    }
  }, [emitUpdate, stingerLabelDraft, stingerSublabelDraft, stingerAccent, stingerSpeed, syncObsLayoutScene])

  const applySceneLive = (sceneId, style) => commitProgram(buildScenePatch(sceneId), style, sceneId)
  const handleSelectScene = (sceneId) => {
    setPrepared({ sceneId, label: studioScenes.find(({ id }) => id === sceneId)?.label || sceneId })
  }
  const stageGraphics = (label, patch) => setPrepared({ label, patch })
  const editPreview = (patch, label = 'Elemen layar') => {
    setPrepared((prev) => ({
      ...prev,
      sceneId: prev?.sceneId || programSceneId,
      inheritedScene: prev?.sceneId ? Boolean(prev.inheritedScene) : true,
      label: prev?.label || label,
      patch: mergeStudioPatch(prev?.patch || (prev?.sceneId ? buildScenePatch(prev.sceneId) : {}), patch)
    }))
  }
  const setPreviewLayer = (key, visible) =>
    editPreview({ layers: { [key]: { visible: visible ?? !previewPatch.layers?.[key]?.visible } } })

  const canTake = Boolean(preparedPatch && socketConnected)
  const transitionLabel = transitionMode === 'cut' ? 'Cut' : transitionMode === 'fade' ? 'Fade'
    : transitionMode === 'slide' ? 'Slide' : 'Stinger'
  const takePrepared = useCallback((cut = false) => {
    if (!canTake) return
    const style = cut || transitionMode === 'cut' ? null : transitionMode === 'fade' ? 'fade'
      : transitionMode === 'slide' ? 'vertical-shutter' : stingerStyle
    const patch = prepared.breakMinutes
      ? mergeStudioPatch(preparedPatch, { layers: { bumper: { countdownEndTime: Date.now() + prepared.breakMinutes * 60000 } } })
      : preparedPatch
    commitProgram(patch, style, prepared.inheritedScene ? undefined : prepared.sceneId)
    setActiveCueId(prepared.cueId || null)
    setPrepared(null)
  }, [canTake, commitProgram, prepared, preparedPatch, stingerStyle, transitionMode])

  useEffect(() => {
    if (operatorMode !== 'advance' || mainView !== 'studio' || showGuideModal || localServerModalOpen || !canTake) return
    const onKeyDown = (event) => {
      if (getStudioCommand(event) !== 'take') return
      event.preventDefault()
      takePrepared()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [operatorMode, mainView, showGuideModal, localServerModalOpen, canTake, takePrepared])

  const toggleObsOutput = async (kind) => {
    const client = obsClientRef.current
    const isStream = kind === 'stream'
    const active = isStream ? obsStream : obsRecord
    if (!obsConnected || !client || active === null || obsRequestRef.current) return
    const request = { kind }
    obsRequestRef.current = request
    setObsPending(kind)
    setObsError('')
    try {
      const output = isStream ? 'Stream' : 'Record'
      await client.call(`${active ? 'Stop' : 'Start'}${output}`)
      const status = await client.call(`Get${output}Status`)
      if (obsClientRef.current === client && typeof status?.outputActive === 'boolean') {
        if (isStream) setStreamActive(status.outputActive)
        else setRecordActive(status.outputActive)
      }
    } catch (err) {
      if (obsClientRef.current === client) setObsError(`Gagal mengonfirmasi status ${isStream ? 'siaran' : 'rekaman'}: ${err.message}`)
    } finally {
      if (obsRequestRef.current === request) {
        obsRequestRef.current = null
        setObsPending(null)
      }
    }
  }

  const bgmVolume = stageState.layers?.bgm?.volume ?? 0.35
  const bgmMuted = Boolean(stageState.layers?.bgm?.muted)

  const handleSelectTransitionMode = (mode) => {
    setTransitionMode(mode)
    if (mode === 'fade') setStingerStyle('fade')
    if (mode === 'slide') setStingerStyle('vertical-shutter')
    if (mode === 'stinger') {
      setStingerStyle((style) => style === 'fade' || style === 'vertical-shutter' ? 'diagonal-wipe' : style)
    }
  }

  const studioSources = layerTallyItems.map(({ key, label }) => ({
    key, label,
    visible: Boolean(previewPatch.layers?.[key]?.visible),
    programVisible: Boolean(stageState.layers?.[key]?.visible)
  }))

  const handleSelectGraphicsTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id)
    const apply = (patch) => operatorMode === 'advance'
      ? stageGraphics(tpl.title || tpl.label || 'Grafis', patch)
      : emitUpdate(patch)
    const clearBlockingSlates = {
      introSlate: { visible: false },
      bumper: { visible: false, countdownEndTime: null },
      sponsorShowcase: { visible: false }
    }
    switch (tpl.id) {
      case 'lt-default':
      case 'lt-simple':
      case 'lt-club':
      case 'lt-category':
        apply({
          layoutMode: stageState.layoutMode === 'pip-leaderboard' ? 'single' : stageState.layoutMode,
          layers: {
            ...clearBlockingSlates,
            podium: { visible: false },
            leaderboard: { visible: false },
            startList: { visible: false },
            lowerThird: { visible: true, variant: tpl.id }
          }
        })
        break
      case 'sb-full':
        apply({
          layoutMode: 'single',
          layers: {
            ...clearBlockingSlates,
            splitHud: { visible: false },
            leaderboard: { visible: true },
            startList: { visible: false },
            podium: { visible: false }
          }
        })
        break
      case 'sb-pip':
        handleSelectLayout('pip-leaderboard')
        break
      case 'sb-startlist':
        apply({
          layoutMode: 'single',
          layers: {
            ...clearBlockingSlates,
            splitHud: { visible: false },
            leaderboard: { visible: false },
            startList: { visible: true },
            podium: { visible: false }
          }
        })
        break
      case 'sb-podium':
        apply({
          layoutMode: 'single',
          layers: {
            ...clearBlockingSlates,
            splitHud: { visible: false },
            leaderboard: { visible: false },
            startList: { visible: false },
            podium: { visible: true }
          }
        })
        break
      case 'hd-soloraya':
        apply({ layers: { headerBar: { visible: true } } })
        break
      case 'hd-timer':
        apply({ layers: { timer: { visible: true } } })
        break
      case 'hd-replay':
        apply({ layers: { replay: { active: true } } })
        break
      case 'hd-athlete':
        apply({ layers: { athleteIntro: { visible: true } } })
        break
      case 'tr-wipe':
      case 'tr-shutter':
      case 'tr-split':
      case 'tr-fade': {
        const style = { 'tr-wipe': 'diagonal-wipe', 'tr-shutter': 'vertical-shutter', 'tr-split': 'center-split', 'tr-fade': 'fade' }[tpl.id]
        setTransitionMode(style === 'fade' ? 'fade' : style === 'vertical-shutter' ? 'slide' : 'stinger')
        setStingerStyle(style)
        break
      }
      case 'bg-intro':
        apply({
          layers: {
            introSlate: { visible: true },
            bumper: { visible: false, countdownEndTime: null },
            sponsorShowcase: { visible: false }
          }
        })
        break
      case 'bg-bumper':
        apply({
          layers: {
            bumper: { visible: true },
            introSlate: { visible: false },
            sponsorShowcase: { visible: false }
          }
        })
        break
      case 'bg-chroma':
        setChromaPreview(true)
        setMonitorBg('chroma')
        break
      case 'bg-simwall':
        setChromaPreview(false)
        setMonitorBg('studio')
        break
      case 'sp-bug':
        apply({ layers: { sponsorBug: { visible: true } } })
        break
      case 'sp-showcase':
        apply({
          layers: {
            sponsorShowcase: { visible: true },
            introSlate: { visible: false },
            bumper: { visible: false, countdownEndTime: null }
          }
        })
        break
      case 'sp-ticker':
        apply({ layers: { ticker: { visible: true, showSponsors: true } } })
        break
      default:
        break
    }
  }

  const handleRunPlaylistCue = (item) => {
    const sceneId = getCueScene(item.sceneId)
    if (!sceneId) {
      setActiveCueId(item.id)
      return
    }
    const patch = sceneId === 'replay' ? { layers: { replay: { active: true } } } : undefined
    setPrepared({ label: item.title, sceneId, cueId: item.id, patch })
  }

  const handleAddPlaylistCue = ({ title, duration, sceneId }) => {
    setPlaylistItems((prev) => [
      ...prev,
      {
        id: `cue-${Date.now()}`,
        title,
        duration: duration || '--:--',
        sceneId: sceneId || '',
        isCustom: true
      }
    ])
  }

  const handleRemovePlaylistCue = (id) => {
    setPlaylistItems((prev) => prev.filter((item) => item.id !== id))
  }

  const activeBlockingLabel = stageState.layers?.bumper?.visible
    ? 'Layar Jeda'
    : stageState.layers?.introSlate?.visible
    ? 'Opening'
    : stageState.layers?.leaderboard?.visible
    ? 'Leaderboard'
    : stageState.layers?.sponsorShowcase?.visible
    ? 'Sponsor Board'
    : stageState.layers?.startList?.visible
    ? 'Start List'
    : stageState.layers?.podium?.visible
    ? 'Podium Juara'
    : null

  useEffect(() => {
    const bgm = stageState.layers?.bgm
    if (!bgmMonitorPlayerRef.current) {
      bgmMonitorPlayerRef.current = new BroadcastBgmPlayer()
    }
    if (bgmMonitorLocal && bgm?.playing) {
      const player = bgmMonitorPlayerRef.current
      player.start(bgm.trackId || 'summit-horizon', bgmVolume, bgm.customUrl || '')
      player.setVolume(bgmMuted ? 0 : bgmVolume)
    } else {
      bgmMonitorPlayerRef.current.stop()
    }
  }, [
    bgmMonitorLocal,
    bgmVolume,
    bgmMuted,
    stageState.layers?.bgm?.playing,
    stageState.layers?.bgm?.trackId,
    stageState.layers?.bgm?.customUrl
  ])

  useEffect(() => {
    return () => {
      if (bgmMonitorPlayerRef.current) bgmMonitorPlayerRef.current.stop()
    }
  }, [])

  const telemetry = obsConnected ? obsTelemetry : null
  const fpsValue = telemetry?.fps == null ? null : Number(telemetry.fps.toFixed(1))
  const cpuPercent = telemetry?.cpuPercent == null ? null : Number(telemetry.cpuPercent.toFixed(1))
  const droppedFrames = telemetry?.droppedFrames ?? null
  const bitrateLabel = streamActive && telemetry?.bitrateKbps != null
    ? `${telemetry.bitrateKbps.toLocaleString('id-ID')} kbps`
    : '—'
  const cpuLabel = cpuPercent == null ? '—' : `${cpuPercent}%`
  const droppedFramesText = droppedFrames == null ? '—' : telemetry.totalFrames > 0
    ? `${droppedFrames} (${(droppedFrames / telemetry.totalFrames * 100).toFixed(1)}%)`
    : String(droppedFrames)

  return (
    <div
      className={`space-y-2 bg-[#EEF2F9] text-slate-900 ${
        fullStudioMode ? 'fixed inset-0 z-50 overflow-y-auto p-2 sm:p-3' : 'min-h-screen px-3 sm:px-4 py-2'
      }`}
    >
      <StudioHeaderBar
        operatorMode={operatorMode}
        onChangeOperatorMode={(mode) => {
          setOperatorMode(mode)
          if (mode === 'simple') setMainView('studio')
        }}
        onOpenSetupWizard={() => {
          setOperatorMode('simple')
          setSetupPhase('setup')
        }}
        onOpenLocalServer={() => setLocalServerModalOpen(true)}
        hideContextBar={showPreFlightSetup}
        studioStatus={studioStatus}
        lightTheme={showPreFlightSetup || mainView !== 'studio'}
        mainView={mainView}
        onChangeMainView={setMainView}
        recordActive={recordActive}
        socketConnected={socketConnected}
        obsConnected={obsConnected}
        currentObsScene={currentObsScene}
        fullStudioMode={fullStudioMode}
        onToggleFullStudio={() => setFullStudioMode((v) => !v)}
        onOpenSettings={() => {
          setOperatorMode('advance')
          setMainView('playlist')
        }}
        onBackDashboard={() => navigate('/dashboard')}
        userLabel={userLabel}
        branding={stageState.branding}
        activeCategory={stageState.activeCategory}
        onChangeCategory={handleSelectCategory}
        competitions={activeEventsList}
        competitionId={stageState.competitionId}
        onChangeCompetition={handleSelectCompetition}
        speedRound={stageState.speedRound}
        onChangeSpeedRound={(roundKey) => emitUpdate({ speedRound: roundKey })}
        boulderFormat={stageState.boulderFormat || 'rotation-single'}
        onChangeBoulderFormat={(fmt) => emitUpdate({ boulderFormat: fmt })}
        chromaPreview={chromaPreview}
        onToggleChroma={setChromaPreview}
        copyStatus={copyStatus}
        onCopyStageUrl={handleCopyStageUrl}
        masterStageUrl={masterStageUrl}
      />

      {showPreFlightSetup && (
        <StudioPreFlightSetup
          obsConnected={obsConnected}
          socketConnected={socketConnected}
          stageState={stageState}
          competitions={activeEventsList}
          totalBoulders={totalBoulders}
          onSelectCategory={handleSelectCategory}
          onSelectCompetition={handleSelectCompetition}
          onChangeBoulderFormat={(fmt) => emitUpdate({ boulderFormat: fmt })}
          onUpdateStage={emitUpdate}
          brandingDraft={brandingDraft}
          onChangeBrandingDraft={setBrandingDraft}
          onSaveBranding={handleSaveBranding}
          headerLogos={stageState.branding?.headerLogos || []}
          onUploadHeaderLogo={handleUploadHeaderLogo}
          onRemoveHeaderLogo={handleRemoveHeaderLogo}
          uploadingLogo={uploadingLogo}
          sponsors={sponsors}
          sponsorForm={sponsorForm}
          onChangeSponsorForm={setSponsorForm}
          sponsorFile={sponsorFile}
          onChangeSponsorFile={setSponsorFile}
          onSaveSponsor={handleSaveSponsor}
          savingSponsor={savingSponsor}
          onDeleteSponsor={handleDeleteSponsor}
          onToggleSponsorActive={handleToggleSponsorActive}
          onEditSponsor={handleEditSponsor}
          onResetSponsorForm={resetSponsorForm}
          bgmMonitorLocal={bgmMonitorLocal}
          onToggleBgmMonitorLocal={() => setBgmMonitorLocal((v) => !v)}
          onEnterLiveBroadcast={() => {
            try {
              sessionStorage.setItem('fpti_broadcast_setup_done', '1')
            } catch {
              // Continue to the live view even when storage is unavailable.
            }
            setSetupPhase('live')
          }}
        />
      )}

      {operatorMode === 'simple' && setupPhase === 'live' && (
        <StudioSimpleMode
          onOpenSetupWizard={() => setSetupPhase('setup')}
          monitorContainerRef={monitorContainerRef}
          monitorScale={monitorScale}
          previewStageUrl={previewStageUrl}
          previewLoading={previewLoading}
          onPreviewLoaded={() => setPreviewLoading(false)}
          onReloadPreview={() => setPreviewNonce((n) => n + 1)}
          monitorBg={monitorBg}
          onChangeMonitorBg={setMonitorBg}
          pgmExpanded={pgmExpanded}
          onTogglePgmExpanded={() => setPgmExpanded((v) => !v)}
          activeBlockingLabel={activeBlockingLabel}
          onClearOverlays={handleClearOverlays}
          onCloseBlocking={handleCloseBlocking}
          streamActive={streamActive}
          outputUnknown={outputUnknown}
          recordActive={recordActive}
          liveClock={liveClock}
          activeSceneId={
            ['split-2', 'split-4'].includes(stageState.layoutMode) && !activeBlockingLabel
              ? stageState.layoutMode
              : programSceneId
          }
          onSelectTemplateScene={(sceneId) => {
            if (sceneId === 'split-2' || sceneId === 'split-4') {
              handleSelectLayout(sceneId, true)
            } else {
              applySceneLive(sceneId, stingerStyle)
            }
          }}
          stageState={stageState}
          totalBoulders={totalBoulders}
          boulderClimbers={boulderClimbers}
          onUpdateStage={emitUpdate}
          onTimerPreset={handleTimerPreset}
          onToggleLayer={toggleLayer}
          onToggleReplay={handleToggleReplayQuick}
          selectedLtVariant={stageState.layers?.lowerThird?.variant || selectedTemplateId || 'lt-default'}
          onSelectLtVariant={(variantId) => handleSelectGraphicsTemplate({ id: variantId })}
          onTriggerStinger={() => triggerStinger()}
          onOpenBrandingSponsors={() => {
            setOperatorMode('advance')
            setMainView('assets')
          }}
          onStartBreakCountdown={startBumperCountdown}
          tickerDraft={tickerDraft}
          onChangeTickerDraft={setTickerDraft}
          onUpdateTicker={(text) => emitUpdate({ layers: { ticker: { text, visible: true } } })}
          bgmMonitorLocal={bgmMonitorLocal}
          onToggleBgmMonitorLocal={() => setBgmMonitorLocal((v) => !v)}
        />
      )}

      {/* VIEW 1: ADVANCE BROADCAST STUDIO */}
      {operatorMode === 'advance' && mainView === 'studio' && (
        <div className="space-y-2">
          <div className="grid min-w-0 items-start gap-2 bg-[#EEF2F9] lg:grid-cols-[minmax(0,1fr)_264px]">
            <StudioMonitorsPanel
              monitorContainerRef={monitorContainerRef}
              monitorScale={monitorScale}
              previewStageUrl={previewStageUrl}
              previewLoading={previewLoading}
              onPreviewLoaded={() => setPreviewLoading(false)}
              onReloadPreview={() => setPreviewNonce((n) => n + 1)}
              monitorBg={monitorBg}
              onChangeMonitorBg={setMonitorBg}
              pgmExpanded={pgmExpanded}
              onTogglePgmExpanded={() => setPgmExpanded((v) => !v)}
              activeBlockingLabel={activeBlockingLabel}
              onClearOverlays={socketConnected ? handleClearOverlays : undefined}
              onCloseBlocking={socketConnected ? handleCloseBlocking : undefined}
              liveClock={liveClock}
              previewLabel={prepared?.label}
              previewSynced={!prepared}
              programLabel={activeBlockingLabel || programLabel}
              hasPending={Boolean(preparedPatch)}
              canTake={canTake}
              transitionLabel={transitionLabel}
              previewPatch={previewPatch}
              onTake={() => takePrepared()}
              onCut={() => takePrepared(true)}
              outputUnknown={outputUnknown}
              streamActive={streamActive}
              recordActive={recordActive}
            />
            <StudioRightSidebar
              obsConnected={obsConnected}
              obsConnecting={obsConnecting}
              outputUnknown={outputUnknown}
              streamActive={streamActive}
              recordActive={recordActive}
              streamPending={obsPending === 'stream'}
              recordPending={obsPending === 'record'}
              onToggleStream={() => toggleObsOutput('stream')}
              onToggleRecord={() => toggleObsOutput('record')}
              obsActionError={obsError}
              obsFeedback={obsFeedback}
              replayBufferActive={replayBufferActive}
              replayPending={obsPending === 'replay'}
              onSaveReplayClip={handleSaveReplayClip}
              obsAudio={obsAudio}
            />
            <nav aria-label="Panel kerja siaran" className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:col-span-2">
              {[['scenes', 'Adegan'], ['graphics', 'Grafis'], ['rundown', 'Rundown'], ['audio', 'Audio'], ['controls', 'Kontrol Lomba']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={workTab === id} onClick={() => setWorkTab(id)}
                  className={`min-h-9 rounded-lg px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700 ${workTab === id ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-100'}`}>
                  {label}
                </button>
              ))}
              {prepared && <button type="button" onClick={() => setPrepared(null)} className="ml-auto min-h-9 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline">Batalkan Preview</button>}
            </nav>
          </div>

          {workTab === 'scenes' && (
            <StudioSwitcherDeck
              scenes={studioScenes}
              programSceneId={programSceneId}
              previewSceneId={previewSceneId}
              onSelectScene={handleSelectScene}
              onOpenSplitMapper={() => setSplitMapperOpen((v) => !v)}
              sources={studioSources}
              onToggleSource={setPreviewLayer}
              transitionMode={transitionMode}
              transitionStyle={stingerStyle}
              transitionSpeed={stingerSpeed}
              onChangeTransition={(style) => {
                setTransitionMode(style === 'cut' ? 'cut' : 'stinger')
                if (style !== 'cut') setStingerStyle(style)
              }}
              onChangeTransitionSpeed={setStingerSpeed}
            />
          )}

            {/* Contextual Layout & Split Screen Camera Mapper */}
            {workTab === 'scenes' && splitMapperOpen && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <Columns2 size={15} className="text-[#2538EB]" />
                    <span>Pemetaan Layout & Split Kamera</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSplitMapperOpen(false)}
                    className="rounded-md border border-slate-200 bg-[#F4F6FA] px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#2538EB] cursor-pointer"
                  >
                    Tutup Mapper
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {[
                    { id: 'frame-leaderboard', label: 'Frame + Standings' },
                    { id: 'single', label: 'Single Focus' },
                    { id: 'observation', label: 'Observation' },
                    { id: 'split-2', label: '2-Split' },
                    { id: 'split-3', label: '3-Split (1+2)' },
                    { id: 'split-4', label: '4-Split Quad' },
                    { id: 'pip-leaderboard', label: 'PiP + Standings' }
                  ].map((preset) => {
                    const active = previewPatch.layoutMode === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectLayout(preset.id)}
                        className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          active
                            ? 'border-[#2538EB] bg-[#2538EB] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#2538EB]/40 hover:text-[#2538EB]'
                        }`}
                      >
                        <LayoutThumbIcon id={preset.id} active={active} />
                        <span className="text-[11px] font-semibold truncate">{preset.label}</span>
                      </button>
                    )
                  })}
                </div>

                {stageState.activeCategory === 'boulder' &&
                  ['split-2', 'split-3', 'split-4'].includes(previewPatch.layoutMode) && (
                    <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-end gap-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                        {[0, 1, ...(previewPatch.layoutMode === 'split-3' ? [2] : previewPatch.layoutMode === 'split-4' ? [2, 3] : [])].map((slotIdx) => (
                          <label key={slotIdx} className="text-xs">
                            <span className="block text-slate-500 mb-1 text-[11px]">Slot Kamera {slotIdx + 1}</span>
                            <select
                              value={(previewPatch.splitRoutes || [1, 2, 3, 4])[slotIdx] || slotIdx + 1}
                              onChange={(e) => {
                                const updated = [...(previewPatch.splitRoutes || [1, 2, 3, 4])]
                                updated[slotIdx] = parseInt(e.target.value, 10)
                                editPreview({ splitRoutes: updated }, 'Pemetaan kamera')
                              }}
                              className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#F4F6FA] text-slate-900 text-xs font-semibold"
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
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F4F6FA] border border-slate-200 cursor-pointer text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={previewPatch.layers?.splitHud?.maskEmptySlots !== false}
                          onChange={(e) =>
                            editPreview({ layers: { splitHud: { maskEmptySlots: e.target.checked } } }, 'Pemetaan kamera')
                          }
                          className="accent-[#2538EB]"
                        />
                        <span>Standby Card Slot Kosong</span>
                      </label>
                    </div>
                  )}
              </div>
            )}

          {workTab === 'graphics' && (
                <StudioGraphicsGallery
                  activeCategoryTab={graphicsTab}
                  onChangeCategoryTab={setGraphicsTab}
                  searchQuery={graphicsSearch}
                  onChangeSearchQuery={setGraphicsSearch}
                  selectedTemplateId={prepared ? selectedTemplateId : null}
                  onSelectTemplate={handleSelectGraphicsTemplate}
                  sampleAthleteName={activeClimberSample.name}
                  sampleAthleteClub={activeClimberSample.club}
                  sampleBib={activeClimberSample.bib}
                  sampleCategoryBadge={activeClimberSample.routeLabel}
                />
          )}
          {workTab === 'rundown' && (
                <StudioPlaylistPanel
                  items={playlistItems}
                  activeItemId={activeCueId}
                  stagedItemId={prepared?.cueId}
                  onSelectCue={handleRunPlaylistCue}
                  onAddCue={handleAddPlaylistCue}
                  onRemoveCue={handleRemovePlaylistCue}
                />
          )}
          {workTab === 'audio' && (
            <div className="grid gap-3 lg:grid-cols-2">
              <section aria-label="Musik overlay" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-semibold">Musik overlay</h2>
                <p className="text-xs text-slate-600">Perubahan musik masuk Preview. Suara lokal mengikuti musik Program dan tidak mengubah volume siaran.</p>
                <label className="grid gap-1 text-sm">
                  Lagu
                  <select value={previewPatch.layers?.bgm?.trackId || NO_COPYRIGHT_TRACKS[0].id} className="min-h-10 rounded-lg border border-slate-300 px-3"
                    onChange={(e) => {
                      const track = NO_COPYRIGHT_TRACKS.find(({ id }) => id === e.target.value)
                      if (track) editPreview({ layers: { bgm: { trackId: track.id, title: track.title, artist: track.artist, customUrl: '' } } }, 'Musik overlay')
                    }}>
                    {NO_COPYRIGHT_TRACKS.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Volume Program {Math.round((previewPatch.layers?.bgm?.volume ?? 0.35) * 100)}%
                  <input type="range" min="0" max="1" step="0.01" value={previewPatch.layers?.bgm?.volume ?? 0.35}
                    onChange={(e) => editPreview({ layers: { bgm: { volume: e.target.valueAsNumber } } }, 'Musik overlay')} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={Boolean(previewPatch.layers?.bgm?.playing)} onClick={() => editPreview({ layers: { bgm: { playing: !previewPatch.layers?.bgm?.playing } } }, 'Musik overlay')} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold focus-visible:outline">
                    {previewPatch.layers?.bgm?.playing ? 'Siapkan henti musik' : 'Siapkan putar musik'}
                  </button>
                  <button type="button" aria-pressed={Boolean(previewPatch.layers?.bgm?.muted)} onClick={() => editPreview({ layers: { bgm: { muted: !previewPatch.layers?.bgm?.muted } } }, 'Musik overlay')} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold focus-visible:outline">
                    {previewPatch.layers?.bgm?.muted ? 'Siapkan aktifkan suara' : 'Siapkan bisukan musik'}
                  </button>
                </div>
                <label className="flex min-h-10 items-center gap-2 border-t border-slate-200 pt-2 text-sm">
                  <input type="checkbox" checked={bgmMonitorLocal} onChange={(e) => setBgmMonitorLocal(e.target.checked)} /> Dengar musik Program di perangkat ini
                </label>
              </section>
              <StudioObsAudio {...obsAudio} connected={obsConnected} />
            </div>
          )}
        </div>
      )}

      {operatorMode === 'advance' && (mainView !== 'studio' || workTab === 'controls') && (
        <div className="space-y-4">
          {mainView === 'studio' && workTab === 'controls' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.05)] p-4 space-y-4">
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
                          onChange={(nextVal) => setPreviewLayer('lowerThird', nextVal)}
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
                            onClick={() => editPreview({ boulderFocusMode: m.id }, 'Fokus atlet')}
                            className={`py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                              stageState.boulderFocusMode === m.id
                                ? 'bg-[#2538EB] text-white shadow-sm shadow-[#2538EB]/20'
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
                            onChange={(e) => editPreview({ boulderFocusRoute: parseInt(e.target.value, 10) }, 'Fokus atlet')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F4F6FA] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2538EB]/30 text-slate-900"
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
                            onChange={(e) => editPreview({ layers: { timer: { position: e.target.value } } }, 'Posisi timer')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F4F6FA] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2538EB]/30 text-slate-900"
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
                            editPreview({
                              boulderFocusClimberId: e.target.value ? parseInt(e.target.value, 10) : null
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F4F6FA] text-xs font-semibold text-slate-900"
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
                          className="px-3 py-1 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-[11px] font-bold cursor-pointer transition-colors"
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
                              onClick={() => editPreview({ boulderRotation: { roundPhase: ph.id } }, 'Fase rotasi')}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                                activePhase
                                  ? 'bg-[#2538EB] text-white shadow-sm'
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
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition-colors"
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
                          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F6FA] hover:bg-slate-100 border border-slate-200 text-slate-900 text-xs font-bold cursor-pointer transition-colors"
                        >
                          <RotateCcw size={13} /> Reset
                        </button>
                      </div>

                      {/* On-Mat Athlete Assignment per Route (Collapsed for simpler daily operation) */}
                      <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-600 select-none">
                          Pengaturan Jalur On-Mat (B1–B4) &amp; Lanjutan
                        </summary>
                        <div className="mt-2.5 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            {Array.from({ length: Math.min(4, totalBoulders) }, (_, idx) => idx + 1).map((r) => (
                              <select
                                key={r}
                                value={stageState.boulderRotation?.routeAssignments?.[r] || ''}
                                onChange={(e) =>
                                  editPreview({
                                    boulderRotation: {
                                      routeAssignments: {
                                        [r]: e.target.value ? parseInt(e.target.value, 10) : null
                                      }
                                    }
                                  })
                                }
                                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-[#F4F6FA] text-xs font-semibold text-slate-900"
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
                      </details>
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
                      onChange={(nextVal) => setPreviewLayer('lowerThird', nextVal)}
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
                        editPreview({ layers: { ticker: { showSponsors: nextVal } } }, 'Teks berjalan')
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
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F4F6FA] focus:outline-none focus:ring-2 focus:ring-[#2538EB]/30 text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      editPreview({ layers: { ticker: { text: tickerDraft, visible: true } } }, 'Teks berjalan')
                    }
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <RotateCcw size={13} />
                    <span>Siapkan Teks Berjalan</span>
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
                        setPreviewLayer('bumper')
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
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F4F6FA] text-slate-900"
                    />
                    <input
                      type="text"
                      value={bumperSubtitleDraft}
                      onChange={(e) => setBumperSubtitleDraft(e.target.value)}
                      placeholder="Subjudul (mis. Istirahat Persiapan Jalur)"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F4F6FA] text-slate-900"
                    />
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {[3, 5, 10, 15].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setPrepared({ label: `Layar Jeda · ${mins} menit`, sceneId: 'break', breakMinutes: mins })}
                          className="py-1.5 px-2 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          {mins} menit
                        </button>
                      ))}
                    </div>
                    {stageState.layers?.bumper?.visible && (
                      <button
                        type="button"
                        onClick={() =>
                          editPreview({ layers: { bumper: { visible: false, countdownEndTime: null } } }, 'Tutup layar jeda')
                        }
                        className="w-full py-2 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Siapkan penutupan layar jeda
                      </button>
                    )}
                  </div>
                </details>

                <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                    Label dan warna transisi
                  </summary>
                  <div className="mt-3 space-y-2.5">

                    <div className="grid grid-cols-2 gap-2 text-xs">
                        <select aria-label="Warna aksen transisi"
                          value={stingerAccent}
                          onChange={(e) => {
                            setStingerAccent(e.target.value)
                            emitUpdate({ stinger: { accent: e.target.value } })
                          }}
                          className="px-2 py-2 rounded-xl border border-slate-200 bg-[#F4F6FA] font-semibold text-slate-900"
                        >
                          <option value="cobalt">Cobalt</option>
                          <option value="crimson">Crimson</option>
                          <option value="gold">Gold</option>
                          <option value="emerald">Emerald</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={stingerLabelDraft}
                        onChange={(e) => setStingerLabelDraft(e.target.value)}
                        placeholder="Judul Transisi (mis. SOLO RAYA 2026)"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F4F6FA] text-slate-900"
                      />
                      <input
                        type="text"
                        value={stingerSublabelDraft}
                        onChange={(e) => setStingerSublabelDraft(e.target.value)}
                        placeholder="Sublabel Badge (mis. LIVE BROADCAST)"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F4F6FA] text-slate-900"
                      />
                    </div>

                  </div>
                </details>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.05)] p-4 space-y-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <span className="flex items-center gap-2 text-xs font-bold text-[#0A2472]">
                    <Clapperboard size={15} aria-hidden="true" /> Opening
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewLayer('introSlate')}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline"
                  >
                    {previewPatch.layers?.introSlate?.visible ? 'Siapkan tutup Opening' : 'Siapkan Opening'}
                  </button>
                </div>

                {/* Generator Sponsor Board Custom */}
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={15} className="text-amber-600" />
                      Layar Sponsor (Sponsor Board)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewLayer('sponsorShowcase')}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        stageState.layers?.sponsorShowcase?.visible
                          ? 'bg-red-600 text-white'
                          : 'bg-[#F4F6FA] text-slate-700 border border-slate-200'
                      }`}
                    >
                      {stageState.layers?.sponsorShowcase?.visible ? 'ON AIR' : 'MATI'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="block font-semibold text-slate-600 mb-1">Mode Tampilan</span>
                      <select
                        value={sponsorShowcaseDraft.mode || 'slate'}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, mode: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900 font-semibold"
                      >
                        <option value="slate">Layar Penuh Sponsor</option>
                        <option value="strip">Strip Bawah Kamera</option>
                        <option value="partner-loop">Kartu Rotasi Pojok</option>
                      </select>
                    </label>
                    <label>
                      <span className="block font-semibold text-slate-600 mb-1">Kolom &amp; Warna</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={sponsorShowcaseDraft.columns || 3}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, columns: parseInt(e.target.value, 10) }))}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900 font-semibold"
                        >
                          <option value={2}>2 Kolom</option>
                          <option value={3}>3 Kolom</option>
                          <option value={4}>4 Kolom</option>
                        </select>
                        <select
                          value={sponsorShowcaseDraft.accent || 'cobalt'}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, accent: e.target.value }))}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900 font-semibold"
                        >
                          <option value="cobalt">Biru</option>
                          <option value="dark">Gelap</option>
                        </select>
                      </div>
                    </label>
                    <label className="col-span-2">
                      <span className="block font-semibold text-slate-600 mb-1">Judul Sponsor Board</span>
                      <input
                        type="text"
                        value={sponsorShowcaseDraft.heading || ''}
                        onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, heading: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                      />
                    </label>
                  </div>

                  <details className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                    <summary className="cursor-pointer font-semibold text-slate-600 select-none">
                      Opsi Tambahan (Subjudul, IG &amp; Rotasi)
                    </summary>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <label className="col-span-2">
                        <span className="block font-semibold text-slate-600 mb-1">Subjudul / Pesan Sponsor</span>
                        <input
                          type="text"
                          value={sponsorShowcaseDraft.subheading || ''}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, subheading: e.target.value }))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Catatan Promo / Instagram</span>
                        <input
                          type="text"
                          value={sponsorShowcaseDraft.showQrNote || ''}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, showQrNote: e.target.value }))}
                          placeholder="mis. @fptikaranganyar"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Durasi Rotasi (detik)</span>
                        <input
                          type="number"
                          min="3"
                          max="60"
                          value={sponsorShowcaseDraft.rotateSeconds || 8}
                          onChange={(e) => setSponsorShowcaseDraft((p) => ({ ...p, rotateSeconds: parseInt(e.target.value, 10) || 8 }))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                    </div>
                  </details>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={prepareSponsorShowcase}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-black uppercase cursor-pointer"
                    >
                      Siapkan Layar Sponsor
                    </button>
                    {stageState.layers?.sponsorShowcase?.visible && (
                      <button
                        type="button"
                        onClick={() => setPreviewLayer('sponsorShowcase', false)}
                        className="py-2 px-3 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold cursor-pointer"
                      >
                        Siapkan tutup
                      </button>
                    )}
                  </div>
                </div>
              </div>
              </div>
            </div>
          )}

          {mainView === 'assets' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.05)] p-4 space-y-4">
              <form onSubmit={handleSaveBranding} className="space-y-4">
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0A2472] uppercase tracking-wider flex items-center gap-1.5">
                      <Palette size={15} />
                      Header & Identitas Kejuaraan
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#2538EB] text-white">
                      Solo Raya Theme
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label>
                      <span className="block font-semibold text-slate-700 mb-1">Judul Kejuaraan</span>
                      <input
                        type="text"
                        value={brandingDraft.eventTitle || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventTitle: e.target.value }))}
                        placeholder="Panjat Tebing"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                      />
                    </label>
                    <label>
                      <span className="block font-semibold text-slate-700 mb-1">Subjudul / Tahun</span>
                      <input
                        type="text"
                        value={brandingDraft.eventSubtitle || ''}
                        onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventSubtitle: e.target.value }))}
                        placeholder="Solo Raya 2026"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                      />
                    </label>
                  </div>

                  <details className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                    <summary className="cursor-pointer font-semibold text-slate-600 select-none">
                      Pengaturan Teks Tambahan (Opsional)
                    </summary>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Kicker Atas</span>
                        <input
                          type="text"
                          value={brandingDraft.kicker || ''}
                          onChange={(e) => setBrandingDraft((prev) => ({ ...prev, kicker: e.target.value }))}
                          placeholder="Sirkuit"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Nama Channel Live</span>
                        <input
                          type="text"
                          value={brandingDraft.channelName || ''}
                          onChange={(e) => setBrandingDraft((prev) => ({ ...prev, channelName: e.target.value }))}
                          placeholder="Solo Raya Climbing"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Label Kategori Kustom</span>
                        <input
                          type="text"
                          value={brandingDraft.categoryBanner || ''}
                          onChange={(e) => setBrandingDraft((prev) => ({ ...prev, categoryBanner: e.target.value }))}
                          placeholder="Otomatis dari event"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                      <label>
                        <span className="block font-semibold text-slate-600 mb-1">Label Babak Kustom</span>
                        <input
                          type="text"
                          value={brandingDraft.roundBadge || ''}
                          onChange={(e) => setBrandingDraft((prev) => ({ ...prev, roundBadge: e.target.value }))}
                          placeholder="Otomatis (FINAL / QUAL)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                        />
                      </label>
                    </div>
                  </details>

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
                    className="w-full py-2 px-3 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Simpan & Terapkan Branding
                  </button>
                </div>

                {/* 4 Header Logo Slots */}
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Logo Header Kanan Atas (Maks. 4)
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-[11px] font-bold cursor-pointer">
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
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.05)] p-4 space-y-4">
              <div className="space-y-4">
                {/* Bug Position & Rotation Interval */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 grid grid-cols-2 gap-2.5">
                  <label className="text-xs">
                    <span className="block font-semibold text-slate-700 mb-1">Posisi Corner Bug</span>
                    <select
                      value={stageState.layers?.sponsorBug?.position || 'top-left'}
                      onChange={(e) =>
                        emitUpdate({ layers: { sponsorBug: { position: e.target.value } } })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-xs font-semibold text-slate-900"
                    >
                      <option value="top-left">Top Left</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                  </label>

                  <label className="text-xs">
                    <span className="block font-semibold text-slate-700 mb-1">Rotasi (detik)</span>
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
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-xs font-semibold text-slate-900"
                    />
                  </label>
                </div>

                {/* Add/Edit Sponsor Form */}
                <form onSubmit={handleSaveSponsor} className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
                  <div className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    {sponsorForm.id ? 'Edit Sponsor' : 'Tambah Sponsor Baru'}
                  </div>

                  <input
                    type="text"
                    required
                    value={sponsorForm.name}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, name: e.target.value })}
                    placeholder="Nama Sponsor (mis. Eiger Adventure)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                  />
                  <input
                    type="text"
                    value={sponsorForm.tagline}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, tagline: e.target.value })}
                    placeholder="Tagline singkat (opsional)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={sponsorForm.tier}
                      onChange={(e) => setSponsorForm({ ...sponsorForm, tier: e.target.value })}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] font-medium text-slate-900"
                    >
                      <option value="title">Title Sponsor</option>
                      <option value="official">Official Partner</option>
                      <option value="partner">Supported By</option>
                    </select>
                    <select
                      value={sponsorForm.placement}
                      onChange={(e) => setSponsorForm({ ...sponsorForm, placement: e.target.value })}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] font-medium text-slate-900"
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
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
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
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      <Upload size={14} />
                      <span>{savingSponsor ? 'Menyimpan...' : sponsorForm.id ? 'Simpan Perubahan' : 'Tambah Sponsor'}</span>
                    </button>
                    {sponsorForm.id && (
                      <button
                        type="button"
                        onClick={resetSponsorForm}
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
                              onClick={() => handleToggleSponsorActive(sp)}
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
                              onClick={() => handleEditSponsor(sp)}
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
              </div>
            </div>
          )}

          {mainView === 'playlist' && (
            <div className="mx-auto max-w-4xl">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="space-y-4">
                <form onSubmit={handleConnectObs} className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Koneksi OBS WebSocket v5
                    </span>
                    <span className="text-[11px] text-slate-500">Port default: 4455</span>
                  </div>
                  <input
                    type="text"
                    aria-label="URL OBS WebSocket"
                    value={obsUrl}
                    onChange={(e) => setObsUrl(e.target.value)}
                    placeholder="ws://127.0.0.1:4455"
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F4F6FA] border border-slate-200 text-slate-900 font-mono"
                  />
                  <input
                    type="password"
                    aria-label="Kata sandi OBS WebSocket"
                    value={obsPassword}
                    onChange={(e) => setObsPassword(e.target.value)}
                    placeholder="Password OBS WebSocket (kosongkan jika nonaktif)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F4F6FA] border border-slate-200 text-slate-900"
                  />
                  {obsError && (
                    <div className="text-xs text-red-800 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded">
                      {obsError}
                    </div>
                  )}
                  {obsFeedback && (
                    <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded">
                      {obsFeedback}
                    </div>
                  )}
                  <div className="flex gap-2">
                    {!obsConnected ? (
                      <button
                        type="submit"
                        disabled={obsConnecting}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {obsConnecting ? 'Menghubungkan...' : 'Hubungkan ke OBS Studio'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleDisconnectObs}
                        className="flex-1 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Putuskan OBS
                      </button>
                    )}
                  </div>
                </form>

                {/* OBS Scene Switcher (when connected) */}
                {obsConnected && obsScenes.length > 0 && (
                  <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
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
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <Film size={15} className="text-amber-600" />
                        Siaran Ulang Cepat (Replay &amp; Highlight)
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Simpan momen penting lalu putar langsung di layar siaran.
                      </p>
                    </div>
                    {obsConnected && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          replayBufferActive
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {replayBufferActive ? 'Buffer Aktif' : 'Buffer Mati'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-600 font-medium">Label Layar:</span>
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
                          className={`px-3 py-1 rounded-md font-black cursor-pointer transition-colors ${
                            activeMode
                              ? 'bg-[#2538EB] text-white'
                              : 'bg-[#F4F6FA] text-slate-700 border border-slate-200 hover:text-[#2538EB]'
                          }`}
                        >
                          {m.label}
                        </button>
                      )
                    })}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={manualClipTag}
                      onChange={(e) => setManualClipTag(e.target.value)}
                      placeholder="Catatan momen opsional (mis. DYNO KEREN)"
                      className="flex-1 px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {obsConnected && !replayBufferActive && (
                      <button
                        type="button"
                        onClick={handleStartReplayBuffer}
                        className="col-span-2 py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Aktifkan Replay Buffer OBS
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveReplayClip}
                      className="py-2.5 px-3 rounded-lg bg-[#F4F6FA] hover:bg-slate-100 border border-slate-200 text-slate-900 text-xs font-bold cursor-pointer"
                    >
                      Simpan Klip Terakhir
                    </button>

                    {!stageState.layers?.replay?.active ? (
                      <button
                        type="button"
                        onClick={handleOneClickInstantReplay}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer"
                      >
                        <Play size={13} />
                        <span>Putar Replay</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopInstantReplay}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                      >
                        <Square size={13} />
                        <span>Kembali ke Live</span>
                      </button>
                    )}
                  </div>

                  <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-slate-600 select-none">
                      Pengaturan Teknis OBS &amp; Auto-Clip (Lanjutan)
                    </summary>
                    <div className="mt-3 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          <span className="block text-slate-600 font-medium mb-1">Scene Live OBS</span>
                          <input
                            type="text"
                            value={stageState.obsSettings?.liveScene || 'Live'}
                            onChange={(e) => emitUpdate({ obsSettings: { liveScene: e.target.value } })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                          />
                        </label>
                        <label>
                          <span className="block text-slate-600 font-medium mb-1">Scene Replay OBS</span>
                          <input
                            type="text"
                            value={stageState.obsSettings?.replayScene || 'Instant Replay'}
                            onChange={(e) => emitUpdate({ obsSettings: { replayScene: e.target.value } })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                          />
                        </label>
                        <label className="col-span-2">
                          <span className="block text-slate-600 font-medium mb-1">Nama Media Source OBS</span>
                          <input
                            type="text"
                            value={stageState.obsSettings?.replayInputName || 'Replay Media'}
                            onChange={(e) => emitUpdate({ obsSettings: { replayInputName: e.target.value } })}
                            placeholder="mis. Replay Media"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F4F6FA] text-slate-900"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-slate-700 font-semibold">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(stageState.obsSettings?.autoClipOnTop)}
                            onChange={(e) => emitUpdate({ obsSettings: { autoClipOnTop: e.target.checked } })}
                            className="accent-[#2538EB]"
                          />
                          <span>Auto-Clip saat TOP! (+1.8s)</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(stageState.obsSettings?.autoClipOnSpeedFinish)}
                            onChange={(e) => emitUpdate({ obsSettings: { autoClipOnSpeedFinish: e.target.checked } })}
                            className="accent-[#2538EB]"
                          />
                          <span>Auto-Clip Speed Finish / PB</span>
                        </label>
                      </div>

                      <label className="block text-xs">
                        <span className="text-slate-600 font-medium">
                          Durasi Auto-Return ke Live: <strong>{replayDurationSec} detik</strong>
                        </span>
                        <input
                          type="range"
                          min="4"
                          max="30"
                          value={replayDurationSec}
                          onChange={(e) => setReplayDurationSec(parseInt(e.target.value, 10))}
                          className="w-full mt-1 accent-[#2538EB]"
                        />
                      </label>
                    </div>
                  </details>
                </div>

                {/* Persistent Highlight Bank & Sequential Rekap Reel */}
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2538EB] hover:bg-[#1D2DC4] disabled:opacity-40 text-white text-xs font-black cursor-pointer"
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
                            ? 'bg-[#2538EB] text-white'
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
                              <div className="text-[10px] font-mono text-slate-600 truncate mt-0.5">
                                {clip.clip_path}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePlayHighlightClip(clip)}
                              className="px-2 py-1 rounded bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-[11px] font-bold cursor-pointer"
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
              </div>
            </div>
          )}
        </div>
      )}

      {!showPreFlightSetup && (
        <StudioStatusFooter
          cpuPercent={cpuPercent}
          cpuLabel={cpuLabel}
          fpsValue={fpsValue}
          droppedFrames={droppedFrames}
          droppedFramesText={droppedFramesText}
          bitrateLabel={bitrateLabel}
          bitrateText={bitrateLabel}
          socketConnected={socketConnected}
          obsConnected={obsConnected}
          liveClock={liveClock}
          streamActive={streamActive}
          recordActive={recordActive}
          lightTheme
          onOpenGuide={() => setShowGuideModal(true)}
        />
      )}

      <LocalServerModal open={localServerModalOpen} onClose={() => setLocalServerModalOpen(false)} />

      {/* Panduan Penggunaan Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="broadcast-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-full overflow-y-auto rounded-2xl bg-white border border-slate-200/80 shadow-2xl text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-[#2538EB]" />
                <h4 id="broadcast-guide-title" className="text-sm font-extrabold uppercase tracking-wide">
                  Panduan Cepat Broadcast Studio
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              <div className="p-3 rounded-xl bg-[#F4F6FA] border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">1. Hubungkan ke OBS Studio</div>
                <p>Klik <strong>Copy Stage URL</strong> lalu tambahkan sebagai <em>Browser Source</em> di OBS dengan resolusi <strong>1920×1080</strong>. Aktifkan opsi <strong>Chroma</strong> jika membutuhkan latar belakang hijau.</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6FA] border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">2. Studio Mode: Preview ke Program</div>
                <p>Pilih scene di panel <strong>Scenes</strong> untuk menaruhnya ke layar <strong>PREVIEW</strong> (hijau), lalu klik <strong>Take</strong> (dengan transisi) atau <strong>Cut</strong> untuk menayangkannya ke <strong>PROGRAM</strong>.</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6FA] border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">3. Graphics, Assets & OBS Setup</div>
                <p>Gunakan tab <strong>Graphics</strong>, <strong>Assets</strong>, dan <strong>Playlist</strong> di bar atas untuk mengatur Fokus Atlet, Branding Logo Header, Sponsor, dan OBS WebSocket v5.</p>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-xl bg-[#2538EB] hover:bg-[#1D2DC4] text-white text-xs font-bold cursor-pointer"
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
