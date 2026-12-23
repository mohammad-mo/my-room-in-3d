import * as T from 'three'
import { group, lit, type Model, solid, type XYZ } from './model'
import { flexibleBox, patch, plate, rounded, sheet } from './parts'
import { paint } from './textures'

// The front reference spans 1133 pixels. Keep the desk's original width in cm.
const width = 70.25
const unit = width / 1133
const height = 493 * unit
const chin = 31 * unit
const rim = 6 * unit
const origin: XYZ = [-3, 13, -27.35]
const panelY = 653 * unit - height / 2
const offset = (chin - rim) / 2
export const panelTilt = 0
export const screenWidth = width - 9 * unit
export const screenHeight = height - chin - rim
export const screenCenter = new T.Vector3(...origin).add(
  new T.Vector3(0, panelY + offset, 0),
)

// Unlit LCD glass picks up the broad window at its upper left.
export function sleepingPanel() {
  return paint(512, 208, (c) => {
    c.scale(1, 0.72)
    const reflection = c.createRadialGradient(0, 0, 0, 0, 0, 450)
    reflection.addColorStop(0, '#d8d8d8')
    reflection.addColorStop(0.28, '#696969')
    reflection.addColorStop(0.64, '#232323')
    reflection.addColorStop(1, '#101010')
    c.fillStyle = reflection
    c.fillRect(0, 0, 512, 290)
  })
}

// Both silver badges share the same transparent print.
function badge() {
  const map = paint(480, 200, (c) => {
    c.fillStyle = '#c8c8c8'
    c.beginPath()
    c.arc(100, 100, 99, 0, 2 * Math.PI)
    c.fill()
    c.globalCompositeOperation = 'destination-out'
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(104, 23)
    c.arc(100, 100, 77, -Math.PI / 2, 0, true)
    c.lineTo(124, 100)
    c.moveTo(99, 55)
    c.lineTo(99, 141)
    c.lineTo(124, 141)
    c.stroke()
    c.beginPath()
    c.arc(66, 67, 11.5, 0, 2 * Math.PI)
    c.fill()
    c.globalCompositeOperation = 'source-over'
    c.font = '900 179px Arial, sans-serif'
    c.fillText('LG', 229, 163, 247)
  })
  const silver = lit('#fff', map)
  silver.transparent = true
  silver.depthWrite = false
  return silver
}

function energyLabel() {
  return lit(
    '#fff',
    paint(160, 160, (c) => {
      c.fillStyle = '#22232a'
      c.fillRect(0, 0, 160, 160)
      c.strokeStyle = c.fillStyle = '#b0b1b5'
      c.lineWidth = 5
      c.strokeRect(3, 3, 154, 154)
      c.beginPath()
      c.arc(80, 91, 70, Math.PI, 2 * Math.PI)
      c.stroke()
      c.textAlign = 'center'
      c.font = 'italic 31px serif'
      c.fillText('energy ☆', 80, 86, 128)
      c.font = 'bold 17px sans-serif'
      c.fillText('ENERGY STAR', 80, 132)
    }),
  )
}

