import React, { useState } from 'react'
import {
  Clapperboard,
  Eraser,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Music,
  Plus,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Square,
  Unlock,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { NO_COPYRIGHT_TRACKS } from '../../lib/broadcastAudio'

const defaultScenes = [
  { id: 'opening', label: 'Opening' },
  { id: 'frame-standings', label: 'Frame + Standings' },
  { id: 'single-athlete', label: 'Single Athlete' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'split-screen', label: 'Split Screen' },
  { id: 'break', label: 'Break / Intermission' },
  { id: 'closing', label: 'Closing' },
]
const defaultAudioChannels = [
  { id: 'mic', label: 'Mic Commentary', db: 0, level: 0, muted: false },
  { id: 'master', label: 'Master (PGM)', db: 0, level: 0, muted: false },
  { id: 'bgm', label: 'BGM', db: 0, level: 0, muted: false },
]
const transitionStyles = [
  ['fade', 'Fade'], ['diagonal-wipe', 'Diagonal Wipe'],
  ['vertical-shutter', 'Vertical Shutter'], ['center-split', 'Center Split'],
]
const transitionPresets = [
  ['cut', 'Cut', Scissors], ['fade', 'Fade', Layers],
  ['stinger', 'Stinger', Sparkles], ['slide', 'Slide', Film],
]
const durations = [250, 300, 450, 700]

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]'
const panel = 'min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)]'
const iconButton = `inline-grid size-7 shrink-0 place-items-center rounded-lg border border-transparent transition-colors ${focusRing}`
const iconNeutral = `${iconButton} text-slate-400 hover:border-slate-200 hover:bg-[#F4F6FA] hover:text-slate-700`
const selectControl = `min-h-9 w-full min-w-0 rounded-xl border border-slate-200/80 bg-[#F4F6FA] px-2.5 text-xs font-semibold text-slate-900 transition-colors focus:border-[#2538EB] focus:bg-white focus:outline-none ${focusRing}`
const subLabel = 'text-[11px] font-bold uppercase tracking-wider text-slate-400'

