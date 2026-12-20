import * as T from 'three'
import { black, group, lit, type Model, shell, solid } from './model'
import { plate, sheet } from './parts'
import { paint, randomSequence } from './textures'

// Artwork on the keepsakes is in the tray's XY plane, with Z toward the viewer.
function instantPrint(m: Model, tray: T.Group, wallpaper: T.Texture) {
  const paper = group(tray)
  const front = paint(700, 840, (c) => {
    c.fillStyle = '#fff8e6'
    c.fillRect(0, 0, 700, 840)
    c.imageSmoothingEnabled = false
    if (wallpaper.image instanceof HTMLCanvasElement)
      c.drawImage(wallpaper.image, 128, 0, 240, 240, 36, 36, 628, 628)
    c.fillStyle = '#3f324b'
    c.font = 'italic 62px Georgia, serif'
    c.textAlign = 'center'
    c.fillText('Golden hour', 350, 770)
  })
  const back = paint(700, 840, (c) => {
    c.fillStyle = '#fff1cf'
    c.fillRect(0, 0, 700, 840)
    c.fillStyle = '#ae613d'
    c.textAlign = 'center'
    c.font = 'bold 27px monospace'
    c.fillText('A   L I T T L E   S E C R E T', 350, 113)
    c.strokeStyle = '#713b39'
    c.lineJoin = c.lineCap = 'round'
    c.lineWidth = 10
    c.stroke(
      new Path2D(
        'M263 276 Q263 406 339 406 Q415 406 415 276 Z M417 294 C492 278 466 363 408 352 M237 423 H440 M311 246 C333 215 295 208 319 177 M358 246 C380 215 342 208 366 177',
      ),
    )
    c.fillStyle = '#372841'
    c.font = 'italic 68px Georgia, serif'
    c.fillText('Tap the mug', 350, 561)
    c.fillText('three times.', 350, 647)
    c.strokeStyle = '#cf6546'
    c.lineWidth = 6
    c.stroke(new Path2D('M202 692 Q365 673 495 689'))
  })
  m.mesh(paper, plate(14, 16.8, 0.18, 0.12, 0.04), '#eee0c8', 0, 0, 0)
  m.plane(paper, lit('#fffbf6', front), 0, 0, 0.065, 13.95, 16.75)
  m.plane(paper, lit('#fffbf6', back), 0, 0, -0.065, 13.95, 16.75).rotation.y = Math.PI
  return paper
}

function cassette(m: Model, tray: T.Group) {
  const tape = group(tray, 8.6, 5.3, 0.66)
  tape.rotation.z = -0.105
  const housing = solid('#25202c', 0.28)
  m.mesh(tape, plate(13.6, 8.55, 0.45, 1.28, 0.15), housing, 0, 0, 0)
  const label = paint(800, 500, (c) => {
    c.fillStyle = '#262130'
    c.fillRect(0, 0, 800, 500)
    c.fillStyle = '#fff2d6'
    c.beginPath()
    c.roundRect(32, 30, 736, 352, 24)
    c.fill()
    for (const [i, color] of ['#ffaf56', '#f26047', '#d64474', '#7e4f82'].entries()) {
      c.fillStyle = color
      c.fillRect(32, 162 + i * 48, 736, 48)
    }
    c.fillStyle = '#25202c'
    c.font = 'bold italic 66px Georgia, serif'
    c.fillText('Ambient Gold', 82, 120)
    c.font = 'bold 42px monospace'
    c.fillText('A   60', 555, 114)
    c.beginPath()
    c.roundRect(122, 176, 556, 166, 82)
    c.fill()
    c.fillStyle = '#974d36'
    c.fillRect(326, 211, 148, 87)
    c.fillStyle = '#f5e1c5'
    for (let i = 0; i < 9; i++) c.fillRect(335 + i * 16, 262, 3, i % 4 ? 13 : 24)
  })
  m.plane(tape, lit('#fff', label), 0, 0, 0.648, 13.42, 8.37)
  m.box(tape, housing, 0, -3.48, 0.63, 9.4, 1.28, 0.32, 0.14)
  const reels = []
  for (const s of [-1, 1]) {
    const reel = group(tape, s * 3.23, -0.14, 0.71)
    const ivory = lit('#ebddbf')
    m.ring(reel, ivory, 0, 0, 0, 0.87, 0.14)
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3
      m.box(
        reel,
        ivory,
        0.68 * Math.cos(angle),
        0.68 * Math.sin(angle),
        0,
        0.29,
        0.26,
        0.1,
      ).rotation.z = angle
    }
    reel.traverse((part) => part.layers.set(1))
    reels.push(reel)
    for (const y of [-3.76, 3.76])
      m.ball(tape, '#beb8ac', s * 6.28, y, 0.66, 0.15, 0.15, 0.04)
    for (const x of [2, 3.1]) m.ball(tape, black, s * x, -3.47, 0.8, 0.29, 0.29, 0.05)
  }
  return { tape, reels }
}

