import React, { useId, useRef, useState } from 'react'
import { Camera, ChevronDown, Eye, Maximize2, Minimize2, Monitor, Radio, RotateCcw, Scissors, Square, Zap } from 'lucide-react'

const backgrounds = [
  ['dark', 'Dark', 'bg-[#070B14]'],
  ['studio', 'Wall', 'bg-[#101828] bg-[url(/simwall.jpg)] bg-cover bg-center'],
  ['chroma', 'Chroma', 'bg-[#00FF00]'],
]
const quickActions = [
  ['clear-overlays', 'Bersihkan Overlay'],
  ['flash-event', 'Flash Event (TOP/PB)'],
  ['next-route', 'Rotasi Jalur Berikutnya'],
  ['start-break', 'Mulai Break 5 Menit'],
  ['show-podium', 'Tampilkan Podium'],
  ['reset-timer', 'Reset Timer'],
]
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167BFF]'
const button = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors hover:bg-[#162747] hover:text-white ${focusRing}`
const neutral = 'border-white/10 bg-[#101828] text-slate-200'
const activeButton = 'border-[#167BFF]/60 bg-[#162747] text-white'
const tally = 'inline-flex shrink-0 items-center gap-1.5 rounded border px-1.5 py-1 text-[10px] font-bold tracking-[0.15em]'
const corner = 'absolute size-[clamp(8px,3%,24px)] border-white/35'

function SafeArea() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-[5%] z-10">
      <span className={`${corner} left-0 top-0 border-l border-t`} />
      <span className={`${corner} right-0 top-0 border-r border-t`} />
      <span className={`${corner} bottom-0 left-0 border-b border-l`} />
      <span className={`${corner} bottom-0 right-0 border-b border-r`} />
    </div>
  )
}

function StagedGraphic({ scene }) {
  const sceneType = `${scene?.id || ''} ${scene?.previewType || ''} ${scene?.label || ''}`
  const hasScoreboard = !/opening|break|intro|closing|intermission/i.test(sceneType) && (
    scene?.athleteName || scene?.bibNumber != null || scene?.routeLabel || /athlete|lower.?third|standings|leaderboard|split/i.test(sceneType)
  )

  return (
    <div className="relative isolate aspect-video overflow-hidden rounded-lg border border-white/10 bg-[#070B14] [container-type:inline-size]">
      <div aria-hidden="true" className="absolute inset-0 bg-[url(/about-mountain.jpg)] bg-cover bg-center opacity-25" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#101828]/90 via-[#070B14]/45 to-[#070B14]" />
      <div aria-hidden="true" className="absolute -bottom-[30%] -right-[8%] top-[5%] w-[44%] -skew-x-[27deg] border-l border-[#167BFF]/55 bg-[#12315D]/50" />
      <div aria-hidden="true" className="absolute -right-[4%] -top-[25%] h-[62%] w-[18%] -skew-x-[27deg] border-l-2 border-[#E11D23] bg-[#E11D23]/30" />
      <SafeArea />

      {hasScoreboard ? (
        <div className="absolute inset-x-[8%] bottom-[11%] isolate flex items-stretch">
          <div aria-hidden="true" className="absolute inset-0 -z-10 -skew-x-12 border border-[#167BFF]/45 bg-[#10294F] shadow-lg" />
          {scene?.bibNumber != null && scene.bibNumber !== '' && (
            <span className="relative isolate grid min-w-[14%] shrink-0 place-items-center px-[2%] text-[4cqw] font-black tabular-nums text-white">
              <span aria-hidden="true" className="absolute inset-0 -z-10 -skew-x-12 bg-[#E11D23]" />
              {scene.bibNumber}
            </span>
          )}
          <div className="min-w-0 flex-1 px-[4%] py-[2%]">
            <div className="truncate text-[4.4cqw] font-black uppercase leading-tight text-white">{scene?.athleteName || scene?.label}</div>
            {(scene?.athleteClub || scene?.sublabel) && (
              <div className="truncate text-[2.3cqw] font-semibold uppercase tracking-wider text-blue-200">{scene.athleteClub || scene.sublabel}</div>
            )}
          </div>
          {scene?.routeLabel && <span className="max-w-[27%] self-center truncate pr-[3%] text-[2.6cqw] font-bold uppercase tabular-nums text-slate-100">{scene.routeLabel}</span>}
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center p-[9%] text-center">
          <div className="relative isolate max-w-full px-[6%] py-[4%]">
            <div aria-hidden="true" className="absolute inset-0 -z-10 -skew-x-12 border border-[#167BFF]/55 border-l-[5px] border-l-[#E11D23] bg-[#10294F]/95 shadow-[0_12px_32px_#070B14]" />
            <div className="text-[2.5cqw] font-bold uppercase tracking-[0.24em] text-blue-200">Sirkuit Panjat Tebing</div>
            <div className="whitespace-nowrap text-[7cqw] font-black uppercase italic leading-none tracking-tight text-white">Solo Raya 2026</div>
            <div className="mt-[3%] truncate text-[2.6cqw] font-bold uppercase tracking-widest text-slate-200">{scene?.sublabel || scene?.label || 'Next Scene'}</div>
          </div>
        </div>
      )}
    </div>
  )
}

