import * as T from 'three'
import { dualSense } from './dualsense'
import { hardwareParts } from './hardware'
import { group, lit, type Model, solid, type XYZ } from './model'
import { paint } from './textures'

export const consolePosition: XYZ = [-70.57, 0, -22]
export const consoleYaw = 0.206
export const slotX = 3.935,
  slotY = 10.34

// The imported Console_4 has a raised wedge through the side plate.
// Revolve the rubber foot, rounded rim and inset seat as one continuous shell.
function verticalStand() {
  const seat = 1.364 // underside of the console, in centimetres
  const profile = [
    [0, 0],
    [6.9, 0],
    [6.95, 0.04],
    [6.95, 0.12],
    [7.28, 0.12],
    [7.39, 0.17],
    [7.45, 0.27],
    [7.45, 0.42],
    [7.41, 0.51],
    [7.31, 0.6],
    [6.42, 1.05],
    [6.18, 1.12],
    [5.97, 1.12],
    [5.94, 1.06],
    [5.87, 1.06],
    [5.84, 1.16],
    [5.75, 1.3],
    [5.62, seat],
    [0, seat],
  ]
  return new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    96,
  )
}

// The two diffusers turn through a quarter circle from the front to the top.
// Feather the edges across the vent instead of facing a halo toward the camera.
function lightGuides() {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const profile = [
    [-0.85, 0],
    [-0.28, 0.13],
    [-0.09, 0.95],
    [0.09, 0.95],
    [0.28, 0.13],
    [0.85, 0],
  ]
  for (const side of [-1, 1]) {
    const start = positions.length / 3
    const row = (x: number, y: number, z: number, intensity: number) => {
      const first = positions.length / 3
      for (const [offset, alpha] of profile) {
        const i = positions.length / 3
        positions.push(side * (x + offset), y, z)
        colors.push(1, 1, 1, alpha * intensity)
        if (i > first && first > start) {
          const j = i - profile.length
          indices.push(j - 1, j, i, j - 1, i, i - 1)
        }
      }
    }
    row(2.1, 20.89, 11.94, 0)
    row(2.18, 23.6, 11.95, 0.72)
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI) / 48
      row(
        2.435 + 0.22 * Math.sin(a) + 0.1 * Math.sin(2 * a),
        31.55 + 8.67 * Math.sin(a),
        3.32 + 8.65 * Math.cos(a),
        1,
      )
    }
    row(2.54, 40.22, 0.02, 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  g.setIndex(indices)
  return g
}

export function consoleAndPad(m: Model, hardware: T.Group) {
  const p = group(m.root, ...consolePosition, consoleYaw)
  p.name = 'ps5'
  const padLight = new T.Color(0)
  const led = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
    visible: false,
  })
  led.forceSinglePass = true
  m.mesh(p, lightGuides(), led, 0, 0, 0)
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
  m.plane(p, badge, -3.15, 36.9, -9, 2.14, 1.76).rotation.set(-0.026, -1.763, 0, 'YXZ')
  const finishes = [
    solid('#45454b', 0.26, 0.5),
    solid('#f1f2f6', 0.55, 0),
    solid('#303136', 0.52, 0),
    solid('#121319', 0.21, 0.2),
    solid('#292a30', 0.38, 0.08),
    solid('#0c0d12', 0.54, 0.08),
    solid('#929499', 0.31, 0.72),
  ]
  for (const { name, geometry } of hardwareParts(hardware, 'Console')) {
    const finish = finishes[Number(name.split('_')[1])]
    if (name === 'Console_4') {
      m.mesh(p, verticalStand(), finish, 1.33, 0, 0)
    } else {
      m.mesh(p, geometry, finish, 0, 0, 0)
    }
  }
  m.box(p, '#080812', slotX, slotY, 11.31, 0.74, 12.41, 0.4, 0.06)
  const { pad } = dualSense(m, hardware, padLight)
  // Contact points on the two grips and the back of the triggers.
  pad.position.set(-39.7, 2.69, -4.13)
  pad.rotation.set(-0.172, 0.18, 0, 'YXZ')
  return { led, padLight }
}
