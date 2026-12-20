import * as T from 'three'
import { group, type Model, solid } from './model'
import { plate, print } from './parts'
import { consolePosition, consoleYaw, slotX, slotY } from './playstation'
import { paint } from './textures'

const up = new T.Vector3(0, 1, 0)
const consoleBase = new T.Vector3(...consolePosition)
function drivePoint(depth: number) {
  return new T.Vector3(slotX, slotY, depth)
    .applyAxisAngle(up, consoleYaw)
    .add(consoleBase)
}

function playDisc(m: Model, cover?: T.Texture) {
  const disc = group(m.root)
  const foil = solid('#dfedff', 0.21, 0.61)
  const label = paint(768, 768, (c) => {
    c.fillStyle = '#b31d16'
    c.fillRect(0, 0, 768, 768)
    if (cover?.image instanceof HTMLImageElement) {
      c.drawImage(cover.image, 0, 0, 284, 250, 0, -42, 768, 644)
      const fade = c.createLinearGradient(0, 439, 0, 537)
      fade.addColorStop(0, '#09040700')
      fade.addColorStop(1, '#090407')
      c.fillStyle = fade
      c.fillRect(0, 439, 768, 330)
      c.drawImage(cover.image, 23, 264, 238, 86, 173, 515, 422, 151)
    }
    c.fillStyle = '#141820'
    c.fillRect(0, 0, 768, 95)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = 'italic bold 44px Arial'
    c.fillText('PS4', 384, 77)
    c.font = 'bold 21px Arial'
    c.fillText('PLAY DISC', 384, 707)
  })
  // 120 mm disc with a through-hole, clear hub, metal rim and printed face.
  const hub = solid('#afbacb', 0.16, 0.22)
  hub.transparent = true
  hub.opacity = 0.65
  hub.side = T.DoubleSide
  const face = solid('#fff', 0.37, 0.06, label)
  m.mesh(disc, new T.RingGeometry(1.63, 5.91, 96), face, 0, 0, 0.063)
  m.mesh(disc, new T.RingGeometry(0.75, 1.66, 96), hub, 0, 0, 0)
  m.mesh(disc, new T.RingGeometry(1.63, 5.99, 96), foil, 0, 0, -0.06).rotation.y = Math.PI
  for (const r of [0.77, 1.55, 5.95]) m.ring(disc, foil, 0, 0, 0, r, 0.059)
  return disc
}

export const feedStart = 3.08
export const discSeated = 4.02
export const insertionDuration = 5.1

// Built after batching so the lid can swing about its spine independently
// of the tray and the disc can travel in desk coordinates.
export function gameCase(m: Model, cover?: T.Texture) {
  const game = group(m.root, -55.62, 0, -12.56, 0.018)
  const blue = solid('#185eb8', 0.22, 0.19)
  const inside = solid('#2466a9', 0.48, 0.06)
  const flat = -Math.PI / 2
  m.mesh(game, plate(12.3, 16.9, 0.45, 0.72, 0.14), blue, 0, 0.36, 0).rotation.x = flat
  m.mesh(game, plate(11.98, 16.55, 0.29, 0.12, 0.038), inside, 0, 0.73, 0).rotation.x =
    flat
  m.cylinder(game, blue, 0, 0.836, 0, 0.72, 0.28)
  m.ring(game, blue, 0, 0.81, 0, 6.035, 0.069).rotation.x = flat
  for (const s of [-1, 1]) {
    m.box(game, blue, 0, 0.89, 8.29 * s, 11.86, 0.42, 0.18, 0.06)
    m.box(game, blue, s * 6.045, 0.89, 0, 0.16, 0.42, 16.1, 0.05)
  }
  const hinge = group(game, -6.05, 1.09, 0)
  const lid = group(hinge, 6.05, 0, 0)
  m.mesh(lid, plate(12.3, 16.9, 0.45, 0.28, 0.09), blue, 0, 0.07, 0).rotation.x = flat
  m.plane(lid, solid('#fff', 0.47, 0, cover), 0, 0.22, 1, 11.85, 14.4).rotation.x = flat
  m.plane(
    lid,
    print('PS4', '#fff', 500, true),
    -3.15,
    0.23,
    -7.16,
    4.85,
    1.45,
  ).rotation.x = flat
  for (const [x, color, label] of [
    [-4.9, '#cc1517', '18'],
    [4.9, '#ffb314', 'R★'],
  ] as const) {
    m.box(lid, color, x, 0.235, 7.06, 1.4, 0.06, 1.59)
    m.plane(
      lid,
      print(label, x < 0 ? '#fff' : '#111', 900, true),
      x,
      0.27,
      7.06,
      1.46,
      1.08,
    ).rotation.x = flat
  }
  // Inner sleeve and retaining clips, visible while the case is open.
  m.mesh(lid, plate(11.63, 16.1, 0.25, 0.07), solid('#13253e'), 0, -0.12, 0).rotation.x =
    flat
  const logo = m.plane(lid, print('R★', '#ffc437', 900, true), 0, -0.16, 0, 2.1, 1.68)
  logo.rotation.z = Math.PI
  logo.rotation.x = -flat
  for (const z of [-5, 5]) m.box(lid, blue, -5.7, -0.24, z, 1.04, 0.22, 1.55, 0.1)
  const disc = playDisc(m, cover)
  for (const parent of [game, disc])
    parent.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.castShadow = false
      o.raycast = () => {}
    })
  const hit = m.box(
    m.root,
    new T.MeshBasicMaterial({ visible: false }),
    -55.62,
    0.75,
    -12.56,
    12.32,
    1.56,
    16.94,
  )
  hit.rotation.y = game.rotation.y
  hit.name = 'insert'
  const start = new T.Quaternion().setFromEuler(
    new T.Euler(flat, game.rotation.y, 0, 'YXZ'),
  )
  // Upright console, printed side facing left.
  const aligned = new T.Quaternion().setFromAxisAngle(up, consoleYaw - Math.PI / 2)
  const approach = drivePoint(20.9)
  const insideDrive = drivePoint(5.2)
  function pose(time: number) {
    const step = (a: number, b: number) => T.MathUtils.smootherstep(time, a, b)
    // Clear the shelf clamp and rise just above the cable before unfolding.
    game.position.y = 1.62 * (step(0.49, 0.92) - step(4.79, 5.1))
    game.position.z = -12.56 + 13.8 * (step(0.64, 1.28) - step(4.39, 4.92))
    hinge.rotation.z = 3.075 * (step(1.16, 1.96) - step(3.84, 4.46))
    const lift = step(1.9, 2.88)
    const feed = step(feedStart, discSeated)
    disc.visible = time >= 1.13 && time < discSeated
    disc.position.copy(game.position)
    disc.position.y += 0.92
    disc.position.lerp(approach, lift).lerp(insideDrive, feed)
    disc.position.y += 4.4 * Math.sin(Math.PI * lift)
    disc.position.z += 3.8 * Math.sin(Math.PI * lift)
    disc.quaternion.slerpQuaternions(start, aligned, step(2.06, 2.91))
  }
  pose(0)
  return {
    pose,
    animate(on: boolean) {
      for (const parent of [game, disc]) parent.traverse((o) => o.layers.set(on ? 1 : 0))
    },
  }
}
