import React from 'react';
import { BookOpen, Wifi } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]';

function Divider({ lightTheme = false }) {
  return (
    <span aria-hidden="true" className={lightTheme ? 'text-slate-300' : 'text-white/15'}>
      |
    </span>
  );
}

function Metric({ label, value, lightTheme = false }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className={lightTheme ? 'text-slate-400' : 'text-slate-500'}>{label}</span>
      <span className={`font-mono tabular-nums ${lightTheme ? 'text-slate-800 font-semibold' : 'text-slate-200'}`}>{value}</span>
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
  lightTheme = false,
  onOpenGuide,
}) {
  const synced = Boolean(socketConnected);
  const cpu = cpuPercent ?? 8;
  const fps = fpsValue ?? 60;

  return (
    <footer
      className={`rounded-2xl border px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
        lightTheme
          ? 'bg-white border-slate-200/80 text-slate-600 shadow-[0_4px_16px_rgba(15,23,42,0.04)]'
          : 'bg-[#0B111E] border-white/[0.08] text-slate-400'
      }`}
      aria-label="Status siaran"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981]" />
          <span className={lightTheme ? 'text-slate-400' : 'text-slate-500'}>CPU</span>
          <span className={`font-mono tabular-nums ${lightTheme ? 'text-slate-800 font-semibold' : 'text-slate-200'}`}>{cpu}%</span>
        </span>
        <Divider lightTheme={lightTheme} />
        <Metric label="FPS" value={fps} lightTheme={lightTheme} />
        <Divider lightTheme={lightTheme} />
        <Metric label="Dropped Frames" value={droppedFramesText || '0 (0.0%)'} lightTheme={lightTheme} />
        <Divider lightTheme={lightTheme} />
        <Metric label="Bitrate" value={bitrateText || '6.000 kbps'} lightTheme={lightTheme} />
        <Divider lightTheme={lightTheme} />
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span
            className={`inline-flex items-center gap-1 ${synced ? 'text-emerald-600 font-semibold' : 'text-amber-500'}`}
            title={synced ? 'Socket tersinkron' : 'Socket terputus'}
          >
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            {synced ? 'Synced' : 'Offline'}
          </span>
          <span
            className={`inline-flex items-center gap-1 ${obsConnected ? 'text-emerald-600 font-semibold' : 'text-slate-400'}`}
            title={obsConnected ? 'OBS WebSocket terhubung' : 'OBS WebSocket tidak terhubung'}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${obsConnected ? 'bg-[#10B981]' : lightTheme ? 'bg-slate-300' : 'bg-slate-600'}`}
            />
            OBS
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenGuide}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-colors cursor-pointer ${FOCUS_RING} ${
            lightTheme
              ? 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
              : 'border-white/10 bg-[#161F33] text-slate-300 hover:bg-[#1E2A45] hover:text-white'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Panduan
        </button>
        <span
          role="status"
          aria-label={streamActive ? `Siaran live, durasi ${liveClock}` : `Siaran stand-by, ${liveClock}`}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold ${
            streamActive
              ? 'bg-[#E11D23] text-white shadow-[0_0_12px_rgba(225,29,35,0.35)]'
              : lightTheme
              ? 'bg-slate-100 text-slate-700 border border-slate-200'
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
