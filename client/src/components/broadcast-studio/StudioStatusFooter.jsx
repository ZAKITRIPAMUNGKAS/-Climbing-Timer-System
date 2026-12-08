import React from 'react'
import { BookOpen, Wifi } from 'lucide-react'

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'
const hasValue = (value) => value !== null && value !== undefined && value !== ''

function Metric({ label, value, suffix = '' }) {
  if (!hasValue(value)) return null
  return (
    <span className="whitespace-nowrap">
      <span className="text-zinc-400">{label} </span>
      <span className="font-mono font-semibold tabular-nums text-zinc-200">
        {value}
        {suffix}
      </span>
    </span>
  )
}

export function StudioStatusFooter({
  cpuPercent = null,
  fpsValue = null,
  droppedFramesText = null,
  bitrateText = null,
  socketConnected = false,
  obsConnected = false,
  onOpenGuide
}) {
  const metrics = [
    ['CPU', cpuPercent, '%'],
    ['FPS', fpsValue, ''],
    ['Dropped', droppedFramesText, ''],
    ['Bitrate', bitrateText, '']
  ]
  const hasTelemetry = obsConnected && metrics.some(([, value]) => hasValue(value))

  return (
    <footer
      className="mt-auto sticky bottom-0 z-30 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-[#242730] bg-[#14161A]/95 backdrop-blur-xs px-4 py-2 text-[11px] text-zinc-400 shadow-[0_-4px_16px_rgba(0,0,0,0.45)]"
      aria-label="Status dan pintasan studio"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap font-semibold ${
            socketConnected ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          <Wifi className="size-3.5" aria-hidden="true" />
          {socketConnected ? 'Studio tersambung' : 'Studio offline'}
        </span>
        <span aria-hidden="true" className="text-zinc-700">·</span>
        {hasTelemetry ? (
          metrics.map(([label, value, suffix]) => (
            <Metric key={label} label={label} value={value} suffix={suffix} />
          ))
        ) : (
          <span className="text-zinc-400">
            {obsConnected ? 'OBS terhubung (menunggu metrik…)' : 'OBS tidak terhubung'}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="hidden md:inline text-zinc-400">
          Hotkey: <kbd className="rounded border border-[#2F333B] bg-[#0E0F12] px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">1–7</kbd> Scene ·{' '}
          <kbd className="rounded border border-[#2F333B] bg-[#0E0F12] px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">Alt+T</kbd> Take ·{' '}
          <kbd className="rounded border border-[#2F333B] bg-[#0E0F12] px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">Esc</kbd> Keluar Full
        </span>
        {onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            className={`inline-flex min-h-7 items-center gap-1.5 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2.5 text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
          >
            <BookOpen className="size-3.5" aria-hidden="true" />
            Panduan
          </button>
        )}
      </div>
    </footer>
  )
}

export default StudioStatusFooter
