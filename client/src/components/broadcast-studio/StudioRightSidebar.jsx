import React from 'react';
import { CircleStop, LoaderCircle, Radio, Video, Volume2 } from 'lucide-react';

const FOCUS_RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]';

export function StudioRightSidebar({
  obsConnected = false,
  obsConnecting = false,
  outputUnknown = false,
  streamActive = false,
  recordActive = false,
  streamPending = false,
  recordPending = false,
  onToggleStream,
  onToggleRecord,
  obsAudio = null,
  obsActionError = '',
  replayBufferActive = false,
  replayPending = false,
  onSaveReplayClip,
  obsFeedback = '',
}) {
  const online = obsConnected && !outputUnknown;
  const state = obsConnecting ? 'Menghubungkan OBS' : !obsConnected ? 'OBS terputus' : outputUnknown ? 'Status output belum diketahui' : 'OBS terhubung';
  const streamBusy = streamPending;
  const recordBusy = recordPending;
  return (
    <aside className="flex flex-col gap-2 self-start rounded-xl border border-slate-200 bg-white p-2.5" aria-label="Status dan kontrol OBS">
      <div className="space-y-2">
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-emerald-500' : obsConnecting ? 'animate-pulse bg-amber-500' : 'bg-slate-400'}`} aria-hidden="true" />
            <span className="truncate text-xs font-bold text-slate-800" role="status">{state}</span>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => { if (streamActive && !window.confirm('Hentikan siaran langsung?')) return; onToggleStream?.(); }} disabled={!online || streamBusy} aria-pressed={streamActive} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 ${FOCUS_RING} ${streamActive ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
            {streamBusy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : streamActive ? <CircleStop className="h-4 w-4" aria-hidden="true" /> : <Radio className="h-4 w-4" aria-hidden="true" />}
            {streamBusy ? 'Menunggu…' : streamActive ? 'Hentikan siaran' : 'Mulai siaran'}
          </button>
          <button type="button" onClick={() => { if (recordActive && !window.confirm('Hentikan rekaman?')) return; onToggleRecord?.(); }} disabled={!online || recordBusy} aria-pressed={recordActive} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500 ${FOCUS_RING} ${recordActive ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
            {recordBusy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Video className="h-4 w-4" aria-hidden="true" />}
            {recordBusy ? 'Menunggu…' : recordActive ? 'Hentikan rekaman' : 'Mulai rekaman'}
          </button>
        </div>

        <button type="button" onClick={onSaveReplayClip} disabled={!online || !replayBufferActive || replayPending || !onSaveReplayClip} className={`flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${FOCUS_RING}`}>
          {replayPending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {replayPending ? 'Menyimpan klip…' : 'Simpan klip replay'}
        </button>
      </div>
      {(obsActionError || obsFeedback) && <p className={`text-xs ${obsActionError ? 'text-red-700' : 'text-slate-600'}`} role={obsActionError ? 'alert' : 'status'}>{obsActionError || obsFeedback}</p>}
      {!online && <p className="text-[11px] leading-snug text-slate-500">Kontrol output aktif setelah OBS terhubung.</p>}
      {obsAudio && <StudioObsAudio compact inputs={obsAudio.inputs} changeInput={obsAudio.changeInput} error={obsAudio.error} connected={obsConnected} />}
    </aside>
  );
}

export function StudioObsAudio({ inputs = [], changeInput, error = '', connected = false, compact = false }) {
  return (
    <section className={compact ? 'space-y-2 border-t border-slate-200 pt-2' : 'space-y-3 rounded-2xl border border-slate-200 bg-white p-4'} aria-label="Audio OBS">
      <h2 className="flex items-center gap-2 text-xs font-bold text-slate-900"><Volume2 className="h-4 w-4" aria-hidden="true" />Audio OBS</h2>
      {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
      {!connected ? <p className="text-xs text-slate-500">Hubungkan OBS untuk mengatur audio.</p> : inputs.length === 0 ? <p className="text-xs text-slate-500">Tidak ada input audio yang tersedia.</p> : (
        <ul className="space-y-3">
          {inputs.map((input) => <li key={input.name} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-xs font-semibold text-slate-700">{input.name}</span>
              <button type="button" onClick={() => changeInput?.(input.name, !input.muted)} disabled={!connected} aria-pressed={input.muted} className={`rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-50 ${FOCUS_RING}`}>{input.muted ? 'Aktifkan' : 'Bisukan'}</button>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="sr-only">Volume {input.name}</span>
              <input type="range" min="0" max="2" step="0.01" value={input.volume} disabled={!connected} onChange={(event) => changeInput?.(input.name, Number(event.target.value))} className={`min-w-0 flex-1 accent-[#2538EB] ${FOCUS_RING}`} />
              <span className="w-12 text-right font-mono">{Math.round(input.volume * 100)}%</span>
            </label>
          </li>)}
        </ul>
      )}
    </section>
  );
}

export default StudioRightSidebar;
