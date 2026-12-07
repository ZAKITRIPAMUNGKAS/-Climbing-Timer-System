import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, Maximize2, Minimize2, MoreHorizontal, Monitor, RotateCcw, Scissors } from 'lucide-react'

const backgrounds = [
  ['dark', 'Gelap', 'bg-[#070B14]'],
  ['studio', 'Dinding', 'bg-[#101828] bg-[url(/simwall.jpg)] bg-cover bg-center'],
  ['chroma', 'Hijau', 'bg-[#00FF00]'],
]
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2538EB]'
const monitorCard = 'min-w-0 rounded-xl border bg-white p-2.5'
const chip = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${focusRing}`
const chipNeutral = 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-[#F4F6FA] hover:text-slate-900'
const pill = 'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-bold tracking-wider'
const corner = 'absolute size-[clamp(8px,3%,24px)] border-white/35'

export const HOLD_TO_CONFIRM_MS = 600

/**
 * Tombol aman untuk aksi destruktif: harus ditahan (mouse/touch/Enter/Space)
 * selama `holdMs` sebelum `onConfirm` dijalankan. Lepas lebih awal = batal.
 */
export function HoldToConfirmButton({
  onConfirm, holdMs = HOLD_TO_CONFIRM_MS, disabled = false, className = '', fillClassName = 'bg-white/30',
  title, children, ...rest
}) {
  const [holding, setHolding] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const timerRef = useRef(null)
  const confirmRef = useRef(onConfirm)
  confirmRef.current = onConfirm
  const seconds = (holdMs / 1000).toFixed(1)

  const cancel = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    setHolding(false)
  }, [])

  const start = useCallback(() => {
    if (disabled || timerRef.current) return
    setHolding(true)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setHolding(false)
      confirmRef.current?.()
    }, holdMs)
  }, [disabled, holdMs])

  useEffect(() => cancel, [cancel])
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!query) return undefined
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])

  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      title={title ? `${title} — tahan ${seconds} dtk` : `Tahan ${seconds} dtk untuk konfirmasi`}
      aria-describedby={rest['aria-describedby']}
      data-holding={holding || undefined}
      onClick={(event) => {
        rest.onClick?.(event)
        // Assistive technologies may activate buttons with click only, without
        // pointer or key events. Start the same timed confirmation, never a direct action.
        if (event.detail === 0 && !event.defaultPrevented) start()
      }}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        start()
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          if (!event.repeat) start()
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          cancel()
        }
      }}
      onBlur={cancel}
      className={`relative isolate touch-none select-none overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 -z-10 ${fillClassName}`}
        style={{
          width: holding ? '100%' : '0%',
          transition: reducedMotion ? 'none' : holding ? `width ${holdMs}ms linear` : 'width 120ms ease-out',
        }}
      />
      {children}
    </button>
  )
}

function usePreviewFrame(previewPatch) {
  const containerRef = useRef(null)
  const frameRef = useRef(null)
  const [scale, setScale] = useState(0.25)
  const [loaded, setLoaded] = useState(false)
  const [loadVersion, setLoadVersion] = useState(0)

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined
    const update = () => {
      const width = node.clientWidth
      if (width > 0) setScale(width / 1920)
    }
    update()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const patchKey = useMemo(() => {
    if (!previewPatch) return ''
    try { return JSON.stringify(previewPatch) } catch { return String(Date.now()) }
  }, [previewPatch])

  useEffect(() => {
    if (!loaded || !previewPatch || typeof window === 'undefined') return
    const target = frameRef.current?.contentWindow
    if (!target) return
    try {
      target.postMessage({ type: 'broadcast-preview-patch', patch: previewPatch }, window.location.origin)
    } catch { /* frame preview belum siap */ }
  }, [loaded, loadVersion, patchKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const onLoad = useCallback(() => {
    setLoaded(true)
    setLoadVersion((value) => value + 1)
  }, [])

  return { containerRef, frameRef, scale, loaded, onLoad }
}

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

export function StudioMonitorsPanel({
  monitorContainerRef, monitorScale = 1, previewStageUrl, previewLoading, onPreviewLoaded,
  onReloadPreview, monitorBg = 'dark', onChangeMonitorBg, pgmExpanded, onTogglePgmExpanded,
  activeBlockingLabel, onCloseBlocking, onClearOverlays, stagedScene, previewLabel,
  hasPending = false, canTake = false, transitionLabel = 'Transisi', outputUnknown = false,
  streamActive = false, recordActive = false, programLabel = 'Program lokal',
  onTake, onCut, previewPatch, stageState, previewSynced = false, previewFrameUrl = '/overlay/stage?preview=1&pv=1',
}) {
  const pvw = usePreviewFrame(previewPatch || stageState || null)
  const previewIdle = previewSynced && !hasPending && !previewLabel && !stagedScene?.label
  const ExpandIcon = pgmExpanded ? Minimize2 : Maximize2
  const expandLabel = pgmExpanded ? 'Tutup Theater' : 'Perbesar Program'
  const selectedBg = monitorBg === 'wall' ? 'studio' : monitorBg
  const background = backgrounds.find(([id]) => id === selectedBg)?.[2] || backgrounds[0][2]

  const pvwText = previewLabel || stagedScene?.label || (previewIdle ? '= Program' : 'Belum dipilih')
  const pgmStatus = outputUnknown ? 'UNKNOWN' : streamActive ? 'ON AIR' : 'STANDBY'
  const monitorMax = pgmExpanded ? 'max-w-[calc(58dvh*16/9)]' : 'max-w-[calc(32dvh*16/9)] xl:max-w-[calc(34dvh*16/9)]'
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const onDown = (event) => { if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])

  return (
    <section aria-label="Monitor siaran" className="space-y-2 text-slate-900">
      <div className={`grid grid-cols-1 items-start gap-2 ${pgmExpanded ? '' : 'lg:grid-cols-2'}`}>
        <section aria-label="Preview" className={`${monitorCard} flex flex-col ${pgmExpanded ? 'hidden' : ''} ${previewIdle ? 'border-emerald-500/30' : 'border-emerald-500/70'}`}>
          <div className="mb-1.5 flex min-h-6 items-center gap-1.5">
            <h2 className={`min-w-0 truncate text-[11px] font-bold tracking-wide ${previewIdle ? 'text-emerald-700/70' : 'text-emerald-700'}`} title={pvwText}>
              <Eye size={12} className="mr-1 inline align-[-1px]" aria-hidden="true" />PVW · {pvwText}
            </h2>
          </div>
          <div ref={pvw.containerRef} aria-busy={!pvw.loaded} className={`relative mx-auto aspect-video w-full ${monitorMax} overflow-hidden rounded-lg bg-[#070B14] ring-1 ring-inset ring-slate-900/10`}>
            <iframe
              ref={pvw.frameRef}
              title="Preview siaran (belum tayang)"
              src={previewFrameUrl}
              onLoad={pvw.onLoad}
              tabIndex={-1}
              className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity motion-reduce:transition-none ${pvw.loaded ? 'opacity-100' : 'opacity-0'}`}
              style={{ width: 1920, height: 1080, transform: `scale(${pvw.scale})` }}
            />
            {!pvw.loaded && <span role="status" className="absolute inset-0 grid place-items-center text-xs font-medium text-slate-300">Memuat Preview…</span>}
            <SafeArea />
          </div>
        </section>

        <section aria-label="Program lokal" className={`${monitorCard} flex flex-col border-red-500/80`}>
          <div className="mb-1.5 flex min-h-6 items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="min-w-0 truncate text-[11px] font-bold tracking-wide text-red-700" title={`${programLabel} · ${pgmStatus}`}>
                <Monitor size={12} className="mr-1 inline align-[-1px]" aria-hidden="true" />PGM · {programLabel} · <span role="status" className={outputUnknown ? 'text-amber-700' : streamActive ? 'text-red-600' : 'text-slate-500'}>{pgmStatus}</span>
              </h2>
              {recordActive && <span role="status" className={`${pill} border-red-200 bg-red-50 py-0.5 text-red-700`}>REKAM</span>}
              {activeBlockingLabel && (
                <span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-amber-200 bg-amber-50 py-0.5 pl-1.5 pr-0.5 text-[10px] font-semibold text-amber-800">
                  <span className="truncate max-w-[110px]" title={activeBlockingLabel}>{activeBlockingLabel}</span>
                  <button type="button" aria-label="Tutup tampilan yang sedang tayang" onClick={onCloseBlocking} className={`rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-amber-700 ${focusRing}`}>Tutup</button>
                </span>
              )}
            </div>
            <div ref={menuRef} className="relative shrink-0">
              <button type="button" aria-label="Opsi monitor Program" title="Opsi monitor Program" aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} className={`inline-flex size-6 items-center justify-center rounded-md border ${focusRing} ${menuOpen ? 'border-slate-300 bg-slate-100 text-slate-900' : 'border-transparent text-slate-600 hover:bg-slate-100'}`}>
                <MoreHorizontal size={14} aria-hidden="true" />
              </button>
              {menuOpen && (
                <div role="group" aria-label="Opsi monitor Program" className="absolute right-0 top-full z-30 mt-1 w-56 space-y-2 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                  <div role="group" aria-label="Latar monitor Program" className="flex rounded-md border border-slate-200 bg-[#F4F6FA] p-0.5">
                    {backgrounds.map(([id, label]) => (
                      <button key={id} type="button" aria-pressed={selectedBg === id} onClick={() => onChangeMonitorBg?.(id)} className={`min-h-7 flex-1 rounded px-1.5 text-[11px] font-semibold transition-colors ${focusRing} ${selectedBg === id ? 'bg-white text-[#2538EB] shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => { onReloadPreview?.(); setMenuOpen(false) }} className={`${chip} ${chipNeutral} w-full justify-start`}>
                    <RotateCcw size={13} aria-hidden="true" /> Muat ulang
                  </button>
                  <button type="button" aria-pressed={pgmExpanded} onClick={() => { onTogglePgmExpanded?.(); setMenuOpen(false) }} className={`${chip} w-full justify-start ${pgmExpanded ? 'border-[#2538EB] bg-[#2538EB] text-white hover:bg-[#1D2FC7]' : chipNeutral}`}>
                    <ExpandIcon size={13} aria-hidden="true" /> {expandLabel}
                  </button>
                </div>
              )}
            </div>
          </div>
          <div ref={monitorContainerRef} aria-busy={previewLoading} className={`relative mx-auto aspect-video w-full ${monitorMax} overflow-hidden rounded-lg ring-1 ring-inset ring-slate-900/10 ${background}`}>
            {previewStageUrl && (
              <iframe title="Program siaran lokal" src={previewStageUrl} onLoad={onPreviewLoaded} tabIndex={-1} className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity motion-reduce:transition-none ${previewLoading ? 'opacity-0' : 'opacity-100'}`} style={{ width: 1920, height: 1080, transform: `scale(${monitorScale})` }} />
            )}
            <SafeArea />
            {previewLoading && <div role="status" className="absolute inset-0 z-20 grid place-content-center bg-[#070B14]/90 p-4"><span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200"><span aria-hidden="true" className="size-4 rounded-full border-2 border-blue-400/25 border-t-blue-400 motion-safe:animate-spin" />Memuat Program lokal</span></div>}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
        {onClearOverlays && (
          <button type="button" onClick={onClearOverlays} className={`${chip} ${chipNeutral}`}>Bersihkan grafis</button>
        )}
        <span className={`mr-auto inline-flex items-center gap-1.5 text-[11px] font-semibold ${hasPending ? 'text-emerald-700' : 'text-slate-500'}`} aria-live="polite">
          <span aria-hidden="true" className={`size-1.5 rounded-full ${hasPending ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          {hasPending ? `Siap di-Take · ${transitionLabel}` : 'Tidak ada perubahan di PVW'}
        </span>
        <button type="button" onClick={onTake} disabled={!canTake} title={canTake ? `Kirim PVW ke Program dengan ${transitionLabel}` : 'Tidak ada perubahan yang siap di-Take'} className={`inline-flex min-h-9 items-center justify-center rounded-lg bg-[#2538EB] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#1D2FC7] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none ${focusRing}`}>
          Take <span className="ml-1 font-medium opacity-80">· {transitionLabel}</span>
        </button>
        <HoldToConfirmButton onConfirm={onCut} disabled={!canTake} aria-label="Cut langsung ke Program (tahan untuk konfirmasi)" title="Potong langsung ke Program tanpa transisi" fillClassName="bg-red-950/40" className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}>
          <Scissors size={13} aria-hidden="true" /> Cut <span className="font-medium opacity-80">· tahan</span>
        </HoldToConfirmButton>
      </div>
    </section>
  )
}

export default StudioMonitorsPanel

