import * as T from 'three'
import { lit, type XYZ } from './model'
import { paint } from './textures'

// A thin sheet can have a large corner radius and a much smaller edge bevel.
export function rounded(w: number, h: number, r: number, x = 0, y = 0) {
  const a = w / 2,
    b = h / 2
  const s = new T.Shape()
  s.moveTo(x - a + r, y - b)
  s.lineTo(x + a - r, y - b)
  s.quadraticCurveTo(x + a, y - b, x + a, y - b + r)
  s.lineTo(x + a, y + b - r)
  s.quadraticCurveTo(x + a, y + b, x + a - r, y + b)
  s.lineTo(x - a + r, y + b)
  s.quadraticCurveTo(x - a, y + b, x - a, y + b - r)
  s.lineTo(x - a, y - b + r)
  s.quadraticCurveTo(x - a, y - b, x - a + r, y - b)
  return s
}

export function sheet(shape: T.Shape, d: number, b = 0, segments = 2) {
  return new T.ExtrudeGeometry(shape, {
    depth: d - 2 * b,
    bevelEnabled: b > 0,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: segments,
    curveSegments: segments * 2 + 1,
  }).translate(0, 0, b - d / 2)
}

export function plate(w: number, h: number, r: number, d: number, b = 0) {
  const geo = sheet(rounded(w - 2 * b, h - 2 * b, r - b), d, b)
  const { uv, position: v } = geo.attributes
  for (let i = 0; i < v.count; i++) uv.setXY(i, v.getX(i) / w + 0.5, v.getY(i) / h + 0.5)
  return geo
}

export function print(text: string, color = '#dadbe0', weight = 600, fill = false) {
  const map = paint(512, 96, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `${weight} 78px Arial, sans-serif`
    c.fillStyle = color
    c.translate(256, 50)
    if (fill) c.scale(465 / c.measureText(text).width, 1)
    c.fillText(text, 0, 0, 504)
  })
  const f = lit('#fff', map)
  f.transparent = true
  f.depthWrite = false
  return f
}

// Sample a freeform surface on a UV grid, with indexed, smooth normals.
export function patch(cols: number, rows: number, point: (u: number, v: number) => XYZ) {
  const geo = new T.PlaneGeometry(1, 1, cols, rows)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++)
    position.setXYZ(i, ...point(uv.getX(i), uv.getY(i)))
  geo.computeVertexNormals()
  return geo
}

// Keep subdivisions across the flat faces as well as around the rim, so
// bending a long panel doesn't simply stretch a single pair of triangles.
export function flexibleBox(size: XYZ, divisions: XYZ, radius: number) {
  const geo = new T.BoxGeometry(2, 2, 2, ...divisions)
  const v = geo.attributes.position
  const normal = new T.Vector3(),
    base = new T.Vector3()
  for (let i = 0; i < v.count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const x = v.getComponent(i, axis)
      const t = ((Math.abs(x) - 1) * divisions[axis]) / 2
      base.setComponent(
        axis,
        Math.sign(x) *
          Math.min(1, Math.abs(x) / (1 - 4 / divisions[axis])) *
          (size[axis] / 2 - radius),
      )
      normal.setComponent(axis, Math.sign(x) * Math.max(0, 1 + t / 2))
    }
    base.addScaledVector(normal.normalize(), radius)
    v.setXYZ(i, base.x, base.y, base.z)
  }
  return geo
}
