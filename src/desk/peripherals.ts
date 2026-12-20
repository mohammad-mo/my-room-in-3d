import * as T from 'three'
import { black, group, lit, type Model, solid, white, type XYZ } from './model'
import { flexibleBox, patch, plate, print } from './parts'
import { paint } from './textures'

export function keyboard(m: Model) {
  const p = group(m.root, -5, 0.96, 21)
  p.name = 'keyboard'
  p.rotation.x = 0.021
  const flat = -Math.PI / 2
  m.mesh(p, plate(27.84, 12.25, 1.52, 0.47, 0.14), black, 0, -0.05, 0).rotation.x = flat
  m.mesh(p, plate(27.9, 12.4, 1.6, 0.59, 0.13), '#42464f', 0, 0.21, 0).rotation.x = flat
  m.cylinder(p, black, 0, -0.26, -5.24, 0.39, 23).rotation.z = flat
  m.plane(p, print('logitech'), 0, 0.514, -5.5, 2.95, 0.72).rotation.x = flat
  const legends: { x: number; z: number; key: string; yellow: boolean }[] = []
  function cap(x: number, z: number, key: string, w = 1.54, d = 1.54, yellow = false) {
    const f = yellow ? '#ffda15' : '#525660'
    if (w === d) {
      m.cylinder(p, '#15171f', x, 0.51, z, w / 2 + 0.065, 0.04)
      m.cylinder(p, f, x, 0.608, z, w / 2 - 0.045, 0.19, w / 2)
    } else {
      m.mesh(
        p,
        plate(w + 0.12, d + 0.12, d / 2 + 0.06, 0.04),
        '#15171f',
        x,
        0.51,
        z,
      ).rotation.x = flat
      m.mesh(p, plate(w, d, d / 2, 0.196, 0.064), f, x, 0.605, z).rotation.x = flat
    }
    legends.push({ x, z, key, yellow })
  }
  const functions = [
    'esc',
    '1',
    '2',
    '3',
    '⌂',
    '▣',
    '▤',
    '↶',
    '◀◀',
    '▶Ⅱ',
    '▶▶',
    '×',
    '−',
    '+',
    'del',
  ]
  functions.forEach((key, i) => {
    const x = (i - 7) * 1.77
    const yellow = i >= 1 && i <= 3
    cap(x, -4.36, key, 1.51, 0.83, yellow)
    if (yellow) m.cylinder(p, '#e1e4e9', x, 0.516, -5.41, 0.079, 0.03)
  })
  const rows = [
    ['~', '!1', '@2', '#3', '$4', '%5', '^6', '&7', '*8', '(9', ')0', '_-', '+=', 'back'],
    ['tab', ...'QWERTYUIOP[]', '\\'],
    ['caps lock', ..."ASDFGHJKL;'", 'enter'],
    ['shift', ...'ZXCVBNM,./', 'shift'],
    ['ctrl', 'fn', 'start', 'alt', ' ', 'cmd', 'opt', '◀', '▼', '▶'],
  ]
  const sizes: Record<string, number> = {
    back: 2.86,
    tab: 2.44,
    'caps lock': 2.85,
    enter: 3.34,
    shift: 3.99,
    ' ': 10.12,
  }
  rows.forEach((row, i) => {
    const widths = row.map((k) => sizes[k] ?? 1.54)
    const gap = (26.43 - widths.reduce((a, b) => a + b)) / (row.length - 1)
    let x = -13.215
    const z = [-2.79, -0.98, 0.83, 2.65, 4.6][i]
    row.forEach((key, j) => {
      const w = widths[j],
        center = x + w / 2
      if (i === 4 && j >= 7) {
        cap(center, z + 0.45, key, w, 0.73)
        if (j === 8) cap(center, z - 0.44, '▲', w, 0.73)
      } else cap(center, z, key, w)
      x += w + gap
    })
  })
  const labels = lit(
    '#fff',
    paint(1953, 868, (c) => {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (const { x, z, key, yellow } of legends) {
        c.fillStyle = yellow ? '#26251e' : '#d9dce1'
        const lines = key.length === 2 && z === -2.79 ? [...key] : [key]
        c.font =
          (yellow ? 'bold ' : '') +
          (lines.length === 2 ? 23 : key.length > 1 || z < -4 || z > 4 ? 25 : 34) +
          'px Arial'
        lines.forEach((s, i) => {
          c.fillText(
            s,
            (x + 13.95) * 70,
            (z + 6.21) * 70 + (i - (lines.length - 1) / 2) * 28,
          )
        })
      }
    }),
  )
  labels.transparent = true
  m.plane(p, labels, 0, 0.71, 0, 27.9, 12.4).rotation.x = flat
  mouse(m)
  wristRest(m)
}

