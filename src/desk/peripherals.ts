import * as T from 'three'
import { hardwareParts } from './hardware'
import { black, group, lit, type Model, solid, white, type XYZ } from './model'
import { flexibleBox, patch, print } from './parts'
import { paint, randomSequence } from './textures'

export const doubleClickGap = 200

// The GLB packs the K380 case and caps into one indexed mesh. Follow shared
// triangle vertices once so the caps can travel without adding 78 draw calls.
function keycaps(geometry: T.BufferGeometry) {
  const { position } = geometry.attributes
  const indices = geometry.index?.array
  if (!indices) return []
  const parent = Uint32Array.from({ length: position.count }, (_, i) => i)
  function root(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i])
    parent[root(indices[i + 1])] = a
    parent[root(indices[i + 2])] = a
  }
  const islands = new Map<number, number[]>()
  for (let i = 0; i < position.count; i++) {
    const id = root(i)
    const group = islands.get(id)
    if (group) group.push(i)
    else islands.set(id, [i])
  }
  const caps = []
  const v = new T.Vector3()
  for (const vertices of islands.values()) {
    if (vertices.length < 100) continue
    const box = new T.Box3()
    for (const i of vertices) box.expandByPoint(v.fromBufferAttribute(position, i))
    const { x, z } = box.getSize(v)
    // Exclude the chassis, switch and small details. The space bar is 9.86 cm.
    if (x <= 1 || x >= 10 || z <= 0.8 || z >= 1.8) continue
    // The stacked arrow keys share a narrow edge in this model.
    if (z > 1.64 && x < 1.6) {
      const split = box.getCenter(v).z
      const up = box.clone()
      up.max.z = split
      box.min.z = split
      caps.push({ vertices: vertices.filter((i) => position.getZ(i) < split), box: up })
      caps.push({ vertices: vertices.filter((i) => position.getZ(i) >= split), box })
    } else caps.push({ vertices, box })
  }
  return caps
}

// K380 rows in desk coordinates. The two half-height arrows share a column.
const layout = [
  'Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Insert Delete',
  'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace',
  'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash',
  'CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter',
  'ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight',
  'ControlLeft Fn MetaLeft AltLeft Space AltRight ControlRight ArrowLeft ArrowUp ArrowDown ArrowRight',
]

function animateInput(keys: T.Mesh, button: T.Mesh) {
  const caps = keycaps(keys.geometry)
  const byCode = new Map<string, (typeof caps)[number]>()
  const center = (cap: (typeof caps)[number]) => cap.box.getCenter(new T.Vector3())
  for (const [row, line] of layout.entries()) {
    const rowCaps = caps.filter(
      (cap) => Math.min(5, Math.round((center(cap).z - 16.65) / 1.78)) === row,
    )
    rowCaps.sort((a, b) => {
      const x = center(a),
        y = center(b)
      return Math.abs(x.x - y.x) < 0.1 ? x.z - y.z : x.x - y.x
    })
    line.split(' ').forEach((code, i) => {
      if (rowCaps[i]) byCode.set(code, rowCaps[i])
    })
  }
  const physical = new Map<string, { start: number; end: number }>()
  let changed = false
  const pos = keys.geometry.attributes.position
  const rest = Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i))
  const shade = new T.Float32BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3)
  keys.geometry.setAttribute('color', shade)
  const pressed = new Set<(typeof caps)[number]>()
  const nearest = (point: T.Vector3) =>
    caps.reduce((a, b) =>
      a.box.distanceToPoint(point) < b.box.distanceToPoint(point) ? a : b,
    )
  // Follow the attacks in typing.wav. The first stroke targets the pointer.
  const strokes = [
    [0, -5, 21.8],
    [156, -9, 20],
    [246, -2, 21.8],
    [415, -3, 20],
    [552, -7, 21.8],
    [735, -6, 25.55],
    [838, -11, 20],
    [920, -1, 20],
    [1008, -4, 21.8],
    [1100, 0, 20],
  ].map(([time, x, z]) => ({ time, cap: nearest(new T.Vector3(x, 1.7, z)) }))
  const top = button.geometry.attributes.position
  const heights = Float32Array.from({ length: top.count }, (_, i) => top.getY(i))
  const { travel, color } = button.geometry.attributes
  const smooth = T.MathUtils.smoothstep
  const press = (age: number) => smooth(age, 0, 28) * (1 - smooth(age, 73, 137))
  let typing = -Infinity
  let click = -Infinity
  return {
    key(code: string, down: boolean) {
      if (!byCode.has(code)) return false
      const now = performance.now()
      const current = physical.get(code)
      if (down) physical.set(code, { start: now, end: Infinity })
      else if (current) current.end = Math.max(current.start + 73, now)
      else return false
      changed = true
      return true
    },
    release() {
      physical.clear()
      changed = true
    },
    type(start: number, point?: T.Vector3) {
      typing = start
      strokes[0].cap = nearest(point ?? new T.Vector3(-5, 1.7, 21.8))
    },
    click(start: number) {
      click = start
    },
    update(now: number, dirty: { current: boolean }, sliding: boolean) {
      let animating = false
      if (
        !changed &&
        typing === -Infinity &&
        click === -Infinity &&
        button.layers.isEnabled(1) === sliding
      )
        return false
      if (typing !== -Infinity || changed) {
        changed = false
        const age = now - typing
        for (const { vertices } of pressed) {
          for (const i of vertices) {
            pos.setY(i, rest[i])
            shade.setXYZ(i, 1, 1, 1)
          }
        }
        pressed.clear()
        function depress(cap: (typeof caps)[number], down: number) {
          if (!down) return
          pressed.add(cap)
          for (const i of cap.vertices) {
            pos.setY(i, rest[i] - 0.165 * down)
            shade.setXYZ(i, 1 + down, 1 + down * 1.1, 1 + down * 1.45)
          }
        }
        if (typing !== -Infinity)
          for (const { time, cap } of strokes) depress(cap, press(age - time))
        for (const [code, { start, end }] of physical) {
          if (now >= end + 64) {
            physical.delete(code)
            continue
          }
          const cap = byCode.get(code)
          if (cap)
            depress(cap, smooth(now - start, 0, 28) * (1 - smooth(now - end, 0, 64)))
          if (now < start + 28 || end !== Infinity) animating = true
        }
        changed = animating
        pos.needsUpdate = shade.needsUpdate = true
        if (age > strokes[strokes.length - 1].time + 137) typing = -Infinity
      }
      if (click !== -Infinity) {
        const age = now - click
        const down = press(age) + press(age - doubleClickGap)
        for (let i = 0; i < top.count; i++) {
          const depth = travel.getX(i) * down
          top.setY(i, heights[i] - depth)
          color.setXYZ(i, 1 - depth, 1 - depth, 1 - depth * 0.8)
        }
        top.needsUpdate = color.needsUpdate = true
        button.geometry.computeVertexNormals()
        if (age > doubleClickGap + 137) click = -Infinity
      }
      // The shell shares the moving mouse's render pass through impact and recoil.
      const dynamicButton = sliding || click !== -Infinity
      const active = typing !== -Infinity || physical.size > 0
      if (
        keys.layers.isEnabled(1) !== active ||
        button.layers.isEnabled(1) !== dynamicButton
      )
        dirty.current = true
      keys.layers.set(active ? 1 : 0)
      button.layers.set(dynamicButton ? 1 : 0)
      return animating || typing !== -Infinity || click !== -Infinity
    },
  }
}

