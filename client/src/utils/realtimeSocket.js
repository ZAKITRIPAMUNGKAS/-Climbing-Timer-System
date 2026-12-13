import { io as socketIoClient } from 'socket.io-client'
import { createClient } from '@supabase/supabase-js'

const NAMESPACE_TOPIC_MAP = {
  '/': 'fpti-realtime-root',
  '/boulder': 'fpti-realtime-boulder',
  '/speed': 'fpti-realtime-speed'
}

const STATEFUL_SERVER_EVENTS = new Set([
  'broadcast:update',
  'broadcast:toggle-layer',
  'broadcast:trigger-stinger',
  'broadcast:timer-preset',
  'broadcast:trigger-replay',
  'broadcast:flash-event'
])

let cachedRealtimeConfigPromise = null
let cachedSupabaseClient = null

async function getRealtimeConfig() {
  const envUrl = import.meta.env?.VITE_SUPABASE_URL
  const envKey = import.meta.env?.VITE_SUPABASE_ANON_KEY
  if (envUrl && envKey) {
    return { realtimeEnabled: true, supabaseUrl: envUrl, supabaseAnonKey: envKey }
  }
  if (!cachedRealtimeConfigPromise) {
    cachedRealtimeConfigPromise = fetch('/api/config/realtime')
      .then((r) => (r.ok ? r.json() : { realtimeEnabled: false }))
      .catch(() => ({ realtimeEnabled: false }))
  }
  return cachedRealtimeConfigPromise
}

function getSupabaseClient(cfg) {
  if (!cachedSupabaseClient && cfg?.supabaseUrl && cfg?.supabaseAnonKey) {
    cachedSupabaseClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      realtime: { params: { eventsPerSecond: 20 } }
    })
  }
  return cachedSupabaseClient
}

class SupabaseSocketAdapter {
  constructor(namespace = '/') {
    this.namespace = namespace || '/'
    this.topic = NAMESPACE_TOPIC_MAP[this.namespace] || 'realtime-root'
    this.listeners = new Map()
    this.connected = false
    this.id = `sb-${Math.random().toString(36).slice(2, 10)}`
    this.channel = null
    this.destroyed = false
    this.boulderTick = null
    this.lastBoulderSnapshot = null

    this._init()
  }

  async _init() {
    const cfg = await getRealtimeConfig()
    if (this.destroyed) return

    if (!cfg?.realtimeEnabled) {
      // Fallback transparently to local Socket.IO server
      this._fallbackSocket = socketIoClient(this.namespace, {
        reconnection: true,
        // Polling first, then upgrade: shared hosting (LiteSpeed) may block a direct
        // websocket, and socket.io-client 4.8 does not fall back on its own.
        transports: ['polling', 'websocket']
      })
      for (const [ev, cbs] of this.listeners.entries()) {
        for (const cb of cbs) this._fallbackSocket.on(ev, cb)
      }
      this._fallbackSocket.on('connect', () => {
        this.connected = true
        this.id = this._fallbackSocket.id
      })
      this._fallbackSocket.on('disconnect', () => {
        this.connected = false
      })
      return
    }

    const client = getSupabaseClient(cfg)
    if (!client) return

    this.channel = client.channel(this.topic, {
      config: { broadcast: { self: true } }
    })

    this.channel.on('broadcast', { event: '*' }, (msg) => {
      const evName = msg?.event
      if (!evName) return
      if (this.namespace === '/boulder' && evName === 'sync-time') {
        this._handleBoulderSync(msg.payload)
      }
      this._dispatch(evName, msg.payload)
    })

    this.channel.subscribe(async (status) => {
      if (this.destroyed) return
      if (status === 'SUBSCRIBED') {
        this.connected = true
        this._dispatch('connect')

        // Hydrate initial state on join just like Socket.IO on('connection')
        if (this.namespace === '/') {
          fetch('/api/broadcast/state')
            .then((r) => (r.ok ? r.json() : null))
            .then((st) => { if (st && !this.destroyed) this._dispatch('broadcast-state', st) })
            .catch(() => {})
        } else if (this.namespace === '/boulder') {
          fetch('/api/timer/boulder/state')
            .then((r) => (r.ok ? r.json() : null))
            .then((bt) => {
              if (bt && !this.destroyed) {
                this._handleBoulderSync(bt)
                this._dispatch('sync-time', bt)
              }
            })
            .catch(() => {})
        }
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        this.connected = false
        this._dispatch('disconnect', status)
      }
    })
  }

