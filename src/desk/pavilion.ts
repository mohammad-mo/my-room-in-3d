import * as T from 'three'
import { group, lit, type Model, solid } from './model'
import { plate, print, sheet } from './parts'
import { paint } from './textures'

const flat = -Math.PI / 2

function emblem(color: string) {
  const logo = lit(
    color,
    paint(256, 256, (c) => {
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(128, 128, 127, 0, Math.PI * 2)
      c.fill()
      c.translate(128, 128)
      c.transform(1, 0, -0.34, 1, 0, 0)
      c.globalCompositeOperation = 'destination-out'
      c.fillRect(-94, -142, 26, 201)
      c.fillRect(-68, -57, 50, 21)
      c.fillRect(-43, -54, 25, 113)
      c.fillRect(6, -57, 26, 202)
      c.fillRect(32, -57, 51, 21)
      c.fillRect(58, -52, 25, 110)
      c.fillRect(32, 38, 51, 20)
    }),
  )
  logo.transparent = true
  logo.depthWrite = false
  return logo
}

function keyboardDeck(m: Model, base: T.Group) {
  const pitch = 1.745
  const rows = [
    'esc f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12 ins del home end pgUp pgDn',
    '` 1 2 3 4 5 6 7 8 9 0 - = backspace:2 num / × −',
    'tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 7 8 9 +',
    "caps:1.75 A S D F G H J K L ; ' enter:2.25 4 5 6 _:1",
    'shift:1.75 Z X C V B N M , . ? shift:1.25 ↑ end 1 2 3 enter',
    'ctrl fn ❖ alt:1.25 space:5.5 alt:1.25 ctrl ← ↓ → 0:2 . _:1',
  ]
  const cap = solid('#1e2022', 0.74, 0.03)
  const light = lit('#52ac42')
  m.mesh(
    base,
    plate(33.64, 10.87, 0.28, 0.11, 0.041),
    '#111217',
    0,
    0.982,
    -2.62,
  ).rotation.x = flat
  const keys: { x: number; z: number; w: number; h: number; text: string }[] = []
  for (const [row, line] of rows.entries()) {
    let col = 0
    for (const key of line.split(' ')) {
      const [text, span] = key.split(':')
      const units = Number(span || 1)
      const w = units * pitch - 0.146
      const x = (col + units / 2 - 9.5) * pitch
      col += units
      if (text === '_') continue
      const tall = col === 19 && (row === 2 || row === 4)
      const z = row === 0 ? -4.72 : (row - 3) * 1.88 + 0.496 + (tall ? 0.94 : 0)
      const h = row === 0 ? 0.95 : tall ? 3.608 : 1.728
      m.box(base, light, x, 1.044, z - 2.62, w, 0.068, h, 0.031)
      m.box(base, cap, x, 1.142, z - 2.62, w - 0.154, 0.179, h - 0.154, 0.079)
      keys.push({ x, z, w, h, text })
    }
  }
  const legends = paint(2048, 768, (c) => {
    c.scale(2048 / 34, 768 / 12)
    c.translate(17, 6)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const { x, z, w, h, text } of keys) {
      c.fillStyle = '#b1e6a3'
      c.save()
      c.scale(0.01, 0.01)
      c.font = text.length > 1 ? '500 31px Arial' : '500 46px Arial'
      if (text !== 'space') c.fillText(text, 100 * x, 100 * z + 3.5, 100 * w - 26)
      c.restore()
      if (text.length === 1 && 'WASD'.includes(text)) {
        c.lineWidth = 0.059
        c.strokeStyle = '#7ed16d'
        c.strokeRect(x - w / 2 + 0.18, z - h / 2 + 0.18, w - 0.36, h - 0.36)
      }
    }
  })
  const letters = lit('#fff', legends)
  letters.transparent = true
  letters.depthWrite = false
  m.plane(base, letters, 0, 1.25, -2.62, 34, 12).rotation.x = flat
}

