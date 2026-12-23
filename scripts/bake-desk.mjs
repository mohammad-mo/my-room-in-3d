/**
 * Project the desk geometry onto the worktop and shelf from a cosine-weighted
 * hemisphere. Average the silhouettes into two soft, light-independent shadows.
 * The shader can still light the wood, keys and wall differently at night.
 */
import fs from 'node:fs'
import { PNG } from 'pngjs'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})
const { workstation } = await server.ssrLoadModule('/src/desk/workstation.ts')
// The shadow pass needs geometry only, so skip decoding embedded images in Node.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(file) {
  const data = fs.readFileSync(`public/${file}.glb`)
  return (await loader.parseAsync(Uint8Array.from(data).buffer, '')).scene
}
const { m } = workstation(await load('desk-hardware'), await load('tvarhand'))
await server.close()

function bake(name, level, left, back, width, depth, scale) {
  const w = Math.round(width * scale),
    h = Math.round(depth * scale)
  const output = new PNG({ width: w, height: h })
  const mask = new Uint8Array(w * h)
  const sum = new Float32Array(w * h)
  const triangles = []
  // Skip the receiver itself and sub-millimetre trim.
  for (const mesh of m.root.children) {
    // The mouse has its own moving contact patch, never a fixed silhouette.
    if (!mesh.castShadow || (mesh.name === 'mouse') !== (name === 'mouse-shadow'))
      continue
    const g = mesh.geometry
    const a = (g.index ? g.toNonIndexed() : g).attributes.position.array
    for (let i = 0; i < a.length; i += 9) {
      const low = Math.min(a[i + 1], a[i + 4], a[i + 7]) - level
      const high = Math.max(a[i + 1], a[i + 4], a[i + 7]) - level
      if (low < -0.55 || high < 0.52 || high > 90) continue
      for (let j = i; j < i + 9; j += 3)
        triangles.push(
          (a[j] - left) * scale,
          (a[j + 2] - back) * scale,
          Math.max(0, a[j + 1] - level) * scale,
        )
    }
  }
  const points = Float32Array.from(triangles)
  const samples = 192
  for (let n = 0; n < samples; n++) {
    mask.fill(0)
    const r = Math.sqrt((n + 0.5) / (samples - n - 0.5))
    const dx = Math.cos(n * 2.39996323) * r,
      dy = Math.sin(n * 2.39996323) * r
    for (let i = 0; i < points.length; i += 9) {
      // A horizontal shear drops each triangle along the current ray direction.
      const ax = points[i] + dx * points[i + 2],
        ay = points[i + 1] + dy * points[i + 2]
      const bx = points[i + 3] + dx * points[i + 5],
        by = points[i + 4] + dy * points[i + 5]
      const cx = points[i + 6] + dx * points[i + 8],
        cy = points[i + 7] + dy * points[i + 8]
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)))
      const y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)))
      if (y0 > y1) continue
      for (let y = y0; y <= y1; y++) {
        const ab = ay > y !== by > y,
          bc = by > y !== cy > y
        const acx = ax + ((cx - ax) * (y - ay)) / (cy - ay)
        const start = ab ? ax + ((bx - ax) * (y - ay)) / (by - ay) : acx
        const end = bc ? bx + ((cx - bx) * (y - by)) / (cy - by) : acx
        const from = Math.max(0, Math.ceil(Math.min(start, end)))
        const to = Math.min(w - 1, Math.floor(Math.max(start, end)))
        for (let x = from; x <= to; x++) mask[y * w + x] = 1
      }
    }
    for (let i = 0; i < sum.length; i++) sum[i] += mask[i] / samples
  }
  // Blur the sampling noise while retaining the tight contact edge.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let total = 0,
        count = 0
      const index = y * w + x
      const radius = sum[index] > 0.55 ? 1 : 3
      for (let j = Math.max(0, y - radius); j <= Math.min(h - 1, y + radius); j++) {
        for (let k = Math.max(0, x - radius); k <= Math.min(w - 1, x + radius); k++) {
          total += sum[j * w + k]
          count++
        }
      }
      const a = total / count
      const value = Math.round(255 * Math.min(0.97, a ** 1.25))
      output.data.fill(value, index * 4, index * 4 + 3)
      output.data[index * 4 + 3] = 255
    }
  const data = PNG.sync.write(output, { colorType: 0 })
  fs.writeFileSync(`public/${name}.png`, data)
  console.log(`Baked ${name}.png (${w} × ${h})`)
}
bake('mouse-shadow', 0.4, 20, 6.3, 14, 20, 16)
bake('desk-shadow', 0, -80, -40, 160, 80, 8)
bake('shelf-shadow', 13, -56, -38.5, 106, 23, 10)
for (const part of m.root.children) {
  if (part.name === 'school-bus') part.castShadow = false
}
bake('shelf-empty', 13, -56, -38.5, 106, 23, 10)
