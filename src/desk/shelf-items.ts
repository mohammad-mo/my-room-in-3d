import * as T from 'three'
import { group, lit, type Model, solid, type XYZ } from './model'
import { plate, print, rounded, sheet } from './parts'

function translucent(color: string, opacity: number) {
  const resin = solid(color, 0.129, 0.15)
  resin.transparent = true
  resin.opacity = opacity
  resin.depthWrite = false
  resin.side = T.DoubleSide
  return resin
}

export function glasses(m: Model) {
  const cloth = group(m.root, -29.44, 13, -19.64, -0.028)
  cloth.scale.setScalar(0.91)
  const flat = -Math.PI / 2
  m.mesh(cloth, plate(15.35, 7, 0.38, 0.28, 0.119), '#f3edde', 0, 0.14, 0).rotation.x =
    flat
  m.mesh(
    cloth,
    plate(14.86, 6.65, 0.58, 0.157, 0.068),
    '#c7d975',
    0,
    0.34,
    0,
  ).rotation.x = flat
  const frame = group(cloth, 0, 1.36, 0)
  frame.name = 'frames'
  frame.rotation.x = flat
  const acetate = translucent('#f7edda', 0.35)
  const lens = translucent('#455cd6', 0.175)
  const metal = solid('#dccab0', 0.18, 0.68)
  const shine = solid('#f4e3bf', 0.22, 0.21)
  // Trace one brow, hinge and cheek, then return along the other half.
  const profile = [
    [0, 2.18],
    [1.04, 2.18, 1.18, 2.41, 2.21, 2.61],
    [3.65, 2.92, 5.51, 2.83, 6.96, 2.45],
    [7.28, 2.37, 7.27, 2.36, 7.25, 2.07],
    [7.25, 1.77, 7.19, 1.77, 7, 1.71],
    [6.65, 1.63, 6.69, 1.18, 6.65, 0.39],
    [6.49, -2.16, 6.11, -2.79, 4, -2.81],
    [2.28, -2.84, 1.76, -2.42, 1.23, -0.81],
    [0.66, 0.77, 0.94, 1.58, 0, 1.58],
  ]
  const outline = new T.Shape()
  outline.moveTo(0, profile[0][1])
  for (const [a, b, c, d, e, f] of profile.slice(1))
    outline.bezierCurveTo(a, b, c, d, e, f)
  for (let i = profile.length - 1; i > 0; i--) {
    const [a, b, c, d] = profile[i]
    const prev = profile[i - 1]
    outline.bezierCurveTo(-c, d, -a, b, -prev[prev.length - 2], prev[prev.length - 1])
  }
  const stamp = print('EMPORIO ARMANI      MADE IN ITALY CE', '#fbf7f0', 500, true)
  for (const s of [-1, 1]) {
    const glass = new T.Shape()
    glass.moveTo(s * 1, 1.15)
    glass.bezierCurveTo(s * 1.03, 2.25, s * 2.18, 2.52, s * 3.86, 2.56)
    glass.bezierCurveTo(s * 5.58, 2.59, s * 6.49, 2.28, s * 6.411, 0.87)
    glass.bezierCurveTo(s * 6.28, -1.81, s * 6.11, -2.56, s * 4, -2.59)
    glass.bezierCurveTo(s * 2.43, -2.63, s * 1.97, -2.26, s * 1.47, -0.79)
    glass.bezierCurveTo(s * 1.24, -0.11, s * 0.971, 0.59, s * 1, 1.15)
    outline.holes.push(glass)
    m.mesh(frame, new T.ShapeGeometry(glass, 20), lens, 0, 0, 0.026)
    const rim = glass.getPoints(12).map(({ x, y }): XYZ => [x, y, 0.121])
    m.wire(frame, shine, rim, 0.033)
    m.box(frame, metal, s * 6.85, 2.064, 0.16, 0.47, 0.184, 0.078, 0.038)
    m.box(frame, metal, s * 6.77, 1.96, -0.396, 0.25, 0.27, 0.68, 0.069)
    const z = -0.657 - 0.122 * s
    const arm: XYZ[] = [
      [s * 6.83, 2, -0.33],
      [s * 6.58, 1.73, z],
      [s * 5.96, 1.64, z],
      [s * 2.9, 1.56 - 0.24 * s, z],
      [s * 0.07, 1.49 - 0.31 * s, z],
      [-s * 2.86, 1.22 - 0.33 * s, z],
      [-s * 5.82, -0.116, z],
    ]
    m.wire(frame, acetate, arm, 0.155)
    m.wire(frame, metal, arm.slice(0, 6), 0.036)
    m.box(frame, metal, s * 5.86, 1.62, z, 0.55, 0.262, 0.241, 0.059)
    if (s < 0) m.plane(frame, stamp, -3, 1.798, z + 0.169, 3.54, 0.192).rotation.z = 0.041
  }
  m.mesh(frame, sheet(outline, 0.369, 0.052, 5), acetate, 0, 0, 0)
  return lens
}

