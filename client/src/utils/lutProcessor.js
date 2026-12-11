/**
 * WebGL1 3D LUT Processor (.cube parser + procedural broadcast presets + 2D-tiled LUT renderer)
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

/**
 * Parse a standard .cube 3D LUT file into a 2D-tiled RGBA Uint8Array (width = size*size, height = size)
 * compatible with WebGL1 `TEXTURE_2D`.
 */
export function parseCubeLut(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Isi file .cube kosong')
  }
  const lines = text.split(/\r?\n/)
  let size = 0
  let title = 'Custom LUT'
  const triplets = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('TITLE')) {
      const m = line.match(/^TITLE\s+"?([^"]+)"?/)
      if (m) title = m[1].trim()
      continue
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      const m = line.match(/^LUT_3D_SIZE\s+(\d+)/)
      if (m) size = parseInt(m[1], 10)
      continue
    }
    if (/^[A-Z_]+/.test(line)) continue

    const parts = line.split(/\s+/)
    if (parts.length >= 3) {
      const r = parseFloat(parts[0])
      const g = parseFloat(parts[1])
      const b = parseFloat(parts[2])
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        triplets.push(r, g, b)
      }
    }
  }

  if (!size || size < 2 || size > 65) {
    throw new Error('LUT_3D_SIZE tidak valid (harus 2..65)')
  }
  const expected = size * size * size * 3
  if (triplets.length < expected) {
    throw new Error(`Data LUT tidak lengkap (${triplets.length / 3} dari ${size * size * size} entri)`)
  }

  // Tile 3D cube (r, g, b) into 2D texture: x = r + b * size, y = g
  const width = size * size
  const height = size
  const data = new Uint8Array(width * height * 4)

  let idx = 0
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const rr = clamp01(triplets[idx++])
        const gg = clamp01(triplets[idx++])
        const bb = clamp01(triplets[idx++])
        const px = (g * width + (b * size + r)) * 4
        data[px] = Math.round(rr * 255)
        data[px + 1] = Math.round(gg * 255)
        data[px + 2] = Math.round(bb * 255)
        data[px + 3] = 255
      }
    }
  }

  return { title, size, data }
}

function generateProceduralLut(size, transformFn) {
  const width = size * size
  const height = size
  const data = new Uint8Array(width * height * 4)
  const denom = size - 1

  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const [nr, ng, nb] = transformFn(r / denom, g / denom, b / denom)
        const px = (g * width + (b * size + r)) * 4
        data[px] = Math.round(clamp01(nr) * 255)
        data[px + 1] = Math.round(clamp01(ng) * 255)
        data[px + 2] = Math.round(clamp01(nb) * 255)
        data[px + 3] = 255
      }
    }
  }
  return { size, data }
}

const sCurve = (x, amount = 0.25) => {
  const t = clamp01(x)
  const s = t * t * (3 - 2 * t)
  return t * (1 - amount) + s * amount
}

export const BUILTIN_LUTS = [
  {
    id: 'none',
    name: 'Original (Tanpa LUT)',
    description: 'Warna asli kamera tanpa LUT',
    build: () => null
  },
  {
    id: 'broadcast-punch',
    name: 'Broadcast Punch',
    description: 'Kontras tegas & warna kulit natural untuk siaran olahraga',
    build: () =>
      generateProceduralLut(17, (r, g, b) => {
        const cr = sCurve(r, 0.32)
        const cg = sCurve(g, 0.3)
        const cb = sCurve(b, 0.28)
        const luma = cr * 0.299 + cg * 0.587 + cb * 0.114
        return [
          luma + (cr - luma) * 1.16,
          luma + (cg - luma) * 1.14,
          luma + (cb - luma) * 1.12
        ]
      })
  },
  {
    id: 'cinematic-teal-orange',
    name: 'Cinematic Teal & Orange',
    description: 'Shadow kebiruan & highlight hangat dramatis',
    build: () =>
      generateProceduralLut(17, (r, g, b) => {
        const cr = sCurve(r, 0.35)
        const cg = sCurve(g, 0.3)
        const cb = sCurve(b, 0.35)
        const luma = cr * 0.299 + cg * 0.587 + cb * 0.114
        const shadowWeight = 1 - luma
        const highlightWeight = luma
        return [
          cr + highlightWeight * 0.08 - shadowWeight * 0.06,
          cg + highlightWeight * 0.02 + shadowWeight * 0.02,
          cb - highlightWeight * 0.08 + shadowWeight * 0.09
        ]
      })
  },
  {
    id: 'vivid-outdoor',
    name: 'Vivid Outdoor',
    description: 'Cerah & saturasi tinggi untuk venue panjat tebing outdoor',
    build: () =>
      generateProceduralLut(17, (r, g, b) => {
        const cr = Math.pow(clamp01(r), 0.92)
        const cg = Math.pow(clamp01(g), 0.92)
        const cb = Math.pow(clamp01(b), 0.94)
        const luma = cr * 0.299 + cg * 0.587 + cb * 0.114
        return [
          luma + (cr - luma) * 1.28,
          luma + (cg - luma) * 1.28,
          luma + (cb - luma) * 1.25
        ]
      })
  },
  {
    id: 'rec709-clean',
    name: 'Rec.709 Clean',
    description: 'Koreksi log/flat menjadi Rec.709 standar siaran',
    build: () =>
      generateProceduralLut(17, (r, g, b) => [
        sCurve(r * 1.04 - 0.02, 0.4),
        sCurve(g * 1.04 - 0.02, 0.4),
        sCurve(b * 1.04 - 0.02, 0.4)
      ])
  },
  {
    id: 'noir-mono',
    name: 'Noir Monochrome',
    description: 'Hitam-putih kontras tinggi untuk replay/highlight',
    build: () =>
      generateProceduralLut(17, (r, g, b) => {
        const luma = sCurve(r * 0.299 + g * 0.587 + b * 0.114, 0.45)
        return [luma, luma, luma]
      })
  }
]

