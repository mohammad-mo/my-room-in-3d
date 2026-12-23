import * as T from 'three'
import { black, group, lit, type Model, shell, solid, type XYZ } from './model'
import { print } from './parts'
import { glasses, nothingEar } from './shelf-items'

export function microphone(m: Model, fabric?: T.Texture) {
  const p = group(m.root, -52, 13.4, -16)
  const steel = solid('#c6bac3', 0.21, 0.68)
  m.box(p, black, 0, 0, 0, 4, 0.7, 5, 0.3)
  m.box(p, black, 0, -2.5, 2.4, 4, 5.4, 0.9, 0.2)
  m.box(p, black, 0, -5, 1, 4, 1, 3.8, 0.3)
  m.cylinder(p, steel, 0, -6, 0, 0.24, 7)
  m.rod(p, steel, [-2, -9, 0], [2, -9, 0], 0.15)
  m.cylinder(p, black, 0, 2, 0, 1.15, 4)
  for (const sign of [-1, 1]) m.ball(p, steel, 2 * sign, -9, 0, 0.26)
  m.cylinder(p, steel, 0, -2.62, 0, 1.14, 0.47)
  const arm = group(p, 0, 3, 0, -2.17)
  const pivot = (x: number, y: number) => {
    m.cylinder(arm, shell, x, y, 0, 1.55, 2.4).rotation.x = Math.PI / 2
    m.mesh(arm, new T.CylinderGeometry(0.56, 0.56, 2.77, 6), steel, x, y, 0).rotation.x =
      Math.PI / 2
  }
  for (const z of [-0.87, 0.87]) {
    m.rod(arm, black, [0, 0, z], [4, 32, z], 0.41, 0.84)
    m.rod(arm, black, [4, 32, z], [33, 17, z], 0.46, 0.92)
  }
  m.rod(arm, shell, [-2, 1, 0], [2, 32, 0], 0.43, 0.88)
  m.rod(arm, shell, [3, 29, 0], [32, 14.4, 0], 0.45, 0.9)
  pivot(0, 0)
  pivot(4, 32)
  pivot(33, 16)
  m.wire(
    arm,
    black,
    [
      [1, -4, -1],
      [3, 12, -2],
      [6, 30, -1],
      [5, 34, 0],
      [15, 28, 0],
      [27, 19, 1],
      [32, 16, 1],
      [33, 10, 1],
      [38, 8, 1],
      [40, 10, 0],
    ],
    0.19,
  )
  for (const [a, b] of [
    [
      [1, 2, 1],
      [3, 16, 1],
    ],
    [
      [6, 29, 1],
      [21, 21.5, 1],
    ],
  ] as [XYZ, XYZ][]) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const axis = end.clone().sub(start).normalize()
    const radial = new T.Vector3(-axis.y, axis.x, 0)
    for (const side of [-1, 1]) {
      const coils = Array.from({ length: 225 }, (_, i) => {
        const t = i / 224,
          angle = 28 * Math.PI * 2 * t
        const pt = start
          .clone()
          .lerp(end, t)
          .addScaledVector(radial, 0.36 * Math.sin(angle))
        pt.z = side * 1.41 + 0.36 * Math.cos(angle)
        return pt
      })
      m.mesh(
        arm,
        new T.TubeGeometry(new T.CatmullRomCurve3(coils), 224, 0.092, 5),
        shell,
        0,
        0,
        0,
      )
    }
    for (const [x, y] of [a, b])
      m.cylinder(arm, steel, x, y, 0, 0.226, 3.54).rotation.x = 1.57
  }
  m.rod(arm, steel, [33, 16, 0], [34, 11, 0], 0.55)
  m.rod(arm, black, [34, 11, 0], [41, 11, 0], 0.72)
  const mic = group(arm, 41, 11, 0)
  mic.name = 'mic'
  mic.rotation.order = 'ZXY'
  mic.rotation.y = 2.36
  mic.rotation.z = -0.23
  mic.rotation.x = 0.15
  m.cylinder(mic, shell, 0, 3, 0, 2.65, 8)
  m.cylinder(mic, black, 0, 7, 0, 2.75, 1)
  m.mesh(
    mic,
    new T.CapsuleGeometry(3.65, 4.24, 8, 32),
    solid('#17161c', 0.97, 0, fabric),
    0,
    11,
    0,
  )
  m.cylinder(mic, steel, 0, 3.4, 2.69, 0.75, 0.32).rotation.x = Math.PI / 2
  m.cylinder(mic, black, 0, 3.4, 2.96, 0.68, 0.44).rotation.x = Math.PI / 2
  m.plane(mic, print('FIFINE'), 0, 1.37, 2.683, 2.28, 0.6)
  m.plane(mic, print('VOLUME'), 0, 2.36, 2.686, 1.72, 0.35)
  m.cylinder(mic, steel, 0, 3.4, 3.2, 0.51, 0.092).rotation.x = 1.57
  const indicator = lit('#324345')
  m.ring(mic, indicator, 0, 3.4, 2.92, 0.76, 0.095)
  m.ball(mic, indicator, 0, 5.42, 2.66, 0.23, 0.23, 0.08)
  for (const y of [0.12, -0.36]) m.ring(mic, black, 0, y, 0, 4.7, 0.225).rotation.x = 1.57
  for (const y of [0, -2])
    m.ring(mic, black, 0, y, 0, y ? 3.5 : 4.7, 0.34).rotation.x = Math.PI / 2
  for (let i = 0; i < 10; i++) {
    const a = group(mic, 0, 0, 0, (i * Math.PI) / 5)
    m.rod(a, shell, [0, 0, 4.7], [1, -2, 3.4], 0.15)
    for (const s of [-1, 1])
      m.rod(a, black, [0, 0.14, 4.72], [s * 1.18, -0.34, 2.25], 0.087)
    m.rod(a, shell, [0, 0.14, 4.72], [-1.42, -2.05, 3.15], 0.09)
  }
  return {
    indicator,
    orientation: mic.getWorldQuaternion(new T.Quaternion()),
    pivot: mic.getWorldPosition(new T.Vector3()),
    diode: mic.localToWorld(new T.Vector3(0, 5.42, 2.78)),
  }
}

// A few personal effects give the shelf and the space beside the controller scale.
export function smallObjects(m: Model) {
  const silver = solid('#dfd4cc', 0.23, 0.56)
  const lens = glasses(m)
  const attachLid = nothingEar(m)
  const cable = group(m.root, -59, 0.21, 5, -0.4)
  m.wire(
    cable,
    black,
    [
      [7, 0.14, -3],
      [3, 0.12, -5],
      [-5, 0.08, -5.7],
      [-8, 0.08, -2],
      [-7, 0.11, 4],
      [-3, 0.09, 6],
      [5, 0.09, 5],
      [8, 0.11, 0],
      [5, 0.62, -4.7],
      [-3, 0.5, -6.8],
      [-7, 0.46, 1],
      [-4, 0.42, 4.7],
      [5, 0.42, 3.8],
      [8, 0.85, 1],
      [9, 0.23, -2],
    ],
    0.205,
  )
  for (const [x, z] of [
    [7, -3],
    [9, -2],
  ]) {
    m.box(cable, shell, x, 0.23, z, 0.91, 0.58, 1.6, 0.15)
    m.box(cable, silver, x, 0.23, z - 0.99, 0.62, 0.3, 0.77, 0.1)
  }
  return { lens, attachLid }
}
