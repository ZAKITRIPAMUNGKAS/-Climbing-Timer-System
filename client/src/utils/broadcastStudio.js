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