const customLutCache = new Map()

export async function resolveLutData(activeId) {
  if (!activeId || activeId === 'none') return null
  const builtin = BUILTIN_LUTS.find((item) => item.id === activeId)
  if (builtin) return builtin.build()

  if (customLutCache.has(activeId)) {
    return customLutCache.get(activeId)
  }

  const res = await fetch(`/api/broadcast/luts/${encodeURIComponent(activeId)}`)
  if (!res.ok) return null
  const text = await res.text()
  const parsed = parseCubeLut(text)
  customLutCache.set(activeId, parsed)
  return parsed
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2((aPos.x + 1.0) * 0.5, 1.0 - (aPos.y + 1.0) * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uVideo;
uniform sampler2D uLut;
uniform float uLutSize;
uniform float uHasLut;
uniform float uIntensity;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uMirror;
varying vec2 vUv;

vec3 sampleLut(vec3 col) {
  float size = uLutSize;
  float sliceSize = 1.0 / size;
  float slicePixelSize = sliceSize / size;
  float sliceInnerSize = slicePixelSize * (size - 1.0);
  float zSlice0 = min(floor(col.b * (size - 1.0)), size - 1.0);
  float zSlice1 = min(zSlice0 + 1.0, size - 1.0);
  float xOffset = slicePixelSize * 0.5 + col.r * sliceInnerSize;
  float yCoord = (0.5 + col.g * (size - 1.0)) / size;
  vec2 uv0 = vec2(zSlice0 * sliceSize + xOffset, yCoord);
  vec2 uv1 = vec2(zSlice1 * sliceSize + xOffset, yCoord);
  vec3 c0 = texture2D(uLut, uv0).rgb;
  vec3 c1 = texture2D(uLut, uv1).rgb;
  float zFrac = fract(col.b * (size - 1.0));
  return mix(c0, c1, zFrac);
}

void main() {
  vec2 uv = vec2(uMirror > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
  vec3 orig = texture2D(uVideo, uv).rgb;
  vec3 col = orig;

  // Exposure (EV stops)
  col *= pow(2.0, uExposure);
  // Contrast
  col = (col - 0.5) * uContrast + 0.5;
  // Saturation
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, uSaturation);
  col = clamp(col, 0.0, 1.0);

  if (uHasLut > 0.5) {
    vec3 lutCol = sampleLut(col);
    col = mix(col, lutCol, clamp(uIntensity, 0.0, 1.0));
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

function compileShader(gl, type, src) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(info || 'Shader compile failed')
  }
  return shader
}

export function createWebGlLutRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false })
  if (!gl) return null

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
  const program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error('WebGL program link failed')
  }
  gl.useProgram(program)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  const createTex = (unit) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return tex
  }

  const videoTex = createTex(0)
  const lutTex = createTex(1)

  const loc = {
    uVideo: gl.getUniformLocation(program, 'uVideo'),
    uLut: gl.getUniformLocation(program, 'uLut'),
    uLutSize: gl.getUniformLocation(program, 'uLutSize'),
    uHasLut: gl.getUniformLocation(program, 'uHasLut'),
    uIntensity: gl.getUniformLocation(program, 'uIntensity'),
    uExposure: gl.getUniformLocation(program, 'uExposure'),
    uContrast: gl.getUniformLocation(program, 'uContrast'),
    uSaturation: gl.getUniformLocation(program, 'uSaturation'),
    uMirror: gl.getUniformLocation(program, 'uMirror')
  }

  gl.uniform1i(loc.uVideo, 0)
  gl.uniform1i(loc.uLut, 1)

  let currentLutSize = 0

  const setLut = (lutData) => {
    if (!lutData || !lutData.data || !lutData.size) {
      currentLutSize = 0
      return
    }
    currentLutSize = lutData.size
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, lutTex)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      lutData.size * lutData.size,
      lutData.size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      lutData.data
    )
  }

  const render = (videoEl, params = {}) => {
    if (!videoEl || videoEl.readyState < 2) return false
    const vw = videoEl.videoWidth || 1280
    const vh = videoEl.videoHeight || 720
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw
      canvas.height = vh
    }
    gl.viewport(0, 0, canvas.width, canvas.height)

    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, videoTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl)

    gl.uniform1f(loc.uLutSize, currentLutSize || 17)
    gl.uniform1f(loc.uHasLut, currentLutSize > 0 ? 1 : 0)
    gl.uniform1f(loc.uIntensity, Number.isFinite(params.intensity) ? params.intensity : 1)
    gl.uniform1f(loc.uExposure, Number.isFinite(params.exposure) ? params.exposure : 0)
    gl.uniform1f(loc.uContrast, Number.isFinite(params.contrast) ? params.contrast : 1)
    gl.uniform1f(loc.uSaturation, Number.isFinite(params.saturation) ? params.saturation : 1)
    gl.uniform1f(loc.uMirror, params.mirror ? 1 : 0)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return true
  }

  const destroy = () => {
    gl.deleteTexture(videoTex)
    gl.deleteTexture(lutTex)
    gl.deleteBuffer(buf)
    gl.deleteProgram(program)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
  }

  return { setLut, render, destroy }
}