function roomKey(m: Model, tray: T.Group, brass: T.Material) {
  const key = group(tray, 8.4, -5.7, 0.24)
  key.rotation.z = 0.25
  const tag = group(key, -2.62, 0, 0)
  m.mesh(tag, plate(8.9, 5.02, 1.56, 0.44, 0.15), solid('#bb4135', 0.31), 0, 0, 0)
  const ink = paint(712, 400, (c) => {
    c.strokeStyle = c.fillStyle = '#ffe3a9'
    c.lineWidth = 7
    c.beginPath()
    c.roundRect(22, 22, 668, 356, 110)
    c.stroke()
    c.textAlign = 'center'
    c.font = 'bold 41px monospace'
    c.fillText('O R I G I N A L', 331, 119)
    c.font = 'bold 115px Georgia,serif'
    c.fillText('ROOM', 331, 253)
    c.font = '46px serif'
    c.fillText('✦  01  ✦', 331, 328)
  })
  const lettering = lit('#fff', ink)
  lettering.transparent = true
  lettering.depthWrite = false
  m.plane(tag, lettering, 0, 0, 0.23, 8.52, 4.7)
  m.ring(tag, brass, 3.65, 0, 0.24, 0.28, 0.074)
  m.ring(key, brass, 2.1, 0, 0.29, 1.1, 0.1).rotation.x = 0.26
  const blade = group(key, 3.98, -0.45, 0)
  blade.rotation.z = -1.24
  m.ring(blade, brass, 0, 0, 0, 1.21, 0.28)
  const teeth = new T.Shape()
  teeth.moveTo(1, -0.57)
  for (const [x, y] of [
    [5.7, -0.57],
    [5.3, 0.56],
    [4.92, 0.56],
    [4.52, 0.04],
    [4.15, 0.46],
    [3.77, 0.12],
    [3.4, 0.59],
    [1, 0.59],
  ])
    teeth.lineTo(x, y)
  m.mesh(blade, sheet(teeth, 0.32, 0.058), brass, 0, 0, 0)
  m.box(blade, '#966035', 3.3, -0.28, 0.163, 4.12, 0.105, 0.02)
  return key
}

// A little occlusion around the dividers and objects makes the tray readable
// even in the shade of the desktop. Coordinates below are in centimetres.
function lining() {
  return paint(720, 720, (c) => {
    const rand = randomSequence(78)
    c.fillStyle = '#344946'
    c.fillRect(0, 0, 720, 720)
    for (let i = 0; i < 64000; i++) {
      c.fillStyle = i % 2 ? '#bfb89b38' : '#00131852'
      c.fillRect(rand() * 720, rand() * 720, rand() * 3, 1)
    }
    c.translate(360, 360)
    c.scale(20, -20)
    c.fillStyle = '#0a0c176e'
    c.shadowColor = '#080a15'
    c.shadowBlur = 19
    c.shadowOffsetY = 6
    c.shadowOffsetX = -5
    for (const [x, y, w, h, angle] of [
      [8.6, 5.3, 13.5, 8.5, -0.105],
      [5.78, -6.32, 8.85, 4.95, 0.25],
      [-8.75, -11.2, 14, 0.72, -0.07],
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(angle)
      c.beginPath()
      c.roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 0.55))
      c.fill()
      c.restore()
    }
    c.strokeStyle = '#070a0f'
    c.lineWidth = 1.5
    c.strokeRect(-18, -18, 36, 36)
    c.fillRect(-0.19, -18, 0.38, 36)
  })
}

