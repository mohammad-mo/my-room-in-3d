import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { black, group, lit, type Model, solid } from './model'
import { monitor } from './monitor'
import { plate, print, rounded, sheet } from './parts'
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
  // Shear the entire face so the insert edges stay parallel to the digits.
  const slope = 0.145
  const face = group(p)
  face.matrixAutoUpdate = false
  face.matrix.makeShear(0, 0, slope, 0, 0, 0)
  // One texel per diffuser. The open spaces between the segments stay empty.
  for (const [i, x] of [-8.64, -4.13, 4.13, 8.64].entries()) {
    // Black joins fill the small triangular gaps between the six outer segments.
    for (const side of [-1, 1])
      m.box(face, black, x + side * 1.77, 0, -0.04, 1.15, 1.75, 1.8, 0.06)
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
      const unit = group(face, x + dx, dy, 0)
      if (j % 3) unit.rotation.z = Math.PI / 2
      m.mesh(unit, sheet(shape, 1.82, 0.094), black, 0, 0, 0)
      const diffuser = new T.ShapeGeometry(shape)
      const uv = diffuser.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (7 * i + j + 0.5) / 28, 0.5)
      m.mesh(unit, diffuser, led, 0, 0, 0.92).scale.set(0.91, 0.82, 1)
    }
  }
  m.box(face, black, 0, 0, 0, 3.87, 6.61, 1.76, 0.1)
  const silver = solid('#d9dce2', 0.54, 0.08)
  m.box(face, silver, 0, 0, 0.87, 3.56, 6.34, 0.078, 0.031)
  for (const x of [-0.82, 0, 0.82]) m.box(face, black, x, 3.34, 0, 0.49, 0.16, 0.44, 0.05)

  // Round lenses and upright lettering sit on the slanted insert.
  const indicator = solid('#c4c6cc', 0.71, 0.03)
  const dots = lit('#fffaf0')
  const bloom = lit('#ffffff', m.glow)
  bloom.color = dots.color
  bloom.transparent = true
  bloom.blending = T.AdditiveBlending
  bloom.opacity = 0.34
  bloom.depthWrite = false
  for (const y of [-1.38, 1.38]) {
    const x = slope * y
    m.ball(p, indicator, x, y, 0.91, 0.267, 0.267, 0.009)
    m.ball(p, dots, x, y, 0.926, 0.271, 0.271, 0.025)
    m.plane(p, bloom, x, y, 0.954, 1.65, 1.65)
  }
  for (const [label, x, y] of [
    ['PM', -1.12, 2.66],
    ['AL', 1.04, 2.66],
    ['TEMP', 1.05, -1.57],
  ] as const) {
    const labelX = x + slope * y
    m.plane(p, print(label, '#17171b', 700), labelX, y, 0.924, 1.36, 0.35)
    m.ball(p, indicator, labelX, y - 0.45, 0.908, 0.209, 0.209, 0.018)
  }
  m.box(p, black, 0, -3.91, 0, 7.9, 0.29, 1.04, 0.09)
  for (const s of [-1, 1]) {
    m.rod(p, black, [3 * s, -3.95, 0], [4.42 * s, -4.79, 0], 0.26, 0.46)
    m.box(p, black, 4.32 * s, -4.81, 0, 0.79, 0.34, 3.82, 0.14)
  }
  function update(seconds: number | null) {
    const c = map.image?.getContext('2d')
    if (!c) return
    const digits =
      seconds === null
        ? time.format(new Date()).replace(':', '')
        : String(Math.floor(seconds / 60)).padStart(2, '0') +
          String(seconds % 60).padStart(2, '0')
    const color = seconds === null ? '#fffdfa' : seconds === 0 ? '#84ffd1' : '#ff9675'
    dots.color.set(color)
    for (let i = 0; i < 28; i++) {
      const on = lookup[Number(digits[Math.floor(i / 7)])].includes('abcdefg'[i % 7])
      c.fillStyle = on ? color : '#46434a'
      c.fillRect(i, 0, 1, 1)
    }
    map.needsUpdate = true
  }
  return { update, dots, bloom }
}

