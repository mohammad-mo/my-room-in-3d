import * as T from 'three'
import { group, type Model, solid, type XYZ } from './model'
import { paint, randomSequence } from './textures'

export const coaster: XYZ = [-61, 0.4, 28]
export const coffeeHeight = 8.42

// Preserve a dark centre with a broken, tawny ring of crema near the meniscus.
function espresso() {
  const random = randomSequence(809)
  return paint(512, 512, (c) => {
    c.translate(256, 256)
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 256)
    for (const [t, color] of [
      [0, '#240f09'],
      [0.7, '#301309'],
      [0.88, '#401905'],
      [0.963, '#884013'],
      [1, '#532505'],
    ] as const)
      gradient.addColorStop(t, color)
    c.fillStyle = gradient
    c.fillRect(-256, -256, 512, 512)
    const foam = (a: number) =>
      4 + 8 * (1 + Math.sin(3 * a + 0.4)) + 5 * Math.sin(7 * a) + 2 * Math.cos(21 * a)
    for (let i = 0; i < 5600; i++) {
      const a = random() * 2 * Math.PI
      const r = 250 - (foam(a) + 6) * random() ** 1.9
      c.fillStyle = i % 3 === 0 ? '#71311155' : '#fbc5753b'
      c.beginPath()
      c.arc(r * Math.cos(a), r * Math.sin(a), 0.3 + random() ** 2 * 3.3, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 420; i++) {
      const a = random() * 2 * Math.PI
      const r = 247 - random() ** 1.4 * foam(a)
      const x = r * Math.cos(a),
        y = r * Math.sin(a),
        radius = 0.45 + random() ** 7 * 4
      c.beginPath()
      c.arc(x, y, radius, 0, Math.PI * 2)
      c.fillStyle = '#451b08ad'
      c.fill()
      c.strokeStyle = '#dc984fbb'
      c.lineWidth = 0.85
      c.stroke()
      c.beginPath()
      c.arc(x, y, radius * 0.68, 4.6, 5.9)
      c.strokeStyle = '#ffedcdbb'
      c.stroke()
    }
  })
}

// The "mog" UV island in bakedTexture3.jpg is upside down and mirrored.
// Take just the printed area and remove the old room's grey lighting from
// the porcelain, so the print and handle can share the desk's lighting.
function joeyPrint(atlas: T.Texture) {
  return paint(400, 321, (c) => {
    c.translate(400, 321)
    c.scale(-1, -1)
    c.drawImage(atlas.image as HTMLImageElement, 3108, 1038, 400, 321, 0, 0, 400, 321)
    const ink = c.getImageData(0, 0, 400, 321)
    const pixels = ink.data
    for (let i = 0; i < pixels.length; i += 4) {
      const paper = T.MathUtils.smoothstep(pixels[i], 133, 148)
      for (let k = 0; k < 3; k++)
        pixels[i + k] = T.MathUtils.lerp(10 + pixels[i + k] * 1.18, 255, paper)
    }
    c.putImageData(ink, 0, 0)
  })
}

function turned(profile: [number, number][]) {
  return new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    112,
    -Math.PI,
  )
}

function porcelain() {
  // Follow the old mug's 9.5 cm profile, from the recessed foot up over
  // the rolled rim, then down into the bowl. Extra rings control the bevels.
  const body = turned([
    [0, 0.16],
    [3.32, 0.16],
    [3.5, 0.12],
    [3.58, 0.025],
    [3.65, 0],
    [3.92, 0],
    [4, 0.04],
    [4.05, 0.14],
    [4.18, 0.19],
    [4.32, 0.28],
    [4.43, 0.42],
    [4.49, 0.62],
    [4.5, 0.85],
    [4.505, 1.15],
    [4.56, 8.94],
    [4.56, 9.25],
    [4.55, 9.34],
    [4.52, 9.41],
    [4.47, 9.46],
    [4.39, 9.49],
    [4.32, 9.48],
    [4.25, 9.44],
    [4.21, 9.38],
    [4.19, 9.29],
    [4.19, 9.18],
    [4.185, 8.91],
    [4.18, 8.52],
    [4.17, 8.2],
    [4.13, 1.45],
    [4, 1.1],
    [3.7, 0.93],
    [0, 0.93],
  ])
  const { position, uv, normal } = body.attributes
  const shade = []
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const outer =
      normal.getY(i) < 0.6 && Math.hypot(position.getX(i), position.getZ(i)) > 4.4
    uv.setXY(i, outer ? 0.5 + (uv.getX(i) - 0.5) * 3.1 : 0, (y - 0.46) / 8.62)
    const occlusion = outer
      ? 0.63 + 0.37 * T.MathUtils.smoothstep(y, 0, 1.5)
      : 0.31 + 0.69 * T.MathUtils.smoothstep(y, 8.24, 9.44)
    shade.push(occlusion, occlusion, occlusion)
  }
  body.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  return body
}

