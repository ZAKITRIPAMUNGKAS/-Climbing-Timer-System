import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Server,
  Terminal,
  X,
  Zap
} from 'lucide-react'

const LOCAL_STUDIO_URL = 'http://localhost:3000/dashboard/broadcast-control'
const LOCAL_HEALTH_URL = 'http://localhost:3000/api/health'
const NODE_DOWNLOAD_URL = 'https://nodejs.org/en/download/prebuilt-installer'
const LAUNCHER_DOWNLOAD_URL = '/downloads/JALANKAN-SERVER-LOKAL.bat'

export function LocalServerModal({ open, onClose }) {
  const [status, setStatus] = useState('checking') // 'checking' | 'online' | 'offline' | 'already-local'
  const [copiedCmd, setCopiedCmd] = useState(false)

  const checkLocalServer = useCallback(async () => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname
      if (host === 'localhost' || host === '127.0.0.1') {
        setStatus('already-local')
        return
      }
    }
    setStatus('checking')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1600)
    try {
      const res = await fetch(LOCAL_HEALTH_URL, { signal: controller.signal, mode: 'cors' })
      clearTimeout(timer)
      setStatus(res.ok ? 'online' : 'offline')
    } catch {
      clearTimeout(timer)
      setStatus('offline')
    }
  }, [])

  useEffect(() => {
    if (open) checkLocalServer()
  }, [open, checkLocalServer])

  if (!open) return null

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText('node server.js')
      setCopiedCmd(true)
      setTimeout(() => setCopiedCmd(false), 2000)
    } catch {}
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-zinc-100 [color-scheme:dark]"
      role="dialog"
      aria-modal="true"
      aria-label="Mode Server Lokal Anti-Lag"
    >
      <div className="w-full max-w-lg rounded-lg border border-[#2F333B] bg-[#181A1E] shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2A2D34] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-content-center rounded-md border border-[#2F333B] bg-[#0E0F12] text-zinc-200">
              <Server size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Mode Server Lokal (Anti-Lag)</h3>
              <p className="text-xs text-zinc-400">Latensi &lt; 20 ms via Wi-Fi / LAN venue tanpa internet</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-[#1F2228] hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {status === 'already-local' && (
            <div className="rounded-md border border-[#16A34A]/50 bg-[#16A34A]/15 p-4 flex items-start gap-3">
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-100 space-y-1">
                <div className="font-bold">Kamu sudah berada di Server Lokal!</div>
                <p className="text-emerald-200/80">WebSocket lokal aktif langsung di laptop ini dengan latensi tercepat.</p>
              </div>
            </div>
          )}

          {status === 'checking' && (
            <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-4 flex items-center gap-3 text-xs text-zinc-300">
              <RefreshCw size={16} className="animate-spin text-zinc-200" />
              Mengecek apakah server lokal (localhost:3000) sudah berjalan...
            </div>
          )}

          {status === 'online' && (
            <div className="rounded-md border border-[#16A34A]/50 bg-[#16A34A]/15 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-100">
                  <div className="font-bold">Server Lokal Terdeteksi Aktif!</div>
                  <p className="mt-0.5 text-emerald-200/80">Klik tombol di bawah untuk langsung pindah ke Broadcast Studio lokal.</p>
                </div>
              </div>
              <a
                href={LOCAL_STUDIO_URL}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] hover:bg-[#15803D] py-2.5 text-xs font-bold text-white"
              >
                <Zap size={14} /> Buka Studio Lokal (http://localhost:3000)
              </a>
            </div>
          )}

          {status === 'offline' && (
            <div className="space-y-3">
              <div className="rounded-md border border-[#D97706]/50 bg-[#D97706]/15 px-3.5 py-2.5 text-xs text-amber-200">
                Server lokal di laptop belum hidup. Ikuti 2 langkah singkat ini (browser web tidak bisa menyalakan program laptop secara langsung demi keamanan):
              </div>

              <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3.5 space-y-2">
                <div className="text-xs font-bold text-white">1. Belum punya Node.js di laptop panitia?</div>
                <p className="text-[11px] text-zinc-400">
                  Jika laptop baru, pasang Node.js LTS terlebih dahulu (atau jalankan Launcher di langkah 2 yang bisa bantu install otomatis).
                </p>
                <a
                  href={NODE_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333B] bg-[#181A1E] hover:border-zinc-500 px-3 py-1.5 text-xs font-semibold text-zinc-200"
                >
                  <ExternalLink size={12} /> Download Node.js LTS
                </a>
              </div>

              <div className="rounded-md border border-[#2A2D34] bg-[#0E0F12] p-3.5 space-y-2">
                <div className="text-xs font-bold text-white">2. Jalankan Server Lokal (1x Klik)</div>
                <p className="text-[11px] text-zinc-400">
                  Simpan file launcher ke folder utama project (sejajar <code className="font-mono text-zinc-200">server.js</code>), lalu klik ganda.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={LAUNCHER_DOWNLOAD_URL}
                    download="JALANKAN-SERVER-LOKAL.bat"
                    className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 hover:bg-white px-3 py-1.5 text-xs font-bold text-zinc-950"
                  >
                    <Download size={12} /> Download JALANKAN-SERVER-LOKAL.bat
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyCommand}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333B] bg-[#181A1E] hover:border-zinc-500 px-3 py-1.5 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    {copiedCmd ? <CheckCircle2 size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    <Terminal size={12} />
                    {copiedCmd ? 'Disalin: node server.js' : 'Salin: node server.js'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#2A2D34] bg-[#0E0F12] px-5 py-3">
          <button
            type="button"
            onClick={checkLocalServer}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333B] bg-[#181A1E] hover:border-zinc-500 px-3 py-1.5 text-xs font-semibold text-zinc-200 cursor-pointer"
          >
            <RefreshCw size={12} /> Cek Ulang Server Lokal
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}

export default LocalServerModal
