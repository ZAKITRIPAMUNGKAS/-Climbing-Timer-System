import { useState, useMemo, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Check, Radio, ChevronDown, Monitor } from 'lucide-react'
import ModalDialog from './ModalDialog'

/**
 * Fallback copy helper for insecure HTTP contexts (e.g. local LAN IP access).
 */
function legacyCopy(text) {
  const previousFocus = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text })
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0'
  document.body.append(field)
  field.select()
  try {
    return document.execCommand('copy')
  } finally {
    field.remove()
    previousFocus?.focus({ preventScroll: true })
  }
}

async function copyTextToClipboard(text) {
  if (!text) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
    throw new Error('Clipboard API unavailable')
  } catch {
    return legacyCopy(text)
  }
}

function buildOverlayUrl(origin, path, chromaKey) {
  if (!chromaKey) return `${origin}${path}`
  return `${origin}${path}?chroma=true`
}

/**
 * ObsOverlayLinks - Provides the unified Master Stage OBS Browser Source URL.
 */
function ObsOverlayLinks({ lockedEvent = null }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const [chromaKey, setChromaKey] = useState(false)
  const [stageCopied, setStageCopied] = useState(false)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const masterStageUrl = useMemo(() => {
    return buildOverlayUrl(origin, '/overlay/stage', chromaKey)
  }, [origin, chromaKey])

  const handleCopyStage = async () => {
    const ok = await copyTextToClipboard(masterStageUrl)
    if (!ok) return
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    setStageCopied(true)
    copyTimerRef.current = setTimeout(() => {
      setStageCopied(false)
    }, 2000)
  }

  return (
    <div className="space-y-3">
      {/* URL Row */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-medium text-slate-700">
            {lockedEvent ? (
              <span>
                Event aktif: <strong className="text-slate-900">{lockedEvent.competition.name}</strong>{' '}
                <span className="text-slate-500 admin-num">(ID #{lockedEvent.competition.id})</span>
              </span>
            ) : (
              <span>Master Stage Overlay (Speed, Boulder, Sponsor, Replay &amp; Stinger)</span>
            )}
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={chromaKey}
              onChange={(e) => setChromaKey(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Green screen</span>
            <code className="bg-white border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[11px]">
              ?chroma=true
            </code>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            readOnly
            value={masterStageUrl}
            aria-label="URL Master Stage Overlay"
            onClick={(e) => e.target.select()}
            className="flex-1 min-w-0 min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-800"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyStage}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                stageCopied
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
              }`}
            >
              {stageCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{stageCopied ? 'Tersalin' : 'Salin URL'}</span>
            </button>
            <Link
              to="/dashboard/broadcast-control"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <Radio size={14} aria-hidden="true" />
              <span>Buka Studio</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Collapsible OBS Guide */}
      <details className="group rounded-lg border border-slate-200 bg-white">
        <summary className="flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer list-none select-none hover:bg-slate-50 rounded-lg">
          <span>Panduan Pengaturan OBS Studio (1920 × 1080)</span>
          <ChevronDown size={15} className="text-slate-500 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="px-3.5 pb-3.5 pt-1 text-xs text-slate-600 space-y-1 list-decimal list-inside border-t border-slate-100">
          <li>Tambahkan source baru di OBS Studio: <strong>Browser Source</strong>.</li>
          <li>Klik <strong>Salin URL</strong> di atas lalu tempel ke kolom URL.</li>
          <li>
            Atur Width <code className="bg-slate-100 px-1 rounded">1920</code> dan Height{' '}
            <code className="bg-slate-100 px-1 rounded">1080</code>.
          </li>
          <li>
            Centang <em>Shutdown source when not visible</em> dan <em>Refresh browser when scene becomes active</em>.
          </li>
        </ol>
      </details>
    </div>
  )
}

/**
 * Modal wrapper for copying OBS Overlay link directly from a specific event card.
 */
export function EventOverlayModal({ isOpen, onClose, event }) {
  if (!event) return null

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={`Tautan OBS Overlay — ${event.competition.name}`}
      subtitle={`Atur event #${event.competition.id} (${event.type === 'speed' ? 'Speed Climbing' : 'Boulder'}) lewat Studio Siaran menggunakan 1 URL Master Stage`}
      icon={<Monitor className="text-slate-700 shrink-0" size={20} />}
      maxWidthClass="max-w-4xl"
      labelledBy="event-overlay-modal-title"
    >
      <ObsOverlayLinks lockedEvent={event} />
    </ModalDialog>
  )
}

export default ObsOverlayLinks