function stand(m: Model, root: T.Group, gloss: T.MeshStandardMaterial) {
  // Crown only the upper surface. The full underside sits at shelf height.
  const foot = new T.Shape()
  const half = 0.775
  const a = Math.PI / 2 - half,
    b = Math.PI / 2 + half
  foot.absarc(0, -23.2, 30.9, a, b, false)
  foot.absarc(0, -23.2, 26.8, b, a, true)
  foot.closePath()
  const arc = sheet(foot, 0.86, 0.14, 12)
  const vertices = arc.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const t = vertices.getX(i) / 21.8
    const lift = Math.max(0, 1 - t * t)
    const top = vertices.getZ(i) / 0.86 + 0.5
    vertices.setZ(i, vertices.getZ(i) + 0.85 * lift * top)
    vertices.setX(i, vertices.getX(i) - 0.58 * t * top)
  }
  arc.computeVertexNormals()
  m.mesh(root, arc, gloss, 0, 0.43, 0).rotation.x = -Math.PI / 2

  // Side elevation in (depth, height), swept across the width of the neck.
  const neck = new T.Shape()
  neck.moveTo(-10.5, 0.04)
  neck.lineTo(-7.15, 13.65)
  neck.lineTo(-4.12, 13.65)
  neck.lineTo(-6.68, 3.56)
  neck.quadraticCurveTo(-7.16, 1.8, -5.64, 1.47)
  neck.lineTo(-5.64, 0.04)
  neck.lineTo(-9.8, 0.04)
  neck.closePath()
  m.mesh(root, sheet(neck, 3.98, 0.13, 4), gloss, 0, 0.09, 0).rotation.y = -Math.PI / 2
  // Round the back of the support into the hinge.
  const spine = patch(18, 1, (u, v) => {
    const angle = (u - 0.5) * Math.PI
    const y = 0.28 + v * 12.65
    return [-1.96 * Math.sin(angle), y, -9.23 + 0.247 * y - 1.55 * Math.cos(angle)]
  })
  m.mesh(root, spine, gloss, 0, 0, 0)
  m.box(root, gloss, 0, 2.01, -9.75, 4.32, 0.98, 2.16, 0.23)
  m.box(root, gloss, 0, 13.72, -4.42, 5.75, 1.55, 2.08, 0.27)
  m.cylinder(root, gloss, 0, 13.75, -5.7, 1.57, 1.98, 1.86)
}

function connectors(m: Model, rear: T.Group, dark: T.MeshStandardMaterial) {
  const metal = solid('#88898b', 0.34, 0.65)
  const recess = solid('#050507', 0.82, 0)
  // Coordinates face the back of the display, x increasing to the right.
  const bay = group(rear, -1.14, -5.85, 2.25)
  m.mesh(bay, plate(50.6, 5.3, 0.48, 0.28, 0.06), dark, 0, 0, 0)
  m.mesh(bay, plate(27.5, 4.65, 0.16, 0.38, 0.05), dark, 1.8, 0, 0.3)
  for (const [x, y, w] of [
    [-4, 0.34, 1.91],
    [-0.8, 0.85, 1.54],
    [-0.8, -0.62, 1.54],
  ]) {
    const socket = new T.Shape()
    socket.moveTo(-w / 2, 0.3)
    socket.lineTo(w / 2, 0.3)
    socket.lineTo(w / 2, -0.09)
    socket.lineTo(w / 2 - 0.2, -0.29)
    socket.lineTo(-w / 2 + 0.2, -0.29)
    socket.lineTo(-w / 2, -0.09)
    socket.closePath()
    m.mesh(bay, sheet(socket, 0.19, 0.035), metal, x, y, 0.56)
    m.mesh(bay, sheet(socket, 0.05), recess, x, y, 0.67).scale.set(0.92, 0.8, 1)
    m.box(bay, dark, x, y, 0.71, w * 0.7, 0.09, 0.05)
  }
  m.box(bay, recess, 4.64, 0, 0.56, 1.28, 1.39, 0.31, 0.08)
  m.box(bay, '#008784', 2.94, -1.07, 0.61, 0.99, 0.94, 0.32, 0.13)
  for (const [x, y, r] of [
    [4.64, 0, 0.34],
    [2.94, -1.07, 0.19],
  ]) {
    m.cylinder(bay, recess, x, y, 0.77, r, 0.09).rotation.x = Math.PI / 2
    if (x === 4.64) m.ring(bay, dark, x, y, 0.82, r, 0.065)
  }
  const vent = solid(
    '#fff',
    0.8,
    0,
    paint(384, 128, (c) => {
      c.fillStyle = '#121216'
      c.fillRect(0, 0, 384, 128)
      c.fillStyle = '#020204'
      for (let row = 0; row < 10; row++)
        for (let col = 0; col < 36; col++)
          c.fillRect(11 + col * 10 + (row % 2) * 5, 10 + row * 11, 5, 7)
    }),
  )
  m.mesh(bay, plate(8.4, 2.68, 0.25, 0.08), vent, -19.4, 0, 0.16)
  m.box(bay, recess, 25.91, -2.28, 1.49, 0.67, 0.24, 0.15)
}