function PanelHeader({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#2538EB]/10 text-[#2538EB]">
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="truncate text-[11px] text-slate-500" title={subtitle}>{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

function Tally({ kind }) {
  const isProgram = kind === 'PGM'
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white ${isProgram ? 'bg-red-600' : 'bg-[#2538EB]'}`}
      title={isProgram ? 'Sedang tayang (Program)' : 'Disiapkan (Preview)'}
    >
      {kind}
    </span>
  )
}

function AudioRow({ channel, onChange }) {
  const { id, label, db, level, muted } = channel
  const gain = Number.isFinite(level) ? Math.min(100, Math.max(0, level)) : 0
  const meterLevel = muted ? 0 : gain
  const VolumeIcon = muted ? VolumeX : Volume2

  return (
    <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-2.5 pb-2.5 pt-1.5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Mute ${label}`}
          aria-pressed={muted}
          title={muted ? 'Aktifkan audio' : 'Bisukan audio'}
          onClick={() => onChange?.(id, { muted: !muted })}
          className={muted ? `${iconButton} border-red-200 bg-red-50 text-red-600` : iconNeutral}
        >
          <VolumeIcon size={14} aria-hidden="true" />
        </button>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-800" title={label}>{label}</span>
        <span className="whitespace-nowrap font-mono text-[10px] font-semibold tabular-nums text-slate-500">
          {muted ? 'MUTE' : `${Number.isFinite(db) ? db.toFixed(1) : '—'} dB`}
        </span>
      </div>
      <div role="meter" aria-label={`Meter ${label}`} aria-valuenow={meterLevel} aria-valuemin={0} aria-valuemax={100} className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 via-amber-400 to-red-500 transition-[clip-path] duration-150 motion-reduce:transition-none" style={{ clipPath: `inset(0 ${100 - meterLevel}% 0 0)` }} />
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          type="range" min="0" max="100" value={gain} aria-label={`Fader ${label}`}
          onChange={(event) => onChange?.(id, { level: event.target.valueAsNumber })}
          className={`block h-3 w-full cursor-pointer accent-[#2538EB] ${focusRing}`}
        />
        <span className="w-8 text-right font-mono text-[10px] tabular-nums text-slate-500">{gain}%</span>
      </div>
    </div>
  )
}

function MediaControls({ stageState, onUpdateStage }) {
  const bgm = stageState?.layers?.bgm || {}
  const bgmPlaying = Boolean(bgm.playing)
  const bgmTrackId = bgm.trackId || NO_COPYRIGHT_TRACKS[0]?.id
  const camera = stageState?.layers?.camera || {}
  const cameraEnabled = Boolean(camera.enabled)
  const tracks = NO_COPYRIGHT_TRACKS || []
  const currentTrack = tracks.find((t) => t.id === bgmTrackId) || tracks[0]

  const setTrack = (trackId) => {
    const track = tracks.find((t) => t.id === trackId)
    if (!track) return
    onUpdateStage({ layers: { bgm: { ...bgm, trackId: track.id, title: track.title, artist: track.artist } } })
  }

  const toggleBgm = () => {
    if (!currentTrack) return
    onUpdateStage({
      layers: {
        bgm: { ...bgm, playing: !bgmPlaying, trackId: currentTrack.id, title: currentTrack.title, artist: currentTrack.artist },
      },
    })
  }

  return (
    <div className="space-y-2">
      <p className={subLabel}>Media</p>
      {tracks.length > 0 && (
        <label className="block">
          <span className="sr-only">Pilih musik latar</span>
          <select value={currentTrack?.id || ''} onChange={(event) => setTrack(event.target.value)} className={selectControl}>
            {tracks.map((t) => <option key={t.id} value={t.id}>{t.title}{t.artist ? ` — ${t.artist}` : ''}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={toggleBgm}
          disabled={!currentTrack}
          aria-pressed={bgmPlaying}
          title={bgmPlaying ? `Stop: ${bgm.title || 'Musik Latar'}` : 'Putar musik latar'}
          className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold text-white transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 ${focusRing} ${bgmPlaying ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
        >
          {bgmPlaying ? <Square size={12} fill="currentColor" aria-hidden="true" /> : <Music size={13} aria-hidden="true" />}
          {bgmPlaying ? 'Stop BGM' : 'Putar BGM'}
        </button>
        <button
          type="button"
          onClick={() => onUpdateStage({ layers: { camera: { ...camera, enabled: !cameraEnabled } } })}
          aria-pressed={cameraEnabled}
          title={cameraEnabled ? 'Matikan kamera' : 'Nyalakan kamera'}
          className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors ${focusRing} ${cameraEnabled ? 'border-[#2538EB] bg-[#2538EB] text-white hover:bg-[#1D2FC7]' : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F4F6FA]'}`}
        >
          {cameraEnabled ? <Video size={13} aria-hidden="true" /> : <VideoOff size={13} aria-hidden="true" />}
          {cameraEnabled ? 'Kamera ON' : 'Kamera OFF'}
        </button>
      </div>
    </div>
  )
}

export function StudioSwitcherDeck({
  scenes, programSceneId, previewSceneId, onSelectScene, onOpenSplitMapper,
  sources = [], onToggleSource, onToggleSourceLock, onClearOverlays,
  audioChannels = defaultAudioChannels, onChangeAudioChannel, transitionStyle = 'fade',
  transitionDurationMs = 300, onChangeTransitionStyle, onChangeTransitionDuration, onTriggerTransition,
  stageState, onUpdateStage,
}) {
  const [lastPreset, setLastPreset] = useState(null)
  const sceneList = scenes?.length ? scenes : defaultScenes
  const activeScene = sceneList.find(({ id }) => id === previewSceneId) || sceneList.find(({ id }) => id === programSceneId)
  const knownStyle = transitionStyles.some(([id]) => id === transitionStyle)
  const activePreset = lastPreset || (transitionStyle === 'fade' ? 'fade' : null)
  const channels = Array.isArray(audioChannels) ? audioChannels : []
  const hasMedia = Boolean(stageState && typeof onUpdateStage === 'function')

  return (
    <section aria-label="Pengalih adegan siaran" className="grid grid-cols-1 items-start gap-3.5 text-slate-900 md:grid-cols-2 xl:grid-cols-3">
      {/* Scenes */}
      <section aria-label="Scenes" className={panel}>
        <PanelHeader
          icon={Clapperboard}
          title="Scenes"
          subtitle="Klik untuk menyiapkan di Preview"
          action={onOpenSplitMapper && (
            <button type="button" title="Buka Split Mapper" onClick={onOpenSplitMapper} className={`inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-[#F4F6FA] px-2 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-[#2538EB] ${focusRing}`}>
              <Plus size={13} aria-hidden="true" /> Split
            </button>
          )}
        />
        <ul className="space-y-1.5">
          {sceneList.map(({ id, label, category }) => {
            const isProgram = id === programSceneId
            const isPreview = id === previewSceneId
            const tone = isProgram
              ? 'border-red-200 bg-red-50/70 text-slate-900 hover:bg-red-50'
              : isPreview
                ? 'border-[#2538EB]/40 bg-[#2538EB]/[0.06] text-slate-900 hover:bg-[#2538EB]/10'
                : 'border-slate-200/80 bg-[#F8FAFC] text-slate-700 hover:border-slate-300 hover:bg-white'
            return (
              <li key={id}>
                <button
                  type="button" aria-pressed={isPreview} onClick={() => onSelectScene?.(id)} title={category ? `${label} · ${category}` : label}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition-colors ${focusRing} ${tone}`}
                >
                  <Clapperboard size={13} className={`shrink-0 ${isProgram ? 'text-red-500' : isPreview ? 'text-[#2538EB]' : 'text-slate-400'}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {isPreview && <Tally kind="PVW" />}
                  {isProgram && <Tally kind="PGM" />}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Sources */}
      <section aria-label="Sources" className={panel}>
        <PanelHeader
          icon={Layers}
          title="Elemen Layar"
          subtitle={activeScene ? `Scene: ${activeScene.label}` : 'Tampilkan / sembunyikan elemen'}
          action={onClearOverlays && (
            <button type="button" title="Bersihkan semua overlay" onClick={onClearOverlays} className={`inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 ${focusRing}`}>
              <Eraser size={12} aria-hidden="true" /> Bersihkan
            </button>
          )}
        />
        {sources.length ? (
          <ul className="space-y-1.5">
            {sources.map(({ key, label, visible, locked }) => {
              const VisibilityIcon = visible ? Eye : EyeOff
              const LockIcon = locked ? Lock : Unlock
              return (
                <li key={key} className={`flex min-h-10 items-center gap-1.5 rounded-xl border px-1.5 transition-colors ${visible ? 'border-slate-200/80 bg-white' : 'border-slate-200/60 bg-[#F8FAFC]'}`}>
                  <button
                    type="button" aria-label={`Visibilitas ${label}`} aria-pressed={Boolean(visible)}
                    title={locked ? 'Elemen terkunci' : visible ? 'Sembunyikan elemen' : 'Tampilkan elemen'}
                    onClick={() => onToggleSource?.(key)}
                    className={visible ? `${iconButton} bg-[#2538EB]/10 text-[#2538EB] hover:bg-[#2538EB]/15` : iconNeutral}
                  >
                    <VisibilityIcon size={14} aria-hidden="true" />
                  </button>
                  <span className={`min-w-0 flex-1 truncate text-xs font-semibold ${visible ? 'text-slate-900' : 'text-slate-400'}`} title={label}>{label}</span>
                  <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {visible ? 'Tampil' : 'Sembunyi'}
                  </span>
                  {onToggleSourceLock && (
                    <button
                      type="button" aria-label={`Kunci ${label}`} aria-pressed={Boolean(locked)}
                      title={locked ? 'Buka kunci elemen' : 'Kunci elemen'}
                      onClick={() => onToggleSourceLock(key)}
                      className={locked ? `${iconButton} bg-amber-50 text-amber-600 hover:bg-amber-100` : iconNeutral}
                    >
                      <LockIcon size={13} aria-hidden="true" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-6 text-center text-xs text-slate-500">Belum ada elemen untuk scene ini.</p>
        )}
      </section>

      {/* Transition & Audio */}
      <section aria-label="Transisi dan Audio" className={`${panel} md:col-span-2 xl:col-span-1`}>
        <PanelHeader icon={SlidersHorizontal} title="Transisi & Audio" subtitle="Gaya perpindahan scene dan level suara" />

        <div className="space-y-2">
          <p className={subLabel}>Transisi Scene</p>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)] gap-2">
            <label className="space-y-1 text-[11px] font-semibold text-slate-600">
              Gaya
              <select
                value={transitionStyle}
                onChange={(event) => {
                  setLastPreset(null)
                  onChangeTransitionStyle?.(event.target.value)
                }}
                className={selectControl}
              >
                {!knownStyle && <option value={transitionStyle}>{transitionStyle}</option>}
                {transitionStyles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-slate-600">
              Kecepatan
              <select value={transitionDurationMs} onChange={(event) => onChangeTransitionDuration?.(Number(event.target.value))} className={`${selectControl} font-mono tabular-nums`}>
                {!durations.includes(transitionDurationMs) && <option value={transitionDurationMs}>{transitionDurationMs} ms</option>}
                {durations.map((ms) => <option key={ms} value={ms}>{ms} ms</option>)}
              </select>
            </label>
          </div>
          <div role="group" aria-label="Preset transisi" className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200/80 bg-[#F4F6FA] p-1">
            {transitionPresets.map(([id, label, Icon]) => (
              <button
                key={id} type="button" aria-pressed={activePreset === id}
                onClick={() => {
                  setLastPreset(id)
                  onTriggerTransition?.(id)
                }}
                className={`flex min-h-9 items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-bold transition-colors ${focusRing} ${activePreset === id ? 'bg-white text-[#2538EB] shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:bg-white/70 hover:text-slate-900'}`}
              >
                <Icon size={12} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="my-3.5 h-px bg-slate-200/80" />

        {hasMedia && (
          <>
            <MediaControls stageState={stageState} onUpdateStage={onUpdateStage} />
            <div className="my-3.5 h-px bg-slate-200/80" />
          </>
        )}

        <div className="space-y-1.5">
          <p className={subLabel}>Audio Mixer</p>
          {channels.map((channel) => <AudioRow key={channel.id} channel={channel} onChange={onChangeAudioChannel} />)}
          {channels.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-4 text-center text-xs text-slate-500">Belum ada kanal audio.</p>}
        </div>
      </section>
    </section>
  )
}

export default StudioSwitcherDeck
