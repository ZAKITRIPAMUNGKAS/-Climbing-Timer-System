import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Camera,
  Check,
  Eye,
  EyeOff,
  Palette,
  RotateCcw,
  Sliders,
  Trash2,
  Upload
} from 'lucide-react'
import { BroadcastCameraFeed } from '../components/broadcast-stage/BroadcastCameraFeed'
import { BUILTIN_LUTS, parseCubeLut } from '../utils/lutProcessor'

const DEFAULT_LUT_CONFIG = {
  enabled: false,
  activeId: 'none',
  intensity: 1,
  exposure: 0,
  contrast: 1,
  saturation: 1
}

const PRESET_SWATCHES = {
  none: 'from-zinc-700 via-zinc-500 to-zinc-300',
  'broadcast-punch': 'from-slate-900 via-blue-600 to-amber-400',
  'cinematic-teal-orange': 'from-teal-700 via-cyan-600 to-orange-500',
  'vivid-outdoor': 'from-emerald-600 via-sky-500 to-yellow-400',
  'rec709-clean': 'from-neutral-800 via-neutral-500 to-neutral-100',
  'noir-mono': 'from-black via-zinc-500 to-white'
}

export default function BroadcastLutPage() {
  const [lutConfig, setLutConfig] = useState(DEFAULT_LUT_CONFIG)
  const [customLuts, setCustomLuts] = useState([])
  const [cameras, setCameras] = useState([])
  const [selectedCamId, setSelectedCamId] = useState('')
  const [showOriginal, setShowOriginal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const loadInitial = useCallback(async () => {
    try {
      const [stateRes, lutsRes] = await Promise.all([
        fetch('/api/broadcast/state', { cache: 'no-store' }),
        fetch('/api/broadcast/luts', { cache: 'no-store' })
      ])
      if (stateRes.ok) {
        const st = await stateRes.json()
        if (st?.cameraLut) {
          setLutConfig({ ...DEFAULT_LUT_CONFIG, ...st.cameraLut })
        }
        if (st?.layers?.camera?.deviceId && !selectedCamId) {
          setSelectedCamId(st.layers.camera.deviceId)
        }
      }
      if (lutsRes.ok) {
        const list = await lutsRes.json()
        setCustomLuts(Array.isArray(list) ? list : [])
      }
    } catch {
      // ignore initial fetch error
    }
  }, [selectedCamId])

  useEffect(() => {
    loadInitial()
  }, [loadInitial])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices.enumerateDevices()
      .then((devices) => {
        const videoInputs = devices.filter((d) => d.kind === 'videoinput')
        setCameras(videoInputs)
        setSelectedCamId((prev) => prev || videoInputs[0]?.deviceId || '')
      })
      .catch(() => {})
  }, [])

  const handleUploadCube = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setFeedback(null)
    try {
      const content = await file.text()
      parseCubeLut(content)
      const res = await fetch('/api/broadcast/luts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name: file.name, content })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah LUT')
      setCustomLuts((prev) => [data, ...prev])
      setLutConfig((prev) => ({ ...prev, enabled: true, activeId: data.id }))
      setFeedback({ type: 'success', text: `LUT "${data.name}" berhasil diunggah & dipilih.` })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'File .cube tidak valid' })
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteCustomLut = async (id, name) => {
    if (!window.confirm(`Hapus LUT "${name}"?`)) return
    try {
      const res = await fetch(`/api/broadcast/luts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      if (!res.ok) throw new Error('Gagal menghapus LUT')
      setCustomLuts((prev) => prev.filter((item) => item.id !== id))
      setLutConfig((prev) => (prev.activeId === id ? { ...prev, activeId: 'none' } : prev))
      setFeedback({ type: 'success', text: `LUT "${name}" dihapus.` })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    }
  }

  const handleApplyLive = async () => {
    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/broadcast/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ cameraLut: lutConfig })
      })
      if (!res.ok) throw new Error('Gagal menyimpan pengaturan LUT ke server')
      setFeedback({ type: 'success', text: 'LUT kamera berhasil diterapkan ke Broadcast Live & OBS!' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const handleResetGrading = () => {
    setLutConfig((prev) => ({
      ...prev,
      intensity: 1,
      exposure: 0,
      contrast: 1,
      saturation: 1
    }))
  }

  const previewConfig = showOriginal ? { ...lutConfig, enabled: false } : lutConfig

  return (
    <div className="min-h-screen bg-[#0B0D11] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-[#262A32] bg-[#12151B]/95 px-5 py-3.5 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/broadcast-control"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333B] bg-[#181C24] px-3 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
            >
              <ArrowLeft size={14} />
              Broadcast Studio
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white sm:text-lg">
                <Palette size={18} className="text-amber-400" />
                Camera Color Grading &amp; LUTs (.cube)
              </h1>
              <p className="text-xs text-zinc-400">
                Proses input kamera dengan 3D LUT secara real-time sebelum tampil di OBS &amp; Broadcast Overlay.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLutConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                lutConfig.enabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-[#2F333B] bg-[#181C24] text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <span className={`size-2 rounded-full ${lutConfig.enabled ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
              {lutConfig.enabled ? 'LUT AKTIF' : 'BYPASS'}
            </button>
            <button
              type="button"
              onClick={handleApplyLive}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition-colors hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
            >
              <Check size={14} />
              {saving ? 'Menyimpan...' : 'Terapkan ke Broadcast Live'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 p-6 lg:grid-cols-12">
        {/* Left: Live Camera Preview */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-[#2A2D34] bg-[#14171D] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera size={15} className="text-amber-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Live Preview Kamera ({showOriginal ? 'Original / Before' : lutConfig.enabled ? 'Processed / After LUT' : 'Bypass'})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedCamId}
                  onChange={(e) => setSelectedCamId(e.target.value)}
                  className="rounded border border-[#2F333B] bg-[#0D0F13] px-2.5 py-1 text-xs text-zinc-200"
                >
                  {cameras.length === 0 ? (
                    <option value="">Kamera Default</option>
                  ) : (
                    cameras.map((cam, idx) => (
                      <option key={cam.deviceId || idx} value={cam.deviceId}>
                        {cam.label || `Kamera ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => setShowOriginal((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    showOriginal
                      ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                      : 'border-[#2F333B] bg-[#0D0F13] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {showOriginal ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showOriginal ? 'Lihat Hasil LUT' : 'Bandingkan Asli'}
                </button>
              </div>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#2A2D34] bg-black">
              <BroadcastCameraFeed
                deviceId={selectedCamId}
                lutConfig={previewConfig}
                className="h-full w-full"
              />
              <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-100 backdrop-blur-sm">
                <span className={`size-1.5 rounded-full ${showOriginal ? 'bg-zinc-400' : lutConfig.enabled ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
                {showOriginal ? 'ORIGINAL' : lutConfig.enabled ? 'LUT ACTIVE' : 'BYPASS'}
              </div>
            </div>

            {feedback && (
              <p
                className={`mt-3 rounded-md border px-3 py-2 text-xs font-medium ${
                  feedback.type === 'error'
                    ? 'border-red-500/40 bg-red-500/10 text-red-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>

          {/* Fine-Tuning Sliders */}
          <div className="rounded-xl border border-[#2A2D34] bg-[#14171D] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
                <Sliders size={14} className="text-amber-400" />
                Fine-Tuning Color Grading
              </h2>
              <button
                type="button"
                onClick={handleResetGrading}
                className="inline-flex items-center gap-1 rounded border border-[#2F333B] px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-zinc-500 cursor-pointer"
              >
                <RotateCcw size={12} />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Intensitas LUT</span>
                  <span className="font-mono text-amber-300">{Math.round((lutConfig.intensity ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={lutConfig.intensity ?? 1}
                  onChange={(e) => setLutConfig((p) => ({ ...p, intensity: Number(e.target.value) }))}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Exposure (EV)</span>
                  <span className="font-mono text-amber-300">{(lutConfig.exposure ?? 0).toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-1.5"
                  max="1.5"
                  step="0.05"
                  value={lutConfig.exposure ?? 0}
                  onChange={(e) => setLutConfig((p) => ({ ...p, exposure: Number(e.target.value) }))}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Contrast</span>
                  <span className="font-mono text-amber-300">{Math.round((lutConfig.contrast ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.6"
                  step="0.02"
                  value={lutConfig.contrast ?? 1}
                  onChange={(e) => setLutConfig((p) => ({ ...p, contrast: Number(e.target.value) }))}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Saturation</span>
                  <span className="font-mono text-amber-300">{Math.round((lutConfig.saturation ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1.8"
                  step="0.02"
                  value={lutConfig.saturation ?? 1}
                  onChange={(e) => setLutConfig((p) => ({ ...p, saturation: Number(e.target.value) }))}
                  className="w-full accent-amber-400"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Right: Upload .cube + Preset & Custom LUTs */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[#2A2D34] bg-[#14171D] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Upload File LUT (.cube)
              </h2>
              <label className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-white cursor-pointer">
                <Upload size={13} />
                {uploading ? 'Mengunggah...' : 'Pilih File .cube'}
                <input
                  type="file"
                  accept=".cube"
                  onChange={handleUploadCube}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-[11px] text-zinc-400">
              Mendukung standar 3D LUT `.cube` (ukuran 17×17×17, 33×33×33, atau 65×65×65).
            </p>
          </div>

          {customLuts.length > 0 && (
            <div className="rounded-xl border border-[#2A2D34] bg-[#14171D] p-4">
              <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
                Custom LUTs Tersimpan
              </h2>
              <div className="space-y-2">
                {customLuts.map((lut) => {
                  const selected = lutConfig.activeId === lut.id
                  return (
                    <div
                      key={lut.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        selected
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-[#2A2D34] bg-[#0D0F13]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setLutConfig((p) => ({ ...p, enabled: true, activeId: lut.id }))}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-xs font-bold text-white">{lut.name}</div>
                        <div className="text-[11px] text-zinc-400">
                          3D LUT {lut.size ? `${lut.size}³` : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomLut(lut.id, lut.name)}
                        className="rounded p-1.5 text-zinc-400 hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                        title="Hapus LUT"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#2A2D34] bg-[#14171D] p-4">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
              Preset Broadcast Bawaan
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BUILTIN_LUTS.map((preset) => {
                const selected = lutConfig.activeId === preset.id
                const swatch = PRESET_SWATCHES[preset.id] || 'from-zinc-700 to-zinc-400'
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setLutConfig((p) => ({
                        ...p,
                        enabled: preset.id !== 'none',
                        activeId: preset.id
                      }))
                    }
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-[#2A2D34] bg-[#0D0F13] hover:border-zinc-500'
                    }`}
                  >
                    <div className={`mb-2 h-2 w-full rounded-full bg-gradient-to-r ${swatch}`} />
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-white">{preset.name}</span>
                      {selected && <Check size={13} className="shrink-0 text-amber-400" />}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-400">{preset.description}</p>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