export function secretDrawer(
  m: Model,
  hit: T.Material,
  wallpaper: T.Texture,
  wood: T.MeshStandardMaterial,
) {
  const slide = group(m.root, -58, -14.5, 37)
  const brass = solid('#edb766', 0.28, 0.56)
  m.box(slide, shell, 0, 0, 0, 38.8, 16.75, 2, 0.37)
  m.box(slide, black, 0, 4.5, 1.05, 12.5, 1.66, 0.33, 0.15)
  const pull = brass.clone()
  pull.emissive.set('#85562c')
  m.box(slide, pull, 0, 4.99, 1.32, 11.8, 0.49, 0.77, 0.14)
  const body = group(slide)
  for (const s of [-1, 1]) {
    m.box(body, wood, 17.4 * s, 0, -28, 1.1, 14.4, 54, 0.14)
    m.box(body, shell, 18.05 * s, -1, -28, 0.18, 1.3, 54, 0.04)
  }
  m.box(body, wood, 0, -6.64, -28, 34, 1, 54)
  m.box(body, wood, 0, -0.6, -19, 34, 1.08, 36)
  const tray = group(body, 0, 0, -19)
  tray.rotation.x = -Math.PI / 2
  m.plane(tray, lit('#fff', lining()), 0, 0, 0, 33.76, 36)
  m.box(tray, wood, 0, 0, 0.52, 0.46, 35.9, 1.23, 0.1)
  m.box(tray, wood, 0, 15, 0.63, 34, 0.62, 1.5, 0.08)
  const paper = instantPrint(m, tray, wallpaper)
  const shade = lit(
    '#0c0a19',
    paint(256, 320, (c) => {
      c.shadowBlur = 12
      c.shadowColor = '#000'
      c.fillRect(20, 20, 216, 280)
    }),
  )
  shade.transparent = true
  shade.depthWrite = false
  const shadow = m.plane(tray, shade, -8.83, 0.8, 0.03, 16.65, 19.3)
  shadow.rotation.z = 0.1
  // Keep the turning print and its contact shadow out of the cached tray.
  shadow.layers.set(1)
  paper.traverse((part) => part.layers.set(1))
  const { tape, reels } = cassette(m, tray)
  const key = roomKey(m, tray, brass)
  const pencil = group(tray, -8.75, -11.2, 0.44)
  pencil.rotation.z = -0.07
  m.mesh(
    pencil,
    new T.CylinderGeometry(0.44, 0.44, 12.6, 6),
    '#edaa39',
    0,
    0,
    0,
  ).rotation.z = Math.PI / 2
  m.rod(pencil, brass, [5.55, 0, 0], [6.58, 0, 0], 0.46)
  m.rod(pencil, '#ec8371', [6.58, 0, 0], [7.28, 0, 0], 0.43)
  m.cylinder(pencil, '#f1cb94', -7, 0, 0, 0.08, 1.43, 0.43).rotation.z = Math.PI / 2
  m.cylinder(pencil, black, -7.83, 0, 0, 0.01, 0.3, 0.11).rotation.z = Math.PI / 2
  const usb = group(tray, 8.35, -13.4, 0.6)
  usb.rotation.z = 0.12
  const metal = solid('#c3c6d5', 0.25, 0.36)
  m.box(usb, metal, -3.3, 0, 0, 2.4, 1.77, 0.64, 0.12)
  for (const y of [-0.42, 0.42]) m.box(usb, black, -3.86, y, 0.32, 0.43, 0.32, 0.05)
  m.box(usb, '#57528c', 0.85, 0, 0, 6.32, 2.62, 1.16, 0.31)
  m.box(usb, metal, -2.14, 0, 0.03, 0.35, 2.63, 1.13, 0.14)
  m.box(usb, black, 2.76, 0, 0.58, 1.42, 0.62, 0.08, 0.04)
  m.box(usb, lit('#91ffe4'), 2.45, 0, 0.64, 0.55, 0.42, 0.12, 0.06)
  const label = paint(240, 110, (c) => {
    c.font = 'bold 54px monospace'
    c.fillStyle = '#fff'
    c.fillText('/.desk', 15, 75)
  })
  const ink = lit('#fff', label)
  ink.transparent = true
  m.plane(usb, ink, 0, 0, 0.6, 3.8, 1.75)
  slide.traverse((part) => {
    part.castShadow = part.receiveShadow = false
    part.raycast = () => {}
  })
  m.box(slide, hit, 0, 0, 0.56, 38.8, 16.75, 2).name = 'drawer'
  const targets = [
    m.box(paper, hit, 0, 0, 0, 14, 16.8, 0.3),
    m.box(tape, hit, 0, 0, 0, 13.7, 8.6, 1.7),
    m.box(key, hit, 0, -1, 0, 14.9, 7.5, 1.09),
    m.box(usb, hit, 0, 0, 0, 10, 4, 1.4),
  ]
  function pose(extension: number, flip: number) {
    slide.position.z = 37 + 37 * extension
    body.visible = extension > 0
    // Lift above the divider before turning over the print.
    paper.position.set(
      -8.6 * (1 - flip),
      1 - 3.8 * flip,
      0.13 + 10 * flip + 4.4 * Math.sin(Math.PI * flip),
    )
    paper.rotation.set(0.34 * flip, Math.PI * flip, 0.1 * (1 - flip), 'ZXY')
    paper.scale.setScalar(1 + flip * 0.36)
    shade.opacity = 0.64 * (1 - T.MathUtils.smoothstep(flip, 0, 0.5))
    targets.forEach((target, i) => {
      target.layers.set(extension === 1 && (!i || !flip) ? 0 : 2)
    })
  }
  targets[0].name = 'photo'
  targets[1].name = 'tape'
  targets[2].name = 'key'
  targets[3].name = 'usb'
  pose(0, 0)
  const glow = m.plane(key, lit('#ffca54', m.glow), 2, -1, 1.1, 16, 10)
  glow.material.transparent = true
  glow.material.depthWrite = false
  glow.material.opacity = 0.62
  glow.material.blending = T.AdditiveBlending
  glow.raycast = () => {}
  glow.visible = false
  return { pose, reels, glow }
}