export { panelTilt, screenCenter, screenHeight, screenWidth } from './monitor'
export const speakerX = [-44, 38]

export function display(m: Model, screen: T.Material) {
  monitor(m, screen)
  return speakerX.map((x, i) => speaker(m, x, i ? 1 : -1))
}

// Each profile runs from the outer rim towards the acoustic centre.
// Depth is measured from the front of the cabinet.
function driverProfile(points: [number, number][]) {
  return new T.LatheGeometry(
    points.map(([r, z]) => new T.Vector2(r, z)),
    72,
  )
}

// The white surround follows the cabinet down to the knee, then folds
// away from the back into an open kickstand. All coordinates here are
// relative to the tilted baffle, except the crossbar and pads on the shelf.
function speakerStand(m: Model, cabinet: T.Group, foot: T.Group) {
  const frame = solid('#fbfcff', 0.37, 0.02)
  frame.color.multiplyScalar(1.32)
  const arch = new T.Shape()
  arch.moveTo(-4.46, 7.7)
  arch.lineTo(-4.46, 22.09)
  arch.absarc(-2.46, 22.09, 2, Math.PI, Math.PI / 2, true)
  arch.lineTo(2.46, 24.09)
  arch.absarc(2.46, 22.09, 2, Math.PI / 2, 0, true)
  arch.lineTo(4.46, 7.7)
  arch.lineTo(4.03, 7.7)
  arch.lineTo(4.03, 22.09)
  arch.absarc(2.46, 22.09, 1.57, 0, Math.PI / 2, false)
  arch.lineTo(-2.46, 23.66)
  arch.absarc(-2.46, 22.09, 1.57, Math.PI / 2, Math.PI, false)
  arch.lineTo(-4.03, 7.7)
  arch.closePath()
  m.mesh(cabinet, toCreasedNormals(sheet(arch, 0.98, 0.055, 4), 0.3), frame, 0, 0, -4.555)

  // Draw the two rails in side elevation. The rounded knee is tangent to
  // the straight upright and to the diagonal leg on both edges.
  const rail = new T.Shape()
  rail.moveTo(4.12, 7.78)
  rail.lineTo(4.12, 7.04)
  rail.quadraticCurveTo(4.12, 6.27, 4.68, 5.79)
  rail.lineTo(9.49, 1.56)
  rail.quadraticCurveTo(9.7, 1.38, 9.69, 1.24)
  rail.lineTo(10.81, 1.47)
  rail.quadraticCurveTo(10.8, 1.78, 10.46, 2.08)
  rail.lineTo(5.4, 6.53)
  rail.quadraticCurveTo(4.99, 6.89, 4.99, 7.42)
  rail.lineTo(4.99, 7.78)
  rail.closePath()
  for (const sign of [-1, 1]) {
    m.mesh(cabinet, sheet(rail, 0.54, 0.055, 3), frame, 4.245 * sign, 0, 0).rotation.y =
      Math.PI / 2
    m.box(foot, '#b8bcbe', 4.23 * sign, 0.085, -8.09, 0.68, 0.17, 1.05, 0.072)
    m.box(foot, '#161619', 2.06 * sign, 0.135, -1.49, 1.3, 0.27, 0.64, 0.09)
  }
  m.box(foot, frame, 0, 0.33, -8.09, 9.02, 0.34, 1.24, 0.14)
}

function toneWheel(m: Model, cabinet: T.Group, rubber: T.Material, satin: T.Material) {
  const panel = group(cabinet, 4.52, 4.24, -2.05, Math.PI / 2)
  const rim = rounded(1.47, 0.74, 0.16)
  rim.holes.push(rounded(1.19, 0.44, 0.08))
  m.mesh(panel, sheet(rim, 0.095, 0.028), rubber, 0, 0, 0.042)
  m.box(panel, '#040406', 0, 0, 0.012, 1.32, 0.58, 0.022)
  m.cylinder(panel, satin, 0, 0, -1.1, 1.235, 0.38)
  for (let j = -5; j <= 5; j++) {
    const angle = j * 0.084
    m.box(
      panel,
      '#39393d',
      1.245 * Math.sin(angle),
      0,
      1.245 * Math.cos(angle) - 1.1,
      0.052,
      0.38,
      0.056,
      0.018,
    ).rotation.y = angle
  }
  m.plane(panel, print('TONE', '#dfdfe0', 500, true), 0, 0.64, 0.016, 1.12, 0.42)
  for (const sign of [-1, 1])
    m.plane(panel, print(sign < 0 ? '−' : '+', '#ddd'), 1.05 * sign, 0, 0.018, 2.85, 0.55)
}

