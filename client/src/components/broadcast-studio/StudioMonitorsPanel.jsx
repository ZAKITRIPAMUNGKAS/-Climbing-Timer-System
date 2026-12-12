import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, Maximize2, Minimize2, Monitor, RotateCcw, Scissors, Zap } from 'lucide-react'
import { normalizeStingerSpeed, resolveStingerTiming } from '../../lib/broadcastMotion'

const BACKGROUNDS = [
  ['dark', 'Gelap', 'bg-[#0C0D10]'],
  ['studio', 'Dinding', 'bg-[#16181D] bg-[url(/simwall.jpg)] bg-cover bg-center'],
  ['chroma', 'Hijau', 'bg-[#00FF00]']
]

const TRANSITION_OPTIONS = [
  ['cut', 'Cut (Tanpa Transisi)'],
  ['diagonal-wipe', 'Diagonal Wipe · Editorial'],
  ['vertical-shutter', 'Vertical Shutter · 6 Kolom'],
  ['center-split', 'Center Split · Monolit'],
  ['kinetic-slam', 'Kinetic Slam · Drop'],
  ['peak-reveal', 'Peak Reveal · Tebing'],
  ['fade', 'Fade · Matte Dissolve']
]

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300'
const CORNER = 'absolute size-[clamp(8px,3%,24px)] border-white/35'
// Header & footer PVW/PGM sama tinggi supaya kedua monitor sejajar
const MONITOR_HEADER = 'flex h-7 items-center justify-between gap-2'
const MONITOR_FOOTER = 'mt-auto flex min-h-7 items-center justify-between gap-2 border-t border-[#242730] pt-2'
const STATUS_CHIP =
  'inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider'

export const HOLD_TO_CONFIRM_MS = 600

export function HoldToConfirmButton({
  onConfirm,
  holdMs = HOLD_TO_CONFIRM_MS,
  disabled = false,
  className = '',
  fillClassName = 'bg-white/30',
  title,
  children,
  ...rest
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
          transition: reducedMotion ? 'none' : holding ? `width ${holdMs}ms linear` : 'width 120ms ease-out'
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
    try {
      return JSON.stringify(previewPatch)
    } catch {
      return String(Date.now())
    }
  }, [previewPatch])

  useEffect(() => {
    if (!loaded || !previewPatch || typeof window === 'undefined') return
    const target = frameRef.current?.contentWindow
    if (!target) return
    try {
      target.postMessage({ type: 'broadcast-preview-patch', patch: previewPatch }, window.location.origin)
    } catch {
      // frame preview belum siap
    }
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
      <span className={`${CORNER} left-0 top-0 border-l border-t`} />
      <span className={`${CORNER} right-0 top-0 border-r border-t`} />
      <span className={`${CORNER} bottom-0 left-0 border-b border-l`} />
      <span className={`${CORNER} bottom-0 right-0 border-b border-r`} />
    </div>
  )
}