  _handleBoulderSync(snapshot) {
    this.lastBoulderSnapshot = snapshot
    if (this.boulderTick) {
      clearInterval(this.boulderTick)
      this.boulderTick = null
    }
    if (snapshot && !snapshot.isPaused && snapshot.phase !== 'IDLE' && snapshot.endsAt) {
      this.boulderTick = setInterval(() => {
        if (this.destroyed || !this.lastBoulderSnapshot) return
        const cur = this.lastBoulderSnapshot
        if (cur.isPaused || !cur.endsAt) return
        const timeLeft = Math.max(0, Math.ceil((cur.endsAt - Date.now()) / 1000))
        this._dispatch('sync-time', { ...cur, timeLeft })
      }, 250)
    }
  }

  _dispatch(event, ...args) {
    const cbs = this.listeners.get(event)
    if (!cbs) return
    for (const cb of [...cbs]) {
      try {
        cb(...args)
      } catch (err) {
        console.error(`[Realtime] listener error (${event}):`, err)
      }
    }
  }

  on(event, cb) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, [])
    }
    this.listeners.get(event).push(cb)
    if (this._fallbackSocket) {
      this._fallbackSocket.on(event, cb)
    } else if (event === 'connect' && this.connected) {
      queueMicrotask(() => cb())
    }
    return this
  }

  off(event, cb) {
    if (this._fallbackSocket) this._fallbackSocket.off(event, cb)
    if (!cb) {
      this.listeners.delete(event)
      return this
    }
    const cbs = this.listeners.get(event)
    if (cbs) {
      this.listeners.set(event, cbs.filter((fn) => fn !== cb))
    }
    return this
  }

  emit(event, payload) {
    if (this._fallbackSocket) {
      return this._fallbackSocket.emit(event, payload)
    }

    // Direct low-latency Supabase Realtime broadcast before/alongside server persistence
    if (this.channel && this.connected && this.namespace === '/') {
      if (event === 'broadcast:update' && payload && typeof payload === 'object') {
        this.channel.send({
          type: 'broadcast',
          event: 'broadcast:direct-patch',
          payload
        }).catch(() => {})
      } else if (event === 'broadcast:toggle-layer' && payload?.layer && payload?.visible !== undefined) {
        this.channel.send({
          type: 'broadcast',
          event: 'broadcast:direct-patch',
          payload: { layers: { [payload.layer]: { visible: Boolean(payload.visible) } } }
        }).catch(() => {})
      } else if (event === 'broadcast:trigger-stinger' && payload) {
        this.channel.send({
          type: 'broadcast',
          event: 'broadcast:stinger',
          payload: {
            ...payload,
            ephemeral: true,
            ephemeralId: payload.ephemeralId || `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          }
        }).catch(() => {})
      } else if (event === 'broadcast:flash-event' && payload) {
        this.channel.send({
          type: 'broadcast',
          event: 'broadcast:flash-event',
          payload
        }).catch(() => {})
      }
    }

    // Immediate durable server persistence + server-authorized broadcast when stateful
    const mappedEvent = this.namespace === '/boulder' ? `boulder:${event}` : event
    if (STATEFUL_SERVER_EVENTS.has(event) || this.namespace === '/boulder') {
      fetch('/api/broadcast/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ event: mappedEvent, payload: payload ?? {} })
      }).catch(() => {})
      return this
    }

    if (this.channel && this.connected) {
      this.channel.send({
        type: 'broadcast',
        event,
        payload: payload ?? {}
      })
    }
    return this
  }

  disconnect() {
    this.destroyed = true
    this.connected = false
    if (this.boulderTick) {
      clearInterval(this.boulderTick)
      this.boulderTick = null
    }
    if (this._fallbackSocket) {
      this._fallbackSocket.disconnect()
      return
    }
    if (this.channel && cachedSupabaseClient) {
      cachedSupabaseClient.removeChannel(this.channel)
      this.channel = null
    }
  }

  close() {
    return this.disconnect()
  }
}

export function io(namespace = '/', _opts = {}) {
  return new SupabaseSocketAdapter(namespace)
}

export default io