function speaker(m: Model, x: number, side: number) {
  const foot = group(m.root, x, 13, -26, -0.24 * side)
  const s = group(foot, 0, 0.88, 2.25)
  s.rotation.x = -0.175
  const baffle = solid('#2d2e31', 0.56, 0.04)
  const rubber = solid('#161619', 0.64, 0.01)
  const satin = solid('#2b2c2f', 0.46, 0.07)
  const drivers = [10.44, 19.12]
  // Deep cutouts leave room for both diaphragms to travel behind the face.
  const face = rounded(8.86, 23.98, 1.94, 0, 12.08)
  for (const y of drivers) {
    const opening = new T.Path()
    opening.absarc(0, y, 3.54, 0, 2 * Math.PI)
    face.holes.push(opening)
  }
  // Shallow charcoal shell, with a seam just behind the face and an
  // inset rear panel visible through the white frame.
  m.mesh(
    s,
    toCreasedNormals(sheet(rounded(8.73, 23.86, 1.87), 3.38, 0.15, 7), 0.3),
    satin,
    0,
    12.08,
    -2.44,
  )
  m.mesh(s, toCreasedNormals(sheet(face, 1.12, 0.09, 7), 0.3), baffle, 0, 0, -0.32)
  // Occlusion inside the recessed back fades out where the legs leave it.
  const shade = paint(256, 736, (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 256, 736)
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 28
    ctx.lineWidth = 28
    ctx.beginPath()
    ctx.moveTo(-8, 504)
    ctx.arcTo(-8, -8, 128, -8, 56)
    ctx.arcTo(264, -8, 264, 504, 56)
    ctx.lineTo(264, 504)
    ctx.stroke()
  })
  const inset = solid('#27282a', 0.7, 0.02, shade)
  m.mesh(s, plate(8.18, 23.56, 1.6, 0.24, 0.1), inset, 0, 11.94, -4.13)
  speakerStand(m, s, foot)

  const trim = solid('#fffdf3', 0.31, 0.08)
  trim.emissive.set('#57544f')
  const cone = solid('#ffffff', 0.46, 0.06)
  cone.vertexColors = true
  for (const y of drivers) {
    const turn = (material: T.Material, points: [number, number][]) => {
      const profile = driverProfile(points)
      m.mesh(s, profile, material, 0, y, 0).rotation.x = Math.PI / 2
      return profile
    }
    turn(trim, [
      [3.73, 0.19],
      [3.73, 0.29],
      [3.68, 0.37],
      [3.59, 0.407],
      [3.22, 0.397],
      [3.11, 0.34],
      [3.06, 0.22],
      [3.05, 0.08],
    ])
    turn(satin, [
      [3.09, 0.24],
      [3.035, 0.25],
      [2.99, 0.23],
      [2.96, 0.05],
      [2.94, -0.06],
    ])
    turn(rubber, [
      [2.99, 0.01],
      [2.95, 0.16],
      [2.84, 0.27],
      [2.73, 0.28],
      [2.63, 0.24],
      [2.56, 0.14],
      [2.53, -0.01],
      [2.49, -0.07],
    ])
    const membrane = turn(cone, [
      [2.55, -0.07],
      [2.5, -0.02],
      [2.42, -0.01],
      [2.31, -0.055],
      [2.08, -0.14],
      [1.68, -0.25],
      [1.1, -0.34],
      [0.54, -0.38],
      [0, -0.39],
    ])
    // Soft shadow from the roll surround, with a satin highlight on the
    // lower lip of the concave diaphragm. Keep UV.y free for the bass morph.
    const pos = membrane.attributes.position
    const colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
    for (let i = 0; i < pos.count; i++) {
      const radius = Math.hypot(pos.getX(i), pos.getZ(i))
      const shade =
        (0.038 + 0.043 * (1 + pos.getZ(i) / 2.55) ** 2) *
        (1 - 0.84 * T.MathUtils.smoothstep(radius, 1.86, 2.52))
      colors.setXYZ(i, shade, shade, shade * 1.04)
      membrane.attributes.uv.setY(i, radius / 2.55)
    }
    membrane.setAttribute('color', colors)
  }
  if (side < 0) {
    m.plane(s, print('logitech', '#d3d2d3', 600, true), 0, 3.45, 0.265, 4.37, 1.03)
  } else {
    const knob = group(s, 0, 3.38, 0.26)
    knob.name = 'volume'
    m.cylinder(knob, rubber, 0, 0, 0.51, 1.53, 1.1).rotation.x = Math.PI / 2
    m.cylinder(knob, baffle, 0, 0, 1.11, 1.41, 0.13, 1.51).rotation.x = Math.PI / 2
    m.ring(knob, satin, 0, 0, 1.17, 1.41, 0.038)
    m.box(knob, lit('#ede6cd'), 0, 1.04, 1.19, 0.15, 0.54, 0.055, 0.025)
    for (const sign of [-1, 1]) {
      const x = sign * 2.7
      m.ring(s, satin, x, 3.58, 0.27, 0.325, 0.075)
      m.cylinder(s, '#050506', x, 3.58, 0.27, 0.276, 0.055).rotation.x = Math.PI / 2
      m.plane(s, print(sign > 0 ? '+' : '−', '#ddd'), sign * 1.48, 1.61, 0.26, 2.64, 0.56)
    }
    const icons = lit(
      '#e5e5e7',
      paint(660, 68, (c) => {
        c.lineWidth = 7
        c.strokeStyle = '#fff'
        c.stroke(
          new Path2D(
            'M37 46V30a23 23 0 0 1 46 0v16M41 32v23M79 32v23M578 48h29v-8l20-13v30l-20-10',
          ),
        )
      }),
    )
    icons.transparent = true
    m.plane(s, icons, 0, 4.24, 0.265, 6.6, 0.68)
    m.ball(s, lit('#a3d181'), 0, 5.39, 0.26, 0.086)
    toneWheel(m, s, rubber, satin)
  }

  // The merged cone vertices are in desk coordinates. Capture the tilted
  // driver's local axis before batching removes the cabinet transform.
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(
    s.getWorldQuaternion(new T.Quaternion()),
  )
  return () => {
    const mesh = m.root.children.find((o) => o instanceof T.Mesh && o.material === cone)
    if (!(mesh instanceof T.Mesh)) throw new Error('Missing speaker cone')
    const geometry: T.BufferGeometry = mesh.geometry
    const { position, uv } = geometry.attributes
    const peak = geometry.clone()
    const v = peak.attributes.position
    for (let i = 0; i < position.count; i++) {
      const move = 0.24 * (1 - uv.getY(i) ** 3)
      v.setXYZ(
        i,
        position.getX(i) + forward.x * move,
        position.getY(i) + forward.y * move,
        position.getZ(i) + forward.z * move,
      )
    }
    peak.computeVertexNormals()
    geometry.morphAttributes.position = [v]
    geometry.morphAttributes.normal = [peak.attributes.normal]
    mesh.updateMorphTargets()
    const weights = mesh.morphTargetInfluences
    if (!weights) throw new Error('Missing speaker morph target')
    mesh.castShadow = false
    return (bass: number, playing: boolean, dirty: { current: boolean }) => {
      // Only redraw the cone separately while the audio drives its morph.
      if (mesh.layers.isEnabled(1) !== playing) {
        mesh.layers.set(playing ? 1 : 0)
        dirty.current = true
      }
      // Leave clearance between the back of the diaphragm and the baffle.
      weights[0] = bass < 0 ? bass * 0.28 : bass
    }
  }
}
