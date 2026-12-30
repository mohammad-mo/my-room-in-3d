import * as T from 'three'
import { microphone, smallObjects } from './accessories'
import { coaster, coffeeHeight, coffeeMug } from './coffee'
import { windowShadows } from './daylight'
import { gameCase } from './disc'
import { secretDrawer } from './drawer'
import { busPosition, busYaw, miniatures } from './miniatures'
import { black, group, lit, Model, overlayDepth, shell, solid, white } from './model'
import { plate, print, rounded, sheet } from './parts'
import { pavilion } from './pavilion'
import { keyboard } from './peripherals'
import { consoleAndPad, consolePosition, consoleYaw } from './playstation'
import { reflectDisplay } from './reflections'
import { digitalClock, display } from './shelf'
import { editor, landscape, paint } from './textures'
import { lamp } from './tvarhand'

function phoneStand(m: Model) {
  const phone = group(m.root, 30, 0, -1.7, -0.14)
  const metal = solid('#222226', 0.53, 0.32)
  const grip = solid('#353439', 0.95, 0)
  const flat = -Math.PI / 2
  m.mesh(phone, plate(7.5, 8.5, 0.85, 0.155, 0.037), metal, 0, 0.078, 0).rotation.x = flat
  m.plane(
    phone,
    print('M I Z O M A', '#b4b1b8', 500, true),
    0,
    0.16,
    3.28,
    2.52,
    0.46,
  ).rotation.x = flat
  // Tangency lines between the three folds of the stand in side elevation.
  function fold(y1: number, z1: number, y2: number, z2: number, rear = false) {
    const h = Math.hypot(y2 - y1, z2 - z1)
    const profile = rounded(7.42, h, 0.16)
    if (rear) {
      const cut = new T.Path()
      cut.moveTo(-1.41, -1.43)
      cut.quadraticCurveTo(-2.2, -1.43, -1.91, -0.6)
      cut.lineTo(-1.34, 1.05)
      cut.quadraticCurveTo(-1.17, 1.62, -0.48, 1.62)
      cut.lineTo(0.48, 1.62)
      cut.quadraticCurveTo(1.17, 1.62, 1.34, 1.05)
      cut.lineTo(1.91, -0.6)
      cut.quadraticCurveTo(2.2, -1.43, 1.41, -1.43)
      cut.closePath()
      profile.holes.push(cut)
    }
    const part = group(phone, 0, (y1 + y2) / 2, (z1 + z2) / 2)
    part.rotation.x = Math.atan2(z2 - z1, y2 - y1)
    m.mesh(part, sheet(profile, 0.155, 0.036), metal, 0, 0, 0)
    return part
  }
  fold(0.135, -4.13, 9.82, -2.36, true)
  const front = fold(3.14, 1.37, 9.82, -2.36)
  m.cylinder(phone, metal, 0, 9.8, -2.36, 0.137, 7.42).rotation.z = flat
  for (const s of [-1, 1]) {
    const x = s * 2.83
    m.mesh(front, plate(0.7, 2.47, 0.34, 0.23, 0.073), grip, x, 1.91, 0.182)
    const hook = new T.Shape()
    hook.moveTo(-0.12, 0.14)
    hook.quadraticCurveTo(-0.11, -0.16, 0.22, -0.16)
    hook.lineTo(1.27, -0.16)
    hook.quadraticCurveTo(1.67, -0.16, 1.67, 0.31)
    hook.lineTo(1.67, 0.91)
    hook.lineTo(1.54, 0.91)
    hook.lineTo(1.54, 0.31)
    hook.quadraticCurveTo(1.54, -0.025, 1.27, -0.025)
    hook.lineTo(0.22, -0.025)
    hook.quadraticCurveTo(0.03, -0.025, 0.03, 0.14)
    hook.closePath()
    m.mesh(front, sheet(hook, 1.48, 0.034), metal, x, -3.78, 0).rotation.y = flat
    m.box(front, grip, x, -3.703, 0.823, 1.39, 0.16, 1.29, 0.073)
    m.mesh(front, plate(1.38, 0.79, 0.124, 0.091, 0.031), grip, x, -3.245, 1.493)
  }
  // The phone's lower edge rests on the padded hooks, its back against the grips.
  return {
    position: front.localToWorld(new T.Vector3(0, 4.337, 0.717)),
    quaternion: front.getWorldQuaternion(new T.Quaternion()),
  }
}