export function StudioMonitorsPanel({
  monitorContainerRef, monitorScale = 1, previewStageUrl, previewLoading, onPreviewLoaded,
  onReloadPreview, monitorBg = 'dark', onChangeMonitorBg, pgmExpanded, onTogglePgmExpanded,
  activeBlockingLabel, onClearOverlays, liveClock = '00:00:00', stagedScene, onTake, onCut,
  onQuickAction, streamActive, onToggleStream, recordActive, onToggleRecord, onSaveSnapshotClip,
  studioMode = true,
}) {
  const [quickOpen, setQuickOpen] = useState(false)
  const quickId = useId()
  const quickButtonRef = useRef(null)
  const ExpandIcon = pgmExpanded ? Minimize2 : Maximize2
  const expandLabel = pgmExpanded ? 'Tutup Multi/Theater' : 'Perbesar Program'
  const selectedBg = monitorBg === 'wall' ? 'studio' : monitorBg
  const background = backgrounds.find(([id]) => id === selectedBg)?.[2] || backgrounds[0][2]
  const pairedMonitor = pgmExpanded ? '' : 'lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-y-0'

  function selectQuickAction(id) {
    setQuickOpen(false)
    quickButtonRef.current?.focus()
    if (id === 'clear-overlays') {
      onClearOverlays()
    } else {
      onQuickAction(id)
    }
  }

  return (
    <section aria-label="Monitor siaran" className="space-y-3 text-slate-100">
      <div className={`grid grid-cols-1 items-start gap-3.5 ${pgmExpanded ? '' : 'lg:grid-cols-2'}`}>
        {!pgmExpanded && (
          <section aria-label="Preview" className={`min-w-0 rounded-xl border-2 border-emerald-500/80 bg-[#070B14] p-2.5 shadow-[0_0_24px_rgba(16,185,129,0.12)] ${pairedMonitor}`}>
            <div className="mb-2 flex min-h-8 flex-wrap items-center gap-2">
              <h2 className={`${tally} border-emerald-500/45 bg-emerald-500/[0.12] text-emerald-300`}>
                <Eye size={13} aria-hidden="true" /> PREVIEW
              </h2>
              <span className="min-w-0 truncate rounded border border-white/[0.08] bg-[#101828] px-1.5 py-1 text-[11px] font-semibold">{stagedScene?.label || 'Next Scene'}</span>
              {stagedScene && <span className="ml-auto text-[11px] text-slate-400">Staged</span>}
            </div>
            <StagedGraphic scene={stagedScene} />
          </section>
        )}

        <section aria-label="Program" className={`min-w-0 rounded-xl border-2 border-[#E11D23]/85 bg-[#070B14] p-2.5 shadow-[0_0_24px_rgba(239,68,68,0.15)] ${pairedMonitor}`}>
          <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className={`${tally} border-red-500/55 bg-red-500/15 text-red-300`}>
                <Radio size={13} aria-hidden="true" /> PROGRAM
              </h2>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold text-red-300">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#E11D23]" />
                LIVE <span className="font-mono tabular-nums text-slate-100">{liveClock}</span>
              </span>
              {activeBlockingLabel && (
                <span className="inline-flex max-w-full items-center gap-1.5 rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[11px] text-amber-300">
                  <span className="truncate" title={activeBlockingLabel}>Tayang: {activeBlockingLabel}</span>
                  <button type="button" aria-label="Tutup overlay yang sedang tayang" onClick={onClearOverlays} className={`rounded px-1 py-1 font-bold hover:bg-amber-400/20 ${focusRing}`}>Tutup</button>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Latar monitor Program" className="flex rounded-lg border border-white/10 bg-[#101828] p-0.5">
                {backgrounds.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={selectedBg === id} onClick={() => onChangeMonitorBg(id)} className={`min-h-6 rounded-md border px-1.5 text-[10px] font-semibold ${focusRing} ${selectedBg === id ? activeButton : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Muat ulang Program" title="Muat ulang Program" onClick={onReloadPreview} className={`${button} ${neutral} min-w-8`}>
                <RotateCcw size={14} aria-hidden="true" />
              </button>
              <button type="button" aria-label={expandLabel} title={expandLabel} aria-pressed={pgmExpanded} onClick={onTogglePgmExpanded} className={`${button} min-w-8 ${pgmExpanded ? 'border-[#167BFF] bg-[#167BFF]/25 text-white' : neutral}`}>
                <ExpandIcon size={14} aria-hidden="true" />
                {pgmExpanded && expandLabel}
              </button>
            </div>
          </div>
          <div ref={monitorContainerRef} aria-busy={previewLoading} className={`relative aspect-video w-full overflow-hidden rounded-lg ring-1 ring-inset ring-white/10 ${background}`}>
            {previewStageUrl && (
              <iframe
                title="Program siaran langsung"
                src={previewStageUrl}
                onLoad={onPreviewLoaded}
                tabIndex={-1}
                className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity motion-reduce:transition-none ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                style={{ width: 1920, height: 1080, transform: `scale(${monitorScale})` }}
              />
            )}
            <SafeArea />
            {previewLoading && (
              <div role="status" className="absolute inset-0 z-20 grid place-content-center bg-[#070B14]/90 p-4">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <span aria-hidden="true" className="size-4 rounded-full border-2 border-blue-400/25 border-t-blue-400 motion-safe:animate-spin" />
                  Memuat Program <span className="font-mono tabular-nums text-slate-400">1920×1080</span>
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0F172A] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className="relative"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setQuickOpen(false)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !quickOpen) return
              event.stopPropagation()
              setQuickOpen(false)
              quickButtonRef.current?.focus()
            }}
          >
            <button ref={quickButtonRef} type="button" aria-expanded={quickOpen} aria-controls={quickId} onClick={() => setQuickOpen((open) => !open)} className={`${button} ${neutral}`}>
              <Zap size={14} aria-hidden="true" /> Quick Action <ChevronDown size={12} aria-hidden="true" />
            </button>
            <div id={quickId} hidden={!quickOpen} className="absolute bottom-full left-0 z-30 mb-2 w-56 max-w-[75vw] space-y-0.5 rounded-lg border border-white/15 bg-[#101828] p-1.5 shadow-xl shadow-black/50">
              {quickActions.map(([id, label]) => (
                <button key={id} type="button" onClick={() => selectQuickAction(id)} className={`block w-full rounded-md px-2 py-1.5 text-left text-xs text-slate-200 hover:bg-[#162747] hover:text-white ${focusRing}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" aria-label="Record" aria-pressed={recordActive} title={recordActive ? 'Hentikan rekaman' : 'Mulai rekaman'} onClick={onToggleRecord} className={`${button} size-8 ${recordActive ? 'border-red-500/60 bg-red-500/20 text-red-300' : neutral}`}>
            {recordActive ? <Square size={12} fill="currentColor" aria-hidden="true" /> : <span aria-hidden="true" className="size-2.5 rounded-full bg-[#E11D23]" />}
          </button>
          <button type="button" aria-label="Snapshot / Simpan clip" title="Snapshot / Simpan clip" onClick={onSaveSnapshotClip} className={`${button} ${neutral} size-8`}>
            <Camera size={15} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Stream" aria-pressed={streamActive} title={streamActive ? 'Hentikan stream' : 'Mulai stream'} onClick={onToggleStream} className={`${button} size-8 ${streamActive ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' : neutral}`}>
            <Radio size={15} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Mode Theater" aria-pressed={pgmExpanded} title={pgmExpanded ? expandLabel : 'Buka mode Theater'} onClick={onTogglePgmExpanded} className={`${button} size-8 ${pgmExpanded ? activeButton : neutral}`}>
            <Monitor size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={onTake} disabled={!studioMode} className={`inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1E293B] px-7 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#1E293B] ${focusRing}`}>
            Take
          </button>
          <button type="button" onClick={onCut} className={`inline-flex items-center gap-2 rounded-lg bg-[#E11D23] px-7 py-2 text-sm font-bold text-white shadow-lg shadow-red-600/25 hover:bg-[#F43F5E] ${focusRing}`}>
            <Scissors size={14} aria-hidden="true" /> Cut
          </button>
        </div>
      </div>
    </section>
  )
}

export default StudioMonitorsPanel
