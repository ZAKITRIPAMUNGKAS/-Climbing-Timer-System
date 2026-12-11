import { useCallback, useEffect, useRef, useState } from 'react';

export function useLocalAudioMonitor() {
  const [inputDevices, setInputDevices] = useState([]);
  const [outputDevices, setOutputDevices] = useState([]);
  const [selectedInputId, setSelectedInputId] = useState('');
  const [selectedOutputId, setSelectedOutputId] = useState('');
  const [active, setActive] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [meterDb, setMeterDb] = useState(null);
  const [clipping, setClipping] = useState(false);
  const [error, setError] = useState('');
  const [sinkSupported, setSinkSupported] = useState(false);

  const streamRef = useRef(null);
  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const audioElRef = useRef(null);
  const meterTimerRef = useRef(null);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      const outputs = devices.filter((d) => d.kind === 'audiooutput');
      setInputDevices(inputs);
      setOutputDevices(outputs);
      setSelectedInputId((prev) => (prev && inputs.some((d) => d.deviceId === prev) ? prev : inputs[0]?.deviceId || ''));
      setSelectedOutputId((prev) => (prev && outputs.some((d) => d.deviceId === prev) ? prev : outputs[0]?.deviceId || ''));
    } catch {
      // ignore enumerate errors
    }
  }, []);

  useEffect(() => {
    if (typeof HTMLAudioElement !== 'undefined') {
      setSinkSupported(typeof HTMLAudioElement.prototype.setSinkId === 'function');
    }
    refreshDevices();
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (!md?.addEventListener) return undefined;
    md.addEventListener('devicechange', refreshDevices);
    return () => md.removeEventListener('devicechange', refreshDevices);
  }, [refreshDevices]);

  const stopInput = useCallback(() => {
    if (meterTimerRef.current) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.srcObject = null;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    gainRef.current = null;
    setActive(false);
    setMonitoring(false);
    setMeterDb(null);
    setClipping(false);
  }, []);

  useEffect(() => stopInput, [stopInput]);

  const startInput = useCallback(async (overrideDeviceId) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Browser tidak mendukung akses input audio.');
      return false;
    }
    stopInput();
    setError('');
    const targetId = overrideDeviceId !== undefined ? overrideDeviceId : selectedInputId;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: targetId ? { exact: targetId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        video: false
      });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      ctxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = muted ? 0 : volume;
      gainRef.current = gain;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;

      const dest = ctx.createMediaStreamDestination();
      source.connect(gain);
      gain.connect(analyser);
      gain.connect(dest);

      const audioEl = new Audio();
      audioEl.autoplay = true;
      audioEl.muted = true; // default OFF saat mulai untuk mencegah feedback
      audioEl.srcObject = dest.stream;
      if (selectedOutputId && typeof audioEl.setSinkId === 'function') {
        await audioEl.setSinkId(selectedOutputId).catch(() => {});
      }
      audioEl.play().catch(() => {});
      audioElRef.current = audioEl;

      const buf = new Float32Array(analyser.fftSize);
      meterTimerRef.current = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        let peak = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = Math.abs(buf[i]);
          if (v > peak) peak = v;
        }
        if (peak <= 0.0001) {
          setMeterDb(null);
          setClipping(false);
        } else {
          const db = Math.max(-60, Math.min(0, Number((20 * Math.log10(peak)).toFixed(1))));
          setMeterDb(db);
          setClipping(db >= -1);
        }
      }, 80);

      setActive(true);
      await refreshDevices();
      return true;
    } catch (err) {
      stopInput();
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Izin mikrofon/audio ditolak browser.'
          : err?.name === 'NotFoundError'
          ? 'Perangkat input audio tidak ditemukan.'
          : err?.message || 'Gagal membuka input audio.';
      setError(msg);
      return false;
    }
  }, [muted, refreshDevices, selectedInputId, selectedOutputId, stopInput, volume]);

  const toggleMonitoring = useCallback(async () => {
    if (!audioElRef.current) return;
    const next = !monitoring;
    audioElRef.current.muted = !next;
    if (next) {
      if (ctxRef.current?.state === 'suspended') {
        await ctxRef.current.resume().catch(() => {});
      }
      await audioElRef.current.play().catch(() => {});
    }
    setMonitoring(next);
  }, [monitoring]);

  const changeVolume = useCallback((nextVol) => {
    const clamped = Math.max(0, Math.min(1.5, Number(nextVol) || 0));
    setVolume(clamped);
    if (gainRef.current) {
      gainRef.current.gain.value = muted ? 0 : clamped;
    }
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (gainRef.current) {
        gainRef.current.gain.value = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const selectInputDevice = useCallback(async (deviceId) => {
    setSelectedInputId(deviceId);
    if (active) {
      await startInput(deviceId);
    }
  }, [active, startInput]);

  const selectOutputDevice = useCallback(async (deviceId) => {
    setSelectedOutputId(deviceId);
    if (audioElRef.current && typeof audioElRef.current.setSinkId === 'function') {
      try {
        await audioElRef.current.setSinkId(deviceId);
      } catch {
        setError('Gagal mengganti perangkat headset output.');
      }
    }
  }, []);

  return {
    inputDevices,
    outputDevices,
    selectedInputId,
    selectedOutputId,
    active,
    monitoring,
    muted,
    volume,
    meterDb,
    clipping,
    error,
    sinkSupported,
    startInput,
    stopInput,
    toggleMonitoring,
    changeVolume,
    toggleMute,
    selectInputDevice,
    selectOutputDevice
  };
}

export default useLocalAudioMonitor;
