import { useEffect, useRef, useState } from 'react'

/**
 * Live Camera Input Layer for MasterStageOverlay & Split Panes.
 * Supports USB Webcam / Capture Card (getUserMedia deviceId) and IP/HTTP stream URLs.
 */
export function BroadcastCameraFeed({
  deviceId = '',
  streamUrl = '',
  mirror = false,
  className = ''
}) {
  const videoRef = useRef(null)
  const [camError, setCamError] = useState('')
  const cleanUrl = String(streamUrl || '').trim()

  useEffect(() => {
    if (cleanUrl) {
      setCamError('')
      return undefined
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCamError('Browser tidak mendukung input kamera')
      return undefined
    }

    let cancelled = false
    let activeStream = null

    const startCamera = async () => {
      try {
        setCamError('')
        const constraints = {
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
            : { width: { ideal: 1920 }, height: { ideal: 1080 } }
        }
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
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
  }, [deviceId, cleanUrl])

  const transformClass = mirror ? 'scale-x-[-1]' : ''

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
            onLoadedData={() => setCamError('')}
            onError={() => setCamError('Stream URL tidak dapat dimuat')}
            className={`w-full h-full object-cover ${transformClass}`}
          />
        ) : (
          <img
            src={cleanUrl}
            alt="Live Camera Feed"
            onLoad={() => setCamError('')}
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
        className={`w-full h-full object-cover ${transformClass}`}
      />
      {camError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#040B1F]/80 text-xs font-semibold text-slate-300 px-4 text-center">
          {camError}
        </div>
      )}
    </div>
  )
}

export default BroadcastCameraFeed
