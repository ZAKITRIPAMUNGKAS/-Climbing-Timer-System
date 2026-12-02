import React from 'react';
import { BookOpen, Wifi } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]';

function Divider() {
  return (
    <span aria-hidden="true" className="text-white/15">
      |
    </span>
  );
}

function Metric({ label, value }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className="text-slate-500">{label}</span>
      <span className="font-mono tabular-nums text-slate-200">{value}</span>
    </span>
  );
}

export function StudioStatusFooter({
  cpuPercent = 8,
  fpsValue = 60,
  droppedFramesText = '0 (0.0%)',
  bitrateText = '6.000 kbps',
  socketConnected = false,
  obsConnected = false,
  liveClock = '00:24:16',
  streamActive = false,
  onOpenGuide,
}) {
  const synced = Boolean(socketConnected);
  const cpu = cpuPercent ?? 8;
  const fps = fpsValue ?? 60;

  return (
    <footer
      className="rounded-xl bg-[#0B111E] border border-white/[0.08] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400"
      aria-label="Status siaran"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981]" />
          <span className="text-slate-500">CPU</span>
          <span className="font-mono tabular-nums text-slate-200">{cpu}%</span>
        </span>
        <Divider />
        <Metric label="FPS" value={fps} />
        <Divider />
        <Metric label="Dropped Frames" value={droppedFramesText || '0 (0.0%)'} />
        <Divider />
        <Metric label="Bitrate" value={bitrateText || '6.000 kbps'} />
        <Divider />
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span
            className={`inline-flex items-center gap-1 ${synced ? 'text-[#10B981]' : 'text-amber-400'}`}
            title={synced ? 'Socket tersinkron' : 'Socket terputus'}
          >
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            {synced ? 'Synced' : 'Offline'}
          </span>
          <span
            className={`inline-flex items-center gap-1 ${obsConnected ? 'text-[#10B981]' : 'text-slate-500'}`}
            title={obsConnected ? 'OBS WebSocket terhubung' : 'OBS WebSocket tidak terhubung'}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${obsConnected ? 'bg-[#10B981]' : 'bg-slate-600'}`}
            />
            OBS
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenGuide}
          className={`inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#161F33] px-2.5 py-1 text-slate-300 transition-colors hover:bg-[#1E2A45] hover:text-white ${FOCUS_RING}`}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Panduan
        </button>
        <span
          role="status"
          aria-label={streamActive ? `Siaran live, durasi ${liveClock}` : `Siaran stand-by, ${liveClock}`}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold ${
            streamActive
              ? 'bg-[#E11D23] text-white shadow-[0_0_12px_rgba(225,29,35,0.35)]'
              : 'bg-slate-700/60 text-slate-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${streamActive ? 'bg-white animate-pulse' : 'bg-slate-400'}`}
          />
          LIVE
          <span className="font-mono tabular-nums">{liveClock || '00:00:00'}</span>
        </span>
      </div>
    </footer>
  );
}

export default StudioStatusFooter;
