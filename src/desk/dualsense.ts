import * as T from 'three'
import { black, group, type Model, solid, white, type XYZ } from './model'
import { patch, plate, sheet } from './parts'

// Sections across the right grip. Each describes the inner edge, the seam
// between the black and white shells, the outside edge, and the crown height.
// The sections turn around the inside corners of the hand grips.
const sections = [
  [0, -4.86, 3.35, -4.72, 5.51, -4.57, 0],
  [0, -4.79, 3.34, -4.64, 6.02, -4.47, 0.84],
  [0, -4.41, 3.27, -4.32, 6.36, -4.17, 1.44],
  [0, -3.49, 3.04, -3.44, 6.76, -3.26, 1.69],
  [0, -2.14, 2.81, -2.02, 7.24, -1.92, 1.74],
  [0, -1.09, 3.02, -1.23, 7.53, -0.85, 1.74],
  [0, 0.08, 3.41, -0.81, 7.66, -0.16, 1.71],
  [0, 1.24, 3.76, -0.38, 7.73, 0.42, 1.68],
  [0, 1.68, 4.05, 0.05, 7.79, 0.99, 1.65],
  [1.71, 1.68, 4.34, 0.5, 7.84, 1.46, 1.63],
  [3.18, 1.68, 4.61, 0.95, 7.88, 1.99, 1.61],
  [3.81, 1.94, 4.93, 1.56, 7.87, 2.59, 1.58],
  [4.23, 2.51, 5.28, 2.24, 7.83, 3.24, 1.53],
  [4.78, 3.79, 5.79, 3.49, 7.66, 4.07, 1.36],
  [5.26, 4.89, 6.13, 4.45, 7.37, 4.75, 0.97],
  [5.53, 5.23, 6.36, 5.09, 6.97, 5.08, 0.44],
  [5.78, 5.27, 6.32, 5.22, 6.62, 5.16, 0],
]
function shell(m: Model, pad: T.Group) {
  const curves = [0, 2, 4].map(
    (i) =>
      new T.CatmullRomCurve3(
        sections.map((row) => new T.Vector3(row[i], row[6], row[i + 1])),
        false,
        'catmullrom',
        0.4,
      ),
  )
  const rubber = solid('#22232b', 0.64, 0.01)
  const porcelain = solid('#f1f1f6', 0.47, 0.03)
  const lower = solid('#dcdde4', 0.62, 0)
  for (const side of [-1, 1]) {
    // Each half wraps from the centre, over the crown and down to the underside.
    function point(t: number, s: number, bottom: boolean): XYZ {
      const a = curves[0].getPoint(t),
        b = curves[1].getPoint(t),
        c = curves[2].getPoint(t)
      a.x = Math.max(0, a.x)
      if (t >= 0.5 && t <= 0.625) a.z = 1.68
      const tip = T.MathUtils.smoothstep(t, 0.62, 0.98)
      const inner = T.MathUtils.smoothstep(t, 0.441, 0.5)
      const u = s <= 0 ? 1 + s : s
      const alpha = (u * Math.PI) / 2
      const splay = s <= 0 ? 1 - Math.cos(alpha) : Math.sin(alpha)
      const mix = s <= 0 ? T.MathUtils.lerp(u, splay, inner) : splay
      const loc = s <= 0 ? a.clone().lerp(b, mix) : b.clone().lerp(c, mix)
      const roll = s <= 0 ? T.MathUtils.lerp(1, Math.sin(alpha), inner) : Math.cos(alpha)
      const contour = s <= 0 ? 1 - 0.12 * tip * u : 1 - 0.12 * tip + 0.12 * tip * u
      const height = roll ** (s <= 0 ? 0.67 : 1.04) * contour
      const innerDrop = s <= 0 ? (1 - inner) * 0.14 * (1 - u * u) ** 2 : 0
      // Keep the bridge between the grips cylindrical across the centre.
      const arc = Math.sqrt(1 - Math.min(1, Math.max(0, (loc.z - 0.67) / 1.01)) ** 2)
      const crown = T.MathUtils.lerp(
        height - innerDrop,
        arc * 0.86,
        (1 - T.MathUtils.smoothstep(loc.x, 0.3, 3.2)) *
          T.MathUtils.smoothstep(loc.z, -0.5, 0.5),
      )
      const y = a.y * (bottom ? -1.03 : 1) * crown - tip * 0.44
      return [loc.x * side, y, loc.z]
    }
    for (const bottom of [false, true])
      for (const inner of [false, true]) {
        const material = bottom ? lower : inner ? rubber : porcelain
        const geo = patch(24, 96, (u, v) =>
          point(1 - v, (bottom === side > 0 ? 1 - u : u) - (inner ? 1 : 0), bottom),
        )
        m.mesh(pad, geo, material, 0, 0, 0)
      }
    m.wire(
      pad,
      '#b3b5bd',
      Array.from({ length: 45 }, (_, i) => point(i / 44, 1, false)),
      0.018,
    )
    m.wire(
      pad,
      black,
      Array.from({ length: 45 }, (_, i) => point(i / 44, 0, false)),
      0.022,
    )
  }
}

