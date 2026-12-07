/**
 * Judge Outbox — antrean aksi juri persisten berbasis localStorage.
 *
 * - Setiap aksi mendapat `commandId` unik (idempoten di server baru; server lama mengabaikannya).
 * - Status entri: `pending` (menunggu kirim / gagal jaringan), `synced` (berhasil), `failed` (ditolak server).
 * - Entri dikirim berurutan (FIFO) agar urutan aksi juri tetap terjaga, termasuk setelah reload/offline.
 * - Entri `synced` langsung dibuang; entri `failed` disimpan sebentar untuk ditampilkan lalu dibuang.
 */
import { useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'fpti_judge_outbox_v1'
const MAX_FAILED_KEEP = 20
const RETRY_INTERVAL_MS = 5000

/** Aksi baru (Worker 1) — server lama menjawab 400/404/422 → ditandai `unsupported`. */
export const NEW_BOULDER_ACTIONS = ['undo_zone', 'undo_top', 'reopen', 'dns']

const listeners = new Set()
const waiters = new Map() // commandId -> resolve[]
let flushing = false
let lastNetworkOk = typeof navigator === 'undefined' ? true : navigator.onLine !== false
let retryTimer = null

export function createCommandId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `cmd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAll(entries) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch (error) {
    console.warn('[judgeOutbox] gagal menyimpan outbox:', error)
  }
  notify()
}

function notify() {
  const snapshot = getOutboxSnapshot()
  listeners.forEach((fn) => {
    try { fn(snapshot) } catch { /* noop */ }
  })
}

function settle(commandId, result) {
  const list = waiters.get(commandId)
  if (!list) return
  waiters.delete(commandId)
  list.forEach((resolve) => resolve(result))
}

export function getOutboxEntries() {
  return readAll()
}

export function getOutboxSnapshot() {
  const entries = readAll()
  return {
    entries,
    pendingCount: entries.filter((e) => e.status === 'pending').length,
    failedCount: entries.filter((e) => e.status === 'failed').length,
    online: lastNetworkOk && (typeof navigator === 'undefined' || navigator.onLine !== false)
  }
}

export function subscribeOutbox(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Pending entries matching a resource key prefix, e.g. `boulder:12:34:2`. */
export function getPendingForKey(resourceKey) {
  return readAll().filter((e) => e.status === 'pending' && e.resourceKey === resourceKey)
}

export function clearFailed() {
  writeAll(readAll().filter((e) => e.status !== 'failed'))
}

export function discardEntry(commandId) {
  writeAll(readAll().filter((e) => e.commandId !== commandId))
  settle(commandId, { status: 'discarded' })
}

/**
 * Tambahkan perintah ke outbox lalu flush. Promise resolve ketika perintah tersebut
 * selesai: `{ status: 'synced', data }`, `{ status: 'failed', httpStatus, error, unsupported }`,
 * atau `{ status: 'pending', offline: true }` bila jaringan putus (tetap di antrean).
 */
export function submitCommand({ url, method = 'PUT', body = {}, resourceKey = null, meta = {} }) {
  const commandId = createCommandId()
  const entry = {
    commandId,
    url,
    method,
    body: { ...body, commandId },
    resourceKey,
    meta,
    status: 'pending',
    attempts: 0,
    createdAt: Date.now(),
    lastError: null
  }
  writeAll([...readAll(), entry])

  const promise = new Promise((resolve) => {
    const list = waiters.get(commandId) || []
    list.push(resolve)
    waiters.set(commandId, list)
  })
  flushOutbox()
  return { commandId, promise }
}

function updateEntry(commandId, patch) {
  const entries = readAll()
  const idx = entries.findIndex((e) => e.commandId === commandId)
  if (idx === -1) return
  entries[idx] = { ...entries[idx], ...patch }
  writeAll(entries)
}

function removeEntry(commandId) {
  writeAll(readAll().filter((e) => e.commandId !== commandId))
}

function trimFailed() {
  const entries = readAll()
  const failed = entries.filter((e) => e.status === 'failed')
  if (failed.length <= MAX_FAILED_KEEP) return
  const dropIds = new Set(failed.slice(0, failed.length - MAX_FAILED_KEEP).map((e) => e.commandId))
  writeAll(entries.filter((e) => !dropIds.has(e.commandId)))
}

async function sendEntry(entry) {
  const response = await fetch(entry.url, {
    method: entry.method,
    headers: { 'Content-Type': 'application/json', 'X-Command-Id': entry.commandId },
    credentials: 'include',
    body: JSON.stringify(entry.body)
  })
  let data = null
  try { data = await response.json() } catch { data = null }
  return { response, data }
}

function scheduleRetry() {
  if (retryTimer) return
  retryTimer = setTimeout(() => {
    retryTimer = null
    flushOutbox()
  }, RETRY_INTERVAL_MS)
}

/** Kirim semua entri `pending` secara berurutan. Aman dipanggil berkali-kali. */
export async function flushOutbox() {
  if (flushing) return
  flushing = true
  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const next = readAll().find((e) => e.status === 'pending')
      if (!next) break

      let result
      try {
        result = await sendEntry(next)
      } catch (error) {
        // Gangguan jaringan → tetap pending, coba lagi nanti
        lastNetworkOk = false
        updateEntry(next.commandId, { attempts: (next.attempts || 0) + 1, lastError: 'offline' })
        settle(next.commandId, { status: 'pending', offline: true })
        scheduleRetry()
        break
      }

      lastNetworkOk = true
      const { response, data } = result
      if (response.ok) {
        removeEntry(next.commandId)
        settle(next.commandId, { status: 'synced', data })
        continue
      }

      // 429 / 5xx → sementara, simpan & coba lagi nanti
      if (response.status === 429 || response.status >= 500) {
        updateEntry(next.commandId, {
          attempts: (next.attempts || 0) + 1,
          lastError: data?.error || `HTTP ${response.status}`
        })
        settle(next.commandId, { status: 'pending', offline: false, httpStatus: response.status })
        scheduleRetry()
        break
      }

      // 4xx → ditolak permanen. Aksi baru di server lama = unsupported.
      const action = next.body?.action
      const unsupported = NEW_BOULDER_ACTIONS.includes(action) &&
        [400, 404, 405, 422].includes(response.status)
      updateEntry(next.commandId, {
        status: 'failed',
        attempts: (next.attempts || 0) + 1,
        lastError: data?.error || `HTTP ${response.status}`,
        httpStatus: response.status,
        unsupported
      })
      settle(next.commandId, {
        status: 'failed',
        httpStatus: response.status,
        error: data?.error || `HTTP ${response.status}`,
        unsupported
      })
      trimFailed()
    }
  } finally {
    flushing = false
    notify()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { lastNetworkOk = true; flushOutbox() })
  window.addEventListener('offline', () => { lastNetworkOk = false; notify() })
  // Kirim sisa antrean dari sesi sebelumnya
  setTimeout(() => flushOutbox(), 0)
}

/** React hook: status outbox (online, pendingCount, failedCount, entries). */
export function useOutboxStatus() {
  const [snapshot, setSnapshot] = useState(() => getOutboxSnapshot())
  useEffect(() => {
    const unsub = subscribeOutbox(setSnapshot)
    const onStorage = (e) => { if (e.key === STORAGE_KEY) setSnapshot(getOutboxSnapshot()) }
    window.addEventListener('storage', onStorage)
    setSnapshot(getOutboxSnapshot())
    return () => { unsub(); window.removeEventListener('storage', onStorage) }
  }, [])
  return snapshot
}

/** Getaran singkat (bila didukung perangkat). */
export function triggerHaptic(pattern = 15) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch { /* noop */ }
}

/** Jaga layar tetap menyala selama `enabled` (Screen Wake Lock API, bila didukung). */
export function useWakeLock(enabled = true) {
  const lockRef = useRef(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return undefined
    let cancelled = false

    const request = async () => {
      try {
        if (document.visibilityState !== 'visible') return
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) { lock.release().catch(() => {}); return }
        lockRef.current = lock
        setActive(true)
        lock.addEventListener?.('release', () => setActive(false))
      } catch {
        setActive(false)
      }
    }

    const onVisibility = () => {
      // Wake lock otomatis dilepas saat tab tersembunyi → minta ulang saat kembali
      if (document.visibilityState === 'visible' && (!lockRef.current || lockRef.current.released)) {
        request()
      }
    }

    request()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      lockRef.current?.release?.().catch(() => {})
      lockRef.current = null
      setActive(false)
    }
  }, [enabled])

  return active
}