export function pavilion(m: Model, base: T.Group, screen: T.Material) {
  const carbon = solid('#252628', 0.71, 0.04)
  const graphite = solid('#343537', 0.64, 0.08)
  const dark = '#101116'
  // The lower chassis slopes inwards under the lip of the keyboard deck.
  const hull = new T.BoxGeometry(36, 1.38, 24, 1, 3, 1)
  const v = hull.attributes.position
  for (let i = 0; i < v.count; i++)
    if (v.getY(i) < -0.5) {
      v.setX(i, v.getX(i) * 0.961)
      v.setZ(i, v.getZ(i) * 0.93)
    }
  hull.computeVertexNormals()
  m.mesh(base, hull, carbon, 0, -0.036, 0)
  m.mesh(base, plate(36, 24, 0.25, 0.315, 0.064), graphite, 0, 0.796, 0).rotation.x = flat
  m.box(base, dark, 0, 0.59, 12, 35.86, 0.096, 0.06, 0.021)
  m.box(base, '#515255', 0, 0.82, 12.001, 35.75, 0.058, 0.035, 0.015)
  keyboardDeck(m, base)
  m.mesh(
    base,
    plate(11.86, 6.68, 0.134, 0.048, 0.019),
    dark,
    -3.66,
    0.972,
    6.94,
  ).rotation.x = flat
  m.mesh(
    base,
    plate(11.76, 6.58, 0.123, 0.051, 0.018),
    '#414144',
    -3.66,
    0.981,
    6.94,
  ).rotation.x = flat
  const grille = solid(
    '#ffffff',
    0.68,
    0.04,
    paint(2048, 128, (c) => {
      c.fillStyle = '#34353a'
      c.fillRect(0, 0, 2048, 128)
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 252; x++) {
          const h = Math.abs((x % 24) - 12)
          c.fillStyle = y <= h ? '#16161a' : '#242528'
          c.beginPath()
          c.arc(16 + x * 8 + (y % 2) * 4, y * 8, 2.52, 0, Math.PI * 2)
          c.fill()
        }
    }),
  )
  m.plane(base, grille, 0, 0.961, -9.41, 33.2, 1.85).rotation.x = flat
  m.plane(base, print('B&O', '#bbbbbd'), 15.72, 0.965, 3.8, 2.85, 0.54).rotation.x = flat
  for (const [i, name] of ['CORE i5', 'GEFORCE'].entries()) {
    const z = 7.39 + i * 1.954
    m.box(base, i ? dark : '#c9cbd1', 15.49, 0.973, z, 1.94, 0.054, 1.816, 0.025)
    m.box(base, i ? '#83c932' : '#61718d', 15.49, 1.004, z - 0.565, 1.92, 0.025, 0.52)
    m.plane(
      base,
      print(name, i ? '#eee' : '#343543', 600, true),
      15.49,
      1.024,
      z + 0.251,
      1.687,
      0.464,
    ).rotation.x = flat
  }
  for (const s of [-1, 1]) {
    const side = group(base, s * 17.999, 0.232, 0, (s * Math.PI) / 2)
    const ports =
      s < 0
        ? [
            [-8.26, 1.69],
            [-6.06, 1.43],
            [-3.72, 1.57],
            [-1.85, 0.872],
            [6.79, 3.06],
          ]
        : [
            [-6.48, 1.451],
            [-4.52, 1.451],
          ]
    for (const [z, width] of ports) {
      m.box(side, '#65656c', -s * z, 0, 0, width + 0.087, 0.563, 0.074, 0.032)
      m.box(side, dark, -s * z, 0, 0.04, width, 0.49, 0.063, 0.029)
      if (width < 1.53)
        m.box(side, '#7cbb59', -s * z, 0.038, 0.077, width * 0.74, 0.105, 0.047)
    }
    m.cylinder(side, dark, -s * 3.94, 0, 0.026, 0.186, 0.048).rotation.x = flat
  }
  m.box(base, dark, 0, 0.221, -11.802, 29, 0.818, 0.34)
  for (let i = 0; i < 60; i++)
    m.box(base, carbon, (i - 29.5) * 0.484, 0.235, -11.952, 0.127, 0.724, 0.179)
  // On the 15-inch version the hinge spans 396 of the lid's 519 pixels.
  // Build both hinge ends and the display from the same pivot on the deck.
  const span = 27.4
  const hinge = group(base, 0, 1.56, -10.98)
  const gunmetal = solid('#4a4b4d', 0.39, 0.34)
  const cap = new T.Shape()
  cap.moveTo(span / 2 + 0.08, -0.63)
  cap.lineTo(span / 2 + 0.08, 0.45)
  cap.lineTo(17.91, 0.24)
  cap.lineTo(17.91, -0.63)
  cap.closePath()
  m.box(hinge, dark, 0, -0.39, 0, span, 0.53, 1.49, 0.08)
  m.cylinder(hinge, carbon, 0, 0, 0, 0.54, span).rotation.z = flat
  m.box(hinge, graphite, 0, 0.19, 0.427, span - 0.64, 0.37, 0.31, 0.136)
  for (const sign of [-1, 1]) {
    m.mesh(hinge, sheet(cap, 1.74, 0.036), gunmetal, 0, 0, 0).rotation.y =
      sign > 0 ? 0 : Math.PI
    m.box(hinge, carbon, sign * 15.86, -0.47, 0.866, 4.14, 0.28, 0.22, 0.036)
    m.cylinder(hinge, dark, sign * (span / 2 - 0.14), 0, 0, 0.579, 0.32).rotation.z = flat
    m.cylinder(
      hinge,
      gunmetal,
      sign * (span / 2 - 0.324),
      0,
      0,
      0.556,
      0.052,
    ).rotation.z = flat
  }

  const lid = group(hinge)
  lid.rotation.x = -base.rotation.x - 0.155
  m.box(lid, carbon, 0, 0.55, 0, span - 0.12, 1.11, 0.84, 0.114)
  m.plane(
    lid,
    print('P A V I L I O N', '#8ece58', 500, true),
    0,
    0.57,
    -0.424,
    4.5,
    0.42,
  ).rotation.y = Math.PI
  // The cutaways sit above the silver shoulders, leaving daylight between them.
  const outline = new T.Shape()
  outline.moveTo(-span / 2, 0.87)
  outline.lineTo(-17.88, 1.61)
  outline.lineTo(-17.88, 24.52)
  outline.quadraticCurveTo(-17.88, 24.8, -17.61, 24.8)
  outline.lineTo(17.61, 24.8)
  outline.quadraticCurveTo(17.88, 24.8, 17.88, 24.52)
  outline.lineTo(17.88, 1.61)
  outline.lineTo(span / 2, 0.87)
  outline.closePath()
  m.mesh(lid, sheet(outline, 0.65, 0.065), graphite, 0, 0, -0.124)
  m.mesh(lid, sheet(outline, 0.2, 0.04), carbon, 0, 0, 0.288)
  m.mesh(lid, plate(34.85, 19.74, 0.12, 0.064, 0.019), dark, 0, 13.69, 0.404)
  // The cached bezel supplies one depth per pixel. Bias the live screen by
  // one pixel of slope so even its farthest MSAA sample clears that depth.
  screen.polygonOffset = true
  screen.polygonOffsetFactor = -1
  screen.polygonOffsetUnits = -1
  const width = 34.53,
    height = 19.425
  const panel = m.plane(lid, screen, 0, 13.69, 0.47, width, height)
  m.plane(lid, emblem('#b4b4b2'), 0, 2.39, 0.4, 1.08, 1.08)
  m.plane(lid, emblem('#78bb3c'), 0, 12.88, -0.454, 4.19, 4.19).rotation.y = Math.PI
  m.cylinder(lid, gunmetal, 0, 24.13, 0.389, 0.24, 0.062).rotation.x = flat
  m.ball(lid, '#0e1221', 0, 24.13, 0.433, 0.15, 0.15, 0.04)
  m.ball(lid, '#838894', -0.04, 24.17, 0.469, 0.036)
  for (const x of [-3.1, -0.82, 0.82, 3.1]) m.ball(lid, dark, x, 24.13, 0.391, 0.059)

  // The model is batched next. Preserve the transform from the upper-left
  // corner of the live desktop to the actual glass, including the hinge tilt.
  panel.updateWorldMatrix(true, false)
  return panel.matrixWorld
    .clone()
    .multiply(new T.Matrix4().makeTranslation(-width / 2, height / 2, 0))
    .scale(new T.Vector3(width / 1280, -height / 720, 1))
}
