import { useState, useMemo, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Monitor, Copy, Check, Sparkles, Radio } from 'lucide-react'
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
    <div className="space-y-4">
      {/* Top Bar: Active Event Badge (when locked) + Chroma Key Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-gray-50 rounded-lg border border-gray-200">
        {lockedEvent ? (
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Sparkles size={16} className="text-indigo-600 flex-shrink-0" />
            <span>
              Event aktif:{' '}
              <strong className="text-gray-900">{lockedEvent.competition.name}</strong>{' '}
              <span className="text-xs text-gray-500">(ID #{lockedEvent.competition.id})</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
            <Sparkles size={16} className="text-indigo-600 flex-shrink-0" />
            <span>Semua overlay Speed &amp; Boulder kini terpusat di <strong>Master Stage Overlay</strong>.</span>
          </div>
        )}

        {/* Chroma Key Toggle */}
        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-gray-700 bg-white px-3 py-2 rounded-lg border border-gray-200 self-start sm:self-auto">
          <input
            type="checkbox"
            checked={chromaKey}
            onChange={(e) => setChromaKey(e.target.checked)}
            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
          />
          <span>Green Screen (</span>
          <code className="bg-green-100 text-green-800 px-1 rounded">?chroma=true</code>
          <span>)</span>
        </label>
      </div>

      {/* Master Stage All-in-One Overlay */}
      <div className="p-4 rounded-xl bg-slate-950 text-white border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase tracking-wider">
              <Radio size={11} />
              ALL-IN-ONE STAGE
            </span>
            <h3 className="text-sm font-bold text-white">
              Master Stage Overlay (Split-Screen + Sponsor + Replay + Stinger)
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            Cukup 1 URL di OBS Browser Source, lalu atur event aktif, tampil/sembunyi, split screen, sponsor, dan replay dari Broadcast Control Desk.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[540px]">
          <input
            type="text"
            readOnly
            value={masterStageUrl}
            aria-label="URL Master Stage Overlay"
            onClick={(e) => e.target.select()}
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-md font-mono text-cyan-300"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyStage}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-white text-xs font-bold rounded-md transition-colors cursor-pointer ${
                stageCopied ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-cyan-600 hover:bg-cyan-500'
              }`}
            >
              {stageCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{stageCopied ? 'Copied' : 'Copy Stage'}</span>
            </button>
            <Link
              to="/dashboard/broadcast-control"
              className="px-3 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-md transition-colors whitespace-nowrap"
            >
              Buka Control Desk
            </Link>
          </div>
        </div>
      </div>

      {/* OBS Usage Instructions */}
      <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h3 className="font-semibold text-gray-900 mb-2 text-sm">Cara Pakai di OBS Studio:</h3>
        <ol className="text-xs text-gray-600 space-y-1 list-decimal list-inside">
          <li>Buka OBS Studio lalu tambahkan source baru: <strong>Browser Source</strong></li>
          <li>Klik <strong>Copy Stage</strong> pada link Master Stage Overlay di atas lalu tempel ke kolom URL</li>
          <li>Atur Width: <code className="bg-gray-200 px-1 rounded">1920</code>, Height: <code className="bg-gray-200 px-1 rounded">1080</code></li>
          <li>Centang <em>Shutdown source when not visible</em> dan <em>Refresh browser when scene becomes active</em></li>
        </ol>
      </div>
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
      title={`OBS Overlay Links — ${event.competition.name}`}
      subtitle={`Atur event #${event.competition.id} (${event.type === 'speed' ? 'Speed Climbing' : 'Boulder'}) lewat Broadcast Control Desk menggunakan 1 URL Master Stage`}
      icon={<Monitor className="text-indigo-600 flex-shrink-0" size={22} />}
      maxWidthClass="max-w-5xl"
      labelledBy="event-overlay-modal-title"
    >
      <ObsOverlayLinks lockedEvent={event} />
    </ModalDialog>
  )
}

export default ObsOverlayLinks
