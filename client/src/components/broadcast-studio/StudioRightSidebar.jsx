import React, { useId } from 'react';
import {
  Copy,
  Grid2X2,
  LayoutGrid,
  Link2,
  Monitor,
  Radio,
  Settings,
  Square,
  Video,
  Volume2,
} from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]';

const CARD = 'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)]';

const DESTINATIONS = [
  { id: 'youtube', label: 'YouTube', className: 'bg-red-50 text-red-600 border-red-200' },
  { id: 'twitch', label: 'Twitch', className: 'bg-purple-50 text-purple-600 border-purple-200' },
  { id: 'rtmp', label: 'RTMP', className: 'bg-[#2538EB]/5 text-[#2538EB] border-[#2538EB]/20' },
];

const OBS_REQUIRED_HINT = 'Hubungkan OBS terlebih dahulu untuk mengaktifkan kontrol ini';

function KeyValue({ label, children }) {
  return (
    <>
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-mono font-semibold tabular-nums text-slate-900">{children}</dd>
    </>
  );
}

function CardHeader({ id, icon: Icon, title, subtitle, right }) {
  return (
    <header className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#2538EB]/10 text-[#2538EB]">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 id={id} className="truncate text-sm font-bold text-slate-900">
            {title}
          </h3>
          {subtitle && <p className="truncate text-[11px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
  );
}

export function StudioRightSidebar({
  streamActive = false,
  onToggleStream,
  recordActive = false,
  onToggleRecord,
  obsConnected = false,
  bitrateLabel = '6.000 kbps',
  fpsValue = 60,
  resolutionLabel = '1920 × 1080',
  monitorAudioVolume = 80,
  onChangeMonitorAudioVolume,
  studioMode = false,
  onToggleStudioMode,
  multiViewActive = false,
  onToggleMultiView,
  copyStatus = '',
  onCopyStageUrl,
  onOpenObsSettings,
  onOpenObsConfig,
}) {
  const volumeId = useId();
  const studioLabelId = useId();
  const resolution = resolutionLabel || '1920 × 1080';
  const volume = Math.min(100, Math.max(0, Number(monitorAudioVolume) || 0));
  const openObs = onOpenObsConfig || onOpenObsSettings;
  // Stop actions stay available even if OBS drops, so an active output can always be ended.
  const streamDisabled = !obsConnected && !streamActive;
  const recordDisabled = !obsConnected && !recordActive;

  return (
    <aside className="space-y-3.5" aria-label="Kontrol siaran">
      {/* 1. OBS & Live Output */}
      <section className={`${CARD} space-y-3.5`} aria-labelledby={`${studioLabelId}-live`}>
        <CardHeader
          id={`${studioLabelId}-live`}
          icon={Radio}
          title="OBS & Live Output"
          subtitle="Streaming dan rekaman via OBS"
        />

        {/* Connection status */}
        {obsConnected ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.18)]" />
              OBS Terhubung
            </span>
            {openObs && (
              <button
                type="button"
                onClick={openObs}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 ${FOCUS_RING}`}
              >
                <Settings className="h-3 w-3" aria-hidden="true" />
                Atur
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-amber-800">Belum Terhubung</p>
                <p className="text-[11px] leading-snug text-amber-700">Kontrol OBS nonaktif sampai OBS WebSocket terhubung.</p>
              </div>
            </div>
            {openObs && (
              <button
                type="button"
                onClick={openObs}
                className={`flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2538EB] px-3 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(37,56,235,0.22)] transition-colors hover:bg-[#1D2FC7] ${FOCUS_RING}`}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hubungkan OBS
              </button>
            )}
          </div>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5 text-xs">
          <dt className="text-slate-500">Status</dt>
          <dd className="text-right">
            {streamActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-600">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" />
                Live (RTMP)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                Stand-by
              </span>
            )}
          </dd>
          <KeyValue label="Bitrate">{bitrateLabel || '6.000 kbps'}</KeyValue>
          <KeyValue label="FPS">{fpsValue || 60}</KeyValue>
          <KeyValue label="Resolusi">{resolution}</KeyValue>
        </dl>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onToggleStream}
            aria-pressed={streamActive}
            disabled={streamDisabled}
            title={streamDisabled ? OBS_REQUIRED_HINT : streamActive ? 'Hentikan streaming' : 'Mulai streaming'}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none ${FOCUS_RING} ${
              streamActive
                ? 'bg-red-600 hover:bg-red-700 shadow-[0_6px_16px_rgba(225,29,35,0.25)]'
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-[0_6px_16px_rgba(16,185,129,0.22)]'
            }`}
          >
            {streamActive ? (
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Radio className="h-4 w-4" aria-hidden="true" />
            )}
            {streamActive ? 'Stop Streaming' : 'Start Streaming'}
          </button>

          <button
            type="button"
            onClick={onToggleRecord}
            aria-pressed={recordActive}
            disabled={recordDisabled}
            title={recordDisabled ? OBS_REQUIRED_HINT : recordActive ? 'Hentikan rekaman' : 'Mulai rekaman'}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 ${FOCUS_RING} ${
              recordActive
                ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-[#F4F6FA]'
            }`}
          >
            {recordActive ? (
              <Square className="h-3.5 w-3.5 fill-current text-red-600" aria-hidden="true" />
            ) : (
              <Video className="h-4 w-4" aria-hidden="true" />
            )}
            {recordActive ? 'Stop Recording' : 'Start Recording'}
          </button>
          {!obsConnected && (
            <p className="text-center text-[11px] text-slate-400">Tombol aktif setelah OBS terhubung.</p>
          )}
        </div>

        <ul className="flex items-center justify-center gap-1.5" aria-label="Tujuan streaming">
          {DESTINATIONS.map((d) => (
            <li
              key={d.id}
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${d.className}`}
            >
              {d.label}
            </li>
          ))}
        </ul>
      </section>

      {/* 2. Output & Mode */}
      <section className={`${CARD} space-y-3.5`} aria-labelledby={`${studioLabelId}-out`}>
        <CardHeader
          id={`${studioLabelId}-out`}
          icon={Monitor}
          title="Output & Mode"
          subtitle="Resolusi keluaran dan tata letak studio"
          right={
            <button
              type="button"
              onClick={onCopyStageUrl}
              aria-label="Salin URL stage overlay"
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-[#F4F6FA] px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-[#2538EB] ${FOCUS_RING}`}
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              {copyStatus || 'Copy URL'}
            </button>
          }
        />

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5 text-xs">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${streamActive ? 'bg-red-500' : 'bg-slate-300'}`} />
            PGM (Live)
          </dt>
          <dd className="text-right font-mono font-semibold tabular-nums text-slate-900">{resolution}</dd>
          <dt className="flex items-center gap-1.5 text-slate-500">
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${recordActive ? 'bg-red-500' : 'bg-slate-300'}`} />
            REC (Local)
          </dt>
          <dd className="text-right font-mono font-semibold tabular-nums text-slate-900">{resolution}</dd>
        </dl>
        <p className="sr-only" aria-live="polite">
          {copyStatus}
        </p>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5">
          <div className="min-w-0">
            <span id={`${studioLabelId}-sm`} className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <LayoutGrid className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Studio Mode (PVW/PGM)
            </span>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {studioMode ? 'Siapkan di Preview, lalu Take ke Program' : 'Perubahan langsung tayang ke Program'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={studioMode}
            aria-labelledby={`${studioLabelId}-sm`}
            onClick={() => onToggleStudioMode?.(!studioMode)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${FOCUS_RING} ${
              studioMode ? 'bg-[#2538EB]' : 'bg-slate-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                studioMode ? 'translate-x-[22px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleMultiView}
          aria-pressed={multiViewActive}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${FOCUS_RING} ${
            multiViewActive
              ? 'border-[#2538EB] bg-[#2538EB] text-white shadow-[0_6px_16px_rgba(37,56,235,0.22)]'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-[#F4F6FA]'
          }`}
        >
          <Grid2X2 className="h-4 w-4" aria-hidden="true" />
          {multiViewActive ? 'Tutup Multi-View' : 'Multi-View'}
        </button>
      </section>

      {/* 3. Audio monitoring */}
      <section className={`${CARD} space-y-2.5`} aria-label="Kontrol monitoring">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor={volumeId} className="flex items-center gap-1.5 font-bold text-slate-900">
            <Volume2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Audio Monitoring
          </label>
          <span className="rounded-md bg-[#F4F6FA] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-600">{volume}%</span>
        </div>
        <input
          id={volumeId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={volume}
          onChange={(e) => onChangeMonitorAudioVolume?.(Number(e.target.value))}
          className={`h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#2538EB] ${FOCUS_RING}`}
          style={{
            background: `linear-gradient(to right, #2538EB 0%, #2538EB ${volume}%, #E2E8F0 ${volume}%, #E2E8F0 100%)`,
          }}
        />
      </section>
    </aside>
  );
}

export default StudioRightSidebar;
