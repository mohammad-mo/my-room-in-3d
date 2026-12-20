import type * as T from 'three'
import { dualSense } from './dualsense'
import { hardwareParts } from './hardware'
import { group, lit, type Model, solid, type XYZ } from './model'
import { paint } from './textures'

export const consolePosition: XYZ = [-70.57, 0, -22]
export const consoleYaw = 0.206
export const slotX = 3.935,
  slotY = 10.34

export function consoleAndPad(m: Model, hardware: T.Group) {
  const p = group(m.root, ...consolePosition, consoleYaw)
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
  m.plane(p, badge, -3.15, 36.9, -9, 2.14, 1.76).rotation.set(-0.026, -1.763, 0, 'YXZ')
  const finishes = [
    solid('#45454b', 0.26, 0.5),
    solid('#f1f2f6', 0.55, 0),
    led,
    solid('#121319', 0.21, 0.2),
    solid('#19191f', 0.64, 0.04),
    solid('#0c0d12', 0.54, 0.08),
    solid('#929499', 0.31, 0.72),
  ]
  for (const { name, geometry } of hardwareParts(hardware, 'Console')) {
    m.mesh(p, geometry, finishes[Number(name.split('_')[1])], 0, 0, 0)
  }
  m.box(p, '#080812', slotX, slotY, 11.31, 0.74, 12.41, 0.4, 0.06)
  const { pad } = dualSense(m, hardware, led)
  // Contact points on the two grips and the back of the triggers.
  pad.position.set(-39.7, 2.69, -4.13)
  pad.rotation.set(-0.172, 0.18, 0, 'YXZ')
  return led
}