export function dualSense(m: Model, badge: T.Material, led: T.Material) {
  const pad = group(m.root, -39.7, 0, -4.13, 0.18)
  pad.name = 'ps5'
  pad.rotation.order = 'YXZ'
  pad.rotation.x = 0.048
  shell(m, pad)
  const face = group(pad)
  face.rotation.x = -Math.PI / 2
  const touch = new T.Shape()
  touch.moveTo(-2.87, 4.69)
  touch.quadraticCurveTo(0, 5.01, 2.87, 4.69)
  touch.quadraticCurveTo(3.21, 4.64, 3.11, 4.19)
  touch.lineTo(2.64, 2.14)
  touch.quadraticCurveTo(2.49, 1.55, 1.89, 1.55)
  touch.lineTo(-1.89, 1.55)
  touch.quadraticCurveTo(-2.49, 1.55, -2.64, 2.14)
  touch.lineTo(-3.11, 4.19)
  touch.quadraticCurveTo(-3.21, 4.64, -2.87, 4.69)
  m.mesh(face, sheet(touch, 0.48, 0.116), '#1c1d26', 0, 0, 1.59)
  m.mesh(face, sheet(touch, 0.31, 0.089), '#e6e7ef', 0, 0, 1.88)
  const gray = '#9295a2'
  const stick = solid('#1b1c22', 0.85, 0)
  for (const s of [-1, 1]) {
    m.wire(
      face,
      led,
      [
        [s * 3.23, 4.47, 1.881],
        [s * 3.09, 3.58, 1.878],
        [s * 2.75, 2.16, 1.874],
        [s * 2.51, 1.75, 1.87],
      ],
      0.088,
    )
    const shoulder = group(pad, s * 4.86, 0.06, -4.25, -s * 0.135)
    m.box(shoulder, black, 0, 0.61, -0.39, 2.33, 1.29, 1, 0.46)
    m.box(shoulder, '#22232a', 0, -0.93, -0.33, 2.07, 2.31, 1.66, 0.72).rotation.x = 0.26
    m.mesh(
      face,
      plate(0.396, 0.768, 0.195, 0.51, 0.061),
      gray,
      s * 3.69,
      3.78,
      1.62,
    ).rotation.z = -s * 0.18
    m.mesh(
      face,
      plate(0.327, 0.69, 0.16, 0.22, 0.059),
      white,
      s * 3.69,
      3.78,
      1.808,
    ).rotation.z = -s * 0.18
    // Recess, rounded skirt, shaft and concave thumb surface.
    const profile = [
      [1.35, 1.31],
      [1.27, 1.61],
      [1.06, 1.81],
      [0.96, 1.84],
      [0.923, 1.74],
      [0.85, 1.79],
      [0.73, 2.03],
      [0.45, 2.14],
      [0.44, 2.35],
      [0.88, 2.45],
      [0.945, 2.56],
      [0.926, 2.75],
      [0.79, 2.82],
      [0.72, 2.79],
      [0.64, 2.69],
      [0.43, 2.64],
      [0, 2.63],
    ]
    m.mesh(
      pad,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        48,
      ),
      stick,
      s * 2.44,
      0,
      0.075,
    )
    m.ring(pad, '#34353c', s * 2.44, 2.74, 0.075, 0.839, 0.079).rotation.x = 1.57
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2
      const x = s * 4.94 + (s > 0 ? 1.155 : 0.79) * Math.cos(angle),
        z = -2.068 + (s > 0 ? 1.155 : 0.79) * Math.sin(angle)
      const button = group(pad, x, 1.76 - 0.064 * (Math.abs(x) - 3) ** 2, z)
      button.rotation.z = -s * 0.146 * (Math.abs(x) - 3)
      const front = group(button)
      front.rotation.x = -Math.PI / 2
      if (s > 0) {
        m.cylinder(button, '#818591', 0, -0.087, 0, 0.541, 0.55)
        m.cylinder(button, '#e1e3ec', 0, 0.19, 0, 0.491, 0.132, 0.52)
        const n = i === 0 ? 32 : i === 2 ? 4 : 3
        if (i === 1) {
          for (const sign of [-1, 1])
            m.rod(
              front,
              gray,
              [-0.193, sign * 0.193, 0.264],
              [0.193, -sign * 0.193, 0.264],
              0.03,
            )
        } else {
          const r = i === 3 ? 0.343 : i === 2 ? 0.333 : 0.275
          const vertex = (k: number): XYZ => [
            r * Math.sin((k * 2 * Math.PI) / n + (i === 2 ? Math.PI / 4 : 0)),
            r * Math.cos((k * 2 * Math.PI) / n + (i === 2 ? Math.PI / 4 : 0)),
            0.266,
          ]
          if (i === 0) m.ring(front, gray, 0, 0, 0.268, r, 0.031)
          else
            for (let j = 0; j < n; j++)
              m.rod(front, gray, vertex(j), vertex(j + 1), 0.029)
        }
      } else {
        front.rotation.z = -angle
        const key = new T.Shape()
        key.moveTo(-0.61, 0)
        key.lineTo(-0.185, -0.403)
        key.quadraticCurveTo(0.44, -0.5, 0.46, -0.237)
        key.lineTo(0.46, 0.237)
        key.quadraticCurveTo(0.44, 0.5, -0.185, 0.403)
        key.closePath()
        m.mesh(front, sheet(key, 0.559, 0.062), gray, 0, 0, -0.093)
        m.mesh(front, sheet(key, 0.134, 0.034), white, 0, 0, 0.198)
        m.cylinder(front, gray, 0.087, 0, 0.27, 0.078, 0.145, 0).rotation.z = 1.57
      }
    }
  }
  for (let j = 0; j < 2; j++)
    for (let k = 0; k < 5 - j; k++)
      m.ball(
        face,
        '#060608',
        (k - 2 + j / 2) * 0.293,
        1.085 - j * 0.243,
        1.464 + 0.012 * Math.abs(k - 2 + j / 2),
        0.083,
      )
  m.plane(face, badge, 0, 0.059, 1.502, 1.02, 0.824)
  m.mesh(face, plate(0.815, 0.18, 0.088, 0.28, 0.039), '#454651', 0, -0.923, 1.46)
  pad.position.y -= new T.Box3().setFromObject(pad, true).min.y
}
