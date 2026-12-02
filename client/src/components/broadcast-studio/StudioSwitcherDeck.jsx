import React, { useState } from 'react'
import { ArrowLeft, Clapperboard, Eye, EyeOff, Film, Layers, Lock, MoreVertical, Plus, Scissors, Settings, SlidersHorizontal, Sparkles, Unlock, Volume2, VolumeX } from 'lucide-react'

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
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]'
const iconControl = `inline-grid size-7 shrink-0 cursor-pointer list-none place-items-center rounded-md border border-transparent hover:border-white/10 hover:bg-white/5 hover:text-white [&::-webkit-details-marker]:hidden ${focusRing}`
const neutralIcon = `${iconControl} text-slate-400`
const panel = 'min-w-0 rounded-xl border border-white/[0.08] bg-[#0F172A] p-2.5'
const row = 'rounded-md border border-white/[0.08] bg-[#101828]'
const selectControl = `min-h-8 w-full min-w-0 rounded-md border border-white/15 bg-[#070B14] px-2 text-xs font-semibold text-slate-100 ${focusRing}`

function Tally({ kind }) {
  const isProgram = kind === 'PGM'
  return (
    <span className={`inline-flex items-center gap-1 text-[9px] font-bold tracking-wide ${isProgram ? 'text-red-300' : 'text-emerald-300'}`} title={isProgram ? 'Program' : 'Preview'}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${isProgram ? 'bg-[#E11D23]' : 'bg-[#10B981]'}`} />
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
    <div className={`${row} px-2 pb-2 pt-1`}>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label={`Mute ${label}`} aria-pressed={muted} title={muted ? 'Aktifkan audio' : 'Bisukan audio'} onClick={() => onChange(id, { muted: !muted })} className={muted ? `${iconControl} text-red-300` : neutralIcon}>
          <VolumeIcon size={14} aria-hidden="true" />
        </button>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold" title={label}>{label}</span>
        <span className="whitespace-nowrap font-mono text-[10px] tabular-nums text-slate-300">{Number.isFinite(db) ? db.toFixed(1) : '—'} dB</span>
        <details className="relative">
          <summary aria-label={`Pengaturan ${label}`} title={`Pengaturan ${label}`} className={neutralIcon}>
            <Settings size={13} aria-hidden="true" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-lg border border-white/15 bg-[#0B111E] p-2 shadow-xl shadow-black/50">
            <label className="flex items-center justify-between gap-2 text-xs text-slate-200">
              Level (%)
              <input
                type="number" min="0" max="100" step="1" value={gain}
                aria-label={`Level ${label} dalam persen`}
                onChange={(event) => {
                  if (Number.isFinite(event.target.valueAsNumber)) {
                    onChange(id, { level: Math.min(100, Math.max(0, event.target.valueAsNumber)) })
                  }
                }}
                className={`w-14 rounded border border-white/15 bg-[#070B14] px-1.5 py-1 text-right tabular-nums ${focusRing}`}
              />
            </label>
          </div>
        </details>
      </div>
      <div role="meter" aria-label={`Meter ${label}`} aria-valuenow={meterLevel} aria-valuemin={0} aria-valuemax={100} className="relative mt-0.5 h-2 overflow-hidden rounded-sm bg-[#070B14]">
        <div className="absolute inset-0 bg-gradient-to-r from-[#10B981] via-amber-400 to-[#E11D23] transition-[clip-path] duration-150 motion-reduce:transition-none" style={{ clipPath: `inset(0 ${100 - meterLevel}% 0 0)` }} />
        <div aria-hidden="true" className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0%,transparent_calc(5%_-_1px),#070B14_calc(5%_-_1px),#070B14_5%)]" />
      </div>
      <input
        type="range" min="0" max="100" value={gain} aria-label={`Fader ${label}`}
        onChange={(event) => onChange(id, { level: event.target.valueAsNumber })}
        className={`mt-1.5 block h-3 w-full cursor-pointer accent-[#167BFF] ${focusRing}`}
      />
    </div>
  )
}

export function StudioSwitcherDeck({
  scenes, programSceneId, previewSceneId, onSelectScene, onOpenSplitMapper,
  sources = [], onToggleSource, onToggleSourceLock, onClearOverlays,
  audioChannels = defaultAudioChannels, onChangeAudioChannel, transitionStyle = 'fade',
  transitionDurationMs = 300, onChangeTransitionStyle, onChangeTransitionDuration, onTriggerTransition,
}) {
  const [lastPreset, setLastPreset] = useState(null)
  const sceneList = scenes?.length ? scenes : defaultScenes
  const activeScene = sceneList.find(({ id }) => id === previewSceneId) || sceneList.find(({ id }) => id === programSceneId)
  const knownStyle = transitionStyles.some(([id]) => id === transitionStyle)
  const activePreset = lastPreset || (transitionStyle === 'fade' ? 'fade' : null)

  return (
    <section aria-label="Pengalih adegan siaran" className="grid grid-cols-1 gap-3 text-slate-100 [color-scheme:dark] md:grid-cols-2 xl:grid-cols-4">
      <section aria-label="Scenes" className={panel}>
        <div className="mb-2 flex min-h-7 items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-bold"><Clapperboard size={14} className="text-slate-400" aria-hidden="true" /> Scenes</h2>
          <button type="button" aria-label="Buka Split Mapper" title="Buka Split Mapper" onClick={onOpenSplitMapper} className={neutralIcon}>
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-1">
          {sceneList.map(({ id, label, category }) => {
            const isProgram = id === programSceneId
            const isPreview = id === previewSceneId
            const hasTally = isProgram || isPreview
            return (
              <li key={id}>
                <button
                  type="button" aria-pressed={isPreview} onClick={() => onSelectScene(id)} title={category ? `${label} · ${category}` : label}
                  className={`flex min-h-8 w-full items-center gap-1.5 rounded-md border px-2 text-left text-xs font-semibold ${focusRing} ${hasTally ? 'border-[#167BFF]/45 bg-[#162747] text-white hover:bg-[#1B355F]' : 'border-white/[0.08] bg-[#101828] text-slate-300 hover:border-white/20 hover:text-white'}`}
                >
                  <Clapperboard size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {isPreview && <Tally kind="PVW" />}
                  {isProgram && <Tally kind="PGM" />}
                  {hasTally ? <ArrowLeft size={12} className="shrink-0 rotate-180 text-blue-300" aria-hidden="true" /> : <MoreVertical size={12} className="shrink-0 text-slate-400" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-label="Sources" className={panel}>
        <div className="mb-2 flex min-h-7 items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="flex items-center gap-1.5 text-xs font-bold"><Layers size={14} className="text-slate-400" aria-hidden="true" /> Sources</h2>
            {activeScene && <span className="min-w-0 truncate text-[10px] text-slate-400" title={activeScene.label}>{activeScene.label}</span>}
          </div>
          <button type="button" aria-label="Bersihkan overlay" title="Bersihkan overlay" onClick={onClearOverlays} className={neutralIcon}>
            <Scissors size={14} aria-hidden="true" />
          </button>
        </div>
        {sources.length ? (
          <ul className="space-y-1">
            {sources.map(({ key, label, visible, locked }) => {
              const VisibilityIcon = visible ? Eye : EyeOff
              const LockIcon = locked ? Lock : Unlock
              return (
                <li key={key} className={`${row} flex min-h-8 items-center gap-0.5 px-0.5`}>
                  <button type="button" aria-label={`Visibilitas ${label}`} aria-pressed={visible} title={visible ? 'Sembunyikan sumber' : 'Tampilkan sumber'} onClick={() => onToggleSource(key)} className={visible ? `${iconControl} text-sky-300` : neutralIcon}>
                    <VisibilityIcon size={14} aria-hidden="true" />
                  </button>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-200" title={label}>{label}</span>
                  <button type="button" aria-label={`Kunci ${label}`} aria-pressed={Boolean(locked)} title={locked ? 'Buka kunci sumber' : 'Kunci sumber'} onClick={() => onToggleSourceLock(key)} className={locked ? `${iconControl} text-amber-300` : neutralIcon}>
                    <LockIcon size={13} aria-hidden="true" />
                  </button>
                  <details className="relative">
                    <summary aria-label={`Detail sumber ${label}`} title={`Detail sumber ${label}`} className={neutralIcon}>
                      <MoreVertical size={14} aria-hidden="true" />
                    </summary>
                    <div className="absolute right-0 top-full z-20 mt-1 w-max max-w-48 break-words rounded-lg border border-white/15 bg-[#0B111E] p-2 text-xs shadow-xl shadow-black/50">
                      <p className="font-semibold">{label}</p>
                      <p className="mt-1 text-slate-400">{visible ? 'Tampil' : 'Tersembunyi'} · {locked ? 'Terkunci' : 'Terbuka'}</p>
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        ) : <p className="px-1 py-2 text-xs text-slate-400">Belum ada sumber.</p>}
      </section>

      <section aria-label="Audio Mixer" className={panel}>
        <h2 className="mb-2 flex min-h-7 items-center gap-1.5 text-xs font-bold"><SlidersHorizontal size={14} className="text-slate-400" aria-hidden="true" /> Audio Mixer</h2>
        <div className="space-y-1.5">
          {audioChannels.map((channel) => <AudioRow key={channel.id} channel={channel} onChange={onChangeAudioChannel} />)}
          {audioChannels.length === 0 && <p className="px-1 py-2 text-xs text-slate-400">Belum ada kanal audio.</p>}
        </div>
      </section>

      <section aria-label="Scene Transition" className={panel}>
        <h2 className="mb-2 flex min-h-7 items-center gap-1.5 text-xs font-bold"><Sparkles size={14} className="text-slate-400" aria-hidden="true" /> Scene Transition</h2>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] gap-2">
          <label className="space-y-1 text-[11px] font-semibold text-slate-400">
            Style
            <select
              value={transitionStyle}
              onChange={(event) => {
                setLastPreset(null)
                onChangeTransitionStyle(event.target.value)
              }}
              className={selectControl}
            >
              {!knownStyle && <option value={transitionStyle}>{transitionStyle}</option>}
              {transitionStyles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-semibold text-slate-400">
            Durasi
            <select value={transitionDurationMs} onChange={(event) => onChangeTransitionDuration(Number(event.target.value))} className={`${selectControl} font-mono tabular-nums`}>
              {!durations.includes(transitionDurationMs) && <option value={transitionDurationMs}>{transitionDurationMs} ms</option>}
              {durations.map((ms) => <option key={ms} value={ms}>{ms} ms</option>)}
            </select>
          </label>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {transitionPresets.map(([id, label, Icon]) => (
            <button
              key={id} type="button" aria-pressed={activePreset === id}
              onClick={() => {
                setLastPreset(id)
                onTriggerTransition(id)
              }}
              className={`flex min-h-12 items-center justify-center gap-1.5 rounded-lg border px-1 text-xs font-bold ${focusRing} ${activePreset === id ? 'border-[#167BFF]/60 bg-[#162747] text-white shadow-[0_0_12px_rgba(22,123,255,0.16)]' : 'border-white/[0.08] bg-[#101828] text-slate-300 hover:border-white/20 hover:text-white'}`}
            >
              <Icon size={14} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </section>
    </section>
  )
}

export default StudioSwitcherDeck