export function StudioMonitorsPanel({
  monitorContainerRef,
  monitorScale = 1,
  previewStageUrl,
  previewLoading,
  onPreviewLoaded,
  onReloadPreview,
  monitorBg = 'dark',
  onChangeMonitorBg,
  pgmExpanded,
  onTogglePgmExpanded,
  activeBlockingLabel,
  onCloseBlocking,
  onClearOverlays,
  undoClearAvailable = false,
  onUndoClear,
  execMode = 'direct',
  onChangeExecMode,
  transitionMode = 'stinger',
  transitionStyle = 'diagonal-wipe',
  transitionSpeed = 'normal',
  onChangeTransition,
  onChangeTransitionSpeed,
  onTriggerStinger,
  stagedScene,
  previewLabel,
  hasPending = false,
  canTake = false,
  transitionLabel = 'Stinger',
  outputUnknown = false,
  streamActive = false,
  recordActive = false,
  programLabel = 'Utama',
  onTake,
  onCut,
  onCancelPreview,
  previewPatch,
  stageState,
  previewSynced = false,
  previewFrameUrl = '/overlay/stage?preview=1&pv=1',
  currentObsScene = '',
  obsConnected = false,
  socketConnected = true,
  programFooterExtra = null
}) {
  const isPreviewMode = execMode === 'preview-take'
  const pvw = usePreviewFrame(isPreviewMode ? (previewPatch || stageState || null) : null)
  const previewIdle = previewSynced && !hasPending && !previewLabel && !stagedScene?.label
  const ExpandIcon = pgmExpanded ? Minimize2 : Maximize2
  const expandLabel = pgmExpanded ? 'Ukuran Normal' : 'Perbesar Monitor'
  const selectedBg = monitorBg === 'wall' ? 'studio' : monitorBg
  const background = BACKGROUNDS.find(([id]) => id === selectedBg)?.[2] || BACKGROUNDS[0][2]

  const pvwText = previewLabel || stagedScene?.label || (previewIdle ? '= Program' : 'Belum dipilih')
  const pgmStatus = outputUnknown ? 'OBS ?' : streamActive ? 'ON AIR' : 'STANDBY'
  const activeTransitionValue = transitionMode === 'cut' ? 'cut' : transitionStyle

  return (
    <section aria-label="Monitor dan eksekusi siaran" className="space-y-2 text-zinc-100">
      <div className={`grid grid-cols-1 items-stretch gap-2 ${isPreviewMode && !pgmExpanded ? 'lg:grid-cols-2' : ''}`}>
        {isPreviewMode && !pgmExpanded && (
          <section
            aria-label="Preview"
            className={`flex min-w-0 flex-col gap-2 rounded-lg border bg-[#16181D] p-2 ${
              previewIdle ? 'border-[#16A34A]/40' : 'border-[#16A34A]'
            }`}
          >
            <div className={MONITOR_HEADER}>
              <h2
                className={`min-w-0 truncate text-xs font-bold tracking-wide ${
                  previewIdle ? 'text-emerald-300/75' : 'text-emerald-400'
                }`}
                title={pvwText}
              >
                <Eye size={13} className="mr-1.5 inline align-[-2px]" aria-hidden="true" />
                PVW · {pvwText}
              </h2>
              {hasPending && (
                <span className="shrink-0 rounded bg-[#16A34A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  SIAP TAKE
                </span>
              )}
            </div>
            <div
              ref={pvw.containerRef}
              aria-busy={!pvw.loaded}
              className="relative aspect-video w-full overflow-hidden rounded border border-[#262932] bg-[#0C0D10]"
            >
              <iframe
                ref={pvw.frameRef}
                title="Preview siaran (belum tayang)"
                src={previewFrameUrl}
                onLoad={pvw.onLoad}
                tabIndex={-1}
                className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity motion-reduce:transition-none ${
                  pvw.loaded ? 'opacity-100' : 'opacity-0'
                }`}
                style={{ width: 1920, height: 1080, transform: `scale(${pvw.scale})` }}
              />
              {!pvw.loaded && (
                <span role="status" className="absolute inset-0 grid place-items-center text-xs font-medium text-zinc-400">
                  Memuat Preview…
                </span>
              )}
              <SafeArea />
            </div>
            <div className={MONITOR_FOOTER}>
              <span className="truncate text-[11px] text-zinc-400">
                {hasPending ? 'Belum tayang — tekan Take (Alt+T) untuk menayangkan' : 'Preview sama dengan Program'}
              </span>
            </div>
          </section>
        )}

        {/* Program Monitor */}
        <section
          aria-label="Program siaran"
          className={`flex min-w-0 flex-col gap-2 rounded-lg border bg-[#16181D] p-2 ${
            streamActive ? 'border-[#DC2626]' : 'border-[#262932]'
          }`}
        >
          <div className={MONITOR_HEADER}>
            <h2 className="flex min-w-0 items-center gap-1.5 text-xs font-bold tracking-wide text-zinc-100">
              <Monitor size={13} className={streamActive ? 'text-[#EF4444]' : 'text-zinc-400'} aria-hidden="true" />
              <span className="truncate" title={programLabel}>
                PGM · {programLabel}
              </span>
              {recordActive && (
                <span className="shrink-0 rounded border border-[#DC2626] bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-bold text-red-200">
                  REC
                </span>
              )}
            </h2>

            <div className="flex shrink-0 items-center gap-1.5">
              <div
                role="group"
                aria-label="Latar belakang monitor"
                className="inline-flex rounded-md border border-[#242730] bg-[#0C0D10] p-0.5"
              >
                {BACKGROUNDS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selectedBg === id}
                    onClick={() => onChangeMonitorBg?.(id)}
                    className={`min-h-6 rounded border px-2 text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                      selectedBg === id
                        ? 'border-[#3C4252] bg-[#272B35] text-white'
                        : 'border-transparent text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onReloadPreview}
                title="Muat ulang layar output"
                aria-label="Muat ulang layar output"
                className={`inline-flex size-7 items-center justify-center rounded-md border border-[#2C303A] bg-[#0C0D10] text-zinc-300 hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
              >
                <RotateCcw size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={pgmExpanded}
                onClick={onTogglePgmExpanded}
                title={expandLabel}
                aria-label={expandLabel}
                className={`inline-flex size-7 items-center justify-center rounded-md border cursor-pointer transition-colors ${FOCUS_RING} ${
                  pgmExpanded
                    ? 'border-[#3C4252] bg-[#272B35] text-white'
                    : 'border-[#2C303A] bg-[#0C0D10] text-zinc-300 hover:border-zinc-500 hover:text-white'
                }`}
              >
                <ExpandIcon size={13} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={monitorContainerRef}
            aria-busy={previewLoading}
            className={`relative aspect-video w-full overflow-hidden rounded border border-[#2A2D34] ${background}`}
          >
            {previewStageUrl && (
              <iframe
                title="Monitor Program siaran"
                src={previewStageUrl}
                onLoad={onPreviewLoaded}
                tabIndex={-1}
                className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 transition-opacity motion-reduce:transition-none ${
                  previewLoading ? 'opacity-0' : 'opacity-100'
                }`}
                style={{ width: 1920, height: 1080, transform: `scale(${monitorScale})` }}
              />
            )}
            <SafeArea />
            {previewLoading && (
              <div role="status" className="absolute inset-0 z-20 grid place-content-center bg-[#0E0F12]/90 p-4">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <span
                    aria-hidden="true"
                    className="size-4 rounded-full border-2 border-zinc-600 border-t-zinc-200 motion-safe:animate-spin"
                  />
                  Memuat Program siaran…
                </span>
              </div>
            )}
          </div>

          <div className={MONITOR_FOOTER}>
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className={`${STATUS_CHIP} ${
                  streamActive
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : outputUnknown
                    ? 'border-[#D97706]/60 bg-[#D97706]/15 text-amber-300'
                    : 'border-[#2F333B] bg-[#0E0F12] text-zinc-200'
                }`}
              >
                STREAM: {pgmStatus}
              </span>
              <span
                className={`${STATUS_CHIP} ${
                  socketConnected
                    ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-emerald-300'
                    : 'border-[#D97706]/60 bg-[#D97706]/15 text-amber-300'
                }`}
              >
                OVERLAY: {socketConnected ? 'LIVE' : 'OFFLINE'}
              </span>
              {obsConnected && currentObsScene && (
                <span className={`${STATUS_CHIP} min-w-0 border-[#2F333B] bg-[#0E0F12] text-zinc-300`}>
                  <span className="truncate">OBS: {currentObsScene}</span>
                </span>
              )}
            </div>
            {activeBlockingLabel && (
              <span className="inline-flex min-w-0 shrink items-center gap-1.5 rounded border border-[#D97706]/50 bg-[#D97706]/15 py-0.5 pl-2 pr-1 text-[11px] font-semibold text-amber-200">
                <span className="truncate">Menutup layar: {activeBlockingLabel}</span>
                <button
                  type="button"
                  onClick={onCloseBlocking}
                  className={`shrink-0 rounded bg-[#D97706] px-1.5 py-0.5 text-[10px] font-bold text-zinc-950 hover:bg-amber-400 cursor-pointer ${FOCUS_RING}`}
                >
                  Tutup
                </button>
              </span>
            )}
          </div>
          {programFooterExtra && <div className="border-t border-[#242730] pt-2">{programFooterExtra}</div>}
        </section>
      </div>

      {/* Action Bar Terpadu ala Switcher Desk */}
      <div className="space-y-2 rounded-lg border border-[#262932] bg-[#16181D] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Mode eksekusi siaran"
            className="inline-flex rounded-md border border-[#242730] bg-[#0C0D10] p-0.5"
          >
            <button
              type="button"
              aria-pressed={execMode === 'direct'}
              onClick={() => onChangeExecMode?.('direct')}
              className={`min-h-8 rounded border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                execMode === 'direct'
                  ? 'border-[#16A34A]/60 bg-[#16A34A]/20 text-emerald-200'
                  : 'border-transparent text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Langsung (1-Klik)
            </button>
            <button
              type="button"
              aria-pressed={execMode === 'preview-take'}
              onClick={() => onChangeExecMode?.('preview-take')}
              className={`min-h-8 rounded border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                execMode === 'preview-take'
                  ? 'border-[#3C4252] bg-[#272B35] text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Preview → Take
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Gaya transisi"
              value={activeTransitionValue}
              onChange={(event) => onChangeTransition?.(event.target.value)}
              className={`min-h-8 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-xs font-semibold text-zinc-200 ${FOCUS_RING}`}
            >
              {TRANSITION_OPTIONS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Kecepatan transisi"
              disabled={transitionMode === 'cut'}
              value={normalizeStingerSpeed(transitionSpeed)}
              onChange={(event) => onChangeTransitionSpeed?.(event.target.value)}
              className={`min-h-8 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2 text-xs font-semibold text-zinc-200 disabled:opacity-45 ${FOCUS_RING}`}
            >
              {[
                ['fast', 'Cepat'],
                ['normal', 'Normal'],
                ['cinematic', 'Lambat']
              ].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                  {transitionMode !== 'cut' ? ` (${resolveStingerTiming(transitionStyle, id).totalMs}ms)` : ''}
                </option>
              ))}
            </select>
            {onTriggerStinger && (
              <button
                type="button"
                onClick={onTriggerStinger}
                title="Putar animasi stinger langsung di Program sekarang"
                className={`inline-flex min-h-8 items-center gap-1 rounded-md border border-[#D97706]/50 bg-[#D97706]/10 px-2.5 text-xs font-bold text-amber-200 hover:bg-[#D97706]/20 cursor-pointer ${FOCUS_RING}`}
              >
                <Zap size={12} className="text-amber-400" aria-hidden="true" />
                Stinger PGM
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#242730] pt-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                !isPreviewMode ? 'text-zinc-400' : hasPending ? 'text-emerald-400' : 'text-zinc-400'
              }`}
              aria-live="polite"
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${isPreviewMode && hasPending ? 'bg-[#16A34A]' : 'bg-zinc-600'}`}
              />
              {!isPreviewMode ? 'Mode 1-Klik' : hasPending ? 'Siap di-Take' : 'Sinkron'}
            </span>
            {isPreviewMode && hasPending && onCancelPreview && (
              <button
                type="button"
                onClick={onCancelPreview}
                className={`min-h-8 rounded-md border border-[#2F333B] bg-[#0E0F12] px-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white cursor-pointer ${FOCUS_RING}`}
              >
                Batalkan
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTake}
              disabled={!isPreviewMode || !canTake}
              title={
                !isPreviewMode
                  ? 'Aktifkan mode Preview → Take untuk menggunakan Take'
                  : canTake
                  ? `Tayangkan Preview ke Program (${transitionLabel}) — Alt+T`
                  : 'Pilih scene atau ubah elemen untuk di-Take'
              }
              className={`inline-flex min-h-9 items-center justify-center rounded-md bg-zinc-100 px-3.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
            >
              Take <span className="ml-1.5 rounded bg-zinc-900/15 px-1.5 py-0.5 text-[10px] font-mono">Alt+T</span>
            </button>
            <button
              type="button"
              onClick={onCut}
              disabled={!isPreviewMode || !canTake}
              aria-label="Cut langsung ke Program"
              title={
                !isPreviewMode
                  ? 'Aktifkan mode Preview → Take untuk menggunakan Cut'
                  : 'Potong langsung ke Program tanpa animasi (1-Klik)'
              }
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-[#DC2626] px-3 text-xs font-bold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer ${FOCUS_RING}`}
            >
              <Scissors size={13} aria-hidden="true" /> Cut
            </button>

            {onClearOverlays && (
              <>
                <span aria-hidden="true" className="mx-0.5 hidden h-6 w-px bg-[#2A2D34] sm:inline-block" />
                <HoldToConfirmButton
                  onConfirm={onClearOverlays}
                  aria-label="Bersihkan semua overlay di layar (tahan untuk konfirmasi)"
                  title="Sembunyikan semua elemen grafis di layar Program"
                  fillClassName="bg-[#D97706]/35"
                  className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-[#D97706]/50 bg-[#D97706]/10 px-3 text-xs font-bold text-amber-200 transition-colors hover:bg-[#D97706]/20 cursor-pointer ${FOCUS_RING}`}
                >
                  Bersihkan Layar · tahan
                </HoldToConfirmButton>
              </>
            )}
          </div>
        </div>
      </div>

      {undoClearAvailable && onUndoClear && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-[#D97706]/60 bg-[#D97706]/15 px-3.5 py-2 text-xs text-amber-100"
        >
          <span className="font-semibold">Semua overlay dibersihkan dari layar Program.</span>
          <button
            type="button"
            onClick={onUndoClear}
            className={`rounded-md bg-[#D97706] px-3 py-1 text-xs font-bold text-zinc-950 hover:bg-amber-400 cursor-pointer ${FOCUS_RING}`}
          >
            Urungkan
          </button>
        </div>
      )}
    </section>
  )
}

export default StudioMonitorsPanel
