import React, { useId, useState } from 'react';
import { Clock, Folder, Layers, Play, Plus, Trash2 } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]';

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
  'w-full rounded-md border border-white/10 bg-[#0B111E] px-2 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#167BFF] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#167BFF]';

function normalizeDuration(raw) {
  const v = String(raw || '').trim();
  if (!v) return '--:--';
  if (/^\d+$/.test(v)) {
    const total = Number(v);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  return v;
}

export function StudioPlaylistPanel({ items = [], activeItemId, onSelectCue, onAddCue, onRemoveCue }) {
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

  return (
    <section
      className="rounded-xl bg-[#0F172A] border border-white/[0.08] p-3.5 flex flex-col justify-between gap-3 h-full"
      aria-labelledby={`${formId}-title`}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <header className="flex items-center justify-between">
          <h3 id={`${formId}-title`} className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Playlist / Rundown
          </h3>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] tabular-nums text-slate-400">
            {list.length} item
          </span>
        </header>

        {list.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 px-3 py-6 text-center text-xs text-slate-500">
            Belum ada cue. Tambahkan item untuk menyusun rundown.
          </p>
        ) : (
          <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5" aria-label="Daftar cue">
            {list.map((item) => {
              const active = item.id === activeItemId;
              return (
                <li key={item.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectCue?.(item)}
                    aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${FOCUS_RING} ${
                      item.isCustom ? 'pr-9' : ''
                    } ${
                      active
                        ? 'bg-gradient-to-r from-[#1D4ED8]/80 to-[#1E3A8A]/75 border border-blue-400/50 text-white shadow-sm'
                        : 'bg-[#141D30] hover:bg-[#1B2740] border border-white/[0.06] text-slate-200'
                    }`}
                  >
                    {active ? (
                      <Play className="h-3.5 w-3.5 shrink-0 fill-current text-white" aria-hidden="true" />
                    ) : (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                    <span
                      className={`shrink-0 font-mono tabular-nums ${active ? 'text-blue-100' : 'text-slate-500'}`}
                    >
                      {item.duration || '--:--'}
                    </span>
                  </button>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCue?.(item.id)}
                      aria-label={`Hapus cue ${item.title}`}
                      className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 transition-colors hover:bg-[#E11D23]/15 hover:text-red-300 ${FOCUS_RING}`}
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
            className="space-y-2 rounded-lg border border-white/[0.08] bg-[#101828] p-2.5"
            aria-label="Tambah item playlist"
          >
            <div>
              <label htmlFor={`${formId}-t`} className="mb-1 block text-[11px] text-slate-400">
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
                <label htmlFor={`${formId}-d`} className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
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
                <label htmlFor={`${formId}-s`} className="mb-1 block text-[11px] text-slate-400">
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
                className={`rounded-md px-2.5 py-1 text-xs text-slate-400 hover:text-white ${FOCUS_RING}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className={`rounded-md bg-[#167BFF] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0F6AE6] disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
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
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 bg-[#161F33] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1E2A45] hover:text-white ${FOCUS_RING}`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Tambah Item
        </button>
      </div>
    </section>
  );
}

export default StudioPlaylistPanel;
