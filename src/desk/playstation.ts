import * as T from 'three'
import { dualSense } from './dualsense'
import { black, group, lit, type Model, solid } from './model'
import { flexibleBox, patch, plate, print } from './parts'
import { paint } from './textures'

export function consoleAndPad(m: Model, cover?: T.Texture) {
  const p = group(m.root, -70.57, 0, -22, 0.206)
  p.name = 'ps5'
  const led = lit('#293347')
  const badge = lit(
    '#fff',
    paint(256, 210, (c) => {
      c.fillStyle = '#16161c'
      c.fill(
        new Path2D(
          'M92 12 L156 32 Q203 48 190 96 Q184 116 156 104 L156 55 Q156 42 143 44 L143 196 L92 180 Z M84 110 L84 128 L52 139 Q37 148 84 150 L84 166 Q-22 150 26 132 Z M151 122 Q193 108 233 127 Q266 143 222 157 L151 182 L151 163 L209 142 Q222 131 191 133 L151 145 Z',
        ),
      )
    }),
  )
  badge.transparent = true
  badge.depthWrite = false
  const ivory = solid('#f1f2f6', 0.59, 0)
  const body = solid('#101116', 0.21, 0.21)
  m.cylinder(p, black, 0, 0.61, 0, 6.39, 1.22, 7.44).scale.z = 1.36
  const profile = (t: number) => 1.53 + 1.24 * t * t
  const front = (t: number) => 12.19 + 0.83 * Math.cos(Math.PI * t)
  const core = flexibleBox([5.5, 37.22, 24.38], [12, 38, 12], 1.17)
  const v = core.attributes.position
  for (let i = 0; i < v.count; i++) {
    const t = (v.getY(i) + 18.61) / 37.22
    v.setXYZ(
      i,
      (v.getX(i) * profile(t)) / 2.75,
      1.13 + 37.22 * t,
      v.getZ(i) + front(t) - 12.19,
    )
  }
  core.computeVertexNormals()
  m.mesh(p, core, body, 0, 0, 0)
  const outer = (t: number, z: number) => {
    const flare = 1.5 * ((t - 0.37) / 0.63) ** 2 + 0.29 * (z / 13) ** 2
    return 2.08 + 0.54 * t + flare
  }
  const swell = (t: number) => 2.16 * (1 - T.MathUtils.smoothstep(t, 0.28, 0.59))
  for (const s of [-1, 1]) {
    const panel = flexibleBox([0.45, 39.15, 25.9], [6, 44, 26], 0.21)
    const a = panel.attributes.position
    for (let i = 0; i < a.count; i++) {
      const t = a.getY(i) / 39.15 + 0.5,
        z = a.getZ(i)
      const drive = s > 0 ? swell(t) * T.MathUtils.smoothstep(z, -3, 9) : 0
      a.setXYZ(
        i,
        a.getX(i) + s * (outer(t, z) + drive),
        0.91 + 39.15 * t + t * ((0.96 * z) / 13),
        z + front(t) - 12.19,
      )
    }
    panel.computeVertexNormals()
    m.mesh(p, panel, ivory, 0, 0, 0)
    // Set the louvres back into a dark channel between the fins.
    const inset = flexibleBox([1, 35.8, 23.2], [6, 30, 8], 0.12)
    const b = inset.attributes.position
    for (let i = 0; i < b.count; i++) {
      const t = b.getY(i) / 35.8 + 0.5,
        z = b.getZ(i)
      const h = 1.2 + t * 35.8
      const panelT = (h - 0.91) / (39.15 + (0.96 * z) / 13)
      const width = outer(panelT, z - 0.57) - profile(t)
      b.setXYZ(
        i,
        s * (profile(t) + width * (0.34 + s * b.getX(i))),
        h,
        z + front(t) - 12.76,
      )
    }
    inset.computeVertexNormals()
    m.mesh(p, inset, black, 0, 0, 0)
    for (let j = 0; j < 20; j++) {
      const t = 0.52 + j * 0.024
      const gap = outer((0.19 + 37.22 * t) / 40.11, 9) - profile(t)
      const x = profile(t) + gap * 0.45
      m.box(
        p,
        black,
        x * s,
        1.1 + 37.22 * t,
        front(t) - 1.77,
        gap,
        0.19,
        3.57,
        0.074,
      ).rotation.z = s * 0.48
    }
    for (let i = 0; i < 20; i++)
      m.box(
        p,
        black,
        s * 3.04,
        37.99,
        9.33 - i * 1.14,
        1.18,
        0.74,
        0.19,
        0.075,
      ).rotation.y = -s * 0.32
    m.wire(
      p,
      led,
      [
        [s * 2.35, 31, 11.51],
        [s * 2.71, 37.1, 11.38],
        [s * 2.72, 38.38, 10],
        [s * 2.72, 38.38, -8],
      ],
      0.125,
    )
  }
  // Fit the badge to the local curvature of the left shell.
  m.mesh(
    p,
    patch(6, 5, (u, v) => {
      const z = -10 + 2.25 * u,
        t = 0.89 + 0.049 * v
      return [
        -outer(t, z) - 0.237,
        0.91 + 39.15 * t + (t * 0.96 * z) / 13,
        z + front(t) - 12.19,
      ]
    }),
    badge,
    0,
    0,
    0,
  )
  const drive = flexibleBox([2, 22, 4], [12, 32, 8], 0.25)
  const d = drive.attributes.position
  for (let i = 0; i < d.count; i++) {
    const h = d.getY(i) + 12.02,
      t = (h - 0.91) / 40.11
    const left = 1.72 + 0.59 * t
    const right = outer(t, 12.95) + swell(t)
    d.setXYZ(
      i,
      left + (d.getX(i) + 1) * 0.5 * (right - left),
      h,
      front(t) - 1.21 + d.getZ(i),
    )
  }
  drive.computeVertexNormals()
  m.mesh(p, drive, ivory, 0, 0, 0)
  const slot = flexibleBox([0.49, 12.55, 0.09], [6, 16, 6], 0.042)
  const slit = slot.attributes.position
  for (let i = 0; i < slit.count; i++) {
    slit.setZ(i, slit.getZ(i) + front((slit.getY(i) + 8.61) / 40.11) + 0.792)
  }
  slot.computeVertexNormals()
  m.mesh(p, slot, '#080812', 3.31, 9.52, 0)
  for (const [y, w, h] of [
    [17.48, 0.67, 1.52],
    [15.39, 0.37, 0.87],
    [6, 0.23, 1.17],
    [3.77, 0.23, 1.47],
  ]) {
    const z = front((y - 1.13) / 37.22)
    m.mesh(p, plate(w, h, 0.11, 0.08), '#494951', 0, y, z)
    m.mesh(p, plate(w - 0.1, h - 0.13, 0.06, 0.05), black, 0, y, z + 0.055)
  }
  const game = group(m.root, -55.62, 0, -12.56, 0.018)
  const blue = solid('#185eb8', 0.22, 0.19)
  m.mesh(game, plate(12.3, 16.9, 0.45, 1.3, 0.14), blue, 0, 0.65, 0).rotation.x =
    -Math.PI / 2
  m.mesh(game, plate(12.21, 16.78, 0.44, 0.17, 0.04), '#3377cf', 0, 1.27, 0).rotation.x =
    -Math.PI / 2
  m.plane(game, solid('#fff', 0.47, 0, cover), 0, 1.365, 1, 11.85, 14.4).rotation.x =
    -Math.PI / 2
  m.plane(
    game,
    print('PS4', '#fff', 500, true),
    -3.15,
    1.373,
    -7.16,
    4.85,
    1.45,
  ).rotation.x = -Math.PI / 2
  for (const [x, color, label] of [
    [-4.9, '#cc1517', '18'],
    [4.9, '#ffb314', 'R★'],
  ] as const) {
    m.box(game, color, x, 1.38, 7.06, 1.4, 0.06, 1.59)
    m.plane(
      game,
      print(label, x < 0 ? '#fff' : black, 900, true),
      x,
      1.42,
      7.06,
      1.46,
      1.08,
    ).rotation.x = -Math.PI / 2
  }
  dualSense(m, badge, led)
  return led
}
