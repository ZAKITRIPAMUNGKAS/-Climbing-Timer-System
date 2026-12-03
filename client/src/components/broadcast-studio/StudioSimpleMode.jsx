import React from 'react'
import {
  Award,
  Clapperboard,
  Columns2,
  Eye,
  EyeOff,
  Film,
  Info,
  LayoutGrid,
  Maximize2,
  Medal,
  Minimize2,
  Monitor,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Tv,
  Users,
  Video,
  VideoOff,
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

const CARD = 'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)]'
const INPUT =
  'w-full rounded-xl border border-slate-200/80 bg-[#F4F6FA] px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:border-[#2538EB] focus:outline-none'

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
  onOpenSetupWizard
}) {
  const activeBgClass = BACKGROUNDS.find(([id]) => id === monitorBg)?.[2] || BACKGROUNDS[0][2]
  const isBoulder = stageState?.activeCategory !== 'speed'
  const bgm = stageState?.layers?.bgm || {}
  const bgmPlaying = Boolean(bgm.playing)
  const bgmTrackId = bgm.trackId || 'summit-horizon'
  const camera = stageState?.layers?.camera || {}
  const cameraEnabled = Boolean(camera.enabled)
  const openSetup = onOpenSetupWizard || onOpenBrandingSponsors

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT: Live Monitor + 1-Click Scene Templates */}
      <div className={`${pgmExpanded ? 'xl:col-span-12' : 'xl:col-span-7'} space-y-4`}>
        {/* Live Output Monitor */}
        <section
          aria-label="Layar siaran langsung"
          className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_10px_32px_rgba(15,23,42,0.06)]"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold tracking-wider text-red-600">
                <Radio size={12} /> TAYANG LIVE
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
                {liveClock}
              </span>
              {activeBlockingLabel && (
                <button
                  type="button"
                  onClick={onClearOverlays}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <span>Sedang Tayang: {activeBlockingLabel}</span>
                  <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">Tutup</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-slate-200 bg-[#F4F6FA] p-0.5">
                {BACKGROUNDS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeMonitorBg(id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                      monitorBg === id
                        ? 'bg-[#2538EB] text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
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
                className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={onTogglePgmExpanded}
                title={pgmExpanded ? 'Ukuran Normal' : 'Perbesar Layar'}
                aria-label={pgmExpanded ? 'Ukuran Normal' : 'Perbesar Layar'}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                {pgmExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>

          <div
            ref={monitorContainerRef}
            className={`relative aspect-video w-full overflow-hidden rounded-xl ring-1 ring-inset ring-slate-900/10 ${activeBgClass}`}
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
              <div className="absolute inset-0 z-10 grid place-content-center bg-slate-900/90 text-xs font-semibold text-slate-200">
                Memuat pratinjau siaran...
              </div>
            )}
          </div>
        </section>

        {/* 1-Click Template Scene Switcher */}
        <section className={`${CARD} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">1. Pilih Template Tampilan</h2>
              <p className="text-xs text-slate-500">Klik salah satu kartu untuk memindahkan tampilan dengan animasi.</p>
            </div>
            <button
              type="button"
              onClick={onTriggerStinger}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer shadow-xs"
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
                      ? 'border-[#2538EB] bg-blue-50/70 text-slate-900 ring-2 ring-blue-500/15'
                      : 'border-slate-200/80 bg-[#F8FAFC] text-slate-700 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon size={16} className={isActive ? 'text-[#2538EB]' : 'text-slate-400'} />
                    {isActive && (
                      <span className="rounded-full bg-[#2538EB] px-2 py-0.5 text-[10px] font-bold text-white">
                        AKTIF
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold leading-tight">{tpl.label}</div>
                  <div className="text-[11px] text-slate-500 leading-tight">{tpl.sub}</div>
                </button>
              )
            })}
          </div>

          {(activeSceneId === 'break' || stageState?.layers?.bumper?.visible) && onStartBreakCountdown && (
            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-700">Hitung Mundur Layar Jeda:</span>
              <div className="flex items-center gap-1.5">
                {[3, 5, 10].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onStartBreakCountdown(mins)}
                    className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 cursor-pointer"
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
        <section className={`${CARD} space-y-3`}>
          <h2 className="text-sm font-bold text-slate-900">2. Kontrol Lomba &amp; Timer</h2>

          {isBoulder ? (
            <>
              {(activeSceneId === 'split-2' || activeSceneId === 'split-4') ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">
                      Atur Jalur &amp; Atlet ({activeSceneId === 'split-4' ? '4 Layar' : 'Kiri & Kanan'}):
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
                          className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-[#2538EB] cursor-pointer"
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
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                      >
                        ↻ Semua Otomatis
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                          className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2538EB]">
                              {slotTitle}
                            </span>
                            <select
                              value={routeNum}
                              onChange={(e) => {
                                const nextRoutes = [...splitRoutes]
                                nextRoutes[slotIdx] = parseInt(e.target.value, 10) || slotIdx + 1
                                onUpdateStage({ splitRoutes: nextRoutes })
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800"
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
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-semibold"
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
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Pilih Jalur Ditampilkan
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {Array.from({ length: Math.min(8, totalBoulders) }, (_, i) => i + 1).map((r) => {
                        const active = Number(stageState?.boulderFocusRoute || 1) === r
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onUpdateStage({ boulderFocusRoute: r, boulderFocusMode: 'route' })}
                            className={`rounded-xl border py-2 text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'border-[#2538EB] bg-[#2538EB] text-white shadow-xs'
                                : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-white hover:text-slate-900'
                            }`}
                          >
                            Boulder {r}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <label className="block text-xs">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Atau Kunci ke Atlet Tertentu (Opsional)
                    </span>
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
                </>
              )}

              <div className="pt-1 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'start' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 py-2.5 text-xs font-bold text-white cursor-pointer shadow-xs"
                >
                  <Play size={14} /> Mulai
                </button>
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'pause' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 py-2.5 text-xs font-bold text-slate-950 cursor-pointer shadow-xs"
                >
                  <Pause size={14} /> Jeda
                </button>
                <button
                  type="button"
                  onClick={() => onTimerPreset({ action: 'reset' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-xs text-slate-600">
              Mode <strong>Speed Climbing</strong> aktif — nama dan waktu pelari otomatis mengikuti sistem timer Speed.
            </p>
          )}
        </section>

        {/* 3. Saklar Elemen Layar */}
        <section className={`${CARD} space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">3. Tampilkan / Sembunyikan</h2>
            <button
              type="button"
              onClick={onClearOverlays}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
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
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                    isOn
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200/80 bg-[#F8FAFC] text-slate-500 hover:bg-white hover:text-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon size={14} className={isOn ? 'text-emerald-600' : 'text-slate-400'} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isOn ? <Eye size={14} className="text-emerald-600 shrink-0" /> : <EyeOff size={14} className="text-slate-400 shrink-0" />}
                </button>
              )
            })}

            <button
              type="button"
              onClick={onToggleReplay}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                stageState?.layers?.replay?.active
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200/80 bg-[#F8FAFC] text-slate-500 hover:bg-white hover:text-slate-800'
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
            <div className="pt-2.5 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={tickerDraft}
                onChange={(e) => onChangeTickerDraft?.(e.target.value)}
                placeholder="Tulis teks berjalan di bawah layar..."
                className={INPUT}
              />
              <button
                type="button"
                onClick={() => onUpdateTicker(tickerDraft)}
                className="rounded-xl bg-[#2538EB] hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shrink-0 cursor-pointer"
              >
                Tayangkan
              </button>
            </div>
          )}
        </section>

        {/* 4. Gaya & Kontrol Cepat */}
        <section className={`${CARD} space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">4. Gaya &amp; Kontrol Cepat</h2>
            {openSetup && (
              <button
                type="button"
                onClick={openSetup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-[#2538EB] cursor-pointer"
              >
                <Settings2 size={12} /> Setup Awal
              </button>
            )}
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Gaya Nama Atlet
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LT_VARIANTS.map((v) => {
                const active = selectedLtVariant === v.id
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectLtVariant(v.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'border-[#2538EB] bg-blue-50/70 text-[#2538EB]'
                        : 'border-slate-200/80 bg-[#F8FAFC] text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {v.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                const track = NO_COPYRIGHT_TRACKS.find((t) => t.id === bgmTrackId) || NO_COPYRIGHT_TRACKS[0]
                onUpdateStage({
                  layers: {
                    bgm: { ...bgm, playing: !bgmPlaying, trackId: track.id, title: track.title, artist: track.artist }
                  }
                })
              }}
              title={bgmPlaying ? `Stop: ${bgm.title || 'Musik Latar'}` : 'Putar musik latar'}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold text-white cursor-pointer ${
                bgmPlaying ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {bgmPlaying ? <Square size={12} /> : <Music size={12} />}
              <span className="truncate">{bgmPlaying ? 'Stop Musik' : 'Putar Musik'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateStage({
                  layers: { bgm: { ...bgm, announceNonce: Number(bgm.announceNonce || 0) + 1 } }
                })
              }
              disabled={!bgmPlaying}
              title={bgmPlaying ? 'Munculkan judul lagu di layar' : 'Putar musik dulu'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2 py-2 text-xs font-bold text-[#2538EB] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Info size={12} />
              <span className="leading-tight">Info Lagu</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateStage({ layers: { camera: { ...camera, enabled: !cameraEnabled } } })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold cursor-pointer ${
                cameraEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-600'
              }`}
            >
              {cameraEnabled ? <Video size={12} /> : <VideoOff size={12} />}
              <span className="truncate">{cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}

export default StudioSimpleMode
