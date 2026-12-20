import * as T from 'three'
import { hardwareParts } from './hardware'
import { group, lit, type Model } from './model'

// The source legends sit inside clear caps. In the opaque desk pass put
// the markings on each curved cap so they stay readable as it depresses.
function markButton(m: Model, cap: T.Mesh, button: T.Group, i: number, ink: T.Material) {
  const [hit] = new T.Raycaster(
    new T.Vector3(0, 1, 0),
    new T.Vector3(0, -1, 0),
  ).intersectObject(cap)
  if (!hit?.normal) return
  const mark = group(button)
  mark.position.copy(hit.point).addScaledVector(hit.normal, 0.013)
  mark.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), hit.normal)
  if (i < 4) {
    const triangle = new T.Shape()
    triangle.moveTo(0.13, 0)
    triangle.lineTo(-0.09, 0.14)
    triangle.lineTo(-0.09, -0.14)
    triangle.closePath()
    m.mesh(mark, new T.ShapeGeometry(triangle), ink, 0, 0, 0).rotation.x = -Math.PI / 2
    mark.rotateY((-i * Math.PI) / 2)
  } else if (i === 4) {
    m.mesh(mark, new T.RingGeometry(0.265, 0.33, 32), ink, 0, 0, 0).rotation.x =
      -Math.PI / 2
  } else if (i === 5) {
    for (const s of [-1, 1])
      m.box(mark, ink, 0, 0, 0, 0.7, 0.01, 0.069).rotation.y = (s * Math.PI) / 4
  } else {
    const points =
      i === 6
        ? [
            [-0.243, -0.243],
            [0.243, -0.243],
            [0.243, 0.243],
            [-0.243, 0.243],
          ]
        : [
            [0, -0.315],
            [0.294, 0.211],
            [-0.294, 0.211],
          ]
    points.forEach(([x, z], j) => {
      const [a, b] = points[(j + 1) % points.length]
      m.rod(mark, ink, [x, 0, z], [a, 0, b], 0.03, 0.06)
    })
  }
}

export function dualSense(m: Model, hardware: T.Group, led?: T.MeshBasicMaterial) {
  const pad = group(m.root)
  pad.name = 'controller'
  const ink = lit('#62667a')
  const buttons = Array.from({ length: 8 }, () => group(pad))
  const sticks = [group(pad, -2.51), group(pad, 2.51)]
  for (const { name, geometry, material } of hardwareParts(hardware, 'Pad')) {
    const part = name.split('_')[1]
    let pivot = pad
    if (part.startsWith('Button')) {
      pivot = buttons[Number(part.slice(6))]
      geometry.computeBoundingBox()
      geometry.boundingBox?.getCenter(pivot.position)
    } else if (part.startsWith('Stick')) pivot = sticks[Number(part.slice(5))]
    const { x, y, z } = pivot.position
    geometry.translate(-x, -y, -z)
    if (material.name === 'DualSense_0') {
      if (led) material.emissive = led.color
      else material.emissive.set('#409aff')
    } else if (!led) {
      material.emissiveMap = material.map
      material.emissive.set('#fff')
      material.emissiveIntensity = 0.24
    }
    const mesh = m.mesh(pivot, geometry, material, 0, 0, 0)
    if (part.startsWith('Button')) markButton(m, mesh, pivot, buttons.indexOf(pivot), ink)
  }
  return { pad, buttons, sticks }
}
