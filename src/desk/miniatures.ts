import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { black, group, lit, type Model, solid, type XYZ } from './model'
import { plate, print, sheet } from './parts'
import { surface } from './textures'

export function miniatures(m: Model) {
  const eyes = solid('#181218', 0.26, 0.08)
  const shine = lit('#fffdee')
  for (const plush of [false, true]) {
    const toy = group(
      m.root,
      plush ? -39.34 : -45.63,
      13,
      plush ? -19.49 : -18.66,
      plush ? -0.12 : 0.23,
    )
    toy.name = plush ? 'plush' : 'figure'
    if (plush) toy.scale.setScalar(0.94)
    const yellow = plush
      ? solid('#ffdb0d', 0.99, 0, surface('felt'))
      : solid('#ffca0b', 0.59, 0)
    if (plush) yellow.bumpMap = yellow.map
    yellow.bumpScale = 0.019
    m.ball(toy, yellow, 0, 1.96, 0, 1.95, 1.96, 1.74)
    if (plush) m.ball(toy, '#fbedd5', 0, 0.86, 1.42, 0.84, 0.83, 0.44)
    const head = group(toy, plush ? 0 : 0.32, 4.54, 0.12)
    head.rotation.z = plush ? 0.064 : -0.221
    head.rotation.x = -0.14
    m.ball(head, yellow, 0, 0, 0, 2.1, 2.1, 1.92)
    const tail = new T.Shape(
      [
        [-1, 0.91],
        [-2.25, 2.31],
        [-1.71, 2.64],
        [-3.9, 3.54],
        [-3.92, 5.62],
        [-0.65, 3.05],
        [-1.41, 2.4],
        [0, 1.37],
      ].map(([x, y]) => new T.Vector2(x, y)),
    )
    m.mesh(toy, sheet(tail, 0.38, 0.085), yellow, 0, 0, -1.15).scale.setScalar(
      plush ? 0.53 : 1,
    )
    for (const s of [-1, 1]) {
      const ear = group(head, 1.44 * s, 1.09, -0.21)
      ear.rotation.z = -s * (plush ? 0.48 : 1.04)
      const length = plush ? 1.39 : 1.72
      m.cylinder(ear, yellow, 0, 0.49, 0, 0.41, length - 0.41, 0.61)
      m.ball(ear, yellow, 0, 0.17, 0, 0.61, 0.89, 0.53)
      m.cylinder(ear, eyes, 0, 0.28 + length / 2 + 0.24, 0, 0.12, 0.58, 0.428)
      m.ball(ear, eyes, 0, 0.28 + length / 2 + 0.51, 0, 0.139)
      const eye = group(head, s * 1.14, 0.47, 1.55, s * 0.56)
      m.ball(eye, eyes, 0, 0, 0, 0.369, 0.412, 0.153)
      m.ball(eye, shine, -0.071, 0.153, 0.127, 0.103)
      const cheek = group(head, s * 1.62, -0.36, 1.154, s * 0.89)
      m.ball(cheek, '#e72416', 0, 0, 0, 0.426, 0.46, 0.112)
      const wave = plush && s < 0
      m.ball(
        toy,
        yellow,
        s * (wave ? 2.16 : 1.89),
        wave ? 3.34 : 2.55,
        wave ? 1.12 : 0.59,
        0.399,
        wave ? 0.99 : 0.88,
        0.426,
      ).rotation.z = wave ? 0.58 : s * (plush ? 1.14 : 0.94)
      const foot = m.ball(
        toy,
        yellow,
        s * 1.24,
        plush ? 0.85 : 0.78,
        1.24,
        0.62,
        0.91,
        0.61,
      )
      foot.rotation.set(0.59, s * 0.32, -s * 0.21)
    }
    m.cylinder(head, eyes, 0, 0.21, 1.92, 0.166, 0.17, 0.034)
    m.wire(
      head,
      eyes,
      [
        [-0.456, -0.09, 1.88],
        [-0.255, -0.188, 1.92],
        [0, -0.091, 1.93],
        [0.255, -0.188, 1.92],
        [0.456, -0.09, 1.88],
      ],
      0.047,
    )
  }
  schoolBus(m, busPosition, busYaw)
}

export const busPosition: XYZ = [24.9, 13, -21]
export const busYaw = 0.89