function housing(
  m: Model,
  panel: T.Group,
  logo: T.Material,
  dark: T.MeshStandardMaterial,
) {
  const rear = group(panel, 0, 0, 0, Math.PI)
  const shell = solid('#101012', 0.28, 0.18)
  // Gradually thicken the back towards the connection panel.
  const hood = flexibleBox([width - 0.32, 18.52, 2.23], [12, 32, 10], 0.37)
  const depth = (y: number) => 2.23 * (1 - 0.86 * T.MathUtils.smoothstep(y, -3.2, 9.26))
  const v = hood.attributes.position
  for (let i = 0; i < v.count; i++) {
    v.setZ(i, (v.getZ(i) / 2.23 + 0.5) * depth(v.getY(i)))
  }
  hood.computeVertexNormals()
  m.mesh(rear, hood, shell, 0, 5.84, 1.59)
  const lower = rounded(width - 0.65, 11.9, 0.74, 0, -9.08)
  lower.holes.push(rounded(50.22, 4.78, 0.51, -1.14, -5.85))
  m.mesh(rear, sheet(lower, 2.17, 0.15, 4), shell, 0, 0, 2.63)
  connectors(m, rear, dark)
  for (const x of [-3.86, 3.86])
    for (const y of [-2.91, 4.34]) {
      m.cylinder(rear, '#030304', x, y, y > 0 ? 3.78 : 3.82, 0.18, 0.14).rotation.x =
        Math.PI / 2
    }
  // Follow the crown so the silver print stays on the shell at grazing angles.
  function decal(material: T.Material, x: number, center: number, w: number, h: number) {
    const face = patch(1, 16, (u, v) => {
      const y = center + (v - 0.5) * h
      return [(u - 0.5) * w, y, 1.62 + depth(y - 5.84)]
    })
    m.mesh(rear, face, material, x, 0, 0)
  }
  decal(logo, 0, 9.64, 9.42, 3.96)
  decal(solid('#121214', 0.48, 0.09), 26.84, 4.42, 11, 9.1)
}

export function monitor(m: Model, screen: T.Material) {
  const root = group(m.root, ...origin)
  root.name = 'monitor'
  const panel = group(root, 0, panelY, 0)
  panel.rotation.x = -panelTilt
  const gloss = solid('#101012', 0.19, 0.22)
  const dark = solid('#18181a', 0.46, 0.06)
  const logo = badge()
  m.mesh(panel, plate(width, height, 0.46, 1.64, 0.12), gloss, 0, 0, -0.88)
  m.plane(panel, screen, 0, offset, 0, screenWidth, screenHeight)
  const y = (chin - height) / 2
  const lip = new T.Shape()
  const x = width / 2 - 0.07,
    h = chin / 2 - 0.05
  lip.moveTo(-x, h)
  lip.lineTo(x, h)
  lip.lineTo(x, -h + 0.93)
  lip.quadraticCurveTo(x, -h, x - 0.93, -h)
  lip.lineTo(-x + 0.93, -h)
  lip.quadraticCurveTo(-x, -h, -x, -h + 0.93)
  lip.closePath()
  m.mesh(panel, sheet(lip, 0.34, 0.06), dark, 0, y, 0)
  m.plane(panel, logo, 0, y, 0.19, 1.99, 0.83)
  m.plane(panel, energyLabel(), -width / 2 + 0.81, y + 0.3, 0.19, 1.13, 1.13)
  m.ball(panel, gloss, 0, -height / 2, -0.66, 1.87, 0.39, 0.66)
  housing(m, panel, logo, dark)
  stand(m, root, gloss)
}