function mouse(m: Model) {
  const p = group(m.root, 27, 0.45, 16.3, -0.08)
  // Superelliptic cross sections with a rising seam and a rear-biased crown.
  const pow = (x: number) => Math.sign(x) * Math.abs(x) ** 0.8
  const seam = (z: number) => 1.54 + 0.084 * z + 0.18 * Math.cos(z * 0.54)
  function section(u: number, r: number, h: number): XYZ {
    const x = 3.12 * r * pow(Math.sin(u * 2 * Math.PI)),
      z = 5.61 * r * pow(Math.cos(u * 2 * Math.PI))
    return [x, h, z]
  }
  const stipple = paint(1024, 128, (c) => {
    c.fillStyle = '#eeeef2'
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = '#babac1'
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 90; j++) {
        c.beginPath()
        c.arc(((j + (i % 2) * 0.5) * 1024) / 90, 14 + 14 * i, 1.9, 0, 7)
        c.fill()
      }
  })
  m.mesh(
    p,
    patch(64, 10, (u, v) => {
      const [x, , z] = section(u, 0.94 + 0.06 * Math.sin(Math.PI * v * 0.72), 0)
      return [x, v * seam(z), z]
    }),
    solid('#fff', 0.65, 0, stipple),
    0,
    0,
    0,
  )
  m.mesh(
    p,
    patch(64, 1, (u, v) => {
      const [x, , z] = section(u, 0.986, 0)
      return [x, seam(z) + v * 0.065, z]
    }),
    '#73737b',
    0,
    0,
    0,
  )
  const top = (r: number, z: number) =>
    seam(z) + 0.065 + (1.84 + 0.085 * z) * Math.sqrt(Math.max(0, 1 - r * r))
  m.mesh(
    p,
    patch(64, 22, (u, v) => {
      const r = Math.cos((v * Math.PI) / 2)
      const [x, , z] = section(u, r * 0.987, 0)
      return [x, top(r, z), z]
    }),
    solid('#fcfcfb', 0.38, 0),
    0,
    0,
    0,
  )
  const height = (z: number) => top((Math.abs(z) / 5.537) ** 1.25, z)
  m.wire(
    p,
    '#8e8d96',
    Array.from({ length: 41 }, (_, i) => {
      const z = -5.535 + 4.05 * (i / 40) ** 2
      return [0, height(z), z] as XYZ
    }),
    0.028,
  )
  const wheel = group(p, 0, height(-3.25), -3.25)
  wheel.rotation.x = -0.506
  m.ball(wheel, black, 0, -0.14, 0, 0.47, 0.28, 1.01)
  m.cylinder(wheel, '#cdcfda', 0, -0.31, 0, 0.86, 0.61).rotation.z = Math.PI / 2
  m.cylinder(p, '#7b7881', 0, height(-1.48), -1.48, 0.33, 0.13).rotation.x = -0.3
  m.cylinder(p, white, 0, height(-1.48) + 0.062, -1.48, 0.27, 0.11).rotation.x = -0.3
  m.ball(p, lit('#356dfa'), 0, height(-1.48) + 0.12, -1.5, 0.05)
  for (const z of [-0.67, 0.66])
    m.box(p, '#c7c7ce', -3.09, seam(z) - 0.23, z, 0.19, 0.3, 1.21, 0.09)
}

