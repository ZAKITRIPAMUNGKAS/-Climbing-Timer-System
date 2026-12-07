/**
 * Lightweight OBS WebSocket v5 Client (Protocol RPC v1)
 * Supports SHA-256 challenge/salt authentication both in secure contexts (crypto.subtle)
 * and over HTTP LAN IPs via pure-JS SHA-256 fallback.
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
])

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n))
}

function sha256Base64Fallback(str) {
  const bytes = new TextEncoder().encode(str)
  const bitLen = bytes.length * 8
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64
  const buf = new Uint8Array(paddedLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false)
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ])
  const w = new Uint32Array(64)

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (hh + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0
      hh = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    h[0] = (h[0] + a) >>> 0
    h[1] = (h[1] + b) >>> 0
    h[2] = (h[2] + c) >>> 0
    h[3] = (h[3] + d) >>> 0
    h[4] = (h[4] + e) >>> 0
    h[5] = (h[5] + f) >>> 0
    h[6] = (h[6] + g) >>> 0
    h[7] = (h[7] + hh) >>> 0
  }

  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i], false)
  let binary = ''
  for (let i = 0; i < out.length; i++) binary += String.fromCharCode(out[i])
  return btoa(binary)
}

async function sha256Base64(input) {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input)
    const digest = await window.crypto.subtle.digest('SHA-256', data)
    const bytes = new Uint8Array(digest)
    let binary = ''
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
    return btoa(binary)
  }
  return sha256Base64Fallback(input)
}

export class ObsWebSocketClient {
  constructor() {
    this.ws = null
    this.pending = new Map()
    this.listeners = new Map()
    this.connected = false
    this.reqCounter = 0
  }

  on(eventName, handler) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set())
    }
    this.listeners.get(eventName).add(handler)
    return () => this.off(eventName, handler)
  }

  off(eventName, handler) {
    this.listeners.get(eventName)?.delete(handler)
  }

  emit(eventName, payload) {
    this.listeners.get(eventName)?.forEach((fn) => {
      try {
        fn(payload)
      } catch (err) {
        console.error('[OBS WS] Listener error:', err)
      }
    })
  }

  connect(url = 'ws://127.0.0.1:4455', password = '') {
    this.disconnect()

    return new Promise((resolve, reject) => {
      let settled = false
      const ws = new WebSocket(url)
      this.ws = ws

      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true
          ws.close()
          reject(new Error('OBS WebSocket connection timed out'))
        }
      }, 6000)

      ws.onmessage = async (event) => {
        let msg
        try {
          msg = JSON.parse(event.data)
        } catch {
          return
        }

        const { op, d } = msg

        // Op 0: Hello
        if (op === 0) {
          try {
            const identifyPayload = {
              rpcVersion: 1,
              eventSubscriptions: 33554431
            }
            if (d?.authentication?.challenge && d?.authentication?.salt) {
              if (!password) {
                throw new Error('OBS WebSocket membutuhkan password')
              }
              const secret = await sha256Base64(password + d.authentication.salt)
              identifyPayload.authentication = await sha256Base64(secret + d.authentication.challenge)
            }
            ws.send(JSON.stringify({ op: 1, d: identifyPayload }))
          } catch (authErr) {
            clearTimeout(timeout)
            if (!settled) {
              settled = true
              reject(authErr)
            }
            ws.close()
          }
          return
        }

        // Op 2: Identified
        if (op === 2) {
          clearTimeout(timeout)
          this.connected = true
          if (!settled) {
            settled = true
            resolve(d)
          }
          this.emit('ConnectionOpened', d)
          return
        }

        // Op 5: Event
        if (op === 5 && d?.eventType) {
          this.emit(d.eventType, d.eventData || {})
          return
        }

        // Op 7: RequestResponse
        if (op === 7 && d?.requestId) {
          const entry = this.pending.get(d.requestId)
          if (!entry) return
          clearTimeout(entry.timer)
          this.pending.delete(d.requestId)
          if (d.requestStatus?.result) {
            entry.resolve(d.responseData || {})
          } else {
            entry.reject(new Error(d.requestStatus?.comment || `OBS error ${d.requestStatus?.code}`))
          }
        }
      }

      ws.onerror = () => {
        clearTimeout(timeout)
        if (!settled) {
          settled = true
          reject(new Error('Gagal terhubung ke OBS WebSocket (pastikan OBS & WebSocket Server v5 aktif)'))
        }
      }

      ws.onclose = (ev) => {
        clearTimeout(timeout)
        const wasConnected = this.connected
        this.connected = false
        this.pending.forEach((entry) => {
          clearTimeout(entry.timer)
          entry.reject(new Error('Koneksi OBS WebSocket terputus'))
        })
        this.pending.clear()
        if (!settled) {
          settled = true
          reject(new Error(ev.reason || `Koneksi OBS ditutup (code ${ev.code})`))
        }
        if (wasConnected) {
          this.emit('ConnectionClosed', { code: ev.code, reason: ev.reason })
        }
      }
    })
  }

  call(requestType, requestData = {}) {
    if (!this.ws || !this.connected || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('OBS WebSocket belum terhubung'))
    }
    const requestId = `req-${++this.reqCounter}-${Date.now()}`
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error(`OBS request "${requestType}" timed out`))
      }, 6000)
      this.pending.set(requestId, { resolve, reject, timer })
      this.ws.send(JSON.stringify({
        op: 6,
        d: { requestType, requestId, requestData }
      }))
    })
  }

  async getTelemetry(previousStream = null) {
    const [stats, stream] = await Promise.all([
      this.call('GetStats').catch(() => null),
      this.call('GetStreamStatus').catch(() => null)
    ])
    const isNumber = (value) => Number.isFinite(value) && value >= 0
    let bitrateKbps = null
    if (stream?.outputActive && previousStream?.outputActive &&
      isNumber(stream.outputBytes) && isNumber(previousStream.outputBytes) &&
      isNumber(stream.outputDuration) && isNumber(previousStream.outputDuration)) {
      const bytes = stream.outputBytes - previousStream.outputBytes
      const elapsedMs = stream.outputDuration - previousStream.outputDuration
      if (bytes >= 0 && elapsedMs > 0) bitrateKbps = Math.round(bytes * 8 / elapsedMs)
    }

    const output = stream?.outputActive ? stream : stats
    return {
      stream,
      bitrateKbps,
      fps: isNumber(stats?.activeFps) ? stats.activeFps : null,
      cpuPercent: isNumber(stats?.cpuUsage) ? stats.cpuUsage : null,
      droppedFrames: isNumber(output?.outputSkippedFrames) ? output.outputSkippedFrames : null,
      totalFrames: isNumber(output?.outputTotalFrames) ? output.outputTotalFrames : null
    }
  }

  disconnect() {
    this.connected = false
    if (this.ws) {
      try {
        this.ws.close()
      } catch {
        // ignore
      }
      this.ws = null
    }
  }
}

export default ObsWebSocketClient
