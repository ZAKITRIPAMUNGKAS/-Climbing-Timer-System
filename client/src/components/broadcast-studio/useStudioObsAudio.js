import { useCallback, useEffect, useRef, useState } from 'react';

function extractPeakDb(levels) {
  if (!Array.isArray(levels) || levels.length === 0) return null;
  let maxMul = 0;
  for (const ch of levels) {
    if (Array.isArray(ch)) {
      for (const val of ch) {
        if (Number.isFinite(val) && val > maxMul) maxMul = val;
      }
    }
  }
  if (maxMul <= 0.0001) return null;
  const db = 20 * Math.log10(maxMul);
  return Math.max(-60, Math.min(0, Number(db.toFixed(1))));
}

export function useStudioObsAudio(clientRef, obsConnected) {
  const [inputs, setInputs] = useState([]);
  const [error, setError] = useState('');
  const meterCacheRef = useRef({});
  const meterFlushRef = useRef(null);

  useEffect(() => {
    let active = true;
    const client = clientRef?.current;
    if (!obsConnected || !client) {
      setInputs([]);
      setError('');
      meterCacheRef.current = {};
      return undefined;
    }

    const updateInput = (inputName, update) => {
      setInputs((current) => current.map((input) =>
        input.name === inputName ? { ...input, ...update } : input));
    };
    const offVolume = client.on('InputVolumeChanged', ({ inputName, inputVolumeMul, inputVolumeDb }) => {
      if (active && inputName) updateInput(inputName, {
        volume: Number.isFinite(inputVolumeMul) ? Math.min(1, Math.max(0, inputVolumeMul)) : undefined,
        volumeDb: Number.isFinite(inputVolumeDb) ? inputVolumeDb : null,
      });
    });
    const offMute = client.on('InputMuteStateChanged', ({ inputName, inputMuted }) => {
      if (active && inputName && typeof inputMuted === 'boolean') updateInput(inputName, { muted: inputMuted });
    });
    const offMeters = client.on('InputVolumeMeters', ({ inputs: meterInputs }) => {
      if (!active || !Array.isArray(meterInputs)) return;
      for (const item of meterInputs) {
        if (!item?.inputName) continue;
        meterCacheRef.current[item.inputName] = extractPeakDb(item.inputLevelsMul);
      }
      if (!meterFlushRef.current) {
        meterFlushRef.current = setTimeout(() => {
          meterFlushRef.current = null;
          if (!active) return;
          const snapshot = meterCacheRef.current;
          setInputs((current) => current.map((input) => {
            if (!(input.name in snapshot)) return input;
            const meterDb = snapshot[input.name];
            return {
              ...input,
              meterDb,
              clipping: meterDb != null && meterDb >= -1
            };
          }));
        }, 90);
      }
    });

    const load = async () => {
      try {
        const { inputs: listed = [] } = await client.call('GetInputList');
        const audioInputs = await Promise.all(listed.map(async (item) => {
          try {
            const [volume, mute] = await Promise.all([
              client.call('GetInputVolume', { inputName: item.inputName }),
              client.call('GetInputMute', { inputName: item.inputName }),
            ]);
            if (typeof mute.inputMuted !== 'boolean' || !Number.isFinite(volume.inputVolumeMul)) return null;
            return {
              name: item.inputName,
              kind: item.inputKind || '',
              volume: Math.min(1, Math.max(0, volume.inputVolumeMul)),
              volumeDb: Number.isFinite(volume.inputVolumeDb) ? volume.inputVolumeDb : null,
              muted: mute.inputMuted,
              meterDb: null,
              clipping: false,
            };
          } catch {
            return null;
          }
        }));
        if (active) {
          setInputs(audioInputs.filter(Boolean));
          setError('');
        }
      } catch (err) {
        if (active) {
          setInputs([]);
          setError(err?.message || 'Tidak dapat membaca audio OBS');
        }
      }
    };

    load();
    return () => {
      active = false;
      offVolume?.();
      offMute?.();
      offMeters?.();
      if (meterFlushRef.current) {
        clearTimeout(meterFlushRef.current);
        meterFlushRef.current = null;
      }
    };
  }, [clientRef, obsConnected]);

  const changeInput = useCallback(async (inputName, change) => {
    const client = clientRef?.current;
    if (!obsConnected || !client) return false;
    try {
      if (typeof change === 'boolean') {
        await client.call('SetInputMute', { inputName, inputMuted: change });
      } else {
        const volume = Number(change);
        if (!Number.isFinite(volume)) return false;
        await client.call('SetInputVolume', { inputName, inputVolumeMul: Math.min(1, Math.max(0, volume)) });
      }
      return true;
    } catch (err) {
      setError(err?.message || 'Tidak dapat mengubah audio OBS');
      return false;
    }
  }, [clientRef, obsConnected]);

  return { inputs, changeInput, error };
}

export default useStudioObsAudio;