export function nothingEar(m: Model) {
  const box = group(m.root, -3, 13, -20, -0.11)
  box.rotation.order = 'YXZ'
  box.rotation.x = -Math.PI / 2
  const graphite = solid('#16181f', 0.36, 0.1)
  const gloss = solid('#090b0f', 0.184, 0.21)
  const clear = translucent('#9ca7b1', 0.138)
  const smoke = translucent('#4c5362', 0.393)
  const steel = solid('#8e9198', 0.22, 0.67)
  // Smoked base and recessed earphone tray stay in the static batch.
  m.mesh(box, plate(6.32, 4.78, 1.07, 1.33, 0.247), smoke, 0, 0, 0.667)
  m.mesh(box, plate(5.98, 4.42, 1.53, 1.22, 0.18), graphite, 0, 0, 0.75)
  m.mesh(box, plate(5.57, 3.94, 1.18, 0.68, 0.13), gloss, 0, 0, 1.083)
  const lip = rounded(6.15, 4.65, 0.95)
  lip.holes.push(rounded(5.93, 4.43, 1.09))
  m.mesh(box, sheet(lip, 0.141, 0.032), steel, 0, 0, 1.32)
  m.box(box, gloss, 0, 2.238, 1.277, 2.03, 0.31, 0.48, 0.12)
  m.ring(box, graphite, 2.04, -1.339, 1.431, 0.273, 0.024)
  const label = print('NOTHING ear (a)', '#a2a3aa', 400, true)
  for (const s of [-1, 1]) {
    const bud = group(box, s * 0.631, 0, 1.48)
    m.ball(
      bud,
      solid('#171b24', 0.229, 0.24),
      s * 0.883,
      0.812,
      0.062,
      0.858,
      0.867,
      0.651,
    )
    m.ball(bud, '#101117', s * 1.48, 0.532, -0.02, 0.57, 0.507, 0.505).rotation.z =
      -s * 0.32
    m.box(bud, gloss, 0, -0.214, 0.164, 0.696, 2.37, 0.761, 0.328)
    m.box(bud, smoke, 0, -0.251, 0.182, 0.75, 2.426, 0.812, 0.327)
    m.ball(bud, gloss, 0, 0.717, 0.242, 0.546, 0.54, 0.472)
    m.ball(
      bud,
      s === 1 ? '#e42723' : '#f3f4f8',
      -s * 0.115,
      0.74,
      0.705,
      0.092,
      0.102,
      0.029,
    )
    m.box(bud, steel, s * 0.207, -0.646, 0.549, 0.075, 1.076, 0.071, 0.032)
    m.box(bud, steel, s * 0.2, 0.04, 0.554, 0.14, 0.181, 0.067, 0.024)
    m.plane(bud, label, -s * 0.079, -0.505, 0.603, 1.38, 0.139).rotation.z =
      (s * Math.PI) / 2
  }
  return function attachLid(hit: T.Material) {
    const base = group(m.root)
    base.position.copy(box.position)
    base.quaternion.copy(box.quaternion)
    const target = m.box(base, hit, 0, 0, 1.1, 7.3, 5.2, 2.7)
    const hinge = group(base, 0, 2.238, 1.4)
    const lid = group(hinge, 0, -2.238, 0)
    // Thin clear roof, molded edge and latch all pivot about the rear pin.
    m.mesh(lid, plate(6.32, 4.79, 1.04, 0.17, 0.075), clear, 0, 0, 0.86)
    const rim = rounded(6.23, 4.7, 1)
    rim.holes.push(rounded(5.96, 4.43, 0.87))
    m.mesh(lid, sheet(rim, 0.83, 0.04), translucent('#c5d6e1', 0.34), 0, 0, 0.39)
    m.box(lid, smoke, 0, -2.245, 0.02, 1.32, 0.36, 0.53, 0.105)
    m.cylinder(hinge, steel, 0, 0, 0, 0.14, 2.37).rotation.z = Math.PI / 2
    const status = lit('#595e62')
    m.ball(base, status, -2.09, -1.345, 1.45, 0.075)
    // Keep a pickable surface on the raised lid as well as the tray.
    const lidTarget = m.box(lid, hit, 0, 0, 0.53, 6.32, 4.79, 0.93)
    target.name = lidTarget.name = 'earbuds'
    const movingParts: T.Mesh[] = []
    base.traverse((part) => {
      part.castShadow = false
      if (part instanceof T.Mesh && part.material !== hit) {
        part.raycast = () => {}
        movingParts.push(part)
      }
    })
    return { hinge, target, status, movingParts }
  }
}
