import { CanvasTexture, SRGBColorSpace } from 'three'

type Context = CanvasRenderingContext2D

export function paint(
  width: number,
  height: number,
  draw: (ctx: Context) => void,
  options?: CanvasRenderingContext2DSettings,
) {
  if (typeof document === 'undefined') return new CanvasTexture() // Offline shadow bake only needs the geometry.
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', options)
  if (!ctx) throw new Error('Canvas 2D is unavailable')
  draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function randomSequence(seed: number) {
  let n = seed
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

// Low resolution, hard pixel edges and a shared palette across the sky and its reflection.
export function landscape() {
  // Keep the small planes in CPU memory for repeated composition and WebGL uploads.
  const options: CanvasRenderingContext2DSettings = { willReadFrequently: true }
  let draw = (_seconds: number) => {}
  function prepare(c: Context) {
    // Bake each depth once. Moving the lake never moves the shoreline or pines.
    function layer() {
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 240
      canvas.getContext('2d', options)?.drawImage(c.canvas, 0, 0)
      c.clearRect(0, 0, 480, 240)
      return canvas
    }
    const rand = randomSequence(42)
    const sky = c.createLinearGradient(0, 0, 0, 160)
    ;['#221657', '#58309d', '#a749ba', '#f66098', '#ff9368', '#ffe09c'].forEach(
      (color, i) => {
        sky.addColorStop(i / 5, color)
      },
    )
    c.fillStyle = sky
    c.fillRect(0, 0, 480, 240)
    const twilight = layer()
    const stars = Array.from({ length: 200 }, () => [
      Math.floor(rand() * 480),
      Math.floor(rand() * 93),
    ])
    const glow = c.createRadialGradient(253, 120, 23, 253, 120, 107)
    glow.addColorStop(0, '#ffb764ee')
    glow.addColorStop(1, '#ff5b3600')
    c.fillStyle = glow
    c.fillRect(0, 0, 480, 240)
    for (let y = -30; y <= 30; y++) {
      const r = Math.round(Math.sqrt(930 - y * y))
      c.fillStyle = y < 0 ? '#fffad3' : '#fff2b0'
      c.fillRect(253 - r, 118 + y, 2 * r, 1)
    }
    const sun = layer()
    // Long, stepped clouds.
    for (let i = 0; i < 44; i++) {
      const x = rand() * 500 - 20,
        y = Math.round(44 + rand() * 87)
      if (Math.abs(x - 250) < 66 && y < 121) continue
      const w = 5 + rand() * 63
      c.fillStyle = y < 85 ? '#ff88c468' : '#ffb295a0'
      for (let j = 0; j < w; j += 3) {
        const h = Math.round(
          Math.sin((j / w) * Math.PI) * (3 + 2 * Math.sin(j / 9) + rand() * 2),
        )
        c.fillRect(Math.floor(x + j), y - h, 3, h)
      }
      c.fillStyle = '#ffb08e99'
      c.fillRect(Math.floor(x - 6), y + 2, w / 2, 1)
    }
    const clouds = layer()
    function pine(x: number, y: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y - h, Math.ceil(h / 35), h)
      for (let j = 2; j < h * 0.92; j++) {
        const w = Math.round(j * (0.09 + rand() * 0.1) * (1 + 0.22 * Math.sin(j * 0.8)))
        c.fillRect(x - w, y - h + j, w * 2 + 1, 1)
      }
    }
    function ridge(points: number[], color: string, edge: string, trees = 0) {
      let noise = 0
      for (let x = 0; x < 480; x++) {
        const t = (x / 480) * (points.length - 1)
        const i = Math.floor(t)
        noise = noise * 0.91 + (rand() - 0.5) * 3.6
        const y = Math.round(points[i] + (points[i + 1] - points[i]) * (t - i) + noise)
        c.fillStyle = color
        c.fillRect(x, y, 1, 240 - y)
        if (points[i + 1] > points[i] === x < 245) {
          c.fillStyle = edge
          c.fillRect(
            x,
            y,
            1,
            Math.floor(2 + rand() * 3 + 7 * Math.abs(Math.sin(x * 0.091))),
          )
        }
        if (trees && rand() < 0.32) pine(x, y, Math.round(2 + rand() * trees), color)
      }
    }
    ridge(
      [82, 101, 93, 123, 111, 135, 118, 147, 138, 145, 120, 105, 129, 91, 105, 73, 87],
      '#ae518f',
      '#f68291',
    )
    ridge(
      [105, 94, 83, 115, 128, 124, 142, 155, 148, 142, 127, 107, 95, 116, 82, 74, 90],
      '#663d98',
      '#aa59af',
    )
    ridge(
      [90, 108, 124, 130, 148, 150, 159, 153, 148, 136, 137, 104, 97],
      '#3b2975',
      '#553890',
      5,
    )
    const mountains = layer()
    const water = c.createLinearGradient(0, 160, 0, 240)
    water.addColorStop(0, '#ff9078')
    water.addColorStop(0.24, '#c45baf')
    water.addColorStop(1, '#4624a3')
    c.fillStyle = water
    c.fillRect(0, 160, 480, 80)
    for (let i = 0; i < 1200; i++) {
      const y = Math.floor(rand() * 80)
      const x = Math.floor(253 + (rand() - 0.5) * (i < 870 ? 450 : 65 - y * 0.45))
      c.fillStyle =
        Math.abs(x - 253) < 32 - y * 0.23
          ? i % 4
            ? '#ffad73'
            : '#fff0ae'
          : i % 4
            ? '#4c2b9c50'
            : '#ff9cca8c'
      c.fillRect(x, 160 + y, Math.floor(rand() * 14) + 1, 1)
    }
    const lake = layer()
    function forest(side: number, start: number, color: string, base: number) {
      for (let j = start; j >= 0; j--) {
        const x = side > 0 ? j : 479 - j
        const y = Math.round(base - ((start - j) * 0.17 + Math.sin(j * 0.039) * 5))
        c.fillStyle = color
        c.fillRect(x, y, 1, base - y + 8)
        if (rand() < 0.43) pine(x, y, Math.floor((start - j) * rand() * 0.23) + 4, color)
        if (rand() < 0.11) c.fillRect(x - 6, base + 8 + Math.round(rand() * 6), 15, 1)
      }
    }
    forest(1, 187, '#281b60', 167)
    forest(-1, 152, '#281b60', 172)
    forest(-1, 184, '#171440', 205)
    forest(1, 135, '#171440', 194)
    for (const [x, h] of [
      [5, 192],
      [40, 127],
      [60, 148],
      [83, 101],
      [105, 76],
      [117, 61],
      [355, 55],
      [382, 94],
      [420, 136],
      [456, 169],
      [473, 131],
    ]) {
      pine(x, 234, h, '#100d32')
    }
    ridge([186, 209, 221, 241, 253, 252, 239, 222, 214, 188], '#100d32', '#100d32', 6)
    const trees = layer()
    draw = (time) => {
      c.drawImage(twilight, 0, 0)
      for (const [i, [x, y]] of stars.entries()) {
        const light = 0.5 + 0.5 * Math.sin(i * 17 + time * (1.2 + (i % 5) * 0.42))
        c.globalAlpha = 0.27 + 0.73 * light
        c.fillStyle = i % 8 ? '#ffd9f6' : '#fff4d7'
        c.fillRect(x, y, 1, 1)
        if (i % 16 === 0 && light > 0.48) {
          c.fillRect(x - 1, y, 3, 1)
          c.fillRect(x, y - 2, 1, 5)
        }
      }
      // A single, tapered meteor, alternating across the sky.
      const cycle = time + 0.45
      const t = cycle % 12
      if (t < 1.65) {
        const x = [420, 224, 350, 164][Math.floor(cycle / 12) % 4] - Math.round(t * 91)
        c.fillStyle = '#fff4df'
        for (let j = 0; j < 39; j++) {
          c.globalAlpha = Math.min(1, t * 4, (1.65 - t) * 2) * (1 - j / 39)
          c.fillRect(x + j, Math.round(9 + (91 * t - j) * 0.46), 2, j < 3 ? 2 : 1)
        }
      }
      c.globalAlpha = 1
      c.drawImage(sun, 0, 0)
      const drift = Math.floor(time * 2.7) % 480
      c.drawImage(clouds, drift, 0)
      c.drawImage(clouds, drift - 480, 0)
      c.drawImage(mountains, 0, 0)
      // Scroll narrow bands of reflected sunlight by whole pixels.
      for (let y = 160; y < 240; y += 2) {
        const shift = Math.round(
          3 * Math.sin(y * 12.7 + time * 1.9) + 2 * Math.sin(y * 0.42 - time * 2.3),
        )
        c.drawImage(lake, 0, y, 480, 2, shift, y, 480, 2)
      }
      c.drawImage(trees, 0, 0)
    }
    draw(0)
  }
  const texture = paint(480, 240, prepare, options)
  return {
    texture,
    update(seconds: number) {
      draw(seconds)
      texture.needsUpdate = true
    },
  }
}

export function editor() {
  return paint(960, 540, (c) => {
    c.fillStyle = '#14142a'
    c.fillRect(0, 0, 960, 540)
    c.fillStyle = '#21213c'
    c.fillRect(0, 0, 960, 36)
    c.fillRect(0, 36, 46, 504)
    c.fillRect(0, 520, 960, 20)
    ;['#fc6378', '#ffca63', '#5ce1b6'].forEach((col, i) => {
      c.fillStyle = col
      c.beginPath()
      c.arc(21 + i * 20, 18, 6, 0, Math.PI * 2)
      c.fill()
    })
    c.font = '15px monospace'
    c.fillStyle = '#a1a1ca'
    c.fillText('desk.ts    —    my-room-in-3d', 345, 24)
    const files = [
      '⌄  src',
      '  ⌄ desk',
      '    ▪ desk.ts',
      '    ▪ screens.ts',
      '    ▪ light.ts',
      '  › shaders',
      '  ▪ App.tsx',
      '  ▪ styles.css',
      '›  public',
      '▪  index.html',
      '▪  README.md',
    ]
    files.forEach((s, i) => {
      c.fillStyle = i === 2 ? '#76eced' : '#9896be'
      c.fillText(s, 62, 70 + 26 * i)
      if (i < 6) c.fillRect(15, 57 + 39 * i, 15, 16)
    })
    c.fillStyle = '#1d1b32'
    c.fillRect(230, 36, 730, 484)
    c.font = '19px monospace'
    const lines = [
      "import { Scene, Color } from 'three'",
      '',
      'const room = new Scene()',
      'room.background = new Color(0x181838)',
      '',
      '// Hello from Tehran',
      'const developer = {',
      "  name: 'Mohammad',",
      "  role: 'Front-end developer',",
      "  loves: ['design', 'code', 'coffee']",
      '}',
      '',
      'function animate(time) {',
      '  desk.update(time)',
      '  renderer.render(room, camera)',
      '}',
      '',
      'renderer.setAnimationLoop(animate)',
    ]
    lines.forEach((line, i) => {
      let x = 305
      const y = 70 + i * 25
      c.fillStyle = '#66628c'
      c.fillText(String(i + 1), 254, y)
      for (const token of line.split(/(\/\/.*|'[^']*'|\w+)/)) {
        c.fillStyle = token.startsWith('//')
          ? '#8a83ad'
          : token.startsWith("'")
            ? '#aff09e'
            : /^(const|new|import|from|function)$/.test(token)
              ? '#ff79bb'
              : /^[A-Z]|animate|render|update/.test(token)
                ? '#ffca83'
                : /^\w/.test(token)
                  ? '#75ccff'
                  : '#e6d9fc'
        c.fillText(token, x, y)
        x += c.measureText(token).width
      }
    })
  })
}
export function surface(kind: 'wood' | 'wall' | 'felt') {
  const rand = randomSequence(91)
  return paint(1024, 512, (c) => {
    const pixels = c.createImageData(1024, 512)
    for (let y = 0; y < 512; y++) {
      let grain = 0
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4
        const v =
          y + 4 * Math.sin(x * 0.007 + y * 0.027) + 1.4 * Math.sin(0.014 * x + 0.056 * y)
        grain = grain * 0.92 + (rand() - 0.5) * 10
        const noise =
          kind === 'wood'
            ? Math.sin(v * 0.68) * 6 +
              Math.sin(v * 0.17) * 5 +
              Math.sin(v * 2) * 4 +
              grain * 0.7 +
              rand() * 10
            : kind === 'felt'
              ? rand() * 148 - 65
              : rand() * 32
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 218 + noise
        pixels.data[i + 3] = 255
      }
    }
    c.putImageData(pixels, 0, 0)
    if (kind === 'felt') {
      for (let i = 0; i < 42000; i++) {
        const x = rand() * 1024,
          y = rand() * 512,
          a = rand() * Math.PI
        c.strokeStyle = i % 2 ? '#73676255' : '#f6eadb95'
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + Math.sin(a) * 5, y + Math.cos(a) * 5)
        c.stroke()
      }
    }
  })
}

export function halo() {
  return paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    ;[1, 0.76, 0.41, 0.15, 0.035, 0].forEach((a, i) => {
      g.addColorStop(i / 5, `rgba(255,255,255,${a})`)
    })
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
}

// A small studio panorama gives the enamel, glass and metal trim a window
// and warm desktop to reflect without drawing the whole desk into a cubemap.
export function reflections() {
  return paint(512, 256, (c) => {
    const backdrop = c.createLinearGradient(0, 0, 0, 256)
    for (const [t, col] of [
      [0, '#acacbe'],
      [0.46, '#3f3643'],
      [0.55, '#1b1421'],
      [0.59, '#99847b'],
      [1, '#36283a'],
    ] as const)
      backdrop.addColorStop(t, col)
    c.fillStyle = backdrop
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#fffbf6'
    for (const x of [13, 42, 71]) c.fillRect(x, 57, 26, 85)
    c.fillStyle = '#e3e3ff'
    c.fillRect(308, 86, 17, 75)
    c.fillRect(341, 65, 57, 53)
    c.fillRect(157, 36, 82, 21)
  })
}
