import React from 'react'
import { BookOpen, Wifi } from 'lucide-react'

const FOCUS_RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]'
const hasValue = (value) => value !== null && value !== undefined && value !== ''

function Metric({ label, value, suffix = '', lightTheme }) {
  if (!hasValue(value)) return null
  return <span className="whitespace-nowrap"><span className={lightTheme ? 'text-slate-500' : 'text-slate-400'}>{label} </span><span className={`font-mono tabular-nums ${lightTheme ? 'font-semibold text-slate-800' : 'text-slate-200'}`}>{value}{suffix}</span></span>
}

export function StudioStatusFooter({
  cpuPercent = null,
  fpsValue = null,
  droppedFramesText = null,
  bitrateText = null,
  socketConnected = false,
  obsConnected = false,
  lightTheme = false,
  onOpenGuide,
}) {
  const metrics = [
    ['CPU', cpuPercent, '%'],
    ['FPS', fpsValue, ''],
    ['Dropped', droppedFramesText, ''],
    ['Bitrate', bitrateText, ''],
  ]
  const hasTelemetry = obsConnected && metrics.some(([, value]) => hasValue(value))

  return (
    <footer
      className={`flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-lg border px-3 py-1.5 text-[11px] ${
        lightTheme ? 'border-slate-200 bg-white text-slate-600' : 'border-white/[0.08] bg-[#0B111E] text-slate-400'
      }`}
      aria-label="Status siaran"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {hasTelemetry && metrics.map(([label, value, suffix]) => (
          <Metric key={label} label={label} value={value} suffix={suffix} lightTheme={lightTheme} />
        ))}
        {!hasTelemetry && <span className={lightTheme ? 'text-slate-500' : 'text-slate-400'}>Telemetri OBS tidak tersedia</span>}
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${socketConnected ? 'text-emerald-600' : 'text-amber-600'}`} title={socketConnected ? 'Socket tersinkron' : 'Socket terputus'}>
          <Wifi className="size-3.5" aria-hidden="true" />{socketConnected ? 'Studio tersambung' : 'Studio offline'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${obsConnected ? 'text-emerald-600' : lightTheme ? 'text-slate-500' : 'text-slate-400'}`} title={obsConnected ? 'OBS WebSocket terhubung' : 'OBS WebSocket tidak terhubung'}>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${obsConnected ? 'bg-emerald-500' : lightTheme ? 'bg-slate-300' : 'bg-slate-600'}`} />OBS
        </span>
        {onOpenGuide && (
          <button type="button" onClick={onOpenGuide} className={`inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 transition-colors ${FOCUS_RING} ${lightTheme ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100' : 'border-white/10 bg-[#161F33] text-slate-300 hover:bg-[#1E2A45] hover:text-white'}`}>
            <BookOpen className="size-3.5" aria-hidden="true" />Panduan
          </button>
        )}
      </div>
    </footer>
  )
}

export default StudioStatusFooter