export function keyboard(m: Model, hardware: T.Group) {
  const p = group(m.root, -5, 0.445, 21)
  p.name = 'keyboard'
  let keyFinish: T.Material | undefined
  for (const { name, geometry, material } of hardwareParts(hardware, 'K380')) {
    if (name === 'K380_3') {
      keyFinish = material
      material.vertexColors = true
    }
    m.mesh(p, geometry, material, 0, 0, 0)
  }
  const button = mouse(m)
  wristRest(m)
  // After batching, vertices and pointer hits share desk coordinates. Keep
  // picking on layer zero when moving parts leave the cached room.
  return (hit: T.Material) => {
    function interactive(finish?: T.Material) {
      const part = m.root.children.find(
        (o) => o instanceof T.Mesh && o.material === finish,
      )
      if (!(part instanceof T.Mesh)) throw new Error('Missing input mesh')
      const target = new T.Mesh(part.geometry, hit)
      target.name = part.name
      part.raycast = () => {}
      m.root.add(target)
      return part
    }
    return animateInput(interactive(keyFinish), interactive(button))
  }
}

function mouse(m: Model) {
  const p = group(m.root, 27, 0.45, 16.3, -0.08)
  p.name = 'mouse'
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
  // Two narrow strips at the wheel form the inner wall of the left button.
  // Keep the rear continuous and pin the rim to the lower shell.
  const button = solid('#fcfcfb', 0.47, 0)
  // Fine handling marks change highlights without staining the plastic.
  const scuffs = paint(512, 256, (c) => {
    const random = randomSequence(491)
    c.fillStyle = '#cecece'
    c.fillRect(0, 0, 512, 256)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 0.85
    for (let i = 0; i < 160; i++) {
      const x = random() * 512
      const y = random() * 210
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 10 * (random() - 0.5), y + 3 + random() * 18)
      c.stroke()
    }
  })
  scuffs.colorSpace = T.NoColorSpace
  button.roughnessMap = scuffs
  button.vertexColors = true
  const shell = patch(66, 22, (u, v) => {
    const r = Math.cos((v * Math.PI) / 2)
    const col = Math.round(u * 66)
    const angle =
      Math.abs(col - 33) <= 1 ? 0.5 + (col - 33) * 0.001 : (col > 34 ? col - 2 : col) / 64
    const [x, , z] = section(angle, r * 0.987, 0)
    return [x, top(r, z), z]
  })
  const { position, uv } = shell.attributes
  const travel = new T.BufferAttribute(new Float32Array(position.count), 1)
  for (let i = 0; i < position.count; i++) {
    if (position.getX(i) >= 0) continue
    const front = 1 - T.MathUtils.smoothstep(position.getZ(i), -5.5, -1.48)
    travel.setX(i, 0.22 * front * T.MathUtils.smoothstep(uv.getY(i), 0, 0.12))
  }
  shell.setAttribute('travel', travel)
  shell.setAttribute(
    'color',
    new T.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3),
  )
  m.mesh(p, shell, button, 0, 0, 0)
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
  return button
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
