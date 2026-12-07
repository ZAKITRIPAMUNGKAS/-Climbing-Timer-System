import React, { useId, useState } from 'react';
import { Clock, Folder, Layers, Play, Plus, Trash2 } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]';

const SCENE_OPTIONS = [
  { value: '', label: '— Tanpa scene —' },
  { value: 'intro', label: 'Intro / Opening' },
  { value: 'live', label: 'Live Climbing' },
  { value: 'scoreboard', label: 'Scoreboard' },
  { value: 'replay', label: 'Replay' },
  { value: 'break', label: 'Break / Bumper' },
  { value: 'podium', label: 'Podium' },
];

const INPUT =
  'w-full rounded-xl border border-slate-200/80 bg-[#F4F6FA] px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:border-[#2538EB] focus:outline-none';

function normalizeDuration(raw) {
  const v = String(raw || '').trim();
  if (!v) return '--:--';
  if (/^\d+$/.test(v)) {
    const total = Number(v);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  return v;
}

function CueBadge({ kind }) {
  return kind === 'now' ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-black tracking-wider text-red-600">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" />
      NOW
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-emerald-700">
      NEXT
    </span>
  );
}

export function StudioPlaylistPanel({ items = [], activeItemId, nextItemId, onSelectCue, onAddCue, onRemoveCue }) {
  const formId = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [sceneId, setSceneId] = useState('');

  const resetForm = () => {
    setTitle('');
    setDuration('');
    setSceneId('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    onAddCue?.({ title: t, duration: normalizeDuration(duration), sceneId: sceneId || undefined });
    resetForm();
    setFormOpen(false);
  };

  const list = Array.isArray(items) ? items : [];
  // NEXT: pakai nextItemId bila dikirim parent, jika tidak = cue setelah NOW (atau cue pertama).
  const activeIndex = list.findIndex((item) => item.id === activeItemId);
  const resolvedNextId =
    nextItemId !== undefined && nextItemId !== null ? nextItemId : list[activeIndex + 1]?.id ?? null;

  return (
    <section
      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-3 h-full"
      aria-labelledby={`${formId}-title`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-xl bg-[#2538EB]/10 text-[#2538EB]">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h3 id={`${formId}-title`} className="text-sm font-bold text-slate-900">
                Playlist / Rundown
              </h3>
              <p className="text-[11px] text-slate-500">Klik cue untuk langsung menjalankannya</p>
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-[#F4F6FA] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-600">
            {list.length} item
          </span>
        </header>

        {list.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-6 text-center text-xs text-slate-500">
            Belum ada cue. Tambahkan item untuk menyusun rundown.
          </p>
        ) : (
          <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5" aria-label="Daftar cue">
            {list.map((item) => {
              const active = item.id === activeItemId;
              const isNext = !active && item.id === resolvedNextId;
              return (
                <li key={item.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectCue?.(item)}
                    aria-current={active ? 'true' : undefined}
                    aria-label={`${item.title}${active ? ' — sedang berjalan (NOW)' : isNext ? ' — berikutnya (NEXT)' : ''}`}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${FOCUS_RING} ${
                      item.isCustom ? 'pr-9' : ''
                    } ${
                      active
                        ? 'bg-[#2538EB] border border-[#2538EB] text-white shadow-[0_6px_16px_rgba(37,56,235,0.25)]'
                        : isNext
                        ? 'bg-emerald-50/60 hover:bg-white border border-emerald-300 text-slate-900'
                        : 'bg-[#F8FAFC] hover:bg-white hover:border-slate-300 border border-slate-200/80 text-slate-800'
                    }`}
                  >
                    {active ? (
                      <Play className="h-3.5 w-3.5 shrink-0 fill-current text-white" aria-hidden="true" />
                    ) : (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                    {active && <CueBadge kind="now" />}
                    {isNext && <CueBadge kind="next" />}
                    <span className="min-w-0 flex-1 truncate font-semibold">{item.title}</span>
                    <span
                      className={`shrink-0 font-mono tabular-nums ${active ? 'text-blue-100' : 'text-slate-500'} text-[11px]`}
                    >
                      {item.duration || '--:--'}
                    </span>
                  </button>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCue?.(item.id)}
                      aria-label={`Hapus cue ${item.title}`}
                      className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 ${FOCUS_RING}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        {formOpen && (
          <form
            id={`${formId}-form`}
            onSubmit={handleSubmit}
            className="space-y-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3"
            aria-label="Tambah item playlist"
          >
            <div>
              <label htmlFor={`${formId}-t`} className="mb-1 block text-[11px] font-semibold text-slate-600">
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
                <label htmlFor={`${formId}-d`} className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <Clock className="h-3 w-3" aria-hidden="true" />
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
                <label htmlFor={`${formId}-s`} className="mb-1 block text-[11px] font-semibold text-slate-600">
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
                  resetForm();
                  setFormOpen(false);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 ${FOCUS_RING}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className={`rounded-lg bg-[#2538EB] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1D2FC7] disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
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
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-[#F4F6FA] px-3 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-[#2538EB]/50 hover:bg-[#2538EB]/5 hover:text-[#2538EB] ${FOCUS_RING}`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Tambah Item
        </button>
      </div>
    </section>
  );
}

export default StudioPlaylistPanel;
