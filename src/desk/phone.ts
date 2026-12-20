import * as T from 'three'
import { group, lit, Model, solid } from './model'
import { plate } from './parts'
import { paint, randomSequence } from './textures'

export type PhoneView = 'docked' | 'front' | 'back'
export const phoneCenter = new T.Vector3(30, 18, 14)
export const phoneTilt = 0.18
const width = 7.58
const height = 15.92

// Refract the petals in narrow strips, like the fluted glass in the wallpaper.
function wallpaper() {
  return paint(720, 1600, (c) => {
    const rand = randomSequence(86)
    c.fillStyle = '#faf9f7'
    c.fillRect(0, 0, 720, 1600)
    for (let i = 0; i < 58; i++) {
      const t = i * 2.4
      const length = (0.82 + 0.2 * rand()) * (1 - i / 92)
      c.save()
      c.translate(359, 535)
      c.scale(1.055, 0.88)
      c.rotate(t)
      c.scale(length, length * (0.32 + rand() * 0.68))
      const gradient = c.createLinearGradient(0, 0, 370, 0)
      gradient.addColorStop(0, '#090927')
      gradient.addColorStop(0.58, '#191536')
      gradient.addColorStop(0.8, Math.sin(t) > 0 ? '#3d2c99' : '#231c47')
      gradient.addColorStop(1, Math.sin(t) > 0 ? '#7966fa' : '#151325')
      c.fillStyle = gradient
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(120, -23, 351, -170, 369, -32)
      c.bezierCurveTo(392, 95, 215, 100, 0, 0)
      c.fill()
      c.restore()
    }
    const source = c.getImageData(0, 0, 720, 1600)
    const result = c.createImageData(720, 1600)
    for (let x = 0; x < 720; x++) {
      const u = (x % 50) / 50
      const dx = Math.round(44 * (u ** 4 - 0.5))
      const from = Math.min(719, Math.max(0, x + dx))
      const shade = 1 - 0.09 * u ** 3 - 0.74 * Math.exp(-520 * (u - 0.88) ** 2)
      const shine = 16 * (1 - u) ** 10
      for (let j = x * 4; j < result.data.length; j += 720 * 4) {
        for (let k = 0; k < 3; k++)
          result.data[j + k] = source.data[j + 4 * (from - x) + k] * shade + shine
        result.data[j + 3] = 255
      }
    }
    c.putImageData(result, 0, 0)
    c.fillStyle = '#16141d'
    c.beginPath()
    c.roundRect(244, 1561, 232, 10, 5)
    c.fill()
  })
}

