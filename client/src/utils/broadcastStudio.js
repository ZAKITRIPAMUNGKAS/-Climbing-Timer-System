export function mergeStudioPatch(base, patch) {
  if (!patch.layers && !patch.boulderRotation) return { ...base, ...patch }
  const result = { ...base, ...patch }
  if (patch.layers) {
    result.layers = { ...base.layers }
    for (const [key, layer] of Object.entries(patch.layers)) {
      result.layers[key] = { ...base.layers?.[key], ...layer }
    }
  }
  if (patch.boulderRotation) {
    result.boulderRotation = { ...base.boulderRotation, ...patch.boulderRotation }
    if (patch.boulderRotation.routeAssignments) {
      result.boulderRotation.routeAssignments = {
        ...base.boulderRotation?.routeAssignments,
        ...patch.boulderRotation.routeAssignments
      }
    }
  }
  return result
}

/**
 * Resolve the Program camera sources. Cam 2 falls back to Cam 1 the same way
 * the split-2 layout does; a Cam 2 that resolves to the exact same source as
 * Cam 1 is treated as not configured so we never open the same device twice.
 */
export function resolveCameraSources(camera = {}) {
  const cam1DeviceId = camera.deviceId || ''
  const cam1StreamUrl = String(camera.streamUrl || '').trim()
  const cam2StreamUrl = String(camera.cam2StreamUrl || '').trim()
  const cam2DeviceId = camera.cam2DeviceId || cam1DeviceId
  const cam2Configured =
    Boolean(camera.cam2DeviceId || cam2StreamUrl) &&
    !(cam2DeviceId === cam1DeviceId && cam2StreamUrl === cam1StreamUrl)
  return {
    program: camera.program === 'cam2' ? 'cam2' : 'cam1',
    cam1DeviceId,
    cam1StreamUrl,
    cam2DeviceId,
    cam2StreamUrl,
    cam2Configured
  }
}

export function getCueScene(id) {
  if (id === 'intro') return 'opening'
  if (id === 'live') return 'single-athlete'
  if (id === 'scoreboard') return 'leaderboard'
  if (id === 'podium') return 'closing'
  return id || null
}

export function getStudioCommand(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey ||
      event.target?.isContentEditable ||
      event.target?.closest?.('input, textarea, select, button, a, summary, [role="button"], [role="switch"], [role="tab"], dialog')) return null
  if (event.altKey && !event.shiftKey && event.code === 'KeyT') return 'take'
  // Alt+1 / Alt+2: live cut between Cam 1 and Cam 2 without leaving the scene
  if (event.altKey && !event.shiftKey && (event.code === 'Digit1' || event.code === 'Digit2')) {
    return `camera:${event.code.slice(5)}`
  }
  if (!event.altKey && !event.shiftKey && /^Digit[1-7]$/.test(event.code || '')) {
    return `scene:${event.code.slice(5)}`
  }
  return null
}

export function getObsOutputStatus(connected, stream, record) {
  return {
    outputUnknown: !connected || stream === null || record === null,
    streamActive: connected && stream === true,
    recordActive: connected && record === true
  }
}
