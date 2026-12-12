import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { io } from '../utils/realtimeSocket'
import { BroadcastBgmPlayer, NO_COPYRIGHT_TRACKS } from '../lib/broadcastAudio'
import {
  getCueScene,
  getObsOutputStatus,
  getStudioCommand,
  mergeStudioPatch,
  resolveCameraSources
} from '../utils/broadcastStudio'
import {
  Award,
  BookOpen,
  Camera,
  CircleStop,
  Clapperboard,
  Clock,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Headphones,
  Info,
  Layers,
  LayoutGrid,
  LoaderCircle,
  Medal,
  Megaphone,
  Monitor,
  Music,
  Palette,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Radio,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  Star,
  Trash2,
  Tv,
  Upload,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Volume2,
  X
} from 'lucide-react'
import { resolveStingerTiming } from '../lib/broadcastMotion'
import ObsWebSocketClient from '../utils/obsWebSocket'
import StudioHeaderBar from '../components/broadcast-studio/StudioHeaderBar'
import StudioMonitorsPanel, { HoldToConfirmButton } from '../components/broadcast-studio/StudioMonitorsPanel'
import { StudioObsAudio, StudioWebAudioMonitor } from '../components/broadcast-studio/StudioRightSidebar'
import { useStudioObsAudio } from '../components/broadcast-studio/useStudioObsAudio'
import { useLocalAudioMonitor } from '../components/broadcast-studio/useLocalAudioMonitor'
import StudioPlaylistPanel from '../components/broadcast-studio/StudioPlaylistPanel'
import StudioStatusFooter from '../components/broadcast-studio/StudioStatusFooter'
import LocalServerModal from '../components/LocalServerModal'

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'
const CARD = 'rounded-lg border border-[#262932] bg-[#16181D] p-4 text-zinc-100'
const INPUT =
  'w-full min-h-9 rounded-md border border-[#2C303A] bg-[#0C0D10] px-3 py-1.5 text-xs font-medium text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-zinc-400 focus:outline-none'
const ACTIVE_PILL =
  'border-[#3C4252] bg-[#272B35] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
const BTN_SECONDARY =
  'border border-[#343946] bg-[#1F222A] text-zinc-100 hover:border-[#4A5162] hover:bg-[#272B35]'