function handle() {
  const path = new T.CatmullRomCurve3(
    [
      [4.32, 7.63],
      [5.16, 7.74],
      [6.26, 7.81],
      [7.12, 7.39],
      [7.52, 6.42],
      [7.46, 5.19],
      [6.94, 3.83],
      [6.07, 2.77],
      [5.23, 2.28],
      [4.26, 2.02],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
  )
  const loop = new T.TubeGeometry(path, 64, 0.55, 20)
  const { position, uv } = loop.attributes
  // Flatten the grip into an oval and flare the two joints into the wall.
  const p = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i)
    const center = path.getPointAt(t)
    const flare = 1 + 0.56 * Math.exp(-32 * Math.min(t, 1 - t))
    p.fromBufferAttribute(position, i).sub(center).multiplyScalar(flare).add(center)
    position.setXYZ(i, p.x, p.y, p.z * 1.38)
  }
  loop.computeVertexNormals()
  return loop
}

export function coffeeMug(m: Model, atlas?: T.Texture, glaze?: T.Texture) {
  const cup = group(m.root, ...coaster, 0.012)
  cup.name = 'coffee'
  const ceramic = solid('#dfdce0', 0.18, 0, atlas && joeyPrint(atlas))
  const handleFinish = solid('#dfdce0', 0.18, 0)
  if (glaze) {
    for (const finish of [ceramic, handleFinish]) {
      finish.bumpMap = finish.roughnessMap = glaze
      finish.bumpScale = 0.017
      finish.roughness = 0.215
    }
  }
  ceramic.vertexColors = true
  m.mesh(cup, porcelain(), ceramic, 0, 0, 0)
  m.mesh(cup, handle(), handleFinish, 0, 0, 0)

  const coffee = solid('#fff', 0.115, 0, espresso())
  const liquid = turned([
    [4.2, 0.135],
    [4.175, 0.075],
    [4.15, 0.048],
    [4.1, 0.022],
    [4.02, 0.007],
    [3.9, 0],
    ...Array.from({ length: 49 }, (_, i): [number, number] => [3.75 * (1 - i / 48), 0]),
  ])
  const { position, uv } = liquid.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / 8.4, 0.5 + position.getZ(i) / 8.4)
  // The merged mesh is in world coordinates. UVs retain the distance to
  // the centre, so only the liquid flexes and the meniscus stays pinned.
  const ripple = new T.Uniform(0)
  coffee.onBeforeCompile = (shader) => {
    shader.uniforms.rippleTime = ripple
    shader.vertexShader =
      'uniform float rippleTime;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
      vec2 offset=(uv-.5)*8.4;
      float radius=length(offset);
      float height=0.;
      if(rippleTime>0. && radius<3.75){
        float wave=radius-4.8*rippleTime;
        float phase=5.8*wave;
        float envelope=.068*smoothstep(0.,.11,rippleTime)*exp(-1.55*rippleTime)
          *(1.-smoothstep(1.45,1.9,rippleTime))
          * (1.-smoothstep(3.,3.75,radius));
        float packet=exp(-.31*(wave+1.6)*(wave+1.6));
        height=envelope*packet*sin(phase);
        float slope=envelope*packet*(5.8*cos(phase)-.62*(wave+1.6)*sin(phase));
        objectNormal.xz-=slope*offset/max(radius,.001);
      }`,
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.y+=height;',
        )
  }
  coffee.name = 'espresso'
  m.mesh(cup, liquid, coffee, 0, coffeeHeight, 0)
  return ripple
}
