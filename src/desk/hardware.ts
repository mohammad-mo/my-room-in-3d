import * as T from 'three'

// The GLB is shared by the desk and arcade. Each owns its mesh transforms
// and materials so moving a button never changes the cached asset.
export function* hardwareParts(
  source: T.Group,
  prefix: 'Console' | 'Pad' | 'K380' | 'Lamp_Bamboo',
) {
  const finishes = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>()
  source.updateMatrixWorld(true)
  for (const node of source.children) {
    if (node.name !== prefix && !node.name.startsWith(`${prefix}_`)) continue
    const mesh = node as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const geometry = mesh.geometry.clone()
    // Expand normalized meshopt positions before baking centimetre transforms.
    const pos = geometry.getAttribute('position')
    const floats = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
    for (let i = 0; i < pos.count; i++)
      floats.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i))
    geometry.setAttribute('position', floats)
    geometry.applyMatrix4(mesh.matrixWorld)
    let material = finishes.get(mesh.material)
    if (!material) {
      material = mesh.material.clone()
      material.transparent = false
      material.depthWrite = true
      if (material.map) {
        material.map = material.map.clone()
        material.map.anisotropy = 4
      }
      finishes.set(mesh.material, material)
    }
    yield { name: mesh.name, geometry, material }
  }
}
