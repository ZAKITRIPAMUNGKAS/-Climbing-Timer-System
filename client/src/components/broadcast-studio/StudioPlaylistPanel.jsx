import React, { useId, useState } from 'react'
import { Clock, Eye, Folder, Layers, Play, Plus, SkipForward, Trash2 } from 'lucide-react'

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'

const SCENE_OPTIONS = [
  { value: '', label: '— Tanpa scene —' },
  { value: 'intro', label: 'Opening / Intro' },
  { value: 'live', label: 'Fokus 1 Atlet' },
  { value: 'scoreboard', label: 'Klasemen' },
  { value: 'replay', label: 'Replay' },
  { value: 'break', label: 'Jeda / Bumper' },
  { value: 'podium', label: 'Podium Juara' }
]

const INPUT =
  'w-full rounded-md border border-[#2C303A] bg-[#0C0D10] px-3 py-2 text-xs font-medium text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-zinc-400 focus:outline-none'

function normalizeDuration(raw) {
  const v = String(raw || '').trim()
  if (!v) return '--:--'
  if (/^\d+$/.test(v)) {
    const total = Number(v)
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  }
  return v
}

function CueBadge({ kind }) {
  if (kind === 'now') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-black tracking-wider text-white">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />
        NOW
      </span>
    )
  }
  if (kind === 'pvw') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#16A34A] bg-[#16A34A]/20 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-emerald-300">
        <Eye size={10} aria-hidden="true" />
        PVW
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded border border-zinc-600 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-zinc-200">
      NEXT
    </span>
  )
}

export function StudioPlaylistPanel({
  items = [],
  activeItemId = null,
  stagedItemId = null,
  nextItemId = null,
  execMode = 'direct',
  onSelectCue,
  onGoNext,
  onAddCue,
  onRemoveCue
}) {
  const formId = useId()
  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [duration, setDuration] = useState('')
  const [sceneId, setSceneId] = useState('')

  const resetForm = () => {
    setTitle('')
    setDuration('')
    setSceneId('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    onAddCue?.({ title: t, duration: normalizeDuration(duration), sceneId: sceneId || undefined })
    resetForm()
    setFormOpen(false)
  }

  const list = Array.isArray(items) ? items : []
  const activeIndex = list.findIndex((item) => item.id === activeItemId)
  const resolvedNextId =
    nextItemId !== undefined && nextItemId !== null ? nextItemId : list[activeIndex + 1]?.id ?? null
  const nextItem = list.find((item) => item.id === resolvedNextId) || null

  return (
    <section
      className="flex h-full flex-col justify-between gap-3 rounded-lg border border-[#262932] bg-[#16181D] p-4 text-zinc-100"
      aria-labelledby={`${formId}-title`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22252D] pb-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-md border border-[#2C303A] bg-[#0C0D10] text-zinc-200">
              <Layers className="size-4" />
            </span>
            <div>
              <h3 id={`${formId}-title`} className="text-sm font-bold text-white">
                Rundown / Urutan Acara
              </h3>
              <p className="text-xs text-zinc-400">
                {execMode === 'direct'
                  ? 'Klik cue untuk langsung menayangkannya ke Program'
                  : 'Klik cue untuk menyiapkan ke Preview (lalu tekan Take)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded border border-[#2C303A] bg-[#0C0D10] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-zinc-300">
              {list.length} item
            </span>
            {nextItem && (
              <button
                type="button"
                onClick={() => (onGoNext ? onGoNext(nextItem) : onSelectCue?.(nextItem))}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[#343946] bg-[#1F222A] px-3 text-xs font-semibold text-zinc-100 hover:border-[#4A5162] hover:bg-[#272B35] cursor-pointer ${FOCUS_RING}`}
              >
                <SkipForward size={13} aria-hidden="true" />
                Jalankan Berikutnya
              </button>
            )}
          </div>
        </header>

        {list.length === 0 ? (
          <p className="rounded-md border border-dashed border-[#2F333B] bg-[#0E0F12] px-3 py-6 text-center text-xs text-zinc-400">
            Belum ada cue. Tambahkan item untuk menyusun rundown.
          </p>
        ) : (
          <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5" aria-label="Daftar cue">
            {list.map((item) => {
              const active = item.id === activeItemId
              const isStaged = !active && item.id === stagedItemId
              const isNext = !active && !isStaged && item.id === resolvedNextId
              return (
                <li key={item.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectCue?.(item)}
                    aria-current={active ? 'true' : undefined}
                    aria-label={`${item.title}${active ? ' — sedang tayang (NOW)' : isStaged ? ' — di Preview (PVW)' : isNext ? ' — berikutnya (NEXT)' : ''}`}
                    className={`flex w-full items-center gap-2.5 rounded-md border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${FOCUS_RING} ${
                      item.isCustom ? 'pr-9' : ''
                    } ${
                      active
                        ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                        : isStaged
                        ? 'border-[#16A34A] bg-[#16A34A]/15 text-emerald-100'
                        : isNext
                        ? 'border-zinc-500 bg-zinc-800/70 text-zinc-100 hover:bg-zinc-800'
                        : 'border-[#2A2D34] bg-[#0E0F12] text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    {active ? (
                      <Play className="size-3.5 shrink-0 fill-current text-red-400" aria-hidden="true" />
                    ) : (
                      <Folder className="size-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                    )}
                    {active && <CueBadge kind="now" />}
                    {isStaged && <CueBadge kind="pvw" />}
                    {isNext && <CueBadge kind="next" />}
                    <span className="min-w-0 flex-1 truncate font-semibold">{item.title}</span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                      {item.duration || '--:--'}
                    </span>
                  </button>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCue?.(item.id)}
                      aria-label={`Hapus cue ${item.title}`}
                      className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-zinc-400 transition-colors hover:bg-[#DC2626]/20 hover:text-red-300 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        {formOpen && (
          <form
            id={`${formId}-form`}
            onSubmit={handleSubmit}
            className="space-y-2.5 rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3"
            aria-label="Tambah item rundown"
          >
            <div>
              <label htmlFor={`${formId}-t`} className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Judul
              </label>
              <input
                id={`${formId}-t`}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="mis. Interview Juara"
                className={INPUT}
                required
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${formId}-d`} className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-zinc-300">
                  <Clock className="size-3" aria-hidden="true" />
                  Durasi
                </label>
                <input
                  id={`${formId}-d`}
                  type="text"
                  inputMode="numeric"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="00:30"
                  className={`${INPUT} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor={`${formId}-s`} className="mb-1 block text-[11px] font-semibold text-zinc-300">
                  Scene
                </label>
                <select
                  id={`${formId}-s`}
                  value={sceneId}
                  onChange={(e) => setSceneId(e.target.value)}
                  className={INPUT}
                >
                  {SCENE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetForm()
                  setFormOpen(false)
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white cursor-pointer ${FOCUS_RING}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className={`rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS_RING}`}
              >
                Simpan
              </button>
            </div>
          </form>
        )}

        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          aria-expanded={formOpen}
          aria-controls={formOpen ? `${formId}-form` : undefined}
          className={`flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[#2F333B] bg-[#0E0F12] px-3 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Tambah Item Rundown
        </button>
      </div>
    </section>
  )
}

export default StudioPlaylistPanel
