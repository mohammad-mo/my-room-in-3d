import * as T from 'three'
import { black, group, lit, type Model, shell, solid, white } from './model'
import { plate, print, sheet } from './parts'
import { paint } from './textures'

export function digitalClock(m: Model) {
  const p = group(m.root, -3, 4.98, -19.2)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran',
    hour: '2-digit',
    minute: '2-digit',
  })
  const lookup = [
    'abcdef',
    'bc',
    'abged',
    'abgcd',
    'fgbc',
    'afgcd',
    'afgecd',
    'abc',
    'abcdefg',
    'abcdfg',
  ]
  const map = paint(28, 1, () => {})
  map.magFilter = map.minFilter = T.NearestFilter
  map.generateMipmaps = false
  const led = lit('#fff', map)
  // One texel per diffuser. The open spaces between the segments stay empty.
  for (const [i, x] of [-8.52, -4.05, 4.05, 8.52].entries()) {
    for (const [j, [dx, dy]] of [
      [0, 3.54],
      [1.77, 1.77],
      [1.77, -1.77],
      [0, -3.54],
      [-1.77, -1.77],
      [-1.77, 1.77],
      [0, 0],
    ].entries()) {
      const shape = new T.Shape(
        [
          [-1.77, 0],
          [-1.29, -0.48],
          [1.29, -0.48],
          [1.77, 0],
          [1.29, 0.48],
          [-1.29, 0.48],
        ].map(([a, b]) => new T.Vector2(a, b)),
      )
      const unit = group(p, x + dx + dy * 0.102, dy, 0)
      if (j % 3) unit.rotation.z = Math.PI / 2 - 0.102
      m.mesh(unit, sheet(shape, 1.82, 0.094), black, 0, 0, 0)
      const face = new T.ShapeGeometry(shape)
      const uv = face.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (7 * i + j + 0.5) / 28, 0.5)
      m.mesh(unit, face, led, 0, 0, 0.92).scale.set(0.91, 0.82, 1)
    }
  }
  m.box(p, black, 0, 0, 0, 3.98, 6.83, 1.74, 0.22)
  m.box(p, '#c1c0c3', 0, 0, 0.85, 3.87, 6.58, 0.11, 0.049)
  for (const x of [-0.9, 0, 0.9]) m.box(p, black, x, 3.46, 0, 0.62, 0.22, 0.47, 0.06)

  // The two separator LEDs are always lit.
  const dots = lit('#fffaf0')
  for (const y of [-1.4, 1.4]) m.ball(p, dots, 0, y, 0.958, 0.252, 0.252, 0.025)
  for (const [i, label] of ['PM', 'AL', 'TEMP'].entries())
    m.plane(
      p,
      print(label, black),
      i ? 1.12 : -1.18,
      i === 2 ? -2.07 : 2.55,
      0.92,
      1.4,
      0.39,
    )
  m.box(p, black, 0, -4, 0, 7.9, 0.45, 1.04, 0.12)
  for (const s of [-1, 1]) {
    m.rod(p, black, [3 * s, -3.95, 0], [4.42 * s, -4.79, 0], 0.26, 0.46)
    m.box(p, black, 4.32 * s, -4.81, 0, 0.79, 0.34, 3.82, 0.14)
  }
  function update() {
    const c = map.image?.getContext('2d')
    if (!c) return
    const digits = time.format(new Date()).replace(':', '')
    for (let i = 0; i < 28; i++) {
      const on = lookup[Number(digits[Math.floor(i / 7)])].includes('abcdefg'[i % 7])
      c.fillStyle = on ? '#fffdfa' : '#46434a'
      c.fillRect(i, 0, 1, 1)
    }
    map.needsUpdate = true
  }
  return { update }
}

export const panelTilt = 0.072
export const screenCenter = new T.Vector3(-3, 38.9, -28).add(
  new T.Vector3(0, 0.53, 1.13).applyAxisAngle(new T.Vector3(1, 0, 0), -panelTilt),
)
export const screenWidth = 68.1
export const screenHeight = 28.73
export const speakerX = [-44, 38]

