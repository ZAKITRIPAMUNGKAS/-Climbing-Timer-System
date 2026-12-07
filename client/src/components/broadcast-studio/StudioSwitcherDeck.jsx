import { normalizeStingerSpeed, resolveStingerTiming } from '../../lib/broadcastMotion'

const styles = [
  ['fade', 'Fade'], ['diagonal-wipe', 'Diagonal Wipe'], ['vertical-shutter', 'Vertical Shutter'],
  ['center-split', 'Center Split'], ['replay-wipe', 'Replay Wipe'], ['shutter-split', 'Shutter Split'],
  ['peak-reveal', 'Mountain Peak Reveal'], ['kinetic-slam', 'Kinetic Brand Slam']
]
const control = 'min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'

export default function StudioSwitcherDeck({
  scenes, programSceneId, previewSceneId, onSelectScene, onOpenSplitMapper,
  sources, onToggleSource, transitionMode, transitionStyle, transitionSpeed,
  onChangeTransition, onChangeTransitionSpeed
}) {
  const mode = transitionMode === 'cut' ? 'cut' : transitionStyle
  return (
    <section aria-label="Adegan dan elemen Preview" className="grid min-w-0 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white lg:grid-cols-2 lg:divide-x lg:divide-y-0">
      <div className="min-w-0 space-y-2 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-950">Adegan</h2>
          <button type="button" onClick={onOpenSplitMapper} className={control}>Atur layout kamera</button>
        </div>
        <div aria-label="Pilih adegan untuk Preview" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-4">
          {scenes.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={id === previewSceneId} onClick={() => onSelectScene(id)} className={`${control} flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0 py-1 text-left text-xs ${id === previewSceneId ? 'border-emerald-700 bg-emerald-50' : 'hover:bg-slate-50'}`}>
              <span className="min-w-0 flex-1 font-medium">{label}</span>
              {id === previewSceneId && <small className="font-semibold text-emerald-800">PVW</small>}
              {id === programSceneId && <small className="font-semibold text-red-800">PGM</small>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-2">
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-slate-700">
            Transisi untuk Take
            <select className={control} value={mode} onChange={(event) => onChangeTransition(event.target.value)}>
              <option value="cut">Cut · tanpa transisi</option>
              {styles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              {!styles.some(([id]) => id === mode) && mode !== 'cut' && <option value={mode}>{mode}</option>}
            </select>
          </label>
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-slate-700">
            Durasi
            <select className={control} disabled={mode === 'cut'} value={normalizeStingerSpeed(transitionSpeed)} onChange={(event) => onChangeTransitionSpeed(event.target.value)}>
              {[['fast', 'Cepat'], ['normal', 'Normal'], ['cinematic', 'Lambat']].map(([id, label]) => (
                <option key={id} value={id}>{label}{mode !== 'cut' && ` · ${resolveStingerTiming(transitionStyle, id).totalMs} ms`}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="min-w-0 space-y-2 p-2.5">
        <div><h2 className="text-sm font-semibold text-slate-950">Elemen layar</h2><p className="text-xs text-slate-600">Perubahan di Preview tidak mengubah Program sampai Take.</p></div>
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {sources.map(({ key, label, visible, programVisible }) => (
            <li key={key}>
              <button type="button" aria-pressed={visible} onClick={() => onToggleSource(key)} className={`${control} flex w-full flex-wrap items-center gap-x-2 gap-y-1 py-2 text-left hover:bg-slate-50 ${visible ? 'border-emerald-300 bg-emerald-50/50' : ''}`}>
                <span className="min-w-0 flex-1 text-xs font-medium">{label}</span>
                {visible && <small className="font-semibold text-emerald-800">PVW</small>}
                {programVisible && <small className="font-semibold text-red-800">PGM</small>}
                {!visible && !programVisible && <small className="text-slate-600">Nonaktif</small>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