function backPlate() {
  return paint(760, 1600, (c) => {
    const panel = (d: string, color: string, stroke = '#95979b', width = 2) => {
      const outline = new Path2D(d)
      c.fillStyle = color
      c.fill(outline)
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke(outline)
    }
    const circle = (x: number, y: number, r: number, color: string) => {
      c.fillStyle = color
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#a7aab0'
    c.fillRect(0, 0, 760, 1600)
    // Individual white shields, the camera flex and textured upper cover.
    panel('M8 8H747V1592H8Z', '#dedfe2')
    panel('M12 12H306V329H193L23 346H12Z', '#faf9f7')
    panel('M183 108H303V257H178Z', '#e7e7e9')
    panel('M176 192H305V312H177Z', '#fdfdfd')
    panel('M286 9H704L433 309H306Q286 309 286 289Z', '#f2f1f0')
    panel('M438 310L710 10H753V402L639 395L584 310Z', '#eeedec')
    panel('M604 317H748V1204H663L632 1155V408Z', '#f6f6f5')
    panel('M12 358H234V1198H12Z', '#f1f1f2')
    for (let y = 15; y < 300; y += 6)
      for (let x = 292 + (y % 12) / 2; x < 698 - y * 0.89; x += 6)
        circle(x, y, 1.4, '#afb2b7')
    panel('M12 1158H163L296 1228L752 1183V1589H12Z', '#f8f8f8')
    panel('M106 1192Q118 1240 236 1260Q285 1266 273 1321L251 1581H108Z', '#c6c7cb')
    panel('M279 1232H492V1577H317V1512L221 1564V1291Z', '#f3f3f3')
    panel('M243 1551L326 1453V1589H244Z', '#a7aaae')
    panel('M505 1260H749V1454H674V1592H505Z', '#eeeeef')
    // Exposed white ribbon cable and strain relief under the charging ring.
    const ribbon = new Path2D(
      'M150 1192V1485Q150 1562 203 1540Q224 1532 224 1487V1355Q224 1277 297 1277',
    )
    c.lineJoin = 'round'
    for (const [w, color] of [
      [85, '#989aa0'],
      [81, '#e1e2e4'],
      [65, '#efeff1'],
    ] as const) {
      c.strokeStyle = color
      c.lineWidth = w
      c.stroke(ribbon)
    }
    const winding = c.createLinearGradient(0, 390, 760, 1190)
    winding.addColorStop(0, '#e5e6e9')
    winding.addColorStop(0.47, '#ffffff')
    winding.addColorStop(1, '#e3e3e6')
    circle(380, 790, 443, '#919398')
    circle(380, 790, 441, '#eeeef0')
    c.beginPath()
    c.arc(380, 790, 417, 0, Math.PI * 2)
    c.fillStyle = winding
    c.fill()
    for (let r = 112; r < 417; r += 5) {
      c.beginPath()
      c.arc(380, 790, r, 0, Math.PI * 2)
      c.strokeStyle = r > 408 ? '#9b9ba0' : '#dedee0'
      c.lineWidth = 1.6
      c.stroke()
    }
    circle(380, 790, 105, '#cbccd0')
    circle(380, 790, 102, '#e5e6e9')
    c.save()
    c.translate(56, 1518)
    c.rotate(-Math.PI / 2)
    c.fillStyle = '#5e6069'
    c.font = 'bold 23px monospace'
    c.fillText('NOTHING', 0, 0)
    c.restore()
    for (const [x, y] of [
      [39, 435],
      [250, 42],
      [581, 69],
      [701, 344],
      [712, 1186],
      [55, 1533],
      [283, 1405],
      [301, 1558],
      [633, 1283],
    ]) {
      for (const [r, color] of [
        [17, '#b1b2b5'],
        [13, '#fff'],
        [11, '#82848b'],
        [7, '#393b41'],
      ] as const)
        circle(x, y, r, color)
      c.fillStyle = '#dddde1'
      c.fillRect(x - 7, y - 1, 14, 2)
      c.fillRect(x - 1, y - 7, 2, 14)
    }
  })
}
// Build this as a separate batch so it can lift off the stand as one rigid object.
export function nothingPhone() {
  const m = new Model()
  const p = m.root
  const aluminum = solid('#c3c4ca', 0.29, 0.68)
  const polished = solid('#dedfe4', 0.16, 0.84)
  const black = solid('#0a0a13', 0.28, 0.22)
  const porcelain = solid('#f4f4f5', 0.34, 0.08)
  const glass = solid('#0d1021', 0.13, 0.34)
  const glyph = solid('#ffffff', 0.24, 0)
  glyph.emissiveIntensity = 0
  glyph.emissive.set('#e5f7ff')
  m.mesh(p, plate(width, height, 1.04, 0.76, 0.065), aluminum, 0, 0, 0)
  m.mesh(p, plate(7.5, 15.84, 1, 0.08, 0.026), black, 0, 0, 0.379)
  const display = lit('#ffffff', wallpaper())
  m.mesh(p, plate(6.96, 15.3, 0.77, 0.018), display, 0, 0, 0.422)
  function disk(
    parent: T.Group,
    f: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
  ) {
    m.cylinder(parent, f, x, y, z, r, d).rotation.x = Math.PI / 2
  }
  disk(p, black, -2.74, 7.15, 0.435, 0.21, 0.012)
  disk(p, glass, -2.74, 7.15, 0.443, 0.12, 0.012)
  m.box(p, black, 0, 7.77, 0.418, 1.28, 0.045, 0.02)
  for (const s of [-1, 1]) {
    for (const y of [-5.7, 4.59]) m.box(p, porcelain, 3.785 * s, y, 0, 0.028, 0.14, 0.67)
    if (s < 0)
      for (const y of [2.85, 1.42])
        m.box(p, polished, -3.826, y, 0, 0.104, 1.14, 0.28, 0.05)
    else m.box(p, polished, 3.826, 1.29, 0, 0.104, 1.79, 0.28, 0.05)
    for (let i = 0; i < 5; i++)
      m.cylinder(p, black, s * (1.71 + i * 0.223), -7.964, 0, 0.071, 0.02)
  }
  m.box(p, black, 0, -7.966, 0, 1.02, 0.024, 0.293)
  const back = group(p, 0, 0, -0.385, Math.PI)
  const shield = solid('#ffffff', 0.42, 0.03, backPlate())
  shield.emissiveMap = shield.map
  shield.emissive.set('#575759')
  m.mesh(back, plate(7.52, 15.85, 1, 0.05, 0.024), polished, 0, 0, 0.002)
  m.mesh(back, plate(7.38, 15.69, 0.963, 0.072, 0.022), shield, 0, 0, 0)
  // The transparent rear cover sits just above the inlaid strips.
  const cover = solid('#e8efff', 0.12, 0.18)
  cover.transparent = true
  cover.opacity = 0.07
  cover.depthWrite = false
  m.mesh(back, plate(7.5, 15.82, 1, 0.088, 0.04), cover, 0, 0, 0.056)
  m.mesh(back, plate(1.7, 3.22, 0.84, 0.16, 0.066), aluminum, -2.47, 5.86, 0.089)
  const optics = solid('#20253c', 0.16, 0.5)
  const reflection = lit('#babedf')
  for (const y of [5.12, 6.6]) {
    disk(back, polished, -2.47, y, 0.177, 0.727, 0.184)
    disk(back, black, -2.47, y, 0.265, 0.654, 0.044)
    m.ring(back, aluminum, -2.47, y, 0.288, 0.621, 0.021)
    m.ring(back, glass, -2.47, y, 0.291, 0.486, 0.023)
    disk(back, optics, -2.47, y, 0.29, 0.45, 0.024)
    m.ring(back, black, -2.47, y, 0.303, 0.407, 0.031)
    m.ring(back, glass, -2.47, y, 0.305, 0.338, 0.036)
    disk(back, black, -2.47, y, 0.308, 0.275, 0.021)
    disk(back, glass, -2.47, y, 0.325, 0.174, 0.017)
    disk(back, reflection, -2.536, y + 0.074, 0.337, 0.043, 0.01)
    disk(back, reflection, -2.389, y - 0.064, 0.337, 0.022, 0.01)
  }
  m.mesh(back, plate(0.38, 0.38, 0.085, 0.025), aluminum, -1.16, 5.47, 0.05)
  disk(back, lit('#fff5db'), -1.16, 5.47, 0.068, 0.134, 0.02)
  disk(back, black, -1.16, 6.19, 0.049, 0.052, 0.025)
  disk(back, lit('#da493c'), 2.94, 6.61, 0.049, 0.073, 0.025)
  m.ring(back, polished, 2.94, 6.61, 0.062, 0.17, 0.044)
  m.ring(back, aluminum, -1.16, 6.19, 0.06, 0.192, 0.023)
  m.ring(back, porcelain, 0, 0.1, 0.06, 1.012, 0.025)
  // Recessed Glyph strips, including the split ring around the charging coil.
  const channel = solid('#96999e', 0.38, 0.26)
  const strip = (path: T.Path) => {
    const points = path.getSpacedPoints(Math.ceil(path.getLength() * 6))
    const curve = new T.CatmullRomCurve3(points.map(({ x, y }) => new T.Vector3(x, y, 0)))
    for (const [material, r, z] of [
      [channel, 0.171, -0.078],
      [glyph, 0.123, -0.05],
    ] as const) {
      const tube = new T.TubeGeometry(curve, points.length, r, 10)
      tube.scale(1, 1, 0.32)
      m.mesh(back, tube, material, 0, 0, z + 0.102)
      for (const tip of [points[0], points[points.length - 1]])
        m.ball(back, material, tip.x, tip.y, z + 0.102, r, r, r * 0.32)
    }
  }
  const lens = new T.Path()
  lens.absarc(-2.47, 6.6, 0.93, 0, Math.PI)
  lens.lineTo(-3.4, 5.12)
  lens.absarc(-2.47, 5.12, 0.93, Math.PI, Math.PI * 2)
  strip(lens)
  const coil = new T.Path()
  // Flatten the coil at the rails. Leave the break on the upper right.
  coil.moveTo(3.21, 2.52)
  coil.bezierCurveTo(1.58, 4.69, -1.58, 4.69, -3.22, 2.52)
  coil.quadraticCurveTo(-3.31, 2.41, -3.31, 2.24)
  coil.lineTo(-3.31, -2.04)
  coil.quadraticCurveTo(-3.31, -2.21, -3.22, -2.32)
  coil.bezierCurveTo(-1.58, -4.49, 1.58, -4.49, 3.22, -2.32)
  coil.quadraticCurveTo(3.31, -2.21, 3.31, -2.04)
  coil.lineTo(3.31, 0.15)
  strip(coil)
  const slash = new T.Path()
  slash.moveTo(1.38, 5.24)
  slash.lineTo(3.13, 7.34)
  strip(slash)
  m.mesh(back, plate(0.32, 2.04, 0.159, 0.024), channel, 0, -5.84, 0.045)
  m.mesh(back, plate(0.26, 1.98, 0.129, 0.034, 0.013), glyph, 0, -5.84, 0.054)
  disk(back, glyph, 0, -7.24, 0.053, 0.134, 0.034)
  // Diffusion in the glass softens the edges of the lit strips.
  const bloom = lit(
    '#bde8ff',
    paint(380, 800, (c) => {
      c.translate(190, 400)
      c.scale(50, -50)
      c.lineWidth = 0.25
      c.lineCap = 'round'
      c.strokeStyle = c.shadowColor = '#fff'
      c.shadowBlur = 18
      for (const path of [lens, coil, slash]) {
        c.beginPath()
        for (const { x, y } of path.getPoints(48)) c.lineTo(x, y)
        c.stroke()
      }
      c.beginPath()
      c.moveTo(0, -4.98)
      c.lineTo(0, -6.7)
      c.moveTo(0, -7.24)
      c.lineTo(0, -7.25)
      c.stroke()
    }),
  )
  bloom.transparent = true
  bloom.depthWrite = false
  bloom.blending = T.AdditiveBlending
  bloom.visible = false
  m.mesh(back, plate(7.44, 15.76, 0.97, 0.008), bloom, 0, 0, 0.097)
  m.batch()
  for (const mesh of p.children) {
    if (mesh instanceof T.Mesh && (mesh.material === glyph || mesh.material === bloom))
      mesh.layers.set(1)
    mesh.name = 'phone'
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.raycast = () => {}
  }
  const hit = m.box(
    p,
    new T.MeshBasicMaterial({ visible: false }),
    0,
    0,
    0,
    width,
    height,
    0.87,
  )
  hit.name = 'phone'
  return { m, glyph, bloom, hit }
}
