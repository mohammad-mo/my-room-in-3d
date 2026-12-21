import * as T from 'three'
import { hardwareParts } from './hardware'
import { group, lit, type Model, solid, type XYZ } from './model'

export const lampBase: XYZ = [72.6, 0, -29.8]
const reach = 6
const socketLip = 42.8
export const lampSocket: XYZ = [lampBase[0], socketLip, lampBase[2] + reach]
export const bulbCenter: XYZ = [lampSocket[0], socketLip - 6.1, lampSocket[2]]

// Revolve the glass from the little seal on the bottom to the neck inside the socket.
function edisonBulb() {
  const shape = new T.Path()
  shape.moveTo(0, -11.6)
  shape.bezierCurveTo(0.5, -11.6, 0.38, -11.36, 0.74, -11.33)
  shape.bezierCurveTo(2.58, -11.1, 3.85, -9.83, 3.85, -8.05)
  shape.bezierCurveTo(3.85, -6.52, 2.26, -1.32, 2.13, 0.1)
  return new T.LatheGeometry(shape.getPoints(14), 64)
}

function amberGlass() {
  const glass = solid('#e3b859', 0.13, 0)
  glass.emissive.set('#ffaf3c')
  glass.transparent = true
  glass.depthWrite = false
  // Keep the coil visible through the centre. The long window reflection
  // and darker amber rim follow the curved surface without a refraction pass.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal);
      float rim = 1.0 - clamp(dot(eye, normal), 0.0, 1.0);
      vec3 bands = ray.xxx - vec3(0.48, 0.32, -0.81);
      float stripe = dot(exp(-bands * bands * vec3(44., 530., 190.)), vec3(1., .42, .32));
      stripe *= smoothstep(0.0, 0.55, ray.z) * smoothstep(0.0, 0.5, outgoingLight.r);
      outgoingLight *= 1.0 - 0.84 * rim;
      outgoingLight += stripe * vec3(0.9, 0.88, 0.85);
      diffuseColor.a = min(1.0, diffuseColor.a + 0.68 * rim + 0.56 * stripe);
      #include <opaque_fragment>
      `,
    )
  }
  return glass
}

export function lamp(m: Model, fixture: T.Group) {
  // The long side of the bamboo foot runs from the wall toward the chair.
  const p = group(m.root, ...lampBase, Math.PI / 2)
  p.name = 'lamp'
  for (const { geometry, material } of hardwareParts(fixture, 'Lamp_Bamboo')) {
    if (material.map) {
      material.map.rotation = Math.PI / 2
      material.map.repeat.setScalar(2.8)
    }
    m.mesh(p, geometry, material, 0, 0, 0)
  }
  m.wire(
    p,
    '#141416',
    [
      [8.9, 0.9, 0],
      [10.3, 0.49, 0],
      [11, -1, -0.5],
      [12, -6, -3],
    ],
    0.145,
  )

  const steel = solid('#19191b', 0.31, 0.3)
  m.cylinder(p, steel, reach, 2.08, 0, 1.72, 0.16, 1.8)
  m.cylinder(p, steel, reach, 2.25, 0, 0.82, 0.2)
  const bend = 2.85,
    tube = 0.52,
    top = 59,
    elbow = top - bend
  m.rod(p, steel, [reach, 2.3, 0], [reach, elbow, 0], tube)
  for (const side of [-1, 1]) {
    const arc = new T.TorusGeometry(bend, tube, 28, 20, Math.PI / 2)
    if (side < 0) arc.rotateZ(Math.PI / 2)
    m.mesh(p, arc, steel, side * (reach - bend), elbow, 0)
  }
  m.rod(p, steel, [bend - reach, top, 0], [reach - bend, top, 0], tube)
  m.rod(p, steel, [-reach, elbow, 0], [-reach, socketLip + 8.3, 0], tube)

  const head = group(p, -reach, socketLip, 0)
  const socket = new T.Path()
  socket.moveTo(0, 0)
  socket.lineTo(2.88, 0)
  socket.quadraticCurveTo(2.96, 0, 2.96, 0.09)
  socket.lineTo(2.96, 7.98)
  socket.quadraticCurveTo(2.96, 8.38, 2.56, 8.38)
  socket.lineTo(0, 8.38)
  m.mesh(head, new T.LatheGeometry(socket.getPoints(8), 56), steel, 0, 0, 0)
  m.cylinder(head, steel, 0, 8.46, 0, 0.78, 0.16, 0.87)

  const bulb = amberGlass()
  m.mesh(head, edisonBulb(), bulb, 0, 0, 0)
  const support = solid('#ead7ad', 0.18, 0)
  support.transparent = true
  support.opacity = 0.32
  support.depthWrite = false
  m.cylinder(head, support, 0, -1.22, 0, 0.54, 2.45, 0.3)
  m.cylinder(head, support, 0, -5.76, 0, 0.19, 6.72, 0.13)
  m.ball(head, support, 0, -9.12, 0, 0.22, 0.27, 0.22)
  const filament = lit('#fffedc')
  const winding = Array.from({ length: 91 }, (_, i): XYZ => {
    const t = i / 90,
      angle = 9 * Math.PI * t,
      r = 0.78 + 0.71 * t
    return [r * Math.cos(angle), -3.48 - t * 6.04, r * Math.sin(angle)]
  })
  m.wire(head, filament, winding, 0.068)
  m.rod(head, filament, [0, -2.35, 0], winding[0], 0.036)
  m.rod(head, filament, [0, -9.12, 0], winding[90], 0.036)

  const center = new T.Vector3(...bulbCenter)
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: m.glow,
      blending: T.AdditiveBlending,
      depthWrite: false,
      color: '#ff9d49',
    }),
  )
  sprite.position.copy(center)
  sprite.scale.set(35, 35, 1)
  sprite.raycast = () => {}
  return { bulb, filament, sprite, center }
}
