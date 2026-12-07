import { useCallback, useEffect, useState } from 'react';

export function useStudioObsAudio(clientRef, obsConnected) {
  const [inputs, setInputs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const client = clientRef?.current;
    if (!obsConnected || !client) {
      setInputs([]);
      setError('');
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