function ToggleSwitch({ checked, onChange, label, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 cursor-pointer group rounded-full ${FOCUS_RING}`}
    >
      {label && (
        <span className="text-xs font-semibold text-zinc-300 group-hover:text-white">
          {label}
        </span>
      )}
      <span
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#16A34A]' : 'bg-zinc-700'
        }`}
      >
        <span
          className="inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform"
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
    lowerThird: { visible: true, variant: 'lt-default' },
    timer: { visible: true, position: 'top-right' },
    leaderboard: { visible: false },
    startList: { visible: false, title: 'OFFICIAL START LIST', routeFilter: 0 },
    podium: { visible: false, title: 'OFFICIAL PODIUM', subtitle: 'JUARA KEJUARAAN RESMI' },
    athleteIntro: { visible: false },
    splitHud: { visible: false, maskEmptySlots: true },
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
    replay: { active: false, mode: 'replay', label: 'INSTANT REPLAY', sublabel: '', speedLabel: 'SLOW-MO', savedPath: '', clipTimestamp: null, durationSec: 0 },
    bgm: { playing: false, trackId: 'summit-horizon', title: 'Summit Horizon', artist: 'FPTI Broadcast Audio', volume: 0.35, customUrl: '', showNowPlaying: true, muted: false },
    camera: { enabled: false, deviceId: '', deviceLabel: '', cam2DeviceId: '', cam2Label: '', streamUrl: '', cam2StreamUrl: '', program: 'cam1', mirror: false }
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
  { id: 'cue-runner', title: 'Klasemen Kategori', duration: '00:10', sceneId: 'leaderboard' },
  { id: 'cue-lt', title: 'Fokus 1 Atlet', duration: '--:--', sceneId: 'single-athlete' },
  { id: 'cue-break', title: 'Istirahat / Jeda', duration: '05:00', sceneId: 'break' },
  { id: 'cue-closing', title: 'Podium Juara', duration: '00:20', sceneId: 'closing' }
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

const MAIN_SCENES = [
  { id: 'opening', keyNum: '1', label: 'Opening', sub: 'Layar pembuka', icon: Clapperboard },
  { id: 'frame-standings', keyNum: '2', label: 'Utama + Skor', sub: 'Kamera & daftar skor', icon: LayoutGrid },
  { id: 'single-athlete', keyNum: '3', label: 'Fokus Atlet', sub: 'Kamera penuh + nama', icon: Users },
  { id: 'split-screen', keyNum: '4', label: 'Multi-Kamera', sub: '2 / 3 / 4 jalur', icon: Columns2 },
  { id: 'leaderboard', keyNum: '5', label: 'Klasemen', sub: 'Tabel / PiP / Start', icon: Award },
  { id: 'break', keyNum: '6', label: 'Jeda / Break', sub: 'Hitung mundur jeda', icon: Monitor },
  { id: 'closing', keyNum: '7', label: 'Podium', sub: 'Seremoni juara 1-2-3', icon: Medal },
  { id: 'sponsors', keyNum: '8', label: 'Sponsor', sub: 'Layar / Strip / Loop', icon: Sparkles }
]

// Scenes that show a single full camera; each remembers its own Cam 1 / Cam 2.
const CAMERA_SCENES = ['frame-standings', 'single-athlete']
const SCENE_CAMS_STORAGE_KEY = 'fpti_scene_cams'

function loadSceneCams() {
  try {
    const saved = JSON.parse(localStorage.getItem(SCENE_CAMS_STORAGE_KEY) || '{}')
    return Object.fromEntries(CAMERA_SCENES.map((id) => [id, saved?.[id] === 'cam2' ? 'cam2' : 'cam1']))
  } catch {
    return Object.fromEntries(CAMERA_SCENES.map((id) => [id, 'cam1']))
  }
}

const OVERLAY_TOGGLES = [
  { key: 'lowerThird', label: 'Nama Atlet', icon: Tv },
  { key: 'timer', label: 'Jam Timer', icon: Clock },
  { key: 'headerBar', label: 'Logo & Header', icon: Sparkles },
  { key: 'sponsorBug', label: 'Sponsor Pojok', icon: Pin },
  { key: 'athleteIntro', label: 'Profil Atlet', icon: UserCheck }
]

const LT_VARIANTS = [
  { id: 'lt-default', label: 'Lengkap' },
  { id: 'lt-simple', label: 'Simpel' },
  { id: 'lt-club', label: 'Klub' },
  { id: 'lt-category', label: 'Babak' }
]

const ROUND_PHASES = [
  { id: 'observation', label: 'Observasi' },
  { id: 'climbing', label: 'Panjat Live' },
  { id: 'changeover', label: 'Changeover' },
  { id: 'hold', label: 'Tech Hold' },
  { id: 'official', label: 'Official' }
]

const TIMER_PRESETS = [
  { preset: 'observation-2m', label: 'Obs 2m' },
  { preset: 'observation-8m', label: 'Obs 8m' },
  { preset: 'qual-5m', label: 'Qual 5m' },
  { preset: 'final-4m', label: 'Final 4m' }
]

const SETUP_SUB_TABS = [
  ['branding', 'Branding & Intro'],
  ['sponsors', 'Sponsor'],
  ['camera', 'Kamera Browser'],
  ['rundown', 'Rundown']
]

function BroadcastControlPage() {
  const navigate = useNavigate()
  const [socketConnected, setSocketConnected] = useState(false)
  const [stageState, setStageState] = useState(DEFAULT_STAGE_STATE)
  const [speedCompetitions, setSpeedCompetitions] = useState([])
  const [boulderCompetitions, setBoulderCompetitions] = useState([])
  const [boulderClimbers, setBoulderClimbers] = useState([])
  const [sponsors, setSponsors] = useState([])

  // Unified Cockpit UI State
  const [mainTab, setMainTab] = useState('live') // 'live' | 'setup' | 'obs'
  const [setupSubTab, setSetupSubTab] = useState('branding') // 'branding' | 'sponsors' | 'camera' | 'rundown'
  const [execMode, setExecMode] = useState(() => {
    try {
      const saved = localStorage.getItem('fpti_studio_exec_mode')
      if (saved === 'direct' || saved === 'preview-take') return saved
    } catch {
      // ignore storage errors
    }
    return 'preview-take'
  })
  const [userLabel, setUserLabel] = useState('Operator')
  const [prepared, setPrepared] = useState(null)
  const [sceneCams, setSceneCams] = useState(loadSceneCams)
  const sceneCamsRef = useRef(sceneCams)
  sceneCamsRef.current = sceneCams
  const [obsStream, setStreamActive] = useState(null)
  const [obsRecord, setRecordActive] = useState(null)
  const [obsPending, setObsPending] = useState(null)
  const [camProgramPending, setCamProgramPending] = useState(null)
  const obsRequestRef = useRef(null)
  const camProgramPendingRef = useRef(null)
  const camProgramTimerRef = useRef(null)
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
  const [monitorBg, setMonitorBg] = useState('dark')
  const [copyStatus, setCopyStatus] = useState('idle')
  const [previewNonce, setPreviewNonce] = useState(0)
  const [monitorScale, setMonitorScale] = useState(0.4)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [fullStudioMode, setFullStudioMode] = useState(false)
  const [pgmExpanded, setPgmExpanded] = useState(false)
  const [showGuideModal, setShowGuideModal] = useState(false)
  const [localServerModalOpen, setLocalServerModalOpen] = useState(false)

  // Undo Clear Overlay state (5s window)
  const [undoClearSnapshot, setUndoClearSnapshot] = useState(null)
  const undoClearTimerRef = useRef(null)

  // Browser Camera detection state (in Setup tab)
  const [cameraDevices, setCameraDevices] = useState([])
  const [detectingCameras, setDetectingCameras] = useState(false)
  const [cameraDetectMsg, setCameraDetectMsg] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem('fpti_studio_exec_mode', execMode)
    } catch {
      // ignore storage errors
    }
  }, [execMode])

  useEffect(() => {
    try {
      localStorage.setItem('fpti_studio_rundown_v1', JSON.stringify(playlistItems))
    } catch {
      // ignore storage errors
    }
  }, [playlistItems])

  // Draft states
  const [tickerDraft, setTickerDraft] = useState('')
  const [bumperTitleDraft, setBumperTitleDraft] = useState('')
  const [bumperSubtitleDraft, setBumperSubtitleDraft] = useState('')
  const [stingerLabelDraft, setStingerLabelDraft] = useState('SOLO RAYA 2026')
  const [stingerSublabelDraft, setStingerSublabelDraft] = useState('LIVE BROADCAST')
  const [stingerStyle, setStingerStyle] = useState('diagonal-wipe')
  const [transitionMode, setTransitionMode] = useState('stinger')
  const [stingerSpeed, setStingerSpeed] = useState('normal')
  const [stingerAccent, setStingerAccent] = useState('cobalt')
  const [bgmMonitorLocal, setBgmMonitorLocal] = useState(false)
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
  const studioStatus = streamActive ? 'on-air' : outputUnknown ? 'unknown' : 'rehearsal'

  const socketRef = useRef(null)
  const obsClientRef = useRef(null)
  const obsAudio = useStudioObsAudio(obsClientRef, obsConnected)
  const localAudio = useLocalAudioMonitor()
  const monitorContainerRef = useRef(null)
  const replayReturnTimerRef = useRef(null)
  const obsSceneCutTimerRef = useRef(null)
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
  }, [mainTab, execMode, pgmExpanded, fullStudioMode])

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
      const nextProgram = next.layers?.camera?.program === 'cam2' ? 'cam2' : 'cam1'
      if (camProgramPendingRef.current === nextProgram) {
        camProgramPendingRef.current = null
        setCamProgramPending(null)
        if (camProgramTimerRef.current) {
          clearTimeout(camProgramTimerRef.current)
          camProgramTimerRef.current = null
        }
      }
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
      if (undoClearTimerRef.current) clearTimeout(undoClearTimerRef.current)
      clearTimeout(camProgramTimerRef.current)
      autoClipTimersRef.current.forEach((t) => clearTimeout(t))
      autoClipTimersRef.current = []
      socket.disconnect()
      const obsClient = obsClientRef.current
      obsClientRef.current = null
      obsClient?.disconnect()
    }
  }, [fetchSponsors, fetchHighlights])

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
        if (
          frame.contentWindow &&
          url.origin === window.location.origin &&
          url.pathname === '/overlay/stage' &&
          url.searchParams.get('pv') !== '1'
        ) {
          frame.contentWindow.postMessage({ type: 'broadcast-preview-patch', patch }, window.location.origin)
        }
      })
    } catch {
      // ignore cross-origin/unloaded iframe errors
    }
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
    if (patch) postProgramPatch(patch)
    if (socketRef.current?.connected) {
      socketRef.current.emit('broadcast:update', patch)
    } else if (patch && typeof patch === 'object') {
      fetch('/api/broadcast/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(patch)
      }).catch(() => {})
    }
  }, [postProgramPatch])

  const triggerStinger = useCallback((override = {}) => {
    const payload = {
      clientId: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      style: override.style || stingerStyle || 'diagonal-wipe',
      label: override.label || stingerLabelDraft || 'SOLO RAYA 2026',
      sublabel: override.sublabel ?? stingerSublabelDraft,
      accent: override.accent || stingerAccent || 'cobalt',
      speed: override.speed || stingerSpeed || 'normal',
      mode: 'wipe',
      ephemeral: Boolean(override.ephemeral),
      variant: override.variant || ''
    }
    if (socketRef.current?.connected) {
      socketRef.current.emit('broadcast:trigger-stinger', payload)
    } else {
      fetch('/api/broadcast/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ event: 'broadcast:trigger-stinger', payload })
      }).catch(() => {})
    }
  }, [stingerStyle, stingerLabelDraft, stingerSublabelDraft, stingerAccent, stingerSpeed])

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
    } else if (targetScene && obsScenes.length > 0) {
      setObsFeedback(`Scene OBS "${targetScene}" tidak ditemukan. Scene tersedia: ${obsScenes.map((s) => s.sceneName).join(', ')}`)
    }
  }, [obsConnected, obsScenes, stageState.obsSettings])

  const handleTimerPreset = (payload) => {
    socketRef.current?.emit('broadcast:timer-preset', payload)
  }

  const handleCopyStageUrl = async () => {
    const ok = await copyToClipboard(masterStageUrl)
    setCopyStatus(ok ? 'copied' : 'failed')
    setTimeout(() => setCopyStatus('idle'), 2000)
  }

  // Branding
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
      const url = sponsorForm.id ? `/api/broadcast/sponsors/${sponsorForm.id}` : '/api/broadcast/sponsors'
      const method = sponsorForm.id ? 'PUT' : 'POST'
      const res = await fetch(url, { method, credentials: 'include', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan sponsor')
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
      const res = await fetch(`/api/broadcast/sponsors/${id}`, { method: 'DELETE', credentials: 'include' })
      if (res.ok) await fetchSponsors()
    } catch (err) {
      console.error('[BROADCAST] Delete sponsor error:', err)
    }
  }

  // Camera detection
  const handleDetectCameras = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraDetectMsg('Browser tidak mendukung akses kamera.')
      return
    }
    setDetectingCameras(true)
    setCameraDetectMsg('')
    try {
      const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      tempStream.getTracks().forEach((t) => t.stop())
      const all = await navigator.mediaDevices.enumerateDevices()
      const videoInputs = all.filter((d) => d.kind === 'videoinput')
      setCameraDevices(videoInputs)
      if (videoInputs.length === 0) {
        setCameraDetectMsg('Tidak ada kamera terdeteksi.')
      } else {
        setCameraDetectMsg(`${videoInputs.length} kamera siap dipilih.`)
        const cam = stageState.layers?.camera || {}
        if (!cam.deviceId && videoInputs[0]?.deviceId) {
          emitUpdate({
            layers: {
              camera: {
                ...cam,
                deviceId: videoInputs[0].deviceId,
                deviceLabel: videoInputs[0].label || 'Kamera 1'
              }
            }
          })
        }
      }
    } catch {
      setCameraDetectMsg('Izin kamera ditolak atau kamera sedang digunakan aplikasi lain.')
    } finally {
      setDetectingCameras(false)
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
        const clip = { path: savedPath, time: new Date().toLocaleTimeString('id-ID') }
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

  const handleDisconnectObs = () => clearObsConnection(obsClientRef.current)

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
      await fetch(`/api/broadcast/highlights/${clipId}`, { method: 'DELETE', credentials: 'include' })
      await fetchHighlights()
    } catch (err) {
      setObsError(err.message)
    }
  }

  const bindAndPlayClipOnObs = async (clipPath, replayPayload, triggerTransition = true) => {
    if (obsConnected && obsClientRef.current && clipPath) {
      const rInput = stageStateRef.current.obsSettings?.replayInputName
      if (rInput) {
        try {
          await obsClientRef.current.call('SetInputSettings', {
            inputName: rInput,
            inputSettings: { local_file: clipPath },
            overlay: true
          })
          setObsFeedback(`Klip OBS "${rInput}" siap: ${clipPath}`)
        } catch (err) {
          setObsError(`Media source "${rInput}" gagal diperbarui: ${err.message}`)
        }
      }
    }

    const { cutMs } = resolveStingerTiming('replay-wipe', 'normal')
    if (triggerTransition) {
      const isHighlightMode = replayPayload.mode === 'highlight'
      triggerStinger({
        ephemeral: true,
        style: 'replay-wipe',
        variant: 'replay-enter',
        label: replayPayload.label || (isHighlightMode ? 'HIGHLIGHT MOMENT' : 'INSTANT REPLAY'),
        sublabel: replayPayload.sublabel || (isHighlightMode ? 'MOMEN PILIHAN' : 'VIDEO REPLAY'),
        accent: isHighlightMode ? 'gold' : 'crimson',
        speed: 'normal'
      })
    }

    if (obsSceneCutTimerRef.current) {
      clearTimeout(obsSceneCutTimerRef.current)
      obsSceneCutTimerRef.current = null
    }

    obsSceneCutTimerRef.current = setTimeout(async () => {
      obsSceneCutTimerRef.current = null
      socketRef.current?.emit('broadcast:trigger-replay', {
        active: true,
        speedLabel: replayPayload.speedLabel || '',
        savedPath: clipPath || '',
        ...replayPayload
      })

      if (obsConnected && obsClientRef.current) {
        const rScene = stageStateRef.current.obsSettings?.replayScene
        if (rScene && obsScenes.some((s) => s.sceneName === rScene)) {
          try {
            await obsClientRef.current.call('SetCurrentProgramScene', { sceneName: rScene })
          } catch (err) {
            setObsError(err.message)
          }
        }
      }
    }, triggerTransition ? cutMs : 0)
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
        if (!recapCancelRef.current) handleStopInstantReplay()
        return
      }
      const clip = reel[index]
      const durSec = Math.max(4, parseInt(clip.duration_sec, 10) || replayDurationSec || 10)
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
      recapStepTimerRef.current = setTimeout(() => playStep(index + 1), durSec * 1000)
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

    const { cutMs } = resolveStingerTiming('replay-wipe', 'fast')
    triggerStinger({
      ephemeral: true,
      style: 'replay-wipe',
      variant: 'live-return',
      label: 'BACK TO LIVE',
      sublabel: stageStateRef.current.branding?.channelName || 'LIVE CAMERA FEED',
      accent: 'cobalt',
      speed: 'fast'
    })

    if (obsSceneCutTimerRef.current) {
      clearTimeout(obsSceneCutTimerRef.current)
      obsSceneCutTimerRef.current = null
    }

    obsSceneCutTimerRef.current = setTimeout(async () => {
      obsSceneCutTimerRef.current = null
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
    }, cutMs)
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
      if (obsClientRef.current === client) {
        setObsError(`Gagal mengonfirmasi status ${isStream ? 'siaran' : 'rekaman'}: ${err.message}`)
      }
    } finally {
      if (obsRequestRef.current === request) {
        obsRequestRef.current = null
        setObsPending(null)
      }
    }
  }

  const CLEARABLE_LAYER_KEYS = [
    'introSlate', 'startList', 'headerBar', 'lowerThird', 'timer',
    'leaderboard', 'podium', 'athleteIntro', 'splitHud', 'sponsorShowcase',
    'sponsorBug', 'ticker', 'bumper'
  ]

  const handleClearOverlays = () => {
    const snapshot = {}
    for (const k of CLEARABLE_LAYER_KEYS) {
      snapshot[k] = { visible: Boolean(stageState.layers?.[k]?.visible) }
    }
    snapshot.replay = { active: Boolean(stageState.layers?.replay?.active) }
    setUndoClearSnapshot(snapshot)
    if (undoClearTimerRef.current) clearTimeout(undoClearTimerRef.current)
    undoClearTimerRef.current = setTimeout(() => {
      setUndoClearSnapshot(null)
      undoClearTimerRef.current = null
    }, 5000)

    emitUpdate({
      layers: {
        ...Object.fromEntries(CLEARABLE_LAYER_KEYS.map((key) => [key, { visible: false }])),
        bumper: { visible: false, countdownEndTime: null },
        replay: { active: false }
      }
    })
  }

  const handleUndoClear = () => {
    if (!undoClearSnapshot) return
    if (undoClearTimerRef.current) {
      clearTimeout(undoClearTimerRef.current)
      undoClearTimerRef.current = null
    }
    emitUpdate({ layers: undoClearSnapshot })
    setUndoClearSnapshot(null)
  }

  const handleCloseBlocking = () => {
    const key = ['bumper', 'introSlate', 'leaderboard', 'sponsorShowcase', 'startList', 'podium']
      .find((name) => stageState.layers?.[name]?.visible)
    if (key) {
      emitUpdate({
        layers: {
          [key]: { visible: false, ...(key === 'bumper' ? { countdownEndTime: null } : {}) }
        }
      })
    }
  }

  const liveClock = streamActive && Number.isFinite(obsTelemetry?.stream?.outputDuration)
    ? [3600, 60, 1].map((unit, i) => {
        const value = Math.floor(obsTelemetry.stream.outputDuration / 1000 / unit)
        return String(i ? value % 60 : value).padStart(2, '0')
      }).join(':')
    : '—'

  const programSceneId = useMemo(() => {
    if (stageState.layers?.introSlate?.visible) return 'opening'
    if (stageState.layers?.bumper?.visible) return 'break'
    if (stageState.layers?.podium?.visible) return 'closing'
    if (stageState.layers?.sponsorShowcase?.visible) return 'sponsors'
    if (
      stageState.layers?.leaderboard?.visible ||
      stageState.layers?.startList?.visible ||
      stageState.layoutMode === 'pip-leaderboard'
    ) return 'leaderboard'
    if (['split-2', 'split-3', 'split-4'].includes(stageState.layoutMode)) return 'split-screen'
    if (stageState.layoutMode === 'single') return 'single-athlete'
    return 'frame-standings'
  }, [stageState.layers, stageState.layoutMode])

  const programLabel = MAIN_SCENES.find(({ id }) => id === programSceneId)?.label || 'Utama'

  const buildScenePatch = useCallback((sceneId) => {
    const layers = {
      introSlate: { visible: sceneId === 'opening' },
      bumper: { visible: sceneId === 'break' },
      podium: { visible: sceneId === 'closing' },
      leaderboard: { visible: sceneId === 'leaderboard' },
      startList: { visible: false },
      sponsorShowcase: { visible: sceneId === 'sponsors', mode: sponsorShowcaseDraft?.mode || 'slate' }
    }
    if (sceneId === 'break') {
      layers.bumper.title = bumperTitleDraft || 'SEGERA DIMULAI'
      layers.bumper.subtitle = bumperSubtitleDraft || 'Sirkuit Panjat Tebing Solo Raya 2026'
    }
    if (['opening', 'break', 'closing', 'sponsors'].includes(sceneId)) return { layers }
    if (sceneId === 'leaderboard') {
      return {
        layoutMode: 'single',
        layers: { ...layers, splitHud: { visible: false } }
      }
    }
    if (sceneId === 'single-athlete') {
      return {
        layoutMode: 'single',
        layers: { ...layers, splitHud: { visible: false } }
      }
    }
    if (sceneId === 'split-screen') {
      const layoutMode = ['split-2', 'split-3', 'split-4'].includes(stageState.layoutMode)
        ? stageState.layoutMode
        : 'split-2'
      return {
        layoutMode,
        ...(stageState.boulderFormat !== 'concurrent' ? { boulderFormat: 'concurrent' } : {}),
        layers: { ...layers, splitHud: { visible: true } }
      }
    }
    return {
      layoutMode: 'frame-leaderboard',
      layers: {
        ...layers,
        splitHud: { visible: false }
      }
    }
  }, [bumperTitleDraft, bumperSubtitleDraft, stageState.layoutMode, stageState.boulderFormat])

  const preparedPatch = useMemo(() => prepared && (prepared.patch || buildScenePatch(prepared.sceneId)), [prepared, buildScenePatch])
  const previewPatch = useMemo(() => preparedPatch ? mergeStudioPatch(stageState, preparedPatch) : stageState, [preparedPatch, stageState])
  const effectiveState = execMode === 'preview-take' ? previewPatch : stageState

  const commitProgram = useCallback(async (patch, transitionStyle, sceneId) => {
    const nextPatch = { ...patch }
    if (transitionStyle) {
      nextPatch._triggerStinger = {
        clientId: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        style: transitionStyle,
        label: stingerLabelDraft || 'SOLO RAYA 2026',
        sublabel: stingerSublabelDraft,
        accent: stingerAccent || 'cobalt',
        speed: stingerSpeed || 'normal',
        mode: 'wipe'
      }
    }
    emitUpdate(nextPatch)
    if (obsSceneCutTimerRef.current) {
      clearTimeout(obsSceneCutTimerRef.current)
      obsSceneCutTimerRef.current = null
    }
    if (nextPatch.layoutMode && sceneId !== 'leaderboard') {
      if (transitionStyle) {
        const { cutMs } = resolveStingerTiming(transitionStyle, stingerSpeed)
        obsSceneCutTimerRef.current = setTimeout(() => {
          obsSceneCutTimerRef.current = null
          syncObsLayoutScene(nextPatch.layoutMode)
        }, cutMs)
      } else {
        await syncObsLayoutScene(nextPatch.layoutMode)
      }
    }
  }, [emitUpdate, stingerLabelDraft, stingerSublabelDraft, stingerAccent, stingerSpeed, syncObsLayoutScene])

  const editPreview = useCallback((patch, label = 'Perubahan Preview') => {
    setPrepared((prev) => ({
      ...prev,
      sceneId: prev?.sceneId || programSceneId,
      inheritedScene: prev?.sceneId ? Boolean(prev.inheritedScene) : true,
      label: prev?.label || label,
      patch: mergeStudioPatch(prev?.patch || (prev?.sceneId ? buildScenePatch(prev.sceneId) : {}), patch)
    }))
  }, [programSceneId, buildScenePatch])

  const applyControlChange = useCallback((patch, label = 'Kontrol studio') => {
    if (execMode === 'preview-take') {
      editPreview(patch, label)
    } else {
      emitUpdate(patch)
    }
  }, [execMode, editPreview, emitUpdate])

  const applySceneAction = useCallback((sceneId, extraPatch = {}, customLabel = null) => {
    const sceneMeta = MAIN_SCENES.find((s) => s.id === sceneId)
    const label = customLabel || sceneMeta?.label || sceneId
    let basePatch = buildScenePatch(sceneId)
    const liveCamera = stageStateRef.current?.layers?.camera || {}
    if (CAMERA_SCENES.includes(sceneId) && liveCamera.enabled && resolveCameraSources(liveCamera).cam2Configured) {
      basePatch = mergeStudioPatch(basePatch, { layers: { camera: { program: sceneCamsRef.current[sceneId] || 'cam1' } } })
    }
    const fullPatch = extraPatch && Object.keys(extraPatch).length > 0 ? mergeStudioPatch(basePatch, extraPatch) : basePatch

    if (execMode === 'preview-take') {
      setPrepared({ sceneId, label, patch: fullPatch })
      return
    }
    const style = transitionMode === 'cut' ? null : stingerStyle
    commitProgram(fullPatch, style, sceneId)
  }, [execMode, buildScenePatch, transitionMode, stingerStyle, commitProgram])

  const handleSelectCategory = useCallback((category) => {
    const events = category === 'speed' ? speedCompetitions : boulderCompetitions
    applyControlChange(
      { activeCategory: category, competitionId: events[0]?.id || null },
      `Kategori ${category === 'speed' ? 'Speed' : 'Boulder'}`
    )
  }, [speedCompetitions, boulderCompetitions, applyControlChange])

  const handleSelectCompetition = useCallback((id) => {
    applyControlChange({ competitionId: id }, 'Kompetisi')
  }, [applyControlChange])

  const canTake = Boolean(preparedPatch)
  const transitionLabel = transitionMode === 'cut' ? 'Cut' : stingerStyle

  const takePrepared = useCallback((cut = false) => {
    if (!canTake) return
    const style = cut || transitionMode === 'cut' ? null : stingerStyle
    const patch = prepared.breakMinutes
      ? mergeStudioPatch(preparedPatch, { layers: { bumper: { countdownEndTime: Date.now() + prepared.breakMinutes * 60000 } } })
      : preparedPatch
    commitProgram(patch, style, prepared.inheritedScene ? undefined : prepared.sceneId)
    setActiveCueId(prepared.cueId || null)
    setPrepared(null)
  }, [canTake, commitProgram, prepared, preparedPatch, stingerStyle, transitionMode])

  // Camera source is a live cut: it bypasses Preview/Take but waits for the
  // server snapshot before the button stops showing a pending state.
  const selectProgramCamera = useCallback((program) => {
    camProgramPendingRef.current = program
    setCamProgramPending(program)
    clearTimeout(camProgramTimerRef.current)
    camProgramTimerRef.current = setTimeout(() => {
      camProgramTimerRef.current = null
      camProgramPendingRef.current = null
      setCamProgramPending(null)
    }, 4000)
    emitUpdate({ layers: { camera: { program } } })
  }, [emitUpdate])

  // Per-scene camera on the scene cards. On the live (PGM) scene it cuts
  // immediately; on the staged (PVW) scene it updates the pending Take;
  // otherwise it is remembered and applied when that scene is chosen.
  const chooseSceneCam = useCallback((sceneId, cam) => {
    setSceneCams((prev) => {
      const next = { ...prev, [sceneId]: cam }
      try { localStorage.setItem(SCENE_CAMS_STORAGE_KEY, JSON.stringify(next)) } catch { /* storage full/blocked */ }
      return next
    })
    if (programSceneId === sceneId) {
      selectProgramCamera(cam)
    } else if (prepared?.sceneId === sceneId) {
      setPrepared((prev) => (prev ? { ...prev, patch: mergeStudioPatch(prev.patch || {}, { layers: { camera: { program: cam } } }) } : prev))
    }
  }, [programSceneId, prepared?.sceneId, selectProgramCamera])

  // Keep the live scene's card in sync with cuts made by the header switcher or Alt+1/Alt+2.
  const liveCameraProgram = stageState.layers?.camera?.program === 'cam2' ? 'cam2' : 'cam1'
  useEffect(() => {
    if (!CAMERA_SCENES.includes(programSceneId)) return
    setSceneCams((prev) => {
      if (prev[programSceneId] === liveCameraProgram) return prev
      const next = { ...prev, [programSceneId]: liveCameraProgram }
      try { localStorage.setItem(SCENE_CAMS_STORAGE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }, [programSceneId, liveCameraProgram])

  // Keyboard hotkeys: Esc (exit Full Studio), Alt+T (Take), 1-7 (Scenes)
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && fullStudioMode) {
        setFullStudioMode(false)
        return
      }
      if (mainTab !== 'live' || showGuideModal || localServerModalOpen) return
      const cmd = getStudioCommand(event)
      if (!cmd) return
      if (cmd === 'take' && execMode === 'preview-take' && canTake) {
        event.preventDefault()
        takePrepared()
        return
      }
      if (cmd.startsWith('camera:')) {
        const cam = `cam${cmd.slice(7)}`
        const cams = resolveCameraSources(stageStateRef.current?.layers?.camera || {})
        if (stageStateRef.current?.layers?.camera?.enabled && (cam === 'cam1' || cams.cam2Configured)) {
          event.preventDefault()
          selectProgramCamera(cam)
        }
        return
      }
      if (cmd.startsWith('scene:')) {
        const idx = Number(cmd.slice(6)) - 1
        const scene = MAIN_SCENES[idx]
        if (scene) {
          event.preventDefault()
          applySceneAction(scene.id)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullStudioMode, mainTab, showGuideModal, localServerModalOpen, execMode, canTake, takePrepared, applySceneAction, selectProgramCamera])

  const handleRunPlaylistCue = (item) => {
    const sceneId = getCueScene(item.sceneId)
    if (!sceneId) {
      setActiveCueId(item.id)
      return
    }
    const extraPatch = sceneId === 'replay' ? { layers: { replay: { active: true } } } : {}
    if (execMode === 'preview-take') {
      setPrepared({
        label: item.title,
        sceneId,
        cueId: item.id,
        patch: mergeStudioPatch(buildScenePatch(sceneId), extraPatch)
      })
    } else {
      applySceneAction(sceneId, extraPatch, item.title)
      setActiveCueId(item.id)
    }
  }

  const handleAddPlaylistCue = ({ title, duration, sceneId }) => {
    setPlaylistItems((prev) => [
      ...prev,
      { id: `cue-${Date.now()}`, title, duration: duration || '--:--', sceneId: sceneId || '', isCustom: true }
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
    ? 'Klasemen'
    : stageState.layers?.sponsorShowcase?.visible
    ? 'Layar Sponsor'
    : stageState.layers?.startList?.visible
    ? 'Start List'
    : stageState.layers?.podium?.visible
    ? 'Podium Juara'
    : null

  const effectiveCoveringLabel = effectiveState.layers?.introSlate?.visible
    ? 'Opening'
    : effectiveState.layers?.bumper?.visible
    ? 'Layar Jeda'
    : effectiveState.layers?.sponsorShowcase?.visible
    ? 'Layar Sponsor'
    : null

  const bgmVolume = stageState.layers?.bgm?.volume ?? 0.35
  const bgmMuted = Boolean(stageState.layers?.bgm?.muted)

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
      if (obsSceneCutTimerRef.current) clearTimeout(obsSceneCutTimerRef.current)
    }
  }, [])

  const telemetry = obsConnected ? obsTelemetry : null
  const fpsValue = telemetry?.fps == null ? null : Number(telemetry.fps.toFixed(1))
  const cpuPercent = telemetry?.cpuPercent == null ? null : Number(telemetry.cpuPercent.toFixed(1))
  const droppedFrames = telemetry?.droppedFrames ?? null
  const bitrateLabel = streamActive && telemetry?.bitrateKbps != null
    ? `${telemetry.bitrateKbps.toLocaleString('id-ID')} kbps`
    : null
  const droppedFramesText = droppedFrames == null ? null : telemetry.totalFrames > 0
    ? `${droppedFrames} (${(droppedFrames / telemetry.totalFrames * 100).toFixed(1)}%)`
    : String(droppedFrames)

  // Contextual sub-bar determination
  const contextualSceneId = execMode === 'preview-take' && prepared?.sceneId ? prepared.sceneId : programSceneId
  const splitModeValue = ['split-2', 'split-3', 'split-4'].includes(effectiveState.layoutMode)
    ? effectiveState.layoutMode
    : 'split-2'

  const effectiveBgm = effectiveState.layers?.bgm || {}
  const bgmPlaying = Boolean(effectiveBgm.playing)
  const bgmTrackId = effectiveBgm.trackId || NO_COPYRIGHT_TRACKS[0]?.id
  const effectiveCam = effectiveState.layers?.camera || {}
  const liveCamSources = resolveCameraSources(stageState.layers?.camera || {})

  // Live camera control under the PGM monitor: ON/OFF, Cam 1 / Cam 2 cut, and
  // the device feeding the on-air camera — so even with a single camera the
  // source can be swapped without leaving Live Studio.
  const liveCam = stageState.layers?.camera || {}
  const onAirCamKey = liveCamSources.cam2Configured ? liveCamSources.program : 'cam1'
  const onAirDeviceId = onAirCamKey === 'cam2' ? (liveCam.cam2DeviceId || '') : (liveCam.deviceId || '')
  const setOnAirDevice = (deviceId) => {
    if (deviceId === '__detect__') {
      handleDetectCameras()
      return
    }
    const dev = cameraDevices.find((d) => d.deviceId === deviceId)
    const label = dev?.label || ''
    emitUpdate({
      layers: {
        camera: onAirCamKey === 'cam2'
          ? { cam2DeviceId: deviceId, cam2Label: label || 'Kamera 2' }
          : { deviceId, deviceLabel: label || 'Kamera 1' }
      }
    })
  }
  const cameraQuickSwitch = (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Kontrol kamera siaran">
      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-zinc-400">
        <Camera size={12} aria-hidden="true" /> Kamera
      </span>
      <button
        type="button"
        onClick={() => emitUpdate({ layers: { camera: { enabled: !liveCam.enabled } } })}
        aria-pressed={Boolean(liveCam.enabled)}
        title={liveCam.enabled ? 'Matikan kamera browser di overlay' : 'Nyalakan kamera browser di overlay'}
        className={`inline-flex min-h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold cursor-pointer ${FOCUS_RING} ${
          liveCam.enabled ? 'bg-[#16A34A] text-white hover:bg-[#15803D]' : 'bg-[#2F333B] text-zinc-200 hover:bg-zinc-600'
        }`}
      >
        {liveCam.enabled ? <Video size={12} aria-hidden="true" /> : <VideoOff size={12} aria-hidden="true" />}
        {liveCam.enabled ? 'ON' : 'OFF'}
      </button>
      {liveCam.enabled && (
        <>
          <div className="flex overflow-hidden rounded-md border border-[#2F333B]" role="group" aria-label="Kamera tayang">
            {[
              { id: 'cam1', label: 'Cam 1', key: 'Alt+1' },
              { id: 'cam2', label: 'Cam 2', key: 'Alt+2' }
            ].map((cam) => {
              const unavailable = cam.id === 'cam2' && !liveCamSources.cam2Configured
              const active = onAirCamKey === cam.id
              return (
                <button
                  key={cam.id}
                  type="button"
                  disabled={unavailable}
                  aria-pressed={active}
                  aria-busy={camProgramPending === cam.id}
                  title={unavailable ? 'Kamera 2 belum dipilih — atur di Persiapan → Kamera Browser' : `Cut ke ${cam.label} (${cam.key}) — scene tetap`}
                  onClick={() => selectProgramCamera(cam.id)}
                  className={`min-h-7 px-2.5 text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${FOCUS_RING} ${
                    active ? 'bg-[#DC2626] text-white' : 'bg-[#181A1E] text-zinc-300 hover:bg-[#1F2228]'
                  }`}
                >
                  {cam.label}
                </button>
              )
            })}
          </div>
          <select
            value={cameraDevices.some((d) => d.deviceId === onAirDeviceId) ? onAirDeviceId : ''}
            onChange={(e) => setOnAirDevice(e.target.value)}
            aria-label={`Perangkat untuk ${onAirCamKey === 'cam2' ? 'Cam 2' : 'Cam 1'}`}
            title="Ganti perangkat kamera yang sedang tayang"
            className={`min-h-7 max-w-[11rem] truncate rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-[11px] font-semibold text-zinc-200 cursor-pointer ${FOCUS_RING}`}
          >
            <option value="">
              {(onAirCamKey === 'cam2' ? liveCam.cam2Label : liveCam.deviceLabel) || 'Kamera default'}
            </option>
            {cameraDevices
              .filter((d) => d.deviceId !== onAirDeviceId)
              .map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Kamera ${idx + 1}`}
                </option>
              ))}
            <option value="__detect__">{detectingCameras ? 'Mencari…' : '↻ Deteksi kamera…'}</option>
          </select>
          {camProgramPending && <span className="text-[10px] font-semibold text-amber-300">Menyinkronkan…</span>}
        </>
      )}
    </div>
  )

  const activeEventsList =
    effectiveState.activeCategory === 'speed' ? speedCompetitions : boulderCompetitions

  const contextStagedDiff =
    execMode === 'preview-take' &&
    (effectiveState.activeCategory !== stageState.activeCategory ||
      Number(effectiveState.competitionId || 0) !== Number(stageState.competitionId || 0) ||
      effectiveState.speedRound !== stageState.speedRound ||
      effectiveState.boulderFormat !== stageState.boulderFormat)

  const liveActiveIdx = playlistItems.findIndex((item) => item.id === activeCueId)
  const liveActiveCue = liveActiveIdx >= 0 ? playlistItems[liveActiveIdx] : null
  const liveStagedCue = prepared?.cueId ? playlistItems.find((item) => item.id === prepared.cueId) || null : null
  const liveNextCue = playlistItems[liveActiveIdx >= 0 ? liveActiveIdx + 1 : 0] || null

  return (
    <div
      className={`flex flex-col bg-[#0F1013] text-zinc-100 [color-scheme:dark] ${
        fullStudioMode ? 'fixed inset-0 z-50 overflow-y-auto' : 'min-h-screen'
      }`}
    >
      <div className="px-3 sm:px-4 pt-2.5">
        <StudioHeaderBar
          studioStatus={studioStatus}
          recordActive={recordActive}
          liveClock={liveClock}
          mainTab={mainTab}
          onChangeMainTab={setMainTab}
          socketConnected={socketConnected}
          fullStudioMode={fullStudioMode}
          onToggleFullStudio={() => setFullStudioMode((v) => !v)}
          onBackDashboard={() => navigate('/dashboard')}
          userLabel={userLabel}
          activeCategory={effectiveState.activeCategory}
          onChangeCategory={handleSelectCategory}
          competitions={activeEventsList}
          competitionId={effectiveState.competitionId}
          onChangeCompetition={handleSelectCompetition}
          speedRound={effectiveState.speedRound}
          onChangeSpeedRound={(roundKey) =>
            applyControlChange({ speedRound: roundKey }, roundKey === 'finals' ? 'Babak Final' : 'Babak Kualifikasi')
          }
          boulderFormat={effectiveState.boulderFormat || 'rotation-single'}
          onChangeBoulderFormat={(fmt) =>
            applyControlChange({ boulderFormat: fmt }, fmt === 'concurrent' ? 'Format Serentak' : 'Format Bergantian')
          }
          contextStagedDiff={contextStagedDiff}
          chromaPreview={chromaPreview}
          onToggleChroma={setChromaPreview}
          copyStatus={copyStatus}
          onCopyStageUrl={handleCopyStageUrl}
          masterStageUrl={masterStageUrl}
          onOpenLocalServer={() => setLocalServerModalOpen(true)}
          onOpenGuide={() => setShowGuideModal(true)}
        />
      </div>

      <main className="flex-1 px-3 sm:px-4 py-3">
        {/* TAB 1: LIVE STUDIO (1-Layar Cockpit) */}
        {mainTab === 'live' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
          {/* KOLOM KIRI: Monitor + 7 Kartu Tampilan Utama + Sub-bar Kontekstual */}
          <div className={`${pgmExpanded ? 'xl:col-span-12' : 'xl:col-span-7'} space-y-3`}>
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
              onClearOverlays={handleClearOverlays}
              onCloseBlocking={handleCloseBlocking}
              undoClearAvailable={Boolean(undoClearSnapshot)}
              onUndoClear={handleUndoClear}
              execMode={execMode}
              onChangeExecMode={(mode) => {
                setExecMode(mode)
                if (mode === 'direct') setPrepared(null)
              }}
              transitionMode={transitionMode}
              transitionStyle={stingerStyle}
              transitionSpeed={stingerSpeed}
              onChangeTransition={(style) => {
                setTransitionMode(style === 'cut' ? 'cut' : 'stinger')
                if (style !== 'cut') setStingerStyle(style)
              }}
              onChangeTransitionSpeed={setStingerSpeed}
              onTriggerStinger={() => triggerStinger()}
              previewLabel={prepared?.label}
              previewSynced={!prepared}
              programLabel={activeBlockingLabel || programLabel}
              hasPending={Boolean(preparedPatch)}
              canTake={canTake}
              transitionLabel={transitionLabel}
              previewPatch={previewPatch}
              stageState={stageState}
              onTake={() => takePrepared()}
              onCut={() => takePrepared(true)}
              onCancelPreview={() => setPrepared(null)}
              outputUnknown={outputUnknown}
              streamActive={streamActive}
              recordActive={recordActive}
              currentObsScene={currentObsScene}
              programFooterExtra={cameraQuickSwitch}
              obsConnected={obsConnected}
              socketConnected={socketConnected}
            />

            {/* Tampilan Utama: 7 Kartu Scene Inti + Sub-bar Kontekstual */}
            <section className={`${CARD} space-y-3`} aria-label="Tampilan utama siaran">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">Tampilan Utama</h2>
                  <p className="text-xs text-zinc-400">
                    {execMode === 'direct'
                      ? 'Klik kartu atau tekan angka 1–7 untuk langsung mengganti tampilan siaran.'
                      : 'Klik kartu atau tekan 1–7 untuk menaruh ke Preview, lalu tekan Take (Alt+T).'}
                  </p>
                </div>
              </div>

              <div className={`grid grid-cols-2 gap-1.5 sm:grid-cols-4 ${pgmExpanded ? 'xl:grid-cols-8' : ''}`}>
                {MAIN_SCENES.map((scene) => {
                  const Icon = scene.icon
                  const isPgm = programSceneId === scene.id
                  const isPvw = execMode === 'preview-take' && prepared?.sceneId === scene.id && !isPgm
                  const showCamPick = CAMERA_SCENES.includes(scene.id) && Boolean(stageState.layers?.camera?.enabled)
                  const pickedCam = isPgm ? liveCamSources.program : (sceneCams[scene.id] || 'cam1')
                  return (
                    <div key={scene.id} className="relative">
                    <button
                      type="button"
                      onClick={() => applySceneAction(scene.id)}
                      aria-pressed={isPgm || isPvw}
                      className={`group relative overflow-hidden flex h-full w-full flex-col gap-1 rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer ${FOCUS_RING} ${
                        isPgm
                          ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                          : isPvw
                          ? 'border-[#16A34A] bg-[#16A34A]/15 text-emerald-50'
                          : 'border-[#2F333B] bg-[#0E0F12] text-zinc-200 hover:border-zinc-500 hover:bg-[#1F2228]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 ${
                          isPgm ? 'bg-[#DC2626]' : isPvw ? 'bg-[#16A34A]' : 'bg-transparent'
                        }`}
                      />
                      <div className="flex h-[18px] items-center justify-between gap-1">
                        <Icon
                          size={14}
                          className={isPgm ? 'text-[#EF4444]' : isPvw ? 'text-[#22C55E]' : 'text-zinc-400 group-hover:text-zinc-200'}
                          aria-hidden="true"
                        />
                        {isPgm ? (
                          <span className="rounded-sm bg-[#DC2626] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-white">
                            PGM
                          </span>
                        ) : isPvw ? (
                          <span className="rounded-sm bg-[#16A34A] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-white">
                            PVW
                          </span>
                        ) : Number(scene.keyNum) <= 7 ? (
                          <kbd className="rounded-sm border border-[#2F333B] bg-[#181A1E] px-1.5 py-0.5 font-mono text-[9px] font-bold text-zinc-400">
                            {scene.keyNum}
                          </kbd>
                        ) : null}
                      </div>
                      <div className="truncate text-xs font-bold leading-tight">{scene.label}</div>
                      <div className={`truncate text-[10px] leading-tight text-zinc-400 ${showCamPick ? 'pr-[68px]' : ''}`} title={scene.sub}>{scene.sub}</div>
                    </button>
                    {showCamPick && (
                      <div
                        role="group"
                        aria-label={`Kamera untuk ${scene.label}`}
                        className="absolute bottom-1.5 right-1.5 flex overflow-hidden rounded border border-[#2F333B] bg-[#14161A]"
                      >
                        {['cam1', 'cam2'].map((cam) => {
                          const selected = (liveCamSources.cam2Configured ? pickedCam : 'cam1') === cam
                          const unavailable = cam === 'cam2' && !liveCamSources.cam2Configured
                          return (
                            <button
                              key={cam}
                              type="button"
                              disabled={unavailable}
                              aria-pressed={selected}
                              title={
                                unavailable
                                  ? 'Pilih perangkat Kamera 2 dulu di Persiapan → Kamera Browser'
                                  : isPgm
                                  ? `Ganti ke ${cam === 'cam1' ? 'Cam 1' : 'Cam 2'} sekarang (langsung tayang)`
                                  : `${scene.label} memakai ${cam === 'cam1' ? 'Cam 1' : 'Cam 2'} saat ditayangkan`
                              }
                              onClick={() => chooseSceneCam(scene.id, cam)}
                              className={`min-h-6 px-2 font-mono text-[10px] font-black cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${FOCUS_RING} ${
                                selected
                                  ? isPgm
                                    ? 'bg-[#DC2626] text-white'
                                    : 'bg-zinc-200 text-zinc-900'
                                  : 'text-zinc-400 hover:bg-[#1F2228] hover:text-zinc-100'
                              }`}
                            >
                              {cam === 'cam1' ? 'C1' : 'C2'}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    </div>
                  )
                })}
              </div>

              {/* Sub-bar Kontekstual: Multi-Kamera */}
              {contextualSceneId === 'split-screen' && (
                <div className="space-y-2.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-zinc-300 mr-1">Layout Kamera:</span>
                      {[
                        ['split-2', '2-Split'],
                        ['split-3', '3-Split (1+2)'],
                        ['split-4', '4-Split Quad']
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            applyControlChange(
                              {
                                layoutMode: id,
                                ...(stageState.boulderFormat !== 'concurrent' ? { boulderFormat: 'concurrent' } : {}),
                                layers: { splitHud: { visible: true } }
                              },
                              `Layout ${label}`
                            )
                          }
                          className={`min-h-8 rounded-md border px-2.5 text-xs font-semibold cursor-pointer ${FOCUS_RING} ${
                            splitModeValue === id
                              ? ACTIVE_PILL
                              : 'border-[#2C303A] bg-[#16181D] text-zinc-300 hover:border-zinc-500 hover:text-zinc-100'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {effectiveState.activeCategory === 'boulder' && (
                      <div className="flex items-center gap-1.5">
                        {splitModeValue === 'split-2' && (
                          <button
                            type="button"
                            onClick={() => {
                              const cur = effectiveState.splitRoutes || [1, 2, 3, 4]
                              applyControlChange({ splitRoutes: [cur[1] || 2, cur[0] || 1, cur[2] || 3, cur[3] || 4] }, 'Tukar kamera')
                            }}
                            className={`min-h-8 rounded-md border border-[#2F333B] bg-[#181A1E] px-2.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500 cursor-pointer ${FOCUS_RING}`}
                          >
                            ⇄ Tukar Kiri-Kanan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            applyControlChange(
                              { boulderRotation: { routeAssignments: { 1: null, 2: null, 3: null, 4: null } } },
                              'Reset atlet slot'
                            )
                          }
                          className={`min-h-8 rounded-md border border-[#2F333B] bg-[#181A1E] px-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500 cursor-pointer ${FOCUS_RING}`}
                        >
                          ↻ Semua Otomatis
                        </button>
                      </div>
                    )}
                  </div>

                  {effectiveState.activeCategory === 'boulder' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {Array.from(
                          { length: splitModeValue === 'split-4' ? 4 : splitModeValue === 'split-3' ? 3 : 2 },
                          (_, slotIdx) => {
                            const splitRoutes = effectiveState.splitRoutes || [1, 2, 3, 4]
                            const routeNum = Number(splitRoutes[slotIdx] || slotIdx + 1)
                            const assignedId = effectiveState.boulderRotation?.routeAssignments?.[routeNum] || ''
                            return (
                              <div key={`slot-${slotIdx}`} className="rounded-md border border-[#2A2D34] bg-[#181A1E] p-2 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold text-zinc-200">
                                    {splitModeValue === 'split-2'
                                      ? slotIdx === 0
                                        ? 'Layar Kiri'
                                        : 'Layar Kanan'
                                      : `Slot ${slotIdx + 1}`}
                                  </span>
                                  <select
                                    aria-label={`Jalur untuk slot ${slotIdx + 1}`}
                                    value={routeNum}
                                    onChange={(e) => {
                                      const nextRoutes = [...splitRoutes]
                                      nextRoutes[slotIdx] = parseInt(e.target.value, 10) || slotIdx + 1
                                      applyControlChange({ splitRoutes: nextRoutes }, 'Pemetaan jalur')
                                    }}
                                    className="rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 py-1 text-xs font-bold text-zinc-100"
                                  >
                                    {Array.from({ length: Math.min(8, totalBoulders) }, (_, i) => i + 1).map((r) => (
                                      <option key={r} value={r}>
                                        Boulder {r}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <select
                                  aria-label={`Atlet untuk slot ${slotIdx + 1}`}
                                  value={assignedId}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    applyControlChange(
                                      { boulderRotation: { routeAssignments: { [routeNum]: val ? parseInt(val, 10) : null } } },
                                      'Atlet slot'
                                    )
                                  }}
                                  className="w-full rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 py-1 text-xs text-zinc-200"
                                >
                                  <option value="">B{routeNum}: Otomatis</option>
                                  {boulderClimbers.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      #{c.bib_number} — {c.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )
                          }
                        )}
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={effectiveState.layers?.splitHud?.maskEmptySlots !== false}
                          onChange={(e) =>
                            applyControlChange(
                              { layers: { splitHud: { maskEmptySlots: e.target.checked } } },
                              'Standby slot kosong'
                            )
                          }
                          className="accent-zinc-200"
                        />
                        Tampilkan kartu standby pada slot yang kosong
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Sub-bar Kontekstual: Klasemen */}
              {contextualSceneId === 'leaderboard' && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-2.5">
                  <span className="text-xs font-bold text-zinc-300 mr-1">Tipe Tampilan:</span>
                  {[
                    {
                      id: 'full',
                      label: 'Klasemen Penuh',
                      active: Boolean(effectiveState.layers?.leaderboard?.visible),
                      patch: {
                        layoutMode: 'single',
                        layers: {
                          leaderboard: { visible: true },
                          startList: { visible: false },
                          sponsorShowcase: { visible: false },
                          splitHud: { visible: false },
                          introSlate: { visible: false },
                          bumper: { visible: false, countdownEndTime: null },
                          podium: { visible: false }
                        }
                      }
                    },
                    {
                      id: 'pip',
                      label: 'PiP + Klasemen',
                      active: effectiveState.layoutMode === 'pip-leaderboard',
                      patch: {
                        layoutMode: 'pip-leaderboard',
                        layers: {
                          leaderboard: { visible: false },
                          startList: { visible: false },
                          sponsorShowcase: { visible: false },
                          splitHud: { visible: true },
                          introSlate: { visible: false },
                          bumper: { visible: false, countdownEndTime: null },
                          podium: { visible: false }
                        }
                      }
                    },
                    {
                      id: 'startlist',
                      label: 'Start List',
                      active: Boolean(effectiveState.layers?.startList?.visible),
                      patch: {
                        layoutMode: 'single',
                        layers: {
                          leaderboard: { visible: false },
                          startList: { visible: true },
                          sponsorShowcase: { visible: false },
                          splitHud: { visible: false },
                          introSlate: { visible: false },
                          bumper: { visible: false, countdownEndTime: null },
                          podium: { visible: false }
                        }
                      }
                    },
                    {
                      id: 'sponsors',
                      label: 'Layar Sponsor',
                      active: Boolean(effectiveState.layers?.sponsorShowcase?.visible),
                      patch: {
                        layers: {
                          sponsorShowcase: { ...sponsorShowcaseDraft, visible: true },
                          leaderboard: { visible: false },
                          startList: { visible: false },
                          introSlate: { visible: false },
                          bumper: { visible: false, countdownEndTime: null },
                          podium: { visible: false }
                        }
                      }
                    }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyControlChange(opt.patch, opt.label)}
                      className={`min-h-8 rounded-md border px-3 text-xs font-semibold cursor-pointer ${FOCUS_RING} ${
                        opt.active
                          ? ACTIVE_PILL
                          : 'border-[#2C303A] bg-[#16181D] text-zinc-300 hover:border-zinc-500 hover:text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Sub-bar Kontekstual: Sponsor Showcase */}
              {contextualSceneId === 'sponsors' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-[#FFCA14] mr-1">Mode Tampilan Sponsor:</span>
                    {[
                      { id: 'slate', label: 'Layar Penuh' },
                      { id: 'strip', label: 'Strip Bawah' },
                      { id: 'partner-loop', label: 'Spotlight Pojok' }
                    ].map((opt) => {
                      const activeMode = (stageState.layers?.sponsorShowcase?.mode || sponsorShowcaseDraft?.mode || 'slate') === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const nextShowcase = { ...sponsorShowcaseDraft, visible: true, mode: opt.id }
                            setSponsorShowcaseDraft(nextShowcase)
                            const patch = {
                              layers: {
                                sponsorShowcase: { visible: true, mode: opt.id },
                                introSlate: { visible: false },
                                bumper: { visible: false },
                                podium: { visible: false }
                              }
                            }
                            if (execMode === 'preview-take') {
                              setPrepared({ label: `Sponsor · ${opt.label}`, sceneId: 'sponsors', patch })
                            } else {
                              commitProgram(patch, transitionMode === 'cut' ? null : stingerStyle, 'sponsors')
                            }
                          }}
                          className={`px-3 py-1.5 rounded text-xs font-bold transition ${
                            activeMode
                              ? 'bg-[#0E63D9] text-white'
                              : 'bg-[#1D2129] text-slate-300 hover:bg-[#2A2F3A]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sub-bar Kontekstual: Jeda / Break */}
              {contextualSceneId === 'break' && (
                <div className="space-y-2.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-amber-300 mr-1">Hitung Mundur:</span>
                      {[3, 5, 10, 15].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            const endTime = Date.now() + mins * 60000
                            const patch = {
                              layers: {
                                bumper: {
                                  visible: true,
                                  title: bumperTitleDraft || 'SEGERA DIMULAI',
                                  subtitle: bumperSubtitleDraft || 'Sirkuit Panjat Tebing Solo Raya 2026',
                                  countdownEndTime: endTime
                                },
                                introSlate: { visible: false },
                                sponsorShowcase: { visible: false }
                              }
                            }
                            if (execMode === 'preview-take') {
                              setPrepared({ label: `Layar Jeda · ${mins} menit`, sceneId: 'break', breakMinutes: mins, patch })
                            } else {
                              emitUpdate(patch)
                            }
                          }}
                          className={`min-h-8 rounded-md border border-[#D97706]/50 bg-[#D97706]/15 px-3 text-xs font-bold text-amber-200 hover:bg-[#D97706]/25 cursor-pointer ${FOCUS_RING}`}
                        >
                          {mins} Menit
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === bgmTrackId) || NO_COPYRIGHT_TRACKS[0]
                        const patch = {
                          layers: {
                            bumper: {
                              visible: true,
                              title: bumperTitleDraft || 'ISTIRAHAT SEJENAK',
                              subtitle: bumperSubtitleDraft || 'Sirkuit Panjat Tebing Solo Raya 2026',
                              countdownEndTime: Date.now() + 5 * 60000
                            },
                            introSlate: { visible: false },
                            sponsorShowcase: { visible: false },
                            bgm: { ...effectiveBgm, playing: true, trackId: track.id, title: track.title, artist: track.artist }
                          }
                        }
                        if (execMode === 'preview-take') {
                          setPrepared({ label: 'Jeda 5m + BGM', sceneId: 'break', breakMinutes: 5, patch })
                        } else {
                          commitProgram(patch, transitionMode === 'cut' ? null : stingerStyle, 'break')
                        }
                      }}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[#16A34A] px-3 text-xs font-bold text-white hover:bg-[#15803D] cursor-pointer ${FOCUS_RING}`}
                    >
                      <Music size={12} aria-hidden="true" />
                      Jeda 5m + BGM
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      aria-label="Judul Layar Jeda"
                      value={bumperTitleDraft}
                      onChange={(e) => setBumperTitleDraft(e.target.value)}
                      placeholder="Judul Jeda (mis. BABAK FINAL)"
                      className={INPUT}
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label="Subjudul Layar Jeda"
                        value={bumperSubtitleDraft}
                        onChange={(e) => setBumperSubtitleDraft(e.target.value)}
                        placeholder="Subjudul jeda..."
                        className={INPUT}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          applyControlChange(
                            {
                              layers: {
                                bumper: {
                                  title: bumperTitleDraft || 'SEGERA DIMULAI',
                                  subtitle: bumperSubtitleDraft || 'Sirkuit Panjat Tebing Solo Raya 2026'
                                }
                              }
                            },
                            'Teks Jeda'
                          )
                        }
                        className={`min-h-9 shrink-0 rounded-md px-3 text-xs font-semibold cursor-pointer ${BTN_SECONDARY} ${FOCUS_RING}`}
                      >
                        Terapkan
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-bar Kontekstual: Opening */}
              {contextualSceneId === 'opening' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2A2D34] bg-[#0E0F12] px-3 py-2.5 text-xs">
                  <span className="text-zinc-300">
                    Layar pembuka menutup area kamera secara penuh. Tutup Opening untuk menampilkan atlet &amp; overlay lain.
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/dashboard/broadcast-luts"
                      target="_blank"
                      rel="noopener"
                      className={`inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-bold text-amber-200 hover:border-amber-400 hover:text-white ${FOCUS_RING}`}
                    >
                      LUTs Kamera <ExternalLink size={12} aria-hidden="true" />
                    </Link>
                    <Link
                      to="/dashboard/broadcast-intro"
                      target="_blank"
                      rel="noopener"
                      className={`inline-flex items-center gap-1.5 rounded-md border border-[#2F333B] bg-[#181A1E] px-3 py-1.5 font-bold text-zinc-200 hover:border-zinc-500 hover:text-white ${FOCUS_RING}`}
                    >
                      Edit Foto &amp; Teks Intro <ExternalLink size={12} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </section>

            {/* Strip Ringkas Rundown NOW / PVW / NEXT di Tab Live */}
            <section className={`${CARD} flex flex-wrap items-center justify-between gap-2`} aria-label="Ringkasan rundown acara">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-zinc-400">
                  <Layers size={13} aria-hidden="true" /> Rundown
                </span>
                {liveActiveCue && (
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#DC2626]/60 bg-[#DC2626]/15 px-2 py-0.5 text-[11px] font-semibold text-red-100">
                    <span className="rounded-sm bg-[#DC2626] px-1 py-0.5 font-mono text-[9px] font-black text-white">NOW</span>
                    <span className="max-w-[140px] truncate">{liveActiveCue.title}</span>
                  </span>
                )}
                {liveStagedCue && (
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#16A34A]/60 bg-[#16A34A]/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-100">
                    <span className="rounded-sm bg-[#16A34A] px-1 py-0.5 font-mono text-[9px] font-black text-white">PVW</span>
                    <span className="max-w-[140px] truncate">{liveStagedCue.title}</span>
                  </span>
                )}
                {liveNextCue && (
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#2F333B] bg-[#0E0F12] px-2 py-0.5 text-[11px] text-zinc-200">
                    <span className="rounded-sm bg-zinc-700 px-1 py-0.5 font-mono text-[9px] font-black text-zinc-100">NEXT</span>
                    <span className="max-w-[160px] truncate font-semibold">{liveNextCue.title}</span>
                    {liveNextCue.duration && (
                      <span className="font-mono text-[10px] text-zinc-400">{liveNextCue.duration}</span>
                    )}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {liveNextCue && (
                  <button
                    type="button"
                    onClick={() => handleRunPlaylistCue(liveNextCue)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${BTN_SECONDARY} ${FOCUS_RING}`}
                  >
                    <SkipForward size={12} aria-hidden="true" />
                    {execMode === 'preview-take' ? 'Arm Next' : 'Jalankan Next'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMainTab('setup')
                    setSetupSubTab('rundown')
                  }}
                  className={`min-h-8 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
                >
                  Kelola →
                </button>
              </div>
            </section>
          </div>

          {/* KOLOM KANAN: Fokus Lomba & Timer + Elemen Overlay + BGM & OBS Cepat */}
          <div className={`${pgmExpanded ? 'xl:col-span-12' : 'xl:col-span-5'} space-y-3`}>
            {/* BLOK 1: Fokus Lomba & Timer */}
            <section className={`${CARD} space-y-3`} aria-label="Fokus lomba dan timer">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  {effectiveState.activeCategory === 'boulder' ? 'Fokus Jalur & Timer Boulder' : 'Kontrol Lomba Speed'}
                </h2>
                {effectiveState.activeCategory === 'boulder' && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextRoute = ((effectiveState.boulderFocusRoute || 1) % totalBoulders) + 1
                      applyControlChange(
                        {
                          boulderFocusRoute: nextRoute,
                          boulderFocusMode: 'route',
                          boulderRotation: { roundPhase: 'climbing' }
                        },
                        `Rotasi Boulder ${nextRoute}`
                      )
                    }}
                    className={`inline-flex min-h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold cursor-pointer ${BTN_SECONDARY} ${FOCUS_RING}`}
                  >
                    Rotasi B{effectiveState.boulderFocusRoute || 1} → B{((effectiveState.boulderFocusRoute || 1) % totalBoulders) + 1}
                  </button>
                )}
              </div>

              {effectiveState.activeCategory === 'boulder' ? (
                <>
                  {/* Pilihan Jalur B1..B4 */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: Math.min(8, totalBoulders) }, (_, i) => i + 1).map((r) => {
                      const active = Number(effectiveState.boulderFocusRoute || 1) === r && effectiveState.boulderFocusMode !== 'climber'
                      return (
                        <button
                          key={r}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            applyControlChange(
                              { boulderFocusRoute: r, boulderFocusMode: 'route' },
                              `Fokus Boulder ${r}`
                            )
                          }
                          className={`min-h-9 rounded-md border text-xs font-bold transition-colors cursor-pointer ${FOCUS_RING} ${
                            active
                              ? ACTIVE_PILL
                              : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300 hover:border-zinc-500 hover:text-white'
                          }`}
                        >
                          Boulder {r}
                        </button>
                      )
                    })}
                  </div>

                  {/* Kunci Atlet */}
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-zinc-400">
                      Kunci ke Atlet Tertentu (Opsional)
                    </span>
                    <select
                      aria-label="Kunci fokus ke atlet tertentu"
                      value={effectiveState.boulderFocusMode === 'climber' ? (effectiveState.boulderFocusClimberId || '') : ''}
                      onChange={(e) => {
                        const val = e.target.value
                        if (!val) {
                          applyControlChange({ boulderFocusMode: 'route', boulderFocusClimberId: null }, 'Fokus jalur')
                        } else {
                          applyControlChange({ boulderFocusMode: 'climber', boulderFocusClimberId: parseInt(val, 10) }, 'Kunci atlet')
                        }
                      }}
                      className={INPUT}
                    >
                      <option value="">Otomatis Ikuti Jalur Aktif</option>
                      {boulderClimbers.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.bib_number} — {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Timer Presets & Actions */}
                  <div className="space-y-2 border-t border-[#2A2D34] pt-2.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {TIMER_PRESETS.map((p) => (
                        <button
                          key={p.preset}
                          type="button"
                          onClick={() => handleTimerPreset({ preset: p.preset })}
                          className={`min-h-8 rounded-md border border-[#2F333B] bg-[#0E0F12] px-1.5 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTimerPreset({ action: 'start' })}
                        className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md bg-[#16A34A] text-xs font-bold text-white hover:bg-[#15803D] cursor-pointer ${FOCUS_RING}`}
                      >
                        <Play size={13} aria-hidden="true" /> Mulai
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTimerPreset({ action: 'pause' })}
                        className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md bg-[#D97706] text-xs font-bold text-zinc-950 hover:bg-amber-500 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Pause size={13} aria-hidden="true" /> Jeda
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTimerPreset({ action: 'changeover-15s' })}
                        className={`inline-flex min-h-9 items-center justify-center rounded-md border border-[#D97706]/50 bg-[#D97706]/15 text-xs font-bold text-amber-200 hover:bg-[#D97706]/25 cursor-pointer ${FOCUS_RING}`}
                      >
                        15s Rest
                      </button>
                      <HoldToConfirmButton
                        title="Reset timer lomba"
                        aria-label="Reset timer lomba (tahan untuk konfirmasi)"
                        onConfirm={() => handleTimerPreset({ action: 'reset' })}
                        fillClassName="bg-[#DC2626]/40"
                        className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-[#2F333B] bg-[#0E0F12] text-xs font-bold text-zinc-200 hover:border-[#DC2626]/60 cursor-pointer ${FOCUS_RING}`}
                      >
                        <RotateCcw size={12} aria-hidden="true" /> Reset
                      </HoldToConfirmButton>
                    </div>

                    <details className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-2.5">
                      <summary className="cursor-pointer select-none text-xs font-semibold text-zinc-300">
                        Fase Babak &amp; Posisi Timer
                      </summary>
                      <div className="mt-2.5 space-y-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {ROUND_PHASES.map((ph) => {
                            const activePhase = (effectiveState.boulderRotation?.roundPhase || 'climbing') === ph.id
                            return (
                              <button
                                key={ph.id}
                                type="button"
                                onClick={() =>
                                  applyControlChange({ boulderRotation: { roundPhase: ph.id } }, 'Fase rotasi')
                                }
                                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${FOCUS_RING} ${
                                  activePhase
                                    ? ACTIVE_PILL
                                    : 'border-[#2C303A] bg-[#16181D] text-zinc-300 hover:border-zinc-500'
                                }`}
                              >
                                {ph.label}
                              </button>
                            )
                          })}
                        </div>
                        <label className="block text-xs">
                          <span className="mb-1 block text-[11px] text-zinc-400">Posisi Jam Timer</span>
                          <select
                            value={effectiveState.layers?.timer?.position || 'top-right'}
                            onChange={(e) =>
                              applyControlChange({ layers: { timer: { position: e.target.value } } }, 'Posisi timer')
                            }
                            className={INPUT}
                          >
                            <option value="top-right">Kanan Atas</option>
                            <option value="top-left">Kiri Atas</option>
                            <option value="bottom-right">Kanan Bawah</option>
                            <option value="bottom-left">Kiri Bawah</option>
                          </select>
                        </label>
                      </div>
                    </details>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <p className="rounded-md border border-[#2A2D34] bg-[#0E0F12] px-3 py-2.5 text-xs text-zinc-300">
                    Mode <strong>Speed Climbing</strong> aktif — nama atlet dan waktu lari otomatis tersinkron dari sistem timer Speed.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['qualification', 'Babak Kualifikasi'],
                      ['finals', 'Babak Final']
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={effectiveState.speedRound === id}
                        onClick={() => applyControlChange({ speedRound: id }, label)}
                        className={`min-h-9 rounded-md border text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                          effectiveState.speedRound === id
                            ? ACTIVE_PILL
                            : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* BLOK 2: Elemen Overlay & Ticker */}
            <section className={`${CARD} space-y-2.5`} aria-label="Elemen overlay layar">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">Elemen Overlay</h2>
                <span className="text-[11px] text-zinc-400">
                  {execMode === 'direct' ? 'Langsung tayang' : 'Edit ke Preview'}
                </span>
              </div>

              {effectiveCoveringLabel && (
                <p className="rounded-md border border-[#D97706]/50 bg-[#D97706]/15 px-3 py-2 text-[11px] font-medium text-amber-200">
                  <strong>{effectiveCoveringLabel}</strong> sedang menutup layar. Elemen bertanda <strong>ARMED</strong> sudah aktif dan akan langsung tampil saat {effectiveCoveringLabel} ditutup.
                </p>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {OVERLAY_TOGGLES.map((item) => {
                  const Icon = item.icon
                  const isOn = Boolean(effectiveState.layers?.[item.key]?.visible)
                  const isPgmOn = Boolean(stageState.layers?.[item.key]?.visible)
                  const isStagedDiff = execMode === 'preview-take' && isOn !== isPgmOn
                  const isArmed = isOn && Boolean(effectiveCoveringLabel)
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() =>
                        applyControlChange({ layers: { [item.key]: { visible: !isOn } } }, item.label)
                      }
                      className={`flex min-h-10 items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                        isStagedDiff
                          ? 'border-[#16A34A] bg-[#16A34A]/20 text-emerald-100'
                          : isArmed
                          ? 'border-[#D97706]/60 bg-[#D97706]/15 text-amber-200'
                          : isOn
                          ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-emerald-100'
                          : 'border-[#2A2D34] bg-[#0E0F12] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <Icon size={13} className="shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider ${
                          isStagedDiff
                            ? 'bg-[#16A34A] text-white'
                            : isArmed
                            ? 'bg-[#D97706] text-zinc-950'
                            : isOn
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-[#1F2228] text-zinc-400'
                        }`}
                      >
                        {isStagedDiff ? 'PVW' : isArmed ? 'ARMED' : isOn ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )
                })}

                <button
                  type="button"
                  aria-pressed={Boolean(stageState.layers?.replay?.active)}
                  onClick={handleToggleReplayQuick}
                  className={`flex min-h-10 items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                    stageState.layers?.replay?.active
                      ? 'border-[#DC2626] bg-[#DC2626]/20 text-red-100'
                      : 'border-[#2A2D34] bg-[#0E0F12] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <Film size={13} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">Badge Replay</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider ${
                      stageState.layers?.replay?.active ? 'bg-[#DC2626] text-white' : 'bg-[#1F2228] text-zinc-400'
                    }`}
                  >
                    {stageState.layers?.replay?.active ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              {/* Gaya Nama Atlet */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2D34] pt-2">
                <span className="text-[11px] font-semibold text-zinc-400">Gaya Nama Atlet:</span>
                <div className="inline-flex rounded-md border border-[#2A2D34] bg-[#0E0F12] p-0.5">
                  {LT_VARIANTS.map((v) => {
                    const active = (effectiveState.layers?.lowerThird?.variant || 'lt-default') === v.id
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          applyControlChange(
                            { layers: { lowerThird: { visible: true, variant: v.id } } },
                            `Gaya ${v.label}`
                          )
                        }
                        className={`rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer ${FOCUS_RING} ${
                          active ? ACTIVE_PILL : 'border-transparent text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {v.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Ticker Bar */}
              <div className="space-y-2 border-t border-[#2A2D34] pt-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-pressed={Boolean(effectiveState.layers?.ticker?.visible)}
                    onClick={() =>
                      applyControlChange(
                        { layers: { ticker: { visible: !effectiveState.layers?.ticker?.visible } } },
                        'Teks Berjalan'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold cursor-pointer ${FOCUS_RING} ${
                      effectiveState.layers?.ticker?.visible
                        ? 'border-[#16A34A]/60 bg-[#16A34A]/20 text-emerald-200'
                        : 'border-[#2F333B] bg-[#0E0F12] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Megaphone size={12} aria-hidden="true" />
                    Teks Berjalan: {effectiveState.layers?.ticker?.visible ? 'ON' : 'OFF'}
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(effectiveState.layers?.ticker?.showSponsors)}
                      onChange={(e) =>
                        applyControlChange({ layers: { ticker: { showSponsors: e.target.checked } } }, 'Logo sponsor ticker')
                      }
                      className="accent-zinc-200"
                    />
                    Logo Sponsor
                  </label>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={tickerDraft}
                    onChange={(e) => setTickerDraft(e.target.value)}
                    placeholder="Tulis teks berjalan di bawah layar..."
                    aria-label="Teks berjalan"
                    className={INPUT}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      applyControlChange({ layers: { ticker: { text: tickerDraft, visible: true } } }, 'Teks Berjalan')
                    }
                    className={`min-h-9 shrink-0 rounded-md bg-zinc-100 px-3 text-xs font-bold text-zinc-950 hover:bg-white cursor-pointer ${FOCUS_RING}`}
                  >
                    Tayangkan
                  </button>
                </div>
              </div>
            </section>

            {/* BLOK 3: Audio BGM & Kontrol Output OBS Cepat */}
            <section className={`${CARD} space-y-2.5`} aria-label="Audio latar dan output OBS">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">Audio BGM &amp; Output OBS</h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={bgmMonitorLocal}
                    onClick={() => setBgmMonitorLocal((v) => !v)}
                    title="Putar suara BGM di laptop ini saja untuk cek audio (tidak memengaruhi output OBS)"
                    className={`inline-flex min-h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold cursor-pointer ${FOCUS_RING} ${
                      bgmMonitorLocal
                        ? ACTIVE_PILL
                        : 'border-[#2C303A] bg-[#0C0D10] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Headphones size={12} aria-hidden="true" />
                    Monitor {bgmMonitorLocal ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    disabled={!bgmPlaying}
                    onClick={() =>
                      emitUpdate({
                        layers: { bgm: { ...effectiveBgm, announceNonce: Number(effectiveBgm.announceNonce || 0) + 1 } }
                      })
                    }
                    title={bgmPlaying ? 'Tampilkan judul lagu sebentar di layar' : 'Nyalakan BGM dulu untuk menampilkan info lagu'}
                    className={`inline-flex min-h-7 items-center gap-1 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Info size={12} aria-hidden="true" /> Info Lagu
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === bgmTrackId) || NO_COPYRIGHT_TRACKS[0]
                    applyControlChange(
                      { layers: { bgm: { ...effectiveBgm, playing: !bgmPlaying, trackId: track.id, title: track.title, artist: track.artist } } },
                      'Audio BGM'
                    )
                  }}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-bold text-white cursor-pointer ${FOCUS_RING} ${
                    bgmPlaying ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#16A34A] hover:bg-[#15803D]'
                  }`}
                >
                  {bgmPlaying ? <Square size={12} aria-hidden="true" /> : <Music size={12} aria-hidden="true" />}
                  {bgmPlaying ? 'Stop BGM' : 'Putar BGM'}
                </button>
                <select
                  aria-label="Pilih lagu latar"
                  value={bgmTrackId}
                  onChange={(e) => {
                    const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === e.target.value)
                    if (track) {
                      applyControlChange(
                        { layers: { bgm: { ...effectiveBgm, trackId: track.id, title: track.title, artist: track.artist, customUrl: '' } } },
                        'Lagu BGM'
                      )
                    }
                  }}
                  className={`${INPUT} flex-1 min-w-[140px]`}
                >
                  {NO_COPYRIGHT_TRACKS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.genre})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 w-28">
                  <Volume2 size={13} className="text-zinc-400 shrink-0" aria-hidden="true" />
                  <input
                    type="range"
                    aria-label="Volume BGM"
                    min={0}
                    max={100}
                    value={Math.round((effectiveBgm.volume ?? 0.35) * 100)}
                    onChange={(e) =>
                      applyControlChange({ layers: { bgm: { ...effectiveBgm, volume: Number(e.target.value) / 100 } } }, 'Volume BGM')
                    }
                    className="w-full accent-zinc-200"
                  />
                </div>
              </div>

              {/* OBS Quick Output Strip */}
              <div className="space-y-2 border-t border-[#2A2D34] pt-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-300">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${
                        obsConnected ? 'bg-[#16A34A]' : obsConnecting ? 'bg-[#D97706] animate-pulse' : 'bg-zinc-600'
                      }`}
                    />
                    {obsConnected ? 'OBS Studio Terhubung' : 'OBS Studio Terputus'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMainTab('obs')}
                    className={`text-xs font-bold text-zinc-200 underline-offset-2 hover:underline cursor-pointer ${FOCUS_RING}`}
                  >
                    {obsConnected ? 'Pengaturan OBS & Replay →' : 'Hubungkan OBS →'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {streamActive ? (
                    <HoldToConfirmButton
                      onConfirm={() => toggleObsOutput('stream')}
                      disabled={!obsConnected || outputUnknown || obsPending === 'stream'}
                      fillClassName="bg-red-950/60"
                      className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md bg-[#DC2626] px-2 text-xs font-bold text-white hover:bg-[#B91C1C] disabled:opacity-45 cursor-pointer ${FOCUS_RING}`}
                    >
                      <CircleStop size={13} aria-hidden="true" /> Stop · tahan
                    </HoldToConfirmButton>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleObsOutput('stream')}
                      disabled={!obsConnected || outputUnknown || obsPending === 'stream'}
                      className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md bg-[#16A34A] px-2 text-xs font-bold text-white hover:bg-[#15803D] disabled:cursor-not-allowed disabled:bg-[#1F2228] disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
                    >
                      {obsPending === 'stream' ? <LoaderCircle size={13} className="animate-spin" /> : <Radio size={13} aria-hidden="true" />}
                      Mulai Siaran
                    </button>
                  )}

                  {recordActive ? (
                    <HoldToConfirmButton
                      onConfirm={() => toggleObsOutput('record')}
                      disabled={!obsConnected || outputUnknown || obsPending === 'record'}
                      fillClassName="bg-red-950/60"
                      className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-[#DC2626]/70 bg-[#DC2626]/20 px-2 text-xs font-bold text-red-200 hover:bg-[#DC2626]/30 disabled:opacity-45 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Video size={13} aria-hidden="true" /> Stop Rec
                    </HoldToConfirmButton>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleObsOutput('record')}
                      disabled={!obsConnected || outputUnknown || obsPending === 'record'}
                      className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500 disabled:cursor-not-allowed disabled:bg-[#181A1E] disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Video size={13} aria-hidden="true" /> Rekam
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveReplayClip}
                    disabled={!obsConnected || outputUnknown || !replayBufferActive || obsPending === 'replay'}
                    className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500 disabled:cursor-not-allowed disabled:bg-[#181A1E] disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Film size={13} aria-hidden="true" /> Simpan Klip
                  </button>
                </div>
                {(obsError || obsFeedback) && (
                  <p className={`text-[11px] ${obsError ? 'text-red-300' : 'text-emerald-300'}`} role={obsError ? 'alert' : 'status'}>
                    {obsError || obsFeedback}
                  </p>
                )}
              </div>

              {obsConnected && obsAudio.inputs.length > 0 && (
                <StudioObsAudio
                  compact
                  inputs={obsAudio.inputs}
                  changeInput={obsAudio.changeInput}
                  error={obsAudio.error}
                  connected={obsConnected}
                />
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PERSIAPAN (Branding, Sponsor, Kamera, Rundown) */}
      {mainTab === 'setup' && (
        <div className="mx-auto max-w-6xl space-y-3.5">
          <div role="tablist" aria-label="Kategori persiapan" className="inline-flex flex-wrap gap-1 rounded-lg border border-[#262932] bg-[#14161A] p-1">
            {SETUP_SUB_TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={setupSubTab === id}
                onClick={() => setSetupSubTab(id)}
                className={`min-h-8 rounded-md border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                  setupSubTab === id
                    ? ACTIVE_PILL
                    : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Sub-tab: Branding & Intro */}
          {setupSubTab === 'branding' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <form onSubmit={handleSaveBranding} className={`${CARD} space-y-4`}>
                <div className="flex items-center justify-between border-b border-[#22252D] pb-3">
                  <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-100">
                    <Palette size={15} className="text-zinc-400" aria-hidden="true" />
                    Identitas &amp; Branding Kejuaraan
                  </span>
                  <Link
                    to="/dashboard/broadcast-intro"
                    target="_blank"
                    rel="noopener"
                    className="text-xs font-semibold text-zinc-300 underline-offset-2 hover:text-white hover:underline"
                  >
                    Pengaturan Intro ↗
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Judul Kejuaraan</span>
                    <input
                      type="text"
                      value={brandingDraft.eventTitle || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventTitle: e.target.value }))}
                      placeholder="Panjat Tebing"
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Subjudul / Tahun</span>
                    <input
                      type="text"
                      value={brandingDraft.eventSubtitle || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, eventSubtitle: e.target.value }))}
                      placeholder="Solo Raya 2026"
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Kicker Atas</span>
                    <input
                      type="text"
                      value={brandingDraft.kicker || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, kicker: e.target.value }))}
                      placeholder="Sirkuit"
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Nama Channel</span>
                    <input
                      type="text"
                      value={brandingDraft.channelName || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, channelName: e.target.value }))}
                      placeholder="Solo Raya Climbing"
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Label Kategori Kustom</span>
                    <input
                      type="text"
                      value={brandingDraft.categoryBanner || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, categoryBanner: e.target.value }))}
                      placeholder="Otomatis dari event"
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Label Babak Kustom</span>
                    <input
                      type="text"
                      value={brandingDraft.roundBadge || ''}
                      onChange={(e) => setBrandingDraft((prev) => ({ ...prev, roundBadge: e.target.value }))}
                      placeholder="Otomatis (FINAL / QUAL)"
                      className={INPUT}
                    />
                  </label>
                </div>

                {brandingFeedback && (
                  <div
                    className={`rounded-md border px-3 py-2 text-xs font-medium ${
                      brandingFeedback.type === 'error'
                        ? 'border-[#DC2626]/50 bg-[#DC2626]/15 text-red-200'
                        : 'border-[#16A34A]/50 bg-[#16A34A]/15 text-emerald-200'
                    }`}
                  >
                    {brandingFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  className={`w-full min-h-9 rounded-md bg-zinc-100 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer ${FOCUS_RING}`}
                >
                  Simpan &amp; Terapkan Branding
                </button>
              </form>

              <div className="space-y-4">
                <div className={`${CARD} space-y-3`}>
                  <div className="flex items-center justify-between border-b border-[#22252D] pb-3">
                    <span className="text-xs font-semibold tracking-wide text-zinc-100">
                      Logo Header Kanan Atas (Maks. 4)
                    </span>
                    <label className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${BTN_SECONDARY}`}>
                      <Upload size={12} aria-hidden="true" />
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[0, 1, 2, 3].map((idx) => {
                      const logoUrl = (brandingDraft.headerLogos || [])[idx]
                      if (!logoUrl) {
                        return (
                          <div
                            key={idx}
                            className="flex h-16 items-center justify-center rounded-md border border-dashed border-[#2A2D36] bg-[#0C0D10] text-[10px] font-medium text-zinc-600 select-none"
                          >
                            Slot {idx + 1}
                          </div>
                        )
                      }
                      return (
                        <div
                          key={idx}
                          className="relative flex h-16 items-center justify-center rounded-md border border-[#2C303A] bg-white p-2 overflow-hidden"
                        >
                          <img src={logoUrl} alt={`Header Logo ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                          <button
                            type="button"
                            onClick={() => handleRemoveHeaderLogo(idx)}
                            title="Hapus logo"
                            aria-label={`Hapus Header Logo ${idx + 1}`}
                            className="absolute right-1 top-1 flex size-5 items-center justify-center rounded bg-zinc-900/85 text-white hover:bg-[#DC2626] cursor-pointer"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className={`${CARD} space-y-3`}>
                  <div className="flex items-center justify-between border-b border-[#22252D] pb-3">
                    <span className="text-xs font-semibold tracking-wide text-zinc-100">
                      Label &amp; Warna Stinger Transisi
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerStinger()}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${BTN_SECONDARY} ${FOCUS_RING}`}
                    >
                      <Play size={11} aria-hidden="true" />
                      Uji Stinger
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label>
                      <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Warna Aksen</span>
                      <select
                        aria-label="Warna aksen transisi"
                        value={stingerAccent}
                        onChange={(e) => {
                          setStingerAccent(e.target.value)
                          emitUpdate({ stinger: { accent: e.target.value } })
                        }}
                        className={INPUT}
                      >
                        <option value="cobalt">Cobalt</option>
                        <option value="crimson">Crimson</option>
                        <option value="gold">Gold</option>
                        <option value="emerald">Emerald</option>
                      </select>
                    </label>
                    <label>
                      <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Judul Utama Stinger</span>
                      <input
                        type="text"
                        value={stingerLabelDraft}
                        onChange={(e) => setStingerLabelDraft(e.target.value)}
                        placeholder="Judul Transisi"
                        className={INPUT}
                      />
                    </label>
                    <label className="sm:col-span-2">
                      <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">Sublabel / Badge</span>
                      <input
                        type="text"
                        value={stingerSublabelDraft}
                        onChange={(e) => setStingerSublabelDraft(e.target.value)}
                        placeholder="Sublabel Badge"
                        className={INPUT}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub-tab: Sponsor */}
          {setupSubTab === 'sponsors' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <form onSubmit={handleSaveSponsor} className={`${CARD} space-y-3`}>
                <div className="text-xs font-bold uppercase tracking-wider text-white">
                  {sponsorForm.id ? 'Edit Sponsor' : 'Tambah Sponsor Baru'}
                </div>
                <input
                  type="text"
                  required
                  value={sponsorForm.name}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, name: e.target.value })}
                  placeholder="Nama Sponsor (mis. Eiger Adventure)"
                  className={INPUT}
                />
                <input
                  type="text"
                  value={sponsorForm.tagline}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, tagline: e.target.value })}
                  placeholder="Tagline singkat (opsional)"
                  className={INPUT}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={sponsorForm.tier}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, tier: e.target.value })}
                    className={INPUT}
                  >
                    <option value="title">Title Sponsor</option>
                    <option value="official">Official Partner</option>
                    <option value="partner">Supported By</option>
                  </select>
                  <select
                    value={sponsorForm.placement}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, placement: e.target.value })}
                    className={INPUT}
                  >
                    <option value="all">Semua Slot</option>
                    <option value="bug">Corner Bug saja</option>
                    <option value="ticker">Ticker saja</option>
                    <option value="bumper">Break Bumper saja</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => setSponsorFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-zinc-300 file:mr-2 file:rounded-md file:border file:border-[#2F333B] file:bg-[#0E0F12] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-200"
                  />
                  <input
                    type="text"
                    value={sponsorForm.logo_url}
                    onChange={(e) => setSponsorForm({ ...sponsorForm, logo_url: e.target.value })}
                    placeholder="Atau tempel URL logo (/logo.jpeg)"
                    className={INPUT}
                  />
                </div>
                {sponsorFeedback && (
                  <div
                    className={`rounded-md border px-3 py-2 text-xs ${
                      sponsorFeedback.ok
                        ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-emerald-200'
                        : 'border-[#DC2626]/50 bg-[#DC2626]/15 text-red-200'
                    }`}
                  >
                    {sponsorFeedback.text}
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingSponsor}
                    className={`flex-1 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-zinc-100 px-3 text-xs font-bold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Upload size={14} aria-hidden="true" />
                    <span>{savingSponsor ? 'Menyimpan...' : sponsorForm.id ? 'Simpan Perubahan' : 'Tambah Sponsor'}</span>
                  </button>
                  {sponsorForm.id && (
                    <button
                      type="button"
                      onClick={resetSponsorForm}
                      className="rounded-md border border-[#2F333B] bg-[#0E0F12] px-3 text-xs font-bold text-zinc-200 hover:border-zinc-500 cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className={`${CARD} space-y-3`}>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs">
                    <span className="mb-1 block font-semibold text-zinc-300">Posisi Corner Bug</span>
                    <select
                      value={stageState.layers?.sponsorBug?.position || 'top-left'}
                      onChange={(e) => emitUpdate({ layers: { sponsorBug: { position: e.target.value } } })}
                      className={INPUT}
                    >
                      <option value="top-left">Kiri Atas</option>
                      <option value="top-right">Kanan Atas</option>
                      <option value="bottom-left">Kiri Bawah</option>
                      <option value="bottom-right">Kanan Bawah</option>
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="mb-1 block font-semibold text-zinc-300">Rotasi (detik)</span>
                    <input
                      type="number"
                      min="3"
                      max="120"
                      value={stageState.layers?.sponsorBug?.rotationSeconds || 18}
                      onChange={(e) =>
                        emitUpdate({
                          layers: { sponsorBug: { rotationSeconds: Math.max(3, parseInt(e.target.value, 10) || 18) } }
                        })
                      }
                      className={INPUT}
                    />
                  </label>
                </div>

                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {sponsors.length === 0 ? (
                    <div className="rounded-md border border-dashed border-[#2F333B] py-6 text-center text-xs text-zinc-400">
                      Belum ada sponsor terdaftar.
                    </div>
                  ) : (
                    sponsors.map((sp) => {
                      const isPinned = Number(stageState.layers?.sponsorBug?.pinnedSponsorId) === Number(sp.id)
                      return (
                        <div key={sp.id} className="flex items-center gap-2.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-2.5">
                          <img
                            src={sp.logo_url}
                            alt={sp.name}
                            className="size-9 shrink-0 rounded border border-[#2F333B] bg-white object-contain p-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-white">{sp.name}</div>
                            <div className="truncate text-[11px] text-zinc-400">
                              {sp.tier} · {sp.placement} {!sp.is_active ? '· Nonaktif' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title={sp.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                              onClick={() => handleToggleSponsorActive(sp)}
                              className={`rounded p-1.5 cursor-pointer ${
                                sp.is_active ? 'bg-[#16A34A]/20 text-emerald-300' : 'bg-[#1F2228] text-zinc-400'
                              }`}
                            >
                              {sp.is_active ? <Eye size={13} /> : <EyeOff size={13} />}
                            </button>
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => handleEditSponsor(sp)}
                              className="rounded bg-[#1F2228] border border-[#2F333B] p-1.5 text-zinc-200 hover:border-zinc-500 cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              title={isPinned ? 'Lepas pin' : 'Pin di Corner Bug'}
                              onClick={() =>
                                emitUpdate({
                                  layers: { sponsorBug: { visible: true, pinnedSponsorId: isPinned ? null : sp.id } }
                                })
                              }
                              className={`rounded p-1.5 cursor-pointer ${
                                isPinned ? 'bg-[#D97706] text-zinc-950' : 'bg-[#1F2228] text-zinc-300'
                              }`}
                            >
                              {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
                            </button>
                            <button
                              type="button"
                              title="Hapus"
                              onClick={() => handleDeleteSponsor(sp.id)}
                              className="rounded bg-[#DC2626]/20 p-1.5 text-red-300 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sub-tab: Kamera Browser */}
          {setupSubTab === 'camera' && (
            <div className={`${CARD} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Camera size={16} className="text-zinc-300" aria-hidden="true" />
                    Perangkat Kamera Browser
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Jika mengambil video langsung di OBS Studio, biarkan Kamera OFF agar stage tetap transparan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDetectCameras}
                    disabled={detectingCameras}
                    className={`rounded-md border border-[#2F333B] bg-[#0E0F12] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500 disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                  >
                    {detectingCameras ? 'Mencari...' : 'Deteksi Kamera'}
                  </button>
                  <button
                    type="button"
                    onClick={() => emitUpdate({ layers: { camera: { ...effectiveCam, enabled: !effectiveCam.enabled } } })}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${FOCUS_RING} ${
                      effectiveCam.enabled ? 'bg-[#16A34A] hover:bg-[#15803D]' : 'bg-[#2F333B] hover:bg-zinc-600'
                    }`}
                  >
                    {effectiveCam.enabled ? <Video size={13} /> : <VideoOff size={13} />}
                    {effectiveCam.enabled ? 'Kamera ON' : 'Kamera OFF'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-zinc-300">Kamera Utama / Kiri (Cam 1)</span>
                  <select
                    value={effectiveCam.deviceId || ''}
                    onChange={(e) => {
                      const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                      emitUpdate({ layers: { camera: { ...effectiveCam, deviceId: e.target.value, deviceLabel: dev?.label || 'Kamera 1' } } })
                    }}
                    className={INPUT}
                  >
                    <option value="">Kamera Default Browser</option>
                    {cameraDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Kamera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-zinc-300">Kamera 2 (Split / Program)</span>
                  <select
                    value={effectiveCam.cam2DeviceId || ''}
                    onChange={(e) => {
                      const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                      emitUpdate({ layers: { camera: { ...effectiveCam, cam2DeviceId: e.target.value, cam2Label: dev?.label || 'Kamera 2' } } })
                    }}
                    className={INPUT}
                  >
                    <option value="">Sama dengan Kamera 1</option>
                    {cameraDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Kamera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={effectiveCam.streamUrl || ''}
                  onChange={(e) => emitUpdate({ layers: { camera: { ...effectiveCam, streamUrl: e.target.value } } })}
                  placeholder="Opsional: URL Stream Kamera 1 (IP Cam / MJPEG)"
                  className={`${INPUT} flex-1 min-w-[200px]`}
                />
                <input
                  type="text"
                  value={effectiveCam.cam2StreamUrl || ''}
                  onChange={(e) => emitUpdate({ layers: { camera: { ...effectiveCam, cam2StreamUrl: e.target.value } } })}
                  placeholder="Opsional: URL Stream Kamera 2 (Split / Program)"
                  className={`${INPUT} flex-1 min-w-[200px]`}
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(effectiveCam.mirror)}
                    onChange={(e) => emitUpdate({ layers: { camera: { ...effectiveCam, mirror: e.target.checked } } })}
                    className="accent-zinc-200"
                  />
                  Cermin (Mirror)
                </label>
              </div>
              {cameraDetectMsg && <div className="text-xs font-medium text-zinc-300">{cameraDetectMsg}</div>}
            </div>
          )}

          {/* Sub-tab: Rundown */}
          {setupSubTab === 'rundown' && (
            <StudioPlaylistPanel
              items={playlistItems}
              activeItemId={activeCueId}
              stagedItemId={prepared?.cueId || null}
              execMode={execMode}
              onSelectCue={handleRunPlaylistCue}
              onGoNext={handleRunPlaylistCue}
              onAddCue={handleAddPlaylistCue}
              onRemoveCue={handleRemovePlaylistCue}
            />
          )}
        </div>
      )}

      {/* TAB 3: OBS & REPLAY */}
      {mainTab === 'obs' && (
        <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Kiri: Koneksi OBS + Scene Switcher + Mixer Audio OBS */}
          <div className="space-y-4">
            <form onSubmit={handleConnectObs} className={`${CARD} space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Koneksi OBS WebSocket v5
                </span>
                <span className="text-[11px] text-zinc-400">Port default: 4455</span>
              </div>
              <input
                type="text"
                aria-label="URL OBS WebSocket"
                value={obsUrl}
                onChange={(e) => setObsUrl(e.target.value)}
                placeholder="ws://127.0.0.1:4455"
                className={`${INPUT} font-mono`}
              />
              <input
                type="password"
                aria-label="Kata sandi OBS WebSocket"
                value={obsPassword}
                onChange={(e) => setObsPassword(e.target.value)}
                placeholder="Password OBS WebSocket (kosongkan jika nonaktif)"
                className={INPUT}
              />
              {obsError && (
                <div className="rounded-md border border-[#DC2626]/50 bg-[#DC2626]/15 px-3 py-2 text-xs text-red-200">
                  {obsError}
                </div>
              )}
              {obsFeedback && (
                <div className="rounded-md border border-[#16A34A]/50 bg-[#16A34A]/15 px-3 py-2 text-xs text-emerald-200">
                  {obsFeedback}
                </div>
              )}
              <div className="flex gap-2">
                {!obsConnected ? (
                  <button
                    type="submit"
                    disabled={obsConnecting}
                    className={`flex-1 min-h-9 rounded-md bg-zinc-100 text-xs font-bold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                  >
                    {obsConnecting ? 'Menghubungkan...' : 'Hubungkan ke OBS Studio'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDisconnectObs}
                    className={`flex-1 min-h-9 rounded-md bg-[#DC2626] text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer ${FOCUS_RING}`}
                  >
                    Putuskan OBS
                  </button>
                )}
              </div>
            </form>

            {obsConnected && obsScenes.length > 0 && (
              <div className={`${CARD} space-y-2`}>
                <div className="text-xs font-bold uppercase tracking-wider text-white">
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
                          obsClientRef.current?.call('SetCurrentProgramScene', { sceneName: sc.sceneName }).catch((err) => setObsError(err.message))
                        }
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${FOCUS_RING} ${
                          active
                            ? ACTIVE_PILL
                            : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        {sc.sceneName}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <StudioObsAudio {...obsAudio} connected={obsConnected} />
            <StudioWebAudioMonitor {...localAudio} />
          </div>

          {/* Kanan: Instant Replay & Bank Momen */}
          <div className="space-y-4">
            <div className={`${CARD} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Instant Replay &amp; Auto-Clip
                </span>
                <div className="flex items-center gap-1.5 text-xs">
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
                        className={`rounded-md border px-2.5 py-1 font-semibold cursor-pointer ${
                          activeMode ? ACTIVE_PILL : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <input
                type="text"
                value={manualClipTag}
                onChange={(e) => setManualClipTag(e.target.value)}
                placeholder="Catatan momen opsional (mis. DYNO KEREN)"
                className={INPUT}
              />

              <div className="grid grid-cols-2 gap-2">
                {obsConnected && !replayBufferActive && (
                  <button
                    type="button"
                    onClick={handleStartReplayBuffer}
                    className="col-span-2 min-h-9 rounded-md bg-[#16A34A] text-xs font-bold text-white hover:bg-[#15803D] cursor-pointer"
                  >
                    Aktifkan Replay Buffer OBS
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveReplayClip}
                  disabled={!obsConnected || !replayBufferActive}
                  className="min-h-9 rounded-md border border-[#2F333B] bg-[#0E0F12] text-xs font-bold text-zinc-200 hover:border-zinc-500 disabled:opacity-45 cursor-pointer"
                >
                  Simpan Klip Terakhir
                </button>
                {!stageState.layers?.replay?.active ? (
                  <button
                    type="button"
                    onClick={handleOneClickInstantReplay}
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-[#DC2626] text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                  >
                    <Play size={13} /> Putar Replay
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopInstantReplay}
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-[#D97706] text-xs font-bold text-zinc-950 hover:bg-amber-500 cursor-pointer"
                  >
                    <Square size={13} /> Kembali ke Live
                  </button>
                )}
              </div>

              <details className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3 text-xs">
                <summary className="cursor-pointer select-none font-semibold text-zinc-300">
                  Pengaturan Teknis OBS &amp; Auto-Clip
                </summary>
                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="mb-1 block text-zinc-400">Scene Live OBS</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.liveScene || 'Live'}
                        onChange={(e) => emitUpdate({ obsSettings: { liveScene: e.target.value } })}
                        className={INPUT}
                      />
                    </label>
                    <label>
                      <span className="mb-1 block text-zinc-400">Scene Replay OBS</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.replayScene || 'Instant Replay'}
                        onChange={(e) => emitUpdate({ obsSettings: { replayScene: e.target.value } })}
                        className={INPUT}
                      />
                    </label>
                    <label className="col-span-2">
                      <span className="mb-1 block text-zinc-400">Nama Media Source OBS</span>
                      <input
                        type="text"
                        value={stageState.obsSettings?.replayInputName || 'Replay Media'}
                        onChange={(e) => emitUpdate({ obsSettings: { replayInputName: e.target.value } })}
                        className={INPUT}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-3 font-semibold text-zinc-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(stageState.obsSettings?.autoClipOnTop)}
                        onChange={(e) => emitUpdate({ obsSettings: { autoClipOnTop: e.target.checked } })}
                        className="accent-zinc-200"
                      />
                      Auto-Clip saat TOP! (+1.8s)
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(stageState.obsSettings?.autoClipOnSpeedFinish)}
                        onChange={(e) => emitUpdate({ obsSettings: { autoClipOnSpeedFinish: e.target.checked } })}
                        className="accent-zinc-200"
                      />
                      Auto-Clip Speed Finish / PB
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-zinc-300">
                      Durasi Auto-Return ke Live: <strong>{replayDurationSec} detik</strong>
                    </span>
                    <input
                      type="range"
                      min="4"
                      max="30"
                      value={replayDurationSec}
                      onChange={(e) => setReplayDurationSec(parseInt(e.target.value, 10))}
                      className="mt-1 w-full accent-zinc-200"
                    />
                  </label>
                </div>
              </details>
            </div>

            <div className={`${CARD} space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-white">
                    Bank Momen &amp; Rekap Highlights
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {highlights.length} klip · {highlights.filter((h) => h.is_starred).length} ★ favorit
                  </div>
                </div>
                {!recapRunning ? (
                  <button
                    type="button"
                    onClick={handleStartRecapReel}
                    disabled={highlights.length === 0}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer ${BTN_SECONDARY}`}
                  >
                    <Play size={12} /> Play Rekap
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopInstantReplay}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                  >
                    <Square size={12} /> Stop Rekap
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
                    className={`rounded-md border px-2.5 py-1 font-semibold cursor-pointer ${
                      highlightFilter === f.id
                        ? ACTIVE_PILL
                        : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {highlights.length === 0 ? (
                <div className="rounded-md border border-dashed border-[#2F333B] py-5 text-center text-xs text-zinc-400">
                  Belum ada klip tersimpan. Aktifkan Replay Buffer OBS lalu klik Simpan Klip.
                </div>
              ) : (
                <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {(highlightFilter === 'starred' ? highlights.filter((h) => h.is_starred) : highlights).map((clip) => (
                    <div key={clip.id} className="flex items-center justify-between gap-2 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStarHighlight(clip)}
                          title="Tandai Favorit"
                          className={`p-1 cursor-pointer ${clip.is_starred ? 'text-[#D97706]' : 'text-zinc-500 hover:text-amber-300'}`}
                        >
                          <Star size={14} className={clip.is_starred ? 'fill-[#D97706]' : ''} />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded border border-[#2F333B] bg-[#1F2228] px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-200">
                              {clip.moment_type}
                            </span>
                            <span className="truncate font-bold text-white">
                              {[clip.route_or_lane, clip.athlete_name].filter(Boolean).join(' • ') || 'Clip'}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">
                            {clip.clip_path}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handlePlayHighlightClip(clip)}
                          className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${BTN_SECONDARY}`}
                        >
                          Play
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHighlight(clip.id)}
                          title="Hapus klip"
                          className="rounded bg-[#DC2626]/20 p-1.5 text-red-300 cursor-pointer"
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
      )}
      </main>

      <StudioStatusFooter
        cpuPercent={cpuPercent}
        fpsValue={fpsValue}
        droppedFramesText={droppedFramesText}
        bitrateText={bitrateLabel}
        socketConnected={socketConnected}
        obsConnected={obsConnected}
        onOpenGuide={() => setShowGuideModal(true)}
      />

      <LocalServerModal open={localServerModalOpen} onClose={() => setLocalServerModalOpen(false)} />

      {/* Panduan Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="broadcast-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg border border-[#2F333B] bg-[#181A1E] text-zinc-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#2A2D34] px-5 py-4">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-zinc-300" />
                <h4 id="broadcast-guide-title" className="text-sm font-extrabold uppercase tracking-wide">
                  Panduan Cepat Broadcast Studio
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs leading-relaxed text-zinc-300">
              <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                <div className="mb-1 font-bold text-white">1. Hubungkan ke OBS Studio</div>
                <p>
                  Klik <strong>Copy URL OBS</strong> di header, lalu tambahkan sebagai <em>Browser Source</em> (1920×1080) di OBS. Untuk kontrol rekam/live/replay otomatis, hubungkan OBS WebSocket v5 di tab <strong>OBS &amp; Replay</strong>.
                </p>
              </div>
              <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                <div className="mb-1 font-bold text-white">2. Mode Langsung vs Preview → Take</div>
                <p>
                  Di bawah monitor, pilih <strong>Langsung (1-Klik)</strong> untuk operasi cepat operator tunggal, atau <strong>Preview → Take</strong> untuk menyusun perubahan di layar PVW (hijau) sebelum ditayangkan dengan tombol <strong>Take (Alt+T)</strong>.
                </p>
              </div>
              <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3">
                <div className="mb-1 font-bold text-white">3. Pintasan Keyboard &amp; Pengaman</div>
                <p>
                  Tekan <strong>1–7</strong> untuk memilih 7 tampilan utama, <strong>Alt+T</strong> untuk Take, dan <strong>Esc</strong> untuk keluar dari Full Studio. Aksi kritis (<em>Cut</em>, <em>Reset Timer</em>, <em>Bersihkan Layar</em>, <em>Stop Siaran</em>) harus ditahan 0,6 detik agar tidak terklik tidak sengaja.
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-[#2A2D34] px-5 py-3">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-md bg-zinc-100 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-white cursor-pointer"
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
