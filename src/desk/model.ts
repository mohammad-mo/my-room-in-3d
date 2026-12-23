import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { halo, reflections } from './textures'

export type XYZ = [number, number, number]
type Finish = T.Material | string
const up = new T.Vector3(0, 1, 0)

// The idle cache restores one depth per pixel. Give live planes a pixel of
// slope bias so every MSAA sample clears its backing, even at grazing angles.
export const overlayDepth = {
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
}

export function solid(
  color: string,
  roughness = 0.48,
  metalness = 0.12,
  map?: T.Texture,
) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null })
}
export function lit(color: string, map?: T.Texture) {
  return new T.MeshBasicMaterial({ color, map: map ?? null, toneMapped: false })
}

export function group(parent: T.Object3D, x = 0, y = 0, z = 0, yaw = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = yaw
  parent.add(g)
  return g
}

// Dimensions are centimetres. Y=0 is the worktop and +Z points toward the chair.
export class Model {
  root = new T.Group()
  finishes = new Map<string, T.Material>()
  glow = halo()
  environment = reflections()
  constructor() {
    this.environment.mapping = T.EquirectangularReflectionMapping
  }

  mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    finish: Finish,
    x: number,
    y: number,
    z: number,
  ) {
    let material: T.Material
    if (typeof finish === 'string') {
      const cached = this.finishes.get(finish) ?? solid(finish)
      this.finishes.set(finish, cached)
      material = cached
    } else material = finish
    if (
      material instanceof T.MeshStandardMaterial &&
      (material.metalness >= 0.25 || material.roughness < 0.25)
    ) {
      material.envMap = this.environment
      material.envMapIntensity = material.metalness >= 0.25 ? 0.94 : 0.6
    }
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow =
      material instanceof T.MeshStandardMaterial && !material.transparent
    parent.add(mesh)
    return mesh
  }
  box(
    p: T.Object3D,
    f: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    return this.mesh(
      p,
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      f,
      x,
      y,
      z,
    )
  }
  plane(p: T.Object3D, f: Finish, x: number, y: number, z: number, w: number, h: number) {
    return this.mesh(p, new T.PlaneGeometry(w, h), f, x, y, z)
  }
  ball(
    p: T.Object3D,
    f: Finish,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    rz = rx,
  ) {
    const b = this.mesh(p, new T.SphereGeometry(1, 20, 14), f, x, y, z)
    b.scale.set(rx, ry, rz)
    return b
  }
  cylinder(
    p: T.Object3D,
    f: Finish,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    bottom = r,
  ) {
    return this.mesh(p, new T.CylinderGeometry(r, bottom, h, 28), f, x, y, z)
  }
  rod(p: T.Object3D, f: Finish, a: XYZ, b: XYZ, r: number, width?: number) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b)
    const center = from.clone().lerp(to, 0.5)
    const len = from.distanceTo(to)
    const beam = width
      ? this.box(p, f, center.x, center.y, center.z, width, len, r * 2, 0.09)
      : this.cylinder(p, f, center.x, center.y, center.z, r, len)
    beam.quaternion.setFromUnitVectors(up, to.sub(from).normalize())
    return beam
  }
  ring(p: T.Object3D, f: Finish, x: number, y: number, z: number, r: number, t: number) {
    return this.mesh(p, new T.TorusGeometry(r, t, 8, 36), f, x, y, z)
  }
  wire(p: T.Object3D, f: Finish, points: XYZ[], r: number) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
    return this.mesh(p, new T.TubeGeometry(path, points.length * 6, r, 8), f, 0, 0, 0)
  }

  // Draw static pieces together, including all the keycaps, spring joints and screws.
  // Keep different interaction targets separate for pointer picking.
  batch() {
    this.root.updateMatrixWorld(true)
    const batches = new Map<T.Material, Map<string, T.Mesh[]>>()
    this.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      let action = ''
      m.traverseAncestors((a) => {
        if (a.name) action = a.name
      })
      const byAction = batches.get(m.material) ?? new Map<string, T.Mesh[]>()
      const list = byAction.get(action) ?? []
      list.push(m)
      byAction.set(action, list)
      batches.set(m.material, byAction)
    })
    this.root.clear()
    for (const [material, byAction] of batches) {
      for (const [action, meshes] of byAction) {
        // Preserve shared vertices through batching. Only mixed batches
        // need extra indices for their non-indexed pieces.
        const indexed = meshes.some((m) => m.geometry.index)
        const geometries = meshes.map((m) => {
          const g = m.geometry.index ? m.geometry.clone() : m.geometry
          if (indexed && !g.index)
            g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
          return g.applyMatrix4(m.matrixWorld)
        })
        const mesh = this.mesh(this.root, mergeGeometries(geometries), material, 0, 0, 0)
        mesh.name = action
        if (material.transparent && action !== 'lamp') mesh.raycast = () => {}
      }
    }
  }

  dispose() {
    const textures = new Set<T.Texture>([this.environment, this.glow])
    this.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      m.geometry.dispose()
      for (const map of [m.material.map, m.material.bumpMap, m.material.roughnessMap])
        if (map) textures.add(map)
      m.material.dispose()
    })
    for (const map of textures) map.dispose()
  }
}

export const black = '#131222',
  shell = '#29293a',
  white = '#eeeef4'
