import React, { useState } from 'react'
import {
  Award,
  Camera,
  Clapperboard,
  Columns2,
  Eye,
  EyeOff,
  Film,
  LayoutGrid,
  Maximize2,
  Medal,
  Minimize2,
  Monitor,
  Music,
  Palette,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Tv,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react'
import { NO_COPYRIGHT_TRACKS } from '../../lib/broadcastAudio'

const SCENE_TEMPLATES = [
  { id: 'opening', label: 'Opening', sub: 'Layar pembuka', icon: Clapperboard },
  { id: 'frame-standings', label: 'Utama + Klasemen', sub: 'Kamera & daftar skor', icon: LayoutGrid },
  { id: 'single-athlete', label: 'Fokus 1 Atlet', sub: 'Kamera penuh + nama', icon: Users },
  { id: 'leaderboard', label: 'Klasemen Penuh', sub: 'Tabel peringkat', icon: Award },
  { id: 'split-2', label: '2 Kamera', sub: 'Layar belah dua', icon: Columns2 },
  { id: 'split-4', label: '4 Kamera', sub: 'Layar empat jalur', icon: Columns2 },
  { id: 'break', label: 'Istirahat / Jeda', sub: 'Layar jeda lomba', icon: Monitor },
  { id: 'closing', label: 'Podium Juara', sub: 'Seremoni 1-2-3', icon: Medal }
]

const LT_VARIANTS = [
  { id: 'lt-default', label: 'Lengkap + Skor' },
  { id: 'lt-simple', label: 'Simpel (Nama)' },
  { id: 'lt-club', label: 'Fokus Klub' },
  { id: 'lt-category', label: 'Banner Babak' }
]

const SIMPLE_LAYERS = [
  { key: 'lowerThird', label: 'Nama Atlet', icon: Tv },
  { key: 'headerBar', label: 'Logo & Header', icon: Sparkles },
  { key: 'timer', label: 'Jam Timer', icon: Monitor },
  { key: 'ticker', label: 'Teks Berjalan', icon: Radio },
  { key: 'sponsorBug', label: 'Sponsor Pojok', icon: Award }
]

const BACKGROUNDS = [
  ['dark', 'Gelap', 'bg-[#070B14]'],
  ['studio', 'Dinding', 'bg-[#101828] bg-[url(/simwall.jpg)] bg-cover bg-center'],
  ['chroma', 'Hijau', 'bg-[#00FF00]']
]

export function StudioSimpleMode({
  monitorContainerRef,
  monitorScale = 1,
  previewStageUrl,
  previewLoading,
  onPreviewLoaded,
  onReloadPreview,
  monitorBg = 'dark',
  onChangeMonitorBg,
  pgmExpanded,
  onTogglePgmExpanded,
  activeBlockingLabel,
  onClearOverlays,
  liveClock = '00:00:00',
  activeSceneId,
  onSelectTemplateScene,
  stageState,
  totalBoulders = 4,
  boulderClimbers = [],
  onUpdateStage,
  onTimerPreset,
  onToggleLayer,
  onToggleReplay,
  selectedLtVariant = 'lt-default',
  onSelectLtVariant,
  onTriggerStinger,
  onOpenBrandingSponsors,
  onStartBreakCountdown,
  tickerDraft = '',
  onChangeTickerDraft,
  onUpdateTicker,
  bgmMonitorLocal = false,
  onToggleBgmMonitorLocal
}) {
  const activeBgClass = BACKGROUNDS.find(([id]) => id === monitorBg)?.[2] || BACKGROUNDS[0][2]
  const isBoulder = stageState?.activeCategory !== 'speed'
  const bgm = stageState?.layers?.bgm || {}
  const bgmPlaying = Boolean(bgm.playing)
  const bgmTrackId = bgm.trackId || 'summit-horizon'
  const bgmVolume = Math.round((bgm.volume ?? 0.35) * 100)
  const bgmShowNowPlaying = bgm.showNowPlaying !== false
  const camera = stageState?.layers?.camera || {}
  const cameraEnabled = Boolean(camera.enabled)
  const [cameraDevices, setCameraDevices] = useState([])
  const [detectingCameras, setDetectingCameras] = useState(false)
  const [cameraDetectMsg, setCameraDetectMsg] = useState('')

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
        setCameraDetectMsg('Tidak ada kamera yang terdeteksi.')
      } else {
        setCameraDetectMsg(`${videoInputs.length} kamera terdeteksi.`)
        if (!camera.deviceId && videoInputs[0]?.deviceId) {
          onUpdateStage({
            layers: {
              camera: {
                ...camera,
                enabled: true,
                deviceId: videoInputs[0].deviceId,
                deviceLabel: videoInputs[0].label || 'Kamera 1'
              }
            }
          })
        }
      }
    } catch {
      setCameraDetectMsg('Izin kamera ditolak atau kamera sedang dipakai aplikasi lain.')
    } finally {
      setDetectingCameras(false)
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT: Live Monitor + 1-Click Scene Templates */}
      <div className={`${pgmExpanded ? 'xl:col-span-12' : 'xl:col-span-7'} space-y-4`}>
        {/* Live Output Monitor */}
        <section
          aria-label="Layar siaran langsung"
          className="rounded-xl border-2 border-[#E11D23]/80 bg-[#070B14] p-3 shadow-[0_0_24px_rgba(239,68,68,0.12)]"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-red-500/50 bg-red-500/15 px-2 py-0.5 text-[11px] font-bold tracking-wider text-red-300">
                <Radio size={12} /> TAYANG LIVE
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-300">
                {liveClock}
              </span>
              {activeBlockingLabel && (
                <button
                  type="button"
                  onClick={onClearOverlays}
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  <span>Sedang Tayang: {activeBlockingLabel}</span>
                  <span className="rounded bg-slate-950 px-1 text-amber-300">Tutup</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-white/10 bg-[#101828] p-0.5">
                {BACKGROUNDS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeMonitorBg(id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      monitorBg === id ? 'bg-[#167BFF] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onReloadPreview}
                title="Muat ulang layar"
                aria-label="Muat ulang layar"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/10 bg-[#101828] text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={onTogglePgmExpanded}
                title={pgmExpanded ? 'Ukuran Normal' : 'Perbesar Layar'}
                aria-label={pgmExpanded ? 'Ukuran Normal' : 'Perbesar Layar'}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/10 bg-[#101828] text-slate-300 hover:text-white cursor-pointer"
              >
                {pgmExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>

          <div
            ref={monitorContainerRef}
            className={`relative aspect-video w-full overflow-hidden rounded-lg ring-1 ring-inset ring-white/10 ${activeBgClass}`}
          >
            {previewStageUrl && (
              <iframe
                title="Pratinjau Siaran Langsung"
                src={previewStageUrl}
                onLoad={onPreviewLoaded}
                tabIndex={-1}
                className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity ${
                  previewLoading ? 'opacity-0' : 'opacity-100'
                }`}
                style={{ width: 1920, height: 1080, transform: `scale(${monitorScale})` }}
              />
            )}
            {previewLoading && (
              <div className="absolute inset-0 z-10 grid place-content-center bg-[#070B14]/90 text-xs font-semibold text-slate-300">
                Memuat pratinjau siaran...
              </div>
            )}
          </div>
        </section>

        {/* 1-Click Template Scene Switcher */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">1. Pilih Template Tampilan</h2>
              <p className="text-xs text-slate-400">Klik salah satu kotak untuk langsung memindahkan tampilan siaran.</p>
            </div>
            <button
              type="button"
              onClick={onTriggerStinger}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D23] hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Zap size={13} /> Putar Transisi
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SCENE_TEMPLATES.map((tpl) => {
              const Icon = tpl.icon
              const isActive = activeSceneId === tpl.id
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectTemplateScene(tpl.id)}
                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    isActive
                      ? 'border-[#167BFF] bg-[#162747] text-white shadow-[0_0_16px_rgba(22,123,255,0.22)]'
                      : 'border-white/[0.08] bg-[#101828] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon size={16} className={isActive ? 'text-sky-300' : 'text-slate-400'} />
                    {isActive && (
                      <span className="rounded-full bg-[#167BFF] px-2 py-0.5 text-[10px] font-bold text-white">
                        AKTIF
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold leading-tight">{tpl.label}</div>
                  <div className="text-[11px] text-slate-400 leading-tight">{tpl.sub}</div>
                </button>
              )
            })}
          </div>

          {(activeSceneId === 'break' || stageState?.layers?.bumper?.visible) && onStartBreakCountdown && (
            <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-300">Hitung Mundur Layar Jeda:</span>
              <div className="flex items-center gap-1.5">
                {[3, 5, 10].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onStartBreakCountdown(mins)}
                    className="rounded-lg border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 px-3 py-1 text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    {mins} Menit
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT: Simple Daily Controls */}
      <div className={`${pgmExpanded ? 'xl:col-span-12' : 'xl:col-span-5'} space-y-4`}>
        {/* 2. Jalur, Atlet & Timer */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <h2 className="text-sm font-bold text-white">2. Kontrol Lomba &amp; Timer</h2>

          {isBoulder ? (
            <>
              {(activeSceneId === 'split-2' || activeSceneId === 'split-4') ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-300">
                      Atur Jalur &amp; Atlet tiap Layar ({activeSceneId === 'split-4' ? '4 Layar' : 'Kiri & Kanan'}):
                    </span>
                    <div className="flex items-center gap-1.5">
                      {activeSceneId === 'split-2' && (
                        <button
                          type="button"
                          onClick={() => {
                            const cur = stageState?.splitRoutes || [1, 2, 3, 4]
                            const next = [cur[1] || 2, cur[0] || 1, cur[2] || 3, cur[3] || 4]
                            onUpdateStage({ splitRoutes: next })
                          }}
                          className="rounded-md border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 px-2 py-1 text-[11px] font-bold text-sky-200 cursor-pointer"
                        >
                          ⇄ Tukar Kiri-Kanan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStage({
                            boulderRotation: {
                              routeAssignments: { 1: null, 2: null, 3: null, 4: null }
                            }
                          })
                        }
                        className="rounded-md border border-white/15 bg-[#101828] hover:border-white/30 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                      >
                        ↻ Semua Otomatis
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Array.from({ length: activeSceneId === 'split-4' ? 4 : 2 }, (_, slotIdx) => {
                      const splitRoutes = stageState?.splitRoutes || [1, 2, 3, 4]
                      const routeNum = Number(splitRoutes[slotIdx] || slotIdx + 1)
                      const assignedId = stageState?.boulderRotation?.routeAssignments?.[routeNum] || ''
                      const slotTitle =
                        activeSceneId === 'split-2'
                          ? slotIdx === 0
                            ? 'Layar Kiri'
                            : 'Layar Kanan'
                          : `Layar ${slotIdx + 1}`

                      return (
                        <div
                          key={`simple-split-slot-${slotIdx}`}
                          className="rounded-lg border border-white/10 bg-[#101828] p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                              {slotTitle}
                            </span>
                            <select
                              value={routeNum}
                              onChange={(e) => {
                                const nextRoutes = [...splitRoutes]
                                nextRoutes[slotIdx] = parseInt(e.target.value, 10) || slotIdx + 1
                                onUpdateStage({ splitRoutes: nextRoutes })
                              }}
                              className="rounded border border-white/15 bg-[#070B14] px-2 py-0.5 text-[11px] font-bold text-white"
                            >
                              {Array.from({ length: Math.min(8, totalBoulders) }, (_, i) => i + 1).map((r) => (
                                <option key={r} value={r}>
                                  Boulder {r}
                                </option>
                              ))}
                            </select>
                          </div>

                          <select
                            value={assignedId}
                            onChange={(e) => {
                              const val = e.target.value
                              onUpdateStage({
                                boulderRotation: {
                                  routeAssignments: {
                                    [routeNum]: val ? parseInt(val, 10) : null
                                  }
                                }
                              })
                            }}
                            className="w-full rounded-lg border border-white/15 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-100 font-semibold"
                          >
                            <option value="">B{routeNum}: Otomatis (Antrean)</option>
                            {boulderClimbers.map((c) => (
                              <option key={c.id} value={c.id}>
                                #{c.bib_number} — {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div className="text-xs text-slate-400 mb-1.5">Pilih Jalur yang Sedang Ditampilkan:</div>
                    <div className="grid grid-cols-4 gap-2">
                      {Array.from({ length: Math.min(8, totalBoulders) }, (_, i) => i + 1).map((r) => {
                        const active = Number(stageState?.boulderFocusRoute || 1) === r
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onUpdateStage({ boulderFocusRoute: r, boulderFocusMode: 'route' })}
                            className={`rounded-lg border py-2 text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'border-[#167BFF] bg-[#167BFF] text-white'
                                : 'border-white/10 bg-[#101828] text-slate-300 hover:text-white'
                            }`}
                          >
                            Boulder {r}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <label className="block text-xs">
                    <span className="block text-slate-400 mb-1">Atau Kunci ke Atlet Tertentu (Opsional):</span>
                    <select
                      value={stageState?.boulderFocusMode === 'climber' ? (stageState?.boulderFocusClimberId || '') : ''}
                      onChange={(e) => {
                        const val = e.target.value
                        if (!val) {
                          onUpdateStage({ boulderFocusMode: 'route', boulderFocusClimberId: null })
                        } else {
                          onUpdateStage({ boulderFocusMode: 'climber', boulderFocusClimberId: parseInt(val, 10) })
                        }
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#070B14] px-3 py-2 text-xs text-slate-100 font-semibold"
                    >
                      <option value="">Otomatis Ikuti Jalur Aktif</option>
                      {boulderClimbers.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.bib_number} — {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <div className="pt-1 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'start' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Play size={14} /> Mulai
                </button>
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'pause' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Pause size={14} /> Jeda
                </button>
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'reset' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101828] hover:bg-[#162747] py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </>
          ) : (
            <p className="rounded-lg border border-white/10 bg-[#101828] px-3 py-2.5 text-xs text-slate-300">
              Mode <strong>Speed Climbing</strong> aktif — nama dan waktu pelari otomatis mengikuti sistem timer Speed.
            </p>
          )}
        </section>

        {/* 3. Saklar Elemen Layar */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">3. Tampilkan / Sembunyikan</h2>
            <button
              type="button"
              onClick={onClearOverlays}
              className="rounded-md border border-white/10 bg-[#101828] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Bersihkan Layar
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SIMPLE_LAYERS.map((item) => {
              const Icon = item.icon
              const isOn = Boolean(stageState?.layers?.[item.key]?.visible)
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleLayer(item.key)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                    isOn
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-white'
                      : 'border-white/[0.08] bg-[#101828] text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon size={14} className={isOn ? 'text-emerald-300' : 'text-slate-500'} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isOn ? <Eye size={14} className="text-emerald-300 shrink-0" /> : <EyeOff size={14} className="text-slate-500 shrink-0" />}
                </button>
              )
            })}

            <button
              type="button"
              onClick={onToggleReplay}
              className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                stageState?.layers?.replay?.active
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-white/[0.08] bg-[#101828] text-slate-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Film size={14} />
                <span className="truncate">Badge Replay</span>
              </span>
              <span className="text-[10px] font-bold uppercase">
                {stageState?.layers?.replay?.active ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {onUpdateTicker && (
            <div className="pt-2 border-t border-white/[0.08] flex gap-2">
              <input
                type="text"
                value={tickerDraft}
                onChange={(e) => onChangeTickerDraft?.(e.target.value)}
                placeholder="Tulis teks berjalan di bawah layar..."
                className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#070B14] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => onUpdateTicker(tickerDraft)}
                className="rounded-lg bg-[#167BFF] hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white shrink-0 cursor-pointer"
              >
                Tayangkan
              </button>
            </div>
          )}
        </section>

        {/* 4. Gaya Kartu Nama & Shortcut Logo/Sponsor */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">4. Gaya Nama Atlet</h2>
            <button
              type="button"
              onClick={onOpenBrandingSponsors}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#101828] px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:text-white cursor-pointer"
            >
              <Palette size={12} /> Atur Logo &amp; Sponsor
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {LT_VARIANTS.map((v) => {
              const active = selectedLtVariant === v.id
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectLtVariant(v.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'border-[#167BFF] bg-[#167BFF]/20 text-white'
                      : 'border-white/[0.08] bg-[#101828] text-slate-300 hover:text-white'
                  }`}
                >
                  {v.label}
                </button>
              )
            })}
          </div>
        </section>

        {/* 5. Musik Latar (No Copyright) & Info Lagu di Layar */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Music size={14} className="text-sky-400" /> 5. Musik Latar (No Copyright)
            </h2>
            <div className="flex items-center gap-1.5">
              {onToggleBgmMonitorLocal && (
                <button
                  type="button"
                  onClick={onToggleBgmMonitorLocal}
                  title="Dengarkan musik di perangkat ini juga"
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                    bgmMonitorLocal
                      ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-[#101828] text-slate-400 hover:text-white'
                  }`}
                >
                  {bgmMonitorLocal ? <Volume2 size={12} /> : <VolumeX size={12} />}
                  {bgmMonitorLocal ? 'Monitor ON' : 'Monitor OFF'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === bgmTrackId) || NO_COPYRIGHT_TRACKS[0]
                  onUpdateStage({
                    layers: {
                      bgm: {
                        ...bgm,
                        playing: !bgmPlaying,
                        trackId: track.id,
                        title: track.title,
                        artist: track.artist
                      }
                    }
                  })
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                  bgmPlaying ? 'bg-[#E11D23] hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {bgmPlaying ? <Square size={12} /> : <Play size={12} />}
                {bgmPlaying ? 'Stop Musik' : 'Putar Musik'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={bgmTrackId}
              onChange={(e) => {
                const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === e.target.value) || NO_COPYRIGHT_TRACKS[0]
                onUpdateStage({
                  layers: {
                    bgm: {
                      ...bgm,
                      trackId: track.id,
                      title: track.title,
                      artist: track.artist,
                      customUrl: ''
                    }
                  }
                })
              }}
              className="w-full rounded-lg border border-white/15 bg-[#070B14] px-2.5 py-2 text-xs text-slate-100"
            >
              {NO_COPYRIGHT_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.genre}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#101828] px-2.5 py-1.5">
              <Volume2 size={13} className="text-slate-400 shrink-0" />
              <input
                type="range"
                min={0}
                max={100}
                value={bgmVolume}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100
                  onUpdateStage({ layers: { bgm: { ...bgm, volume: vol } } })
                }}
                className="w-full accent-[#167BFF]"
              />
              <span className="text-[11px] font-bold text-slate-300 tabular-nums w-9 text-right">
                {bgmVolume}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={bgmShowNowPlaying}
                onChange={(e) =>
                  onUpdateStage({
                    layers: { bgm: { ...bgm, showNowPlaying: e.target.checked } }
                  })
                }
                className="accent-[#167BFF]"
              />
              Munculkan judul lagu sesekali di layar (tiap 45 dtk)
            </label>

            <button
              type="button"
              onClick={() =>
                onUpdateStage({
                  layers: {
                    bgm: {
                      ...bgm,
                      announceNonce: Number(bgm.announceNonce || 0) + 1
                    }
                  }
                })
              }
              className="rounded-lg border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1 text-[11px] font-bold text-sky-200 cursor-pointer"
            >
              ♫ Tampilkan Lagu Sekarang
            </button>
          </div>
        </section>

        {/* 6. Input Kamera Langsung (Webcam / Capture Card) */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0F172A] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Camera size={14} className="text-sky-400" /> 6. Input Kamera (Webcam / HDMI)
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDetectCameras}
                disabled={detectingCameras}
                className="rounded-md border border-white/15 bg-[#101828] hover:border-white/30 px-2.5 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
              >
                {detectingCameras ? 'Mencari...' : 'Deteksi Kamera'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateStage({
                    layers: {
                      camera: {
                        ...camera,
                        enabled: !cameraEnabled
                      }
                    }
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                  cameraEnabled ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-700 hover:bg-slate-600'
                }`}
              >
                {cameraEnabled ? <Video size={12} /> : <VideoOff size={12} />}
                {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kamera Utama / Kiri (Cam 1)</label>
              <select
                value={camera.deviceId || ''}
                onChange={(e) => {
                  const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                  onUpdateStage({
                    layers: {
                      camera: {
                        ...camera,
                        deviceId: e.target.value,
                        deviceLabel: dev?.label || 'Kamera 1'
                      }
                    }
                  })
                }}
                className="w-full rounded-lg border border-white/15 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="">Kamera Default Browser</option>
                {cameraDevices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Kamera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kamera Kanan (Khusus Belah 2)</label>
              <select
                value={camera.cam2DeviceId || ''}
                onChange={(e) => {
                  const dev = cameraDevices.find((d) => d.deviceId === e.target.value)
                  onUpdateStage({
                    layers: {
                      camera: {
                        ...camera,
                        cam2DeviceId: e.target.value,
                        cam2Label: dev?.label || 'Kamera 2'
                      }
                    }
                  })
                }}
                className="w-full rounded-lg border border-white/15 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="">Sama dengan Kamera 1</option>
                {cameraDevices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Kamera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={camera.streamUrl || ''}
              onChange={(e) =>
                onUpdateStage({
                  layers: { camera: { ...camera, streamUrl: e.target.value } }
                })
              }
              placeholder="Opsional: URL IP Camera / MJPEG (kosongkan jika pakai USB/Webcam)"
              className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={Boolean(camera.mirror)}
                onChange={(e) =>
                  onUpdateStage({
                    layers: { camera: { ...camera, mirror: e.target.checked } }
                  })
                }
                className="accent-[#167BFF]"
              />
              Cermin (Mirror)
            </label>
          </div>

          {cameraDetectMsg && (
            <div className="text-[11px] text-sky-300">{cameraDetectMsg}</div>
          )}
        </section>
      </div>
    </div>
  )
}

export default StudioSimpleMode