export function schoolBus(m: Model, position: XYZ, yaw: number) {
  const car = group(m.root, ...position, yaw)
  car.name = 'school-bus'
  const gold = solid('#ff9f09', 0.27, 0.18)
  const chrome = solid('#e7e5df', 0.19, 0.47)
  const glass = solid('#28232b', 0.18, 0.24)
  const sign = print('SCHOOL  BUS', '#341e12', 700)
  m.box(car, gold, 0, 1.92, 0, 10.66, 2.41, 4.09, 0.57)
  m.mesh(
    car,
    toCreasedNormals(plate(7.7, 3.95, 0.85, 4.04, 0.4), 1.25),
    gold,
    1.39,
    3.21,
    0,
  )
  m.box(car, gold, -3.35, 2.53, 0, 4.04, 1.76, 3.05, 0.75).rotation.z = 0.055
  m.rod(car, gold, [-4.82, 3.3, 0], [-2.61, 3.442, 0], 0.055)
  m.box(car, chrome, -5.62, 0.94, 0, 0.39, 0.39, 4.61, 0.18)
  m.box(car, chrome, 5.34, 0.83, 0, 0.28, 0.26, 4.42, 0.11)
  const wind = group(car, -2.445, 3.99, 0)
  wind.rotation.z = -0.242
  m.box(wind, chrome, 0, 0, 0, 0.2, 1.51, 3.61, 0.099)
  for (let i = 0; i < 5; i++) {
    const y = 1.28 + 0.234 * i
    m.wire(
      car,
      chrome,
      [
        [-5.32, y, -1.52],
        [-5.49, y, -1.17],
        [-5.58, y, 0],
        [-5.49, y, 1.17],
        [-5.32, y, 1.52],
      ],
      0.074,
    )
  }
  for (const s of [-1, 1]) {
    m.box(car, chrome, -3.78, 3.019, s * 1.52, 0.62, 0.18, 0.15, 0.058)
    m.rod(car, gold, [-2.63, 3.26, s * 1.77], [-2.29, 4.71, s * 1.77], 0.096)
    m.box(car, '#c12a12', 5.303, 1.97, s * 1.56, 0.091, 0.61, 0.41, 0.035)
  }
  m.box(car, chrome, -5.39, 2.61, 0, 0.15, 0.28, 1.34, 0.074)
  m.plane(car, print('CHEVROLET', black), -5.478, 2.61, 0, 1.32, 0.196).rotation.y =
    -Math.PI / 2
  for (const s of [-1, 1]) {
    m.box(wind, glass, -0.11, 0, s * 0.866, 0.074, 1.32, 1.61, 0.036)
    m.rod(wind, chrome, [-0.17, -0.62, 0.17 * s], [-0.17, -0.374, 1.17 * s], 0.029)
    m.box(car, chrome, -5.69, 1, s * 1.18, 0.34, 0.81, 0.19, 0.09)
    m.box(car, gold, -3.58, 1.96, s * 1.72, 3.76, 1.83, 1.26, 0.57)
    m.cylinder(car, chrome, -5.43, 2.27, s * 1.78, 0.41, 0.19).rotation.z = 1.57
    m.cylinder(car, '#fffada', -5.54, 2.27, s * 1.78, 0.322, 0.07).rotation.z = 1.57
    m.rod(car, chrome, [-2.87, 2.95, s * 1.68], [-2.92, 3.63, s * 2.39], 0.057)
    m.ball(car, chrome, -2.92, 3.65, s * 2.41, 0.148, 0.23, 0.22)
    m.rod(car, chrome, [-1.99, 0.74, s * 2.07], [2.28, 0.74, s * 2.07], 0.08)
    m.rod(car, chrome, [-0.93, 2.79, s * 2.06], [-0.44, 2.79, s * 2.06], 0.059)
    m.rod(car, '#884203', [-0.27, 0.91, s * 2.048], [-0.27, 4.61, s * 2.048], 0.022)
    for (const [x, w] of [
      [-1.34, 1.48],
      [1.09, 2.08],
      [3.58, 2.06],
    ]) {
      m.mesh(
        car,
        plate(w, 1.36, 0.18, 0.086, 0.026),
        x < 0 ? gold : chrome,
        x,
        4.02,
        s * 2.023,
      )
      m.mesh(car, plate(w - 0.14, 1.19, 0.143, 0.055, 0.02), glass, x, 4.02, s * 2.078)
    }
    for (const y of [2.41, 3.06])
      m.box(car, '#482317', 2.24, y, 2.054 * s, 4.68, 0.041, 0.045)
    m.plane(car, sign, 2.23, 2.72, 2.088 * s, 4.51, 0.59).rotation.y = s > 0 ? 0 : Math.PI
    for (const x of [-3.61, 3.53]) {
      m.mesh(
        car,
        new T.TorusGeometry(1.243, 0.17, 8, 28, Math.PI),
        gold,
        x,
        1.08,
        s * 2.09,
      )
      m.cylinder(car, black, x, 1.067, s * 2.21, 1.067, 0.593).rotation.x = 1.57
      m.ring(car, '#27212a', x, 1.067, s * 2.43, 0.839, 0.146)
      m.ring(car, chrome, x, 1.067, s * 2.54, 0.632, 0.075)
      m.ball(car, chrome, x, 1.067, s * 2.53, 0.511, 0.511, 0.13)
    }
  }
}