function wristRest(m: Model) {
  const p = group(m.root, 28, 0.405, 29, -0.13)
  const lime = solid('#a2e508', 0.48, 0.01)
  const base = solid('#171820', 0.46, 0.03)
  // Follow the outside edge and the opening together, round both corners
  // of the saddle, and come back down the opposite prong.
  function rail(half: number[][]) {
    const points = [
      ...half,
      ...half
        .slice(0, -1)
        .reverse()
        .map(([x, z]) => [-x, z]),
    ]
    return new T.CatmullRomCurve3(
      points.map(([x, z]) => new T.Vector3(x, 0, z)),
      false,
      'catmullrom',
      0.42,
    )
  }
  const outer = rail([
    [-4.02, 4.52],
    [-4.38, 4.19],
    [-4.48, 3.33],
    [-4.51, 1.4],
    [-4.51, -0.42],
    [-4.56, -2.36],
    [-4.6, -3.83],
    [-4.48, -4.41],
    [-3.97, -4.66],
    [-2.64, -4.54],
    [0, -4.34],
  ])
  const inner = rail([
    [-1.88, 4.71],
    [-1.7, 4.45],
    [-1.67, 3.42],
    [-1.62, 1.49],
    [-1.6, -0.38],
    [-1.58, -0.86],
    [-1.53, -1.03],
    [-1.43, -1.14],
    [-1.25, -1.2],
    [-0.92, -1.22],
    [0, -1.22],
  ])
  const arch = (x: number, z: number) =>
    0.2 +
    Math.max(0, Math.cos((Math.PI * z) / 9.29)) *
      (1.57 + 1.12 * T.MathUtils.smoothstep(Math.abs(x), 0.65, 4.58))
  function xyz(u: number, v: number, pad: boolean, below = false): XYZ {
    const pos = outer.getPoint(v).lerp(inner.getPoint(v), pad ? 0.045 + 0.91 * u : u)
    const { x, z } = pos
    const crown = Math.max(
      0,
      Math.sin(Math.PI * u) * T.MathUtils.smoothstep(Math.min(v, 1 - v), 0, 0.068),
    )
    const y = arch(x, z) + (pad ? 0.155 + 0.46 * crown ** 0.35 : below ? -0.2 : 0.2)
    return [x, y, z]
  }
  m.mesh(
    p,
    patch(36, 120, (u, v) => xyz(0.5 - 0.5 * Math.cos(Math.PI * u), v, true)),
    lime,
    0,
    0,
    0,
  )
  m.mesh(
    p,
    patch(24, 120, (u, v) => xyz(u, v, false)),
    base,
    0,
    0,
    0,
  )
  m.mesh(
    p,
    patch(24, 120, (u, v) => xyz(1 - u, v, false, true)),
    base,
    0,
    0,
    0,
  )
  for (const edge of [0, 1]) {
    m.mesh(
      p,
      patch(1, 120, (u, v) => xyz(edge, v, false, u === edge)),
      base,
      0,
      0,
      0,
    )
    m.mesh(
      p,
      patch(24, 1, (u, v) => xyz(u, edge, false, v === edge)),
      base,
      0,
      0,
      0,
    )
    m.wire(
      p,
      lime,
      Array.from({ length: 15 }, (_, i) => {
        const [x, y, z] = xyz(0, Math.abs(edge - (0.151 + i * 0.0085)), false)
        return [x, y - 0.195, z]
      }),
      0.078,
    )
  }
  // The exposed front of the black moulding connects the two ends.
  const bridge = flexibleBox([4.32, 0.37, 1.64], [16, 6, 12], 0.145)
  const vertices = bridge.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = 3.96 + vertices.getZ(i) - 0.061 * x * x
    vertices.setXYZ(i, x, arch(x, z) + vertices.getY(i), z)
  }
  bridge.computeVertexNormals()
  m.mesh(p, bridge, base, 0, 0, 0)
  m.plane(
    p,
    print('barad', '#b4b1b8', 500, true),
    0,
    arch(0, 3.94) + 0.223,
    3.94,
    2.4,
    0.74,
  ).rotation.x = -1.108
}