type Surfaces = Record<
  'grain' | 'weave' | 'plaster' | 'brushed' | 'wallPhoto' | 'mouseShadow' | 'lightAtlas',
  T.Texture
>

// The geometry-only shadow bake skips textures. Keep cached loader textures
// untouched so the wall, mat and smaller objects can use independent scales.
function tile(source: T.Texture | undefined, x = 1, y = 1, color = false) {
  if (!source) return
  const map = source.clone()
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(x, y)
  map.anisotropy = 8
  if (color) map.colorSpace = T.SRGBColorSpace
  return map
}

function furniture(m: Model, ink?: T.Texture, surfaces?: Surfaces) {
  const grain = tile(surfaces?.grain, 1, 1, true)
  const p = m.root
  const wood = solid('#e8c9af', 0.59, 0.03, grain)
  if (grain) {
    wood.bumpMap = wood.roughnessMap = grain
    wood.bumpScale = 0.055
  }
  const textile = tile(surfaces?.weave, 6, 2.4, true)
  const felt = solid('#514f51', 0.94, 0, textile)
  felt.bumpMap = felt.map
  felt.bumpScale = 0.025
  const steel = solid('#bdbbc8', 0.29, 0.62)
  // Use one full-height sample behind the desk. Only the outer edges
  // beyond the front view need to continue the pattern.
  const wallpaper = tile(surfaces?.wallPhoto, 1, 1, true)
  if (wallpaper) {
    const { width, height } = wallpaper
    const across = (1000 / 500) * (height / width)
    wallpaper.repeat.x = across
    wallpaper.offset.x = (1 - across) / 2
    wallpaper.wrapS = T.MirroredRepeatWrapping
    wallpaper.wrapT = T.ClampToEdgeWrapping
  }
  const wall = solid('#ffffff', 0.98, 0, wallpaper)
  if (wallpaper) {
    // Recover contrast lost to linear filtering only when magnifying the photo.
    wall.customProgramCacheKey = () => 'wallpaperSharpen'
    wall.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 size = vec2(textureSize(map, 0));
        vec2 pixel = vMapUv * size;
        float footprint = max(length(dFdx(pixel)), length(dFdy(pixel)));
        float strength = .55 * (1. - smoothstep(.5, 1., footprint));
        vec2 stepUV = 1. / size;
        vec3 center = texture2D(map, vMapUv).rgb;
        vec3 average = .25 * (
          texture2D(map, vMapUv + vec2(stepUV.x, 0.)).rgb +
          texture2D(map, vMapUv - vec2(stepUV.x, 0.)).rgb +
          texture2D(map, vMapUv + vec2(0., stepUV.y)).rgb +
          texture2D(map, vMapUv - vec2(0., stepUV.y)).rgb
        );
        diffuseColor.rgb *= clamp(center + strength * (center - average), 0., 1.);`,
      )
    }
  }
  m.plane(p, wall, 0, 61, -45, 1000, 500)
  m.box(p, '#625a58', 0, -72, -44, 950, 8, 2, 0.22)
  const frame = group(p, -3, 94, -43.81)
  m.box(frame, '#bdb5a8', 0, 0, -0.7, 37.9, 51.9, 0.65, 0.14)
  m.plane(frame, solid('#fff', 0.77, 0, ink), 0, 0, -0.31, 30.55, 44.55)
  const molding = solid('#fff8e9', 0.63, 0, grain)
  for (let i = 0; i < 4; i++) {
    const side = group(frame)
    side.rotation.z = (i * Math.PI) / 2
    const a = i % 2 ? 26 : 19,
      b = i % 2 ? 19 : 26
    const shape = new T.Shape()
    shape.moveTo(-a, b)
    shape.lineTo(a, b)
    shape.lineTo(a - 3.8, b - 3.8)
    shape.lineTo(3.8 - a, b - 3.8)
    shape.closePath()
    const rail = sheet(shape, 1.74, 0.026)
    const { position, uv } = rail.attributes
    for (let j = 0; j < position.count; j++) {
      const t = b - position.getY(j)
      uv.setXY(j, 0.5 + position.getX(j) / (2 * a + 0.1), 0.7 - t / 9)
      if (position.getZ(j) > 0) position.setZ(j, 1.24 - 0.135 * t)
    }
    rail.computeVertexNormals()
    m.mesh(side, rail, molding, 0, 0, 0.135)
  }
  m.box(p, '#8c8178', 0, -77, 0, 980, 2, 900)
  m.box(p, wood, 0, -2.36, 0, 160, 4.72, 80, 0.48)
  m.box(p, shell, 0, -38, -36, 156, 72, 3, 0.4)
  m.box(p, '#343144', 76, -40, 0, 3.8, 72, 77, 0.36)
  // Leave the upper bay hollow for the sliding tray.
  m.box(p, black, -58, -49.6, 0, 39, 52.8, 74, 0.5)
  for (const x of [-76.9, -39.1]) m.box(p, black, x, -13.6, 0, 1.2, 19.2, 74, 0.18)
  for (let i = 1; i < 4; i++)
    m.box(p, shell, -58, -14.5 - i * 17.6, 37, 38.8, 16.75, 2, 0.37)
  m.box(p, wood, -3, 12, -27, 106, 2, 23, 0.32)
  for (const x of [-46.65, 44])
    for (const z of [-20, -34]) {
      m.cylinder(p, steel, x, 5.5, z, 1.05, 11)
      m.cylinder(p, steel, x, 0.8, z, 1.5, 1.6, 2.4)
      m.cylinder(p, steel, x, 10.6, z, 2.14, 0.8)
    }
  m.mesh(p, plate(89, 35, 1.32, 0.4, 0.064), felt, -6, 0.2, 21).rotation.x = -Math.PI / 2
  m.mesh(
    p,
    plate(10, 10, 1.38, 0.4, 0.064),
    felt,
    coaster[0],
    coaster[1] / 2,
    coaster[2],
  ).rotation.x = -Math.PI / 2
  m.box(p, black, 38.2, 0.45, 15, 1.18, 0.06, 2.64, 0.025)
  const clock = digitalClock(m)
  const router = group(p, 26, 0, -26)
  m.box(router, white, 0, 1.57, 0, 17, 3.1, 13, 1.1)
  const green = lit('#97ffa1')
  for (let i = 0; i < 5; i++) m.ball(router, green, -2 + i, 1.67, 6.51, 0.18)
  for (const s of [-1, 1]) m.rod(router, white, [s * 7, 1, -6], [s * 9, 10, -10], 0.36)
  return { clock, wall, wood, felt, dock: phoneStand(m) }
}

function displays(m: Model, brushed?: T.Texture) {
  const wallpaper = landscape()
  const screen = lit('#fff', wallpaper.texture)
  const code = lit('#fff', editor())
  screen.setValues(overlayDepth)
  code.setValues(overlayDepth)
  const drivers = display(m, screen)
  const laptop = group(m.root, 54, 0, 5, -0.51)
  laptop.name = 'laptop'
  const aluminum = solid('#d8d8dd', 0.29, 0.43)
  if (brushed) {
    aluminum.roughnessMap = aluminum.bumpMap = brushed
    aluminum.roughness = 0.41
    aluminum.bumpScale = 0.009
  }
  const trim = solid('#9898a1', 0.33, 0.48)
  m.mesh(laptop, plate(23.4, 21, 1.6, 0.41, 0.098), aluminum, 0, 0.24, 0).rotation.x =
    -Math.PI / 2
  m.plane(laptop, print('ProDesk', '#535358'), 0, 0.454, 8.95, 3.54, 0.74).rotation.x =
    -Math.PI / 2
  const base = group(laptop, 0, 12.44, 0)
  base.rotation.x = 0.263
  const tray = rounded(26, 23.97, 1.04)
  for (let i = 0; i < 6; i++) tray.holes.push(rounded(15, 0.38, 0.19, 0, i * 1.18 - 0.55))
  m.mesh(base, sheet(tray, 0.39, 0.066), aluminum, 0, -1.038, 0).rotation.x = -Math.PI / 2
  for (const s of [-1, 1]) {
    const x = s * 8
    m.box(laptop, trim, x, 0.82, -7, 2.11, 0.75, 2.82, 0.21)
    m.box(base, trim, x, -1.55, 2.81, 2.19, 0.79, 3.81, 0.22)
    const profile = rounded(14.98, 2.55, 1.25)
    profile.holes.push(rounded(10.98, 1.11, 0.55))
    m.mesh(laptop, sheet(profile, 1.52, 0.092), aluminum, x, 5.84, -2.37).rotation.set(
      0,
      -Math.PI / 2,
      0.726,
      'YXZ',
    )
    for (const [y, z] of [
      [1.63, -7],
      [10.05, 2.23],
    ]) {
      m.cylinder(laptop, trim, x, y, z, 1.19, 1.89).rotation.z = 1.57
      m.cylinder(laptop, aluminum, x, y, z, 0.937, 1.98).rotation.z = 1.57
    }
    m.box(base, trim, 0, -0.8, 9.3 * s, 25.61, 0.14, 3.65, 0.067)
    m.mesh(base, plate(3.84, 1.63, 0.43, 0.36, 0.076), aluminum, x, -0.37, 12.12)
  }
  const displayMatrix = pavilion(m, base, code)
  // Write zero alpha into the canvas for the desktop, retaining depth so
  // objects in front of the glass still occlude it in both render passes.
  code.blending = T.NoBlending
  return {
    displayMatrix,
    screen,
    code,
    drivers,
    wallpaper,
    editorMap: code.map,
  }
}

export function workstation(
  hardware: T.Group,
  fixture: T.Group,
  cover?: T.Texture,
  ink?: T.Texture,
  atlas?: T.Texture,
  surfaces?: Surfaces,
) {
  const m = new Model()
  const { clock, wall, wood, felt, dock } = furniture(m, ink, surfaces)
  const monitors = displays(m, tile(surfaces?.brushed))
  const light = lamp(m, fixture)
  const fabric = tile(surfaces?.weave, 1, 1, true)
  const mic = microphone(m, fabric)
  const { led, padLight } = consoleAndPad(m, hardware)
  miniatures(m, fabric)
  const prepareInput = keyboard(m, hardware)
  const { lens, attachLid } = smallObjects(m)
  const reflect = reflectDisplay(wood, lens, monitors.screen)
  const lighting = windowShadows(surfaces?.lightAtlas, wall, wood, felt)
  const ripple = coffeeMug(m, atlas, tile(surfaces?.plaster))
  // Keep the dial in cabinet coordinates while the case is batched.
  const knob = m.root.getObjectByName('volume')
  if (!knob) throw Error('Missing speaker knob')
  const mount = new T.Group()
  mount.attach(knob)
  mount.position.copy(knob.position)
  mount.quaternion.copy(knob.quaternion)
  knob.position.set(0, 0, 0)
  knob.quaternion.identity()
  m.batch()
  m.root.add(mount)
  if (surfaces) {
    // The sun map is cached for up to a minute. Only the local shadow moves
    // with the mouse, including during the Domino sequence.
    for (const part of m.root.children) if (part.name === 'mouse') part.castShadow = false
    const contact = new T.MeshBasicMaterial({
      alphaMap: surfaces.mouseShadow,
      color: '#09051a',
      transparent: true,
      depthWrite: false,
      opacity: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    const plane = new T.PlaneGeometry(14, 20)
      .rotateX(-Math.PI / 2)
      .translate(27, 0.46, 16.3)
    const patch = m.mesh(m.root, plane, contact, 0, 0, 0)
    patch.name = 'mouse'
    patch.renderOrder = 1
    patch.raycast = () => {}
  }
  const cones = monitors.drivers.map((prepare) => prepare())
  // Only test selectable surfaces on pointer moves. Use forgiving targets
  // for the steam and the PS5, including the gaps in the vents and buttons.
  for (const part of m.root.children) {
    // Keep the clock digits in the same pass as their backing. Testing them
    // against resolved, multisampled depth hides segments at oblique angles.
    if (
      part instanceof T.Mesh &&
      (part.material === led ||
        part.material === clock.dots ||
        part.material === clock.bloom ||
        part.material === mic.indicator ||
        part.material === monitors.screen ||
        part.material === monitors.code ||
        part.material.name === 'espresso')
    ) {
      part.layers.set(1)
      part.castShadow = false
    }
    if (
      !part.name ||
      ['ps5', 'controller', 'plush', 'figure', 'school-bus'].includes(part.name)
    )
      part.raycast = () => {}
    else if (part instanceof T.Mesh) part.geometry.computeBoundingBox()
  }
  // The batch uses world coordinates. Put the microphone back on its hinge.
  const joint = group(m.root, ...mic.pivot.toArray())
  for (const part of m.root.children.filter((o) => o.name === 'mic')) {
    joint.attach(part)
    part.raycast = () => {}
  }
  const hit = new T.MeshBasicMaterial({ visible: false })
  // Keep the pivot pickable on layer zero throughout a spring animation.
  const micTarget = m.mesh(joint, new T.CapsuleGeometry(3.6, 12.6, 4, 12), hit, 0, 0, 0)
  micTarget.name = 'mic'
  micTarget.quaternion.copy(mic.orientation)
  micTarget.translateY(7)
  m.cylinder(knob, hit, 0, 0, 0.52, 2.4, 1.42).rotation.x = Math.PI / 2
  for (const part of knob.children) part.name = 'volume'
  const input = prepareInput(hit)
  // The animated screen lives on layer 1. Share its UVs for picking on layer 0.
  const panel = m.root.children.find(
    (part) => part instanceof T.Mesh && part.material === monitors.code,
  )
  if (panel instanceof T.Mesh) {
    const target = new T.Mesh(panel.geometry, hit)
    target.name = 'directory'
    m.root.add(target)
  }
  const frames = m.root.children.filter((o) => o.name === 'frames')
  for (const o of frames) o.raycast = () => {}
  const glasses = m.box(m.root, hit, -29.44, 14.2, -19.64, 14, 2.4, 6)
  glasses.name = 'glasses'
  const notes = group(m.root, -36, 0.41, 18, 0.16)
  m.box(notes, '#e1cc9d', 0, 0.12, 0, 10.6, 0.24, 10.6, 0.07).name = 'notes'
  m.box(notes, hit, 0, 0.23, 0, 11, 0.5, 11).name = 'notes'
  const drawer = secretDrawer(m, hit, monitors.wallpaper.texture, wood)
  const earbuds = attachLid(hit)
  // A soft footprint on the wallpaper. Only this overlay redraws with the bass.
  const spill = lit(
    '#fe8cc4',
    paint(512, 352, (ctx) => {
      ctx.shadowColor = '#fff'
      ctx.shadowBlur = 68
      ctx.shadowOffsetX = 512
      ctx.fillRect(116 - 512, 110, 280, 132)
    }),
  )
  spill.transparent = true
  spill.setValues(overlayDepth)
  spill.blending = T.AdditiveBlending
  spill.depthWrite = false
  spill.opacity = 0
  const halo = m.plane(m.root, spill, -3, 39, -44.86, 128, 88)
  halo.layers.set(1)
  halo.raycast = () => {}
  m.box(m.root, hit, -3, 4.98, -19.2, 22, 9, 2.2).name = 'clock'
  // The animated liquid sits on the effects layer, outside the picking ray.
  m.cylinder(
    m.root,
    hit,
    coaster[0],
    coaster[1] + coffeeHeight,
    coaster[2],
    4.15,
    0.1,
  ).name = 'coffee'
  const busParts = m.root.children.filter((part) => part.name === 'school-bus')
  const ticket = m.plane(
    m.root,
    lit(
      '#fff',
      paint(880, 420, (c) => {
        c.fillStyle = '#ffe2a0'
        c.fillRect(0, 0, 880, 420)
        c.strokeStyle = c.fillStyle = '#652e35'
        c.lineWidth = 5
        c.strokeRect(18, 18, 844, 384)
        c.setLineDash([12, 10])
        c.beginPath()
        c.moveTo(730, 18)
        c.lineTo(730, 402)
        c.stroke()
        c.textAlign = 'center'
        c.font = 'bold 34px monospace'
        c.fillText('★   SUNSET RUN   ★', 375, 91)
        c.font = 'italic bold 66px Georgia, serif'
        c.fillText('I took a little trip.', 375, 207)
        c.fillText('Check the drawer!', 375, 300)
        c.translate(812, 210)
        c.rotate(-Math.PI / 2)
        c.font = 'bold 41px monospace'
        c.fillText('№  000020', 0, 0)
      }),
    ),
    busPosition[0],
    13.09,
    busPosition[2],
    10,
    4.8,
  )
  ticket.rotation.set(-Math.PI / 2, 0, 0.12)
  ticket.raycast = () => {}
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.34 : 0.76
    const x = r * Math.sin(a),
      y = r * Math.cos(a)
    if (i === 0) star.moveTo(x, y)
    else star.lineTo(x, y)
  }
  star.closePath()
  const bus = group(m.root, ...busPosition, busYaw)
  bus.name = 'bus-badge'
  const badge = m.mesh(bus, sheet(star, 0.13, 0.035), lit('#ffdc45'), 1.8, 5.75, 0)
  badge.rotation.y = -0.42
  badge.raycast = () => {}
  function showBus(away: boolean, rescued: boolean) {
    for (const part of busParts) part.visible = !away
    ticket.visible = away
    badge.visible = rescued
    drawer.glow.visible = away
  }
  const busTarget = m.box(bus, hit, 0, 2.64, 0, 11.6, 5.4, 5.1)
  busTarget.name = 'bus'
  const game = gameCase(m, cover)
  const [cx, , cz] = consolePosition
  const tower = m.box(m.root, hit, cx, 20.6, cz, 10.4, 40.6, 26.1)
  tower.rotation.y = consoleYaw
  const foot = m.cylinder(m.root, hit, cx + 1.31, 0.61, cz - 0.27, 7.45, 1.22)
  foot.rotation.y = tower.rotation.y
  const pad = m.box(m.root, hit, -39.7, 2.5, -4.13, 16.4, 5.2, 11.6)
  pad.rotation.y = 0.18
  tower.name = foot.name = 'insert'
  pad.name = 'controller'
  const figure = m.box(m.root, hit, -45.63, 16.5, -18.66, 6, 7.2, 4.3)
  const plush = m.box(m.root, hit, -39.34, 16.5, -19.49, 6, 7.2, 4.3)
  figure.name = 'figure'
  plush.name = 'plush'
  function resizeTargets(narrow: boolean) {
    glasses.scale.set(1, narrow ? 2.6 : 1, narrow ? 1.5 : 1)
    earbuds.target.scale.set(narrow ? 1.65 : 1, 1, narrow ? 2.45 : 1.35)
    busTarget.scale.set(narrow ? 1.24 : 1, narrow ? 2.4 : 1, 1)
    figure.scale.set(narrow ? 1.05 : 1, narrow ? 1.9 : 1, narrow ? 1.6 : 1)
    plush.scale.copy(figure.scale)
  }
  m.cylinder(
    m.root,
    hit,
    coaster[0],
    coaster[1] + coffeeHeight + 11,
    coaster[2],
    5.4,
    22,
    3.65,
  ).name = 'steam'
  m.root.add(light.sprite)
  return {
    m,
    knob,
    input,
    frames,
    glasses,
    drawer,
    mic: { ...mic, joint },
    earbuds,
    spill,
    game,
    clock,
    monitors,
    cones,
    reflect,
    ripple,
    light,
    wall,
    lighting,
    led,
    padLight,
    dock,
    resizeTargets,
    showBus,
  }
}