export function display(m: Model, screen: T.Material) {
  const p = group(m.root, -3, 13, -28)
  p.name = 'monitor'
  const panel = group(p, 0, 25.9, 0)
  panel.rotation.x = -panelTilt
  const gloss = solid('#121218', 0.23, 0.19)
  m.mesh(panel, plate(70.25, 32.8, 0.65, 2.1, 0.2), gloss, 0, 0, 0)
  m.mesh(panel, plate(70.14, 32.65, 0.65, 0.79, 0.15), black, 0, 0, -1.5)
  m.mesh(panel, plate(60, 26, 4, 2.88, 1.26), black, 0, 0, -2.62)
  m.plane(panel, screen, 0, 0.53, 1.13, screenWidth, screenHeight)
  m.mesh(panel, plate(70.02, 1.54, 0.48, 0.21, 0.08), gloss, 0, -15.58, 1.08)
  m.box(panel, gloss, 0, -16.31, 0.8, 4, 0.65, 0.51, 0.21)
  m.plane(panel, print('LG', '#cccbd0', 800), 0.48, -15.59, 1.203, 2.97, 0.91)
  m.cylinder(panel, '#cbcbd0', -0.53, -15.59, 1.206, 0.41, 0.035).rotation.x = Math.PI / 2
  m.plane(panel, print('L', black), -0.53, -15.59, 1.23, 1.84, 0.61)
  m.box(p, gloss, 0, 6.97, -6, 5.04, 14.4, 4, 0.84).rotation.x = 0.42
  m.cylinder(p, black, 0, 13.13, -3.64, 1.59, 5.15).rotation.z = Math.PI / 2
  m.mesh(p, plate(6.7, 4.9, 1.07, 0.59, 0.19), gloss, 0, 3.6, -7.59).rotation.x = -1.57
  // ArcLine foot has a broad flat top and two low, swept tips.
  const foot = new T.BoxGeometry(37, 1.13, 4.33, 48, 1, 2)
  const v = foot.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i),
      t = x / 18.5
    v.setXYZ(
      i,
      x - z * 0.37 * t,
      v.getY(i) + 0.62 + 0.51 * (1 - t * t),
      z - 5.48 + 12 * t * t,
    )
  }
  foot.computeVertexNormals()
  m.mesh(p, foot, gloss, 0, 0, 0)
  m.box(p, gloss, 0, 0.81, -7.56, 5.29, 1.61, 6.68, 0.64)
  m.wire(
    p,
    black,
    [
      [1, 12, -4],
      [3, 3, -10],
      [6, -1, -13],
      [4, -12, -13],
    ],
    0.18,
  )
  for (const [i, x] of speakerX.entries()) speaker(m, x, i ? 1 : -1)
}

function speaker(m: Model, x: number, side: number) {
  const foot = group(m.root, x, 13, -27, -0.16 * side)
  const s = group(foot, 0, 0.19, 2)
  s.rotation.x = -0.15
  m.mesh(s, plate(8.86, 23.91, 1.13, 5.19, 0.25), black, 0, 11.98, -2.1)
  m.mesh(s, plate(8.81, 23.89, 1.08, 0.22, 0.075), '#26262c', 0, 11.99, 0.53)
  m.mesh(s, plate(8.57, 23.65, 1.05, 0.75, 0.19), white, 0, 12, -4.94)
  m.box(foot, white, 0, 0.24, -4.67, 7.83, 0.48, 10.96, 0.21)
  m.box(foot, white, 0, 3.8, -7.15, 7.83, 9.12, 0.52, 0.2).rotation.x = 0.61
  const cone = solid('#3b3b40', 0.52, 0.04)
  cone.side = T.DoubleSide
  for (const y of [10.33, 18.98]) {
    m.cylinder(s, black, 0, y, 0.66, 3.85, 0.14).rotation.x = 1.57
    m.mesh(s, new T.RingGeometry(3.12, 3.75, 64), '#f4f1e8', 0, y, 0.76)
    m.ring(s, '#121217', 0, y, 0.8, 2.81, 0.295)
    m.mesh(
      s,
      new T.LatheGeometry(
        [
          [0, 0.75],
          [1.3, 0.77],
          [2.12, 0.85],
          [2.59, 0.98],
        ].map(([x, y]) => new T.Vector2(x, y)),
        48,
      ),
      cone,
      0,
      y,
      0,
    ).rotation.x = 1.57
  }
  if (side < 0) {
    m.plane(s, print('logitech', '#bbb9bb'), 0, 3.4, 0.66, 4.1, 0.95)
  } else {
    m.cylinder(s, black, 0, 3.08, 1.18, 1.49, 1.07).rotation.x = 1.57
    m.cylinder(s, '#34343b', 0, 3.08, 1.72, 1.38, 0.12).rotation.x = 1.57
    m.ball(s, black, 0, 4.21, 1.79, 0.084)
    for (const sign of [-1, 1]) {
      m.ring(s, shell, sign * 2.7, 3.39, 0.66, 0.29, 0.069)
      m.cylinder(s, '#060606', sign * 2.7, 3.39, 0.67, 0.25, 0.07).rotation.x = 1.57
      m.plane(s, print(sign > 0 ? '+' : '−', '#aaa'), sign * 1.52, 1.58, 0.68, 2.64, 0.52)
    }
    m.ball(s, lit('#98cd70'), 0, 5.05, 0.66, 0.076)
  }
}
