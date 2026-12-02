import React, { useId } from 'react';
import {
  Copy,
  LayoutGrid,
  Grid2X2,
  Monitor,
  Radio,
  Settings,
  Square,
  Video,
  Volume2,
} from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]';

const CARD = 'rounded-xl bg-[#0F172A] border border-white/[0.08] p-3.5';

const DESTINATIONS = [
  { id: 'youtube', label: 'YouTube', className: 'bg-[#E11D23]/10 text-red-300 border-[#E11D23]/30' },
  { id: 'twitch', label: 'Twitch', className: 'bg-purple-500/10 text-purple-300 border-purple-400/30' },
  { id: 'rtmp', label: 'RTMP', className: 'bg-[#167BFF]/10 text-blue-300 border-[#167BFF]/30' },
];

function KeyValue({ label, children }) {
  return (
    <>
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-mono tabular-nums text-slate-200">{children}</dd>
    </>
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
}) {
  const volumeId = useId();
  const studioLabelId = useId();
  const resolution = resolutionLabel || '1920 × 1080';
  const volume = Math.min(100, Math.max(0, Number(monitorAudioVolume) || 0));

  return (
    <aside className="space-y-3" aria-label="Kontrol siaran">
      {/* 1. Live Streaming */}
      <section className={`${CARD} space-y-3`} aria-labelledby={`${studioLabelId}-live`}>
        <header className="flex items-center justify-between">
          <h3 id={`${studioLabelId}-live`} className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <span aria-hidden="true" className="font-black italic text-[#E11D23]">/</span>
            Live Streaming
          </h3>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide ${
              obsConnected ? 'text-[#10B981]' : 'text-slate-500'
            }`}
            title={obsConnected ? 'OBS WebSocket terhubung' : 'OBS WebSocket tidak terhubung'}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${obsConnected ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]' : 'bg-slate-600'}`}
            />
            OBS
          </span>
        </header>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
          <dt className="text-slate-500">Status</dt>
          <dd className="text-right">
            {streamActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-semibold text-[#34D399]">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                Live (RTMP)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Stand-by
              </span>
            )}
          </dd>
          <KeyValue label="Bitrate">{bitrateLabel || '6.000 kbps'}</KeyValue>
          <KeyValue label="FPS">{fpsValue || 60}</KeyValue>
          <KeyValue label="Resolusi">{resolution}</KeyValue>
        </dl>

        <button
          type="button"
          onClick={onToggleStream}
          aria-pressed={streamActive}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-white transition-colors ${FOCUS_RING} ${
            streamActive
              ? 'bg-[#E11D23] hover:bg-[#C8161B] shadow-[0_0_16px_rgba(225,29,35,0.35)]'
              : 'bg-[#10B981] hover:bg-[#0E9F6E]'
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
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${FOCUS_RING} ${
            recordActive
              ? 'border-[#E11D23]/50 bg-[#E11D23]/10 text-red-300 hover:bg-[#E11D23]/20'
              : 'border-white/10 bg-[#161F33] text-slate-200 hover:bg-[#1E2A45]'
          }`}
        >
          {recordActive ? (
            <Square className="h-3.5 w-3.5 fill-current text-[#E11D23]" aria-hidden="true" />
          ) : (
            <Video className="h-4 w-4" aria-hidden="true" />
          )}
          {recordActive ? 'Stop Recording' : 'Start Recording'}
        </button>

        <div className="space-y-2 pt-0.5">
          <ul className="flex items-center justify-center gap-1.5" aria-label="Tujuan streaming">
            {DESTINATIONS.map((d) => (
              <li
                key={d.id}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${d.className}`}
              >
                {d.label}
              </li>
            ))}
          </ul>
          <div className="text-center">
            <button
              type="button"
              onClick={onOpenObsSettings}
              className={`inline-flex items-center gap-1 rounded text-[11px] text-slate-400 underline-offset-2 hover:text-blue-300 hover:underline ${FOCUS_RING}`}
            >
              <Settings className="h-3 w-3" aria-hidden="true" />
              Konfigurasi OBS WebSocket
            </button>
          </div>
        </div>
      </section>

      {/* 2. Output */}
      <section className={`${CARD} space-y-2`} aria-labelledby={`${studioLabelId}-out`}>
        <header className="flex items-center justify-between">
          <h3 id={`${studioLabelId}-out`} className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Monitor className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Output
          </h3>
          <button
            type="button"
            onClick={onCopyStageUrl}
            aria-label="Salin URL stage overlay"
            className={`inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#161F33] px-2 py-1 text-[11px] text-slate-300 transition-colors hover:bg-[#1E2A45] hover:text-white ${FOCUS_RING}`}
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            {copyStatus || 'Copy Stage URL'}
          </button>
        </header>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
          <dt className="flex items-center gap-1.5 text-slate-500">
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${streamActive ? 'bg-[#E11D23]' : 'bg-slate-600'}`} />
            PGM (Live)
          </dt>
          <dd className="text-right font-mono tabular-nums text-slate-200">{resolution}</dd>
          <dt className="flex items-center gap-1.5 text-slate-500">
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${recordActive ? 'bg-[#E11D23]' : 'bg-slate-600'}`} />
            REC (Local)
          </dt>
          <dd className="text-right font-mono tabular-nums text-slate-200">{resolution}</dd>
        </dl>
        <p className="sr-only" aria-live="polite">
          {copyStatus}
        </p>
      </section>

      {/* 3. Controls */}
      <section className={`${CARD} space-y-3`} aria-label="Kontrol monitoring">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor={volumeId} className="flex items-center gap-1.5 font-medium text-slate-200">
              <Volume2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Audio Monitoring
            </label>
            <span className="font-mono tabular-nums text-slate-400">{volume}%</span>
          </div>
          <input
            id={volumeId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={volume}
            onChange={(e) => onChangeMonitorAudioVolume?.(Number(e.target.value))}
            className={`h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#167BFF] ${FOCUS_RING}`}
            style={{
              background: `linear-gradient(to right, #167BFF 0%, #167BFF ${volume}%, #1E293B ${volume}%, #1E293B 100%)`,
            }}
          />
        </div>

        <div className="flex items-center justify-between">
          <span id={`${studioLabelId}-sm`} className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <LayoutGrid className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Studio Mode
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={studioMode}
            aria-labelledby={`${studioLabelId}-sm`}
            onClick={() => onToggleStudioMode?.(!studioMode)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${FOCUS_RING} ${
              studioMode ? 'border-[#167BFF] bg-[#167BFF]' : 'border-white/15 bg-slate-700'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                studioMode ? 'translate-x-[18px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleMultiView}
          aria-pressed={multiViewActive}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${FOCUS_RING} ${
            multiViewActive
              ? 'border-[#167BFF]/60 bg-[#167BFF]/20 text-white'
              : 'border-white/10 bg-[#161F33] text-slate-200 hover:bg-[#1E2A45]'
          }`}
        >
          <Grid2X2 className="h-4 w-4" aria-hidden="true" />
          Multi-View
        </button>
      </section>
    </aside>
  );
}

export default StudioRightSidebar;
