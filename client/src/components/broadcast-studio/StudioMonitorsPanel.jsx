import React from 'react'
import { Camera, Clock, Eraser, Eye, Maximize2, Minimize2, Monitor, Radio, RotateCcw, Route, Scissors, Square, Trophy, Zap } from 'lucide-react'

const backgrounds = [
  ['dark', 'Dark', 'bg-[#070B14]'],
  ['studio', 'Wall', 'bg-[#101828] bg-[url(/simwall.jpg)] bg-cover bg-center'],
  ['chroma', 'Chroma', 'bg-[#00FF00]'],
]
const quickActions = [
  ['clear-overlays', 'Bersihkan', Eraser, 'Bersihkan semua overlay yang sedang tayang'],
  ['flash-event', 'Flash TOP/PB', Zap, 'Tampilkan flash event TOP / PB'],
  ['next-route', 'Rute Berikut', Route, 'Rotasi ke jalur / rute berikutnya'],
  ['start-break', 'Jeda 5 Menit', Clock, 'Mulai layar jeda 5 menit'],
  ['show-podium', 'Podium', Trophy, 'Tampilkan podium juara'],
  ['reset-timer', 'Reset Timer', RotateCcw, 'Reset timer lomba'],
]
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]'
const card = 'min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_8px_28px_rgba(15,23,42,0.05)]'
const chip = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${focusRing}`
const chipNeutral = 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-[#F4F6FA] hover:text-slate-900'
const pill = 'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wider'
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
    <div className="relative isolate aspect-video overflow-hidden rounded-xl bg-[#070B14] [container-type:inline-size]">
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
  const ExpandIcon = pgmExpanded ? Minimize2 : Maximize2
  const expandLabel = pgmExpanded ? 'Tutup Theater' : 'Perbesar Program'
  const selectedBg = monitorBg === 'wall' ? 'studio' : monitorBg
  const background = backgrounds.find(([id]) => id === selectedBg)?.[2] || backgrounds[0][2]
  const pairedMonitor = pgmExpanded ? '' : 'lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-y-0'

  function runQuickAction(id) {
    if (id === 'clear-overlays') {
      onClearOverlays?.()
    } else {
      onQuickAction?.(id)
    }
  }

  return (
    <section aria-label="Monitor siaran" className="space-y-3.5 text-slate-900">
      <div className={`grid grid-cols-1 items-start gap-3.5 ${pgmExpanded ? '' : 'lg:grid-cols-2'}`}>
        {!pgmExpanded && (
          <section aria-label="Preview" className={`${card} ${pairedMonitor}`}>
            <div className="mb-2.5 flex min-h-8 flex-wrap items-center gap-2">
              <h2 className={`${pill} border-emerald-200 bg-emerald-50 text-emerald-700`}>
                <Eye size={13} aria-hidden="true" /> PREVIEW
              </h2>
              <span className="min-w-0 truncate rounded-lg border border-slate-200 bg-[#F4F6FA] px-2 py-1 text-[11px] font-semibold text-slate-700" title={stagedScene?.label || 'Next Scene'}>
                {stagedScene?.label || 'Next Scene'}
              </span>
              {stagedScene && <span className="ml-auto text-[11px] font-medium text-slate-400">Siap di-Take</span>}
            </div>
            <div className="overflow-hidden rounded-xl bg-[#070B14]">
              <StagedGraphic scene={stagedScene} />
            </div>
          </section>
        )}

        <section aria-label="Program" className={`${card} ${pairedMonitor}`}>
          <div className="mb-2.5 flex min-h-8 flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className={`${pill} border-red-200 bg-red-50 text-red-600`}>
                <span aria-hidden="true" className="size-1.5 rounded-full bg-red-500 motion-safe:animate-pulse" />
                PROGRAM · LIVE
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">{liveClock}</span>
              {activeBlockingLabel && (
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 py-0.5 pl-2 pr-0.5 text-[11px] font-semibold text-amber-800">
                  <span className="truncate" title={activeBlockingLabel}>Tayang: {activeBlockingLabel}</span>
                  <button type="button" aria-label="Tutup overlay yang sedang tayang" onClick={onClearOverlays} className={`rounded-md bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-amber-700 ${focusRing}`}>Tutup</button>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Latar monitor Program" className="flex rounded-lg border border-slate-200 bg-[#F4F6FA] p-0.5">
                {backgrounds.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={selectedBg === id} onClick={() => onChangeMonitorBg?.(id)} className={`min-h-6 rounded-md px-2 text-[11px] font-semibold transition-colors ${focusRing} ${selectedBg === id ? 'bg-white text-[#2538EB] shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-900'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Muat ulang Program" title="Muat ulang Program" onClick={onReloadPreview} className={`${chip} ${chipNeutral} min-w-8 px-2`}>
                <RotateCcw size={14} aria-hidden="true" />
              </button>
              <button type="button" aria-label={expandLabel} title={expandLabel} aria-pressed={pgmExpanded} onClick={onTogglePgmExpanded} className={`${chip} min-w-8 px-2 ${pgmExpanded ? 'border-[#2538EB] bg-[#2538EB] text-white hover:bg-[#1D2FC7]' : chipNeutral}`}>
                <ExpandIcon size={14} aria-hidden="true" />
                {pgmExpanded && expandLabel}
              </button>
            </div>
          </div>
          <div ref={monitorContainerRef} aria-busy={previewLoading} className={`relative aspect-video w-full overflow-hidden rounded-xl ring-1 ring-inset ring-slate-900/10 ${background}`}>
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

      <div className={`${card} flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between`}>
        <div className="min-w-0 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Aksi Cepat</p>
          <div role="toolbar" aria-label="Aksi cepat siaran" className="flex flex-wrap items-center gap-1.5">
            {quickActions.map(([id, label, Icon, hint]) => (
              <button key={id} type="button" title={hint} onClick={() => runQuickAction(id)} className={`${chip} ${id === 'clear-overlays' ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' : chipNeutral}`}>
                <Icon size={13} aria-hidden="true" /> {label}
              </button>
            ))}
            <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
            <button type="button" aria-pressed={Boolean(recordActive)} title={recordActive ? 'Hentikan rekaman' : 'Mulai rekaman'} onClick={onToggleRecord} className={`${chip} ${recordActive ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100' : chipNeutral}`}>
              {recordActive ? <Square size={11} fill="currentColor" aria-hidden="true" /> : <span aria-hidden="true" className="size-2.5 rounded-full bg-red-500" />}
              {recordActive ? 'Stop Rekam' : 'Rekam'}
            </button>
            <button type="button" title="Simpan snapshot / clip replay" onClick={onSaveSnapshotClip} className={`${chip} ${chipNeutral}`}>
              <Camera size={13} aria-hidden="true" /> Snapshot
            </button>
            <button type="button" aria-pressed={Boolean(streamActive)} title={streamActive ? 'Hentikan stream' : 'Mulai stream'} onClick={onToggleStream} className={`${chip} ${streamActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : chipNeutral}`}>
              <Radio size={13} aria-hidden="true" /> {streamActive ? 'Stop Stream' : 'Stream'}
            </button>
            <button type="button" aria-pressed={Boolean(pgmExpanded)} title={pgmExpanded ? expandLabel : 'Buka mode Theater'} onClick={onTogglePgmExpanded} className={`${chip} ${pgmExpanded ? 'border-[#2538EB]/30 bg-[#2538EB]/10 text-[#2538EB]' : chipNeutral}`}>
              <Monitor size={13} aria-hidden="true" /> Theater
            </button>
          </div>
        </div>
        <div className="flex shrink-0 items-stretch gap-2">
          <button
            type="button"
            onClick={onTake}
            disabled={!studioMode}
            title={studioMode ? 'Kirim Preview ke Program dengan transisi' : 'Aktifkan Studio Mode untuk memakai Take'}
            className={`flex flex-1 flex-col items-center justify-center rounded-xl bg-[#2538EB] px-6 py-2 text-white shadow-[0_6px_16px_rgba(37,56,235,0.25)] transition-colors hover:bg-[#1D2FC7] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none xl:flex-none ${focusRing}`}
          >
            <span className="text-sm font-bold leading-tight">Take</span>
            <span className="text-[10px] font-semibold opacity-80">Transisi</span>
          </button>
          <button
            type="button"
            onClick={onCut}
            title="Potong langsung ke Program tanpa transisi"
            className={`flex flex-1 flex-col items-center justify-center rounded-xl bg-red-600 px-6 py-2 text-white shadow-[0_6px_16px_rgba(225,29,35,0.25)] transition-colors hover:bg-red-700 xl:flex-none ${focusRing}`}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-bold leading-tight"><Scissors size={13} aria-hidden="true" /> Cut</span>
            <span className="text-[10px] font-semibold opacity-80">Langsung</span>
          </button>
        </div>
      </div>
    </section>
  )
}

export default StudioMonitorsPanel
