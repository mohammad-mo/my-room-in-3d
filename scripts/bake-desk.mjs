/**
 * Project the desk geometry onto the worktop and shelf from a cosine-weighted
 * hemisphere. Average the silhouettes into two soft, light-independent shadows.
 * The shader can still light the wood, keys and wall differently at night.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { PNG } from 'pngjs'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createServer } from 'vite'

const samples = Number(process.env.BAKE_SAMPLES ?? 384)
if (!Number.isInteger(samples) || samples < 1 || samples > 4096)
  throw new Error('BAKE_SAMPLES must be an integer from 1 to 4096')
const cwd = 'tools/desk_baker'
execFileSync('blood', ['build', '--release'], { cwd, stdio: 'inherit' })
const maps = new Map()

const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-desk-bake',
  optimizeDeps: { noDiscovery: true },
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
  // Read just the indexed positions. Expanding whole meshes would also
  // duplicate normals, UVs and other attributes that Blood never uses.
  const casters = m.root.children.filter(
    (mesh) => mesh.castShadow && (mesh.name === 'mouse') === (name === 'mouse-shadow'),
  )
  const vertices = casters.reduce(
    (n, { geometry: g }) => n + (g.index?.count ?? g.attributes.position.count),
    0,
  )
  const buffer = Buffer.allocUnsafe(12 + vertices * 12)
  buffer.writeUInt32LE(w, 0)
  buffer.writeUInt32LE(h, 4)
  buffer.writeUInt32LE(samples, 8)
  let cursor = 12
  for (const { geometry: g } of casters) {
    const pos = g.attributes.position
    const index = g.index?.array
    const count = index?.length ?? pos.count
    for (let i = 0; i < count; i += 3) {
      const a = index?.[i] ?? i
      const b = index?.[i + 1] ?? i + 1
      const c = index?.[i + 2] ?? i + 2
      const ay = pos.getY(a) - level,
        by = pos.getY(b) - level,
        cy = pos.getY(c) - level
      const high = Math.max(ay, by, cy)
      if (Math.min(ay, by, cy) < -0.55 || high < 0.52 || high > 90) continue
      for (let j = i; j < i + 3; j++) {
        const k = index?.[j] ?? j
        cursor = buffer.writeFloatLE((pos.getX(k) - left) * scale, cursor)
        cursor = buffer.writeFloatLE((pos.getZ(k) - back) * scale, cursor)
        cursor = buffer.writeFloatLE(Math.max(0, pos.getY(k) - level) * scale, cursor)
      }
    }
  }
  const input = buffer.subarray(0, cursor)
  const pixels = execFileSync('./desk_baker', [], { cwd, input, maxBuffer: w * h + 1024 })
  if (pixels.length !== w * h || !pixels.some(Boolean))
    throw new Error(`Invalid shadow data for ${name}`)
  for (let i = 0; i < pixels.length; i++) {
    output.data.fill(pixels[i], i * 4, i * 4 + 3)
    output.data[i * 4 + 3] = 255
  }
  maps.set(name, PNG.sync.write(output, { colorType: 0 }))
  console.log(`Baked ${name}.png (${w} × ${h}, ${samples} samples)`)
  return { pixels, width: w }
}
bake('mouse-shadow', 0.4, 20, 6.3, 14, 20, 16)
const desk = bake('desk-shadow', 0, -80, -40, 160, 80, 8)
bake('shelf-shadow', 13, -56, -38.5, 106, 23, 10)
for (const part of m.root.children) {
  if (part.name === 'school-bus') part.castShadow = false
}
bake('shelf-empty', 13, -56, -38.5, 106, 23, 10)
// Average the desk occlusion into 4 cm patches for the diffuse bounce pass.
const visibility = Buffer.alloc(800)
for (let i = 0; i < visibility.length; i++) {
  let total = 0
  const start = (i % 40) * 32 + Math.floor(i / 40) * 32 * desk.width
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) total += 255 - desk.pixels[start + y * desk.width + x]
  visibility[i] = Math.round(total / 1024)
}
const atlas = new PNG({ width: 256, height: 256 })
const rgba = execFileSync('./desk_baker', ['--lighting'], { cwd, input: visibility })
if (rgba.length !== atlas.data.length) throw new Error('Invalid lighting atlas')
atlas.data.set(rgba)
maps.set('desk-light', PNG.sync.write(atlas, { colorType: 2 }))
// Leave the existing maps intact if any projection fails.
for (const [name, data] of maps) fs.writeFileSync(`public/${name}.png`, data)
