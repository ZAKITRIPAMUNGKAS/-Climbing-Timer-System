import { useEffect, useRef, useState } from 'react'
import { createWebGlLutRenderer, resolveLutData } from '../../utils/lutProcessor'

/**
 * Live Camera Input Layer for MasterStageOverlay & Split Panes.
 * Supports USB Webcam / Capture Card (getUserMedia deviceId) and IP/HTTP stream URLs.
 */
export function BroadcastCameraFeed({
  deviceId = '',
  deviceLabel = '',
  streamUrl = '',
  mirror = false,
  previewOnly = false,
  lutConfig = null,
  onReady = null,
  className = ''
}) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const rendererRef = useRef(null)
  const lutParamsRef = useRef(lutConfig)
  lutParamsRef.current = lutConfig
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const [camError, setCamError] = useState('')
  const [lutReady, setLutReady] = useState(false)
  const cleanUrl = String(streamUrl || '').trim()
  const lutEnabled = Boolean(lutConfig?.enabled) && !cleanUrl && !previewOnly
  const lutActive = lutEnabled && lutReady
  const markReady = () => {
    if (onReadyRef.current) onReadyRef.current()
  }

  useEffect(() => {
    if (cleanUrl || previewOnly) {
      setCamError('')
      return undefined
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCamError('Browser tidak mendukung input kamera')
      return undefined
    }

    let cancelled = false
    let activeStream = null

    const acquireStream = async () => {
      const baseVideo = { width: { ideal: 1920 }, height: { ideal: 1080 } }
      if (!deviceId) {
        return navigator.mediaDevices.getUserMedia({ audio: false, video: baseVideo })
      }
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { deviceId: { exact: deviceId }, ...baseVideo }
        })
      } catch (err) {
        if (err?.name !== 'OverconstrainedError' && err?.name !== 'NotFoundError') throw err
        // Cross-browser/OBS fallback: match by deviceLabel if available, else default camera
        if (deviceLabel && navigator.mediaDevices?.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices()
          const matched = all.find(
            (d) => d.kind === 'videoinput' && d.label && d.label.toLowerCase() === deviceLabel.toLowerCase()
          )
          if (matched?.deviceId) {
            return navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { deviceId: { exact: matched.deviceId }, ...baseVideo }
            })
          }
        }
        return navigator.mediaDevices.getUserMedia({ audio: false, video: baseVideo })
      }
    }

    const startCamera = async () => {
      try {
        setCamError('')
        const stream = await acquireStream()
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        activeStream = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err) {
        if (!cancelled) {
          setCamError(err?.name === 'NotAllowedError' ? 'Izin kamera belum diberikan' : 'Kamera tidak tersedia')
        }
      }
    }

    startCamera()

    return () => {
      cancelled = true
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop())
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
    }
  }, [deviceId, deviceLabel, cleanUrl, previewOnly])

  useEffect(() => {
    setLutReady(false)
    if (!lutEnabled || !canvasRef.current) return undefined
    let renderer = null
    try {
      renderer = createWebGlLutRenderer(canvasRef.current)
    } catch {
      return undefined
    }
    if (!renderer) return undefined
    rendererRef.current = renderer

    const canvas = canvasRef.current
    const handleContextLost = (event) => {
      event.preventDefault()
      setLutReady(false)
    }
    canvas.addEventListener('webglcontextlost', handleContextLost)

    let cancelled = false
    let rafId = 0
    let painted = false

    const loop = () => {
      if (cancelled) return
      const cfg = lutParamsRef.current || {}
      const drawn = renderer.render(videoRef.current, {
        intensity: cfg.intensity ?? 1,
        exposure: cfg.exposure ?? 0,
        contrast: cfg.contrast ?? 1,
        saturation: cfg.saturation ?? 1,
        mirror
      })
      if (!painted && drawn) {
        painted = true
        setLutReady(true)
      }
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelled = true
      if (rafId) cancelAnimationFrame(rafId)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      renderer.destroy()
      rendererRef.current = null
    }
  }, [lutEnabled, mirror])

  useEffect(() => {
    if (!lutEnabled || !rendererRef.current) return undefined
    let cancelled = false
    resolveLutData(lutConfig?.activeId || 'none')
      .then((lutData) => {
        if (!cancelled && rendererRef.current) {
          rendererRef.current.setLut(lutData)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [lutEnabled, lutConfig?.activeId])

  const transformClass = mirror ? 'scale-x-[-1]' : ''

  if (previewOnly && !cleanUrl) {
    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#10151E] flex items-center justify-center ${className}`}>
        <div className="px-4 py-2 border border-white/15 bg-black/50 text-center">
          <div className="bc-data text-[10px] font-black uppercase tracking-[0.18em] text-[#FFCA14]">
            USB CAMERA READY
          </div>
          <div className="bc-data text-xs font-semibold text-slate-300 mt-0.5">
            {deviceLabel || 'Kamera Default (Aktif di OBS / Program)'}
          </div>
        </div>
      </div>
    )
  }

  if (cleanUrl) {
    const isVideoFile = /\.(mp4|webm|m3u8)(\?|$)/i.test(cleanUrl)
    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#040B1F] ${className}`}>
        {isVideoFile ? (
          <video
            src={cleanUrl}
            autoPlay
            muted
            playsInline
            loop
            onLoadedData={() => {
              setCamError('')
              markReady()
            }}
            onError={() => setCamError('Stream URL tidak dapat dimuat')}
            className={`w-full h-full object-cover ${transformClass}`}
          />
        ) : (
          <img
            src={cleanUrl}
            alt="Live Camera Feed"
            onLoad={() => {
              setCamError('')
              markReady()
            }}
            onError={() => setCamError('Stream URL tidak dapat dimuat')}
            className={`w-full h-full object-cover ${transformClass}`}
          />
        )}
        {camError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#040B1F]/80 text-xs font-semibold text-slate-300 px-4 text-center">
            {camError}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#040B1F] ${className}`}>
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onLoadedData={markReady}
        className={`w-full h-full object-cover ${transformClass} ${lutActive ? 'opacity-0 pointer-events-none' : ''}`}
      />
      {lutEnabled && (
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full object-cover ${lutReady ? '' : 'opacity-0'}`}
        />
      )}
      {camError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#040B1F]/80 text-xs font-semibold text-slate-300 px-4 text-center">
          {camError}
        </div>
      )}
    </div>
  )
}

export default BroadcastCameraFeed
