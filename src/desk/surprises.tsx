import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { busPosition, busYaw } from './miniatures'
import { effects } from './render'
import { paint } from './textures'

export type Toy = 'figure' | 'plush'
export type Jump = {
  first: Toy
  start: number
  together: boolean
  panic?: boolean
  trick: boolean
  swapped: boolean
}

// Keep the tiny heart legible at desk scale, with a dark keyline and a glint.
function heart() {
  const map = paint(16, 16, (c) => {
    const rows = [
      '  ###   ###  ',
      ' ##### ##### ',
      '#############',
      '#############',
      '#############',
      ' ########### ',
      '  #########  ',
      '   #######   ',
      '    #####    ',
      '     ###     ',
      '      #      ',
    ]
    for (const size of [3, 1]) {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] !== '#') continue
          c.fillStyle = size === 3 ? '#3c163b' : y >= 6 ? '#eb275f' : '#ff547b'
          c.fillRect(x + 1.5 - size / 2, y + 2.5 - size / 2, size, size)
        }
      })
    }
    c.fillStyle = '#fff9dd'
    c.fillRect(4, 4, 2, 1)
    c.fillRect(3, 5, 1, 1)
  })
  map.magFilter = T.NearestFilter
  return map
}

export function ShelfEffects({
  root,
  glow,
  jump,
  horn,
  dirty,
}: {
  root: T.Group
  glow: T.Texture
  jump: Jump | null
  horn: number
  dirty: RefObject<boolean>
}) {
  const heartMap = useMemo(heart, [])
  useEffect(() => () => heartMap.dispose(), [heartMap])
  const spark = useMemo(
    () =>
      paint(96, 128, (c) => {
        c.lineJoin = 'round'
        const bolt = new Path2D('M50 8 L89 8 L52 53 L80 53 L16 120 L36 71 L10 71 Z')
        c.lineWidth = 10
        c.strokeStyle = '#592849'
        c.stroke(bolt)
        c.fillStyle = '#ffde26'
        c.fill(bolt)
        c.strokeStyle = '#fff5c3'
        c.lineWidth = 3
        c.stroke(bolt)
      }),
    [],
  )
  useEffect(() => () => spark.dispose(), [spark])
  const sparks = useRef<T.Group>(null)
  const love = useRef<T.Sprite>(null)
  const lamps = useRef<T.Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  const reduce = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  const toys = useMemo(() => {
    const parts = (name: Toy) =>
      root.children.filter(
        (o) => o.name === name && o instanceof T.Mesh && o.material.visible,
      )
    function kit(name: Toy) {
      const target = root.children.find(
        (o) => o.name === name && o instanceof T.Mesh && !o.material.visible,
      )
      if (!target) throw Error('Missing toy target')
      return { parts: parts(name), target, home: target.position.clone() }
    }
    return { figure: kit('figure'), plush: kit('plush') }
  }, [root])
  const jumping = useRef(false)
  const honking = useRef(false)
  useLayoutEffect(() => {
    jumping.current = !!jump
    invalidate()
  }, [jump, invalidate])
  useLayoutEffect(() => {
    honking.current = !!horn
    invalidate()
  }, [horn, invalidate])

  useFrame(() => {
    const now = performance.now()
    if (jump && jumping.current && love.current) {
      const elapsed = now - jump.start
      for (const toy of ['figure', 'plush'] as const) {
        const reply = !jump.together && toy !== jump.first
        const t = T.MathUtils.clamp((elapsed - (reply ? 310 : 0)) / 620, 0, 1)
        const bounce = t < 0.74 ? t / 0.74 : (t - 0.74) / 0.26
        let y =
          reduce.matches || t === 1
            ? 0
            : 4 * bounce * (1 - bounce) * (t < 0.74 ? (reply ? 3 : 4.7) : 0.66)
        const { target, home, parts } = toys[toy]
        const other = toys[toy === 'figure' ? 'plush' : 'figure'].home
        const progress =
          jump.trick && !reduce.matches
            ? T.MathUtils.clamp((elapsed - 125) / 975, 0, 1)
            : 1
        const amount = T.MathUtils.smootherstep(progress, 0, 1)
        const mix = jump.swapped ? amount : 1 - amount
        const hop = 4 * progress * (1 - progress)
        const upper = toy === jump.first
        if (jump.trick) y = hop * (upper ? 10.8 : 1.55)
        const dx = (other.x - home.x) * mix
        const dz = (other.z - home.z) * mix
        // One toy vaults over the other. Rotate around its feet, since batching
        // has already transformed each vertex into world coordinates.
        const tilt = hop * (upper ? 0.28 : -0.13) * Math.sin(progress * 2 * Math.PI)
        const cos = Math.cos(tilt),
          sin = Math.sin(tilt)
        const layer = y > 0 ? 1 : 0
        if (
          !parts[0]?.layers.isEnabled(layer) ||
          (target.position.x !== home.x + dx && layer === 0)
        )
          dirty.current = true
        target.position.set(home.x + dx, home.y + (jump.trick ? y : 0), home.z + dz)
        for (const obj of parts) {
          obj.layers.set(layer)
          obj.rotation.z = tilt
          obj.position.set(
            dx + home.x * (1 - cos) + 13 * sin,
            y + 13 * (1 - cos) - home.x * sin,
            dz,
          )
        }
      }
      if (sparks.current) {
        sparks.current.visible = (jump.trick || !!jump.panic) && elapsed < 1550
        if (sparks.current.visible) {
          for (const [i, bolt] of sparks.current.children.entries()) {
            const progress = reduce.matches ? 0.45 : Math.min(1, elapsed / 1550)
            const size = reduce.matches
              ? 1
              : Math.min(1, progress * 10, (1 - progress) * 5)
            bolt.position.set(
              -42.5 + (i ? 1 : -1) * (6.9 + progress * 2),
              23 + progress * 5,
              -17.2,
            )
            bolt.scale.set(3.2 * size, 4.3 * size, 1)
          }
        }
      }
      const sprite = love.current
      const t = T.MathUtils.clamp(elapsed / 1800, 0, 1)
      sprite.visible = jump.together && !jump.panic && t < 1
      if (sprite.visible) {
        sprite.position.y = reduce.matches ? 27 : 24.5 + 8 * Math.sqrt(t)
        sprite.scale.setScalar(
          reduce.matches
            ? 5
            : (5 + 0.45 * Math.sin(t * 19)) * T.MathUtils.smoothstep(t, 0, 0.12),
        )
        sprite.material.opacity = reduce.matches
          ? 1
          : 1 - T.MathUtils.smoothstep(t, 0.64, 1)
      }
      jumping.current = elapsed < (jump.trick ? 1550 : jump.together ? 1800 : 930)
      if (jumping.current) invalidate()
    }
    if (honking.current && lamps.current) {
      const t = (now - horn) / 1000
      const flash = (start: number, end: number) =>
        T.MathUtils.smoothstep(t, start, start + 0.04) *
        (1 - T.MathUtils.smoothstep(t, end, end + 0.12))
      const light = reduce.matches ? 0.6 : flash(0, 0.13) + flash(0.235, 0.51)
      honking.current = t < 0.64
      lamps.current.visible = honking.current
      for (const sprite of lamps.current.children)
        if (sprite instanceof T.Sprite) sprite.material.opacity = light
      if (honking.current) invalidate()
    }
  })
  return (
    <>
      <group ref={sparks} visible={false}>
        {[-1, 1].map((side) => (
          <sprite key={side} layers={effects} raycast={() => {}}>
            <spriteMaterial
              map={spark}
              rotation={-side * 0.32}
              transparent
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>
      <sprite
        ref={love}
        visible={false}
        layers={effects}
        position={[-42.5, 26, -18]}
        raycast={() => {}}
      >
        <spriteMaterial
          map={heartMap}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <group ref={lamps} visible={false} position={busPosition} rotation-y={busYaw}>
        {[-1, 1].map((side) => (
          <sprite
            key={side}
            layers={effects}
            position={[-5.65, 2.27, side * 1.78]}
            scale={[5, 5, 1]}
            raycast={() => {}}
          >
            <spriteMaterial
              map={glow}
              color="#ffce69"
              blending={T.AdditiveBlending}
              transparent
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>
    </>
  )
}

// A temporary screen print in the mug's colours, with the six opening-title dots.
export function joeyCard() {
  return paint(960, 405, (c) => {
    c.fillStyle = '#171329'
    c.fillRect(0, 0, 960, 405)
    c.save()
    c.translate(185, 198)
    c.rotate(-0.27)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.lineWidth = 15
    c.strokeStyle = '#cd5736'
    c.fillStyle = '#ffcb53'
    c.beginPath()
    c.moveTo(-110, -90)
    c.quadraticCurveTo(0, -153, 110, -90)
    c.lineTo(0, 125)
    c.closePath()
    c.fill()
    c.stroke()
    c.strokeStyle = '#eb8c42'
    c.lineWidth = 38
    c.beginPath()
    c.moveTo(-110, -97)
    c.quadraticCurveTo(0, -158, 110, -97)
    c.stroke()
    c.lineWidth = 7
    c.strokeStyle = '#ffcb72'
    c.stroke()
    for (const [x, y, r] of [
      [-44, -56, 23],
      [36, -46, 25],
      [-3, 20, 20],
    ]) {
      c.fillStyle = '#db3c36'
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
    c.textAlign = 'center'
    c.font = '900 72px "DM Sans Variable", sans-serif'
    c.fillStyle = '#fff5e0'
    c.fillText('JOEY DOESN’T', 620, 177, 550)
    c.fillText('SHARE FOOD!', 620, 257, 550)
    ;['#fa4852', '#57c2fa', '#ffcc46', '#fa4852', '#ffcc46', '#57c2fa'].forEach(
      (color, i) => {
        c.fillStyle = color
        c.beginPath()
        c.arc(510 + i * 44, 309, 9, 0, Math.PI * 2)
        c.fill()
      },
    )
  })
}

export const thoughts = [
  'Tomorrow, I’ll name that variable.',
  'Some ideas need a quiet room.',
  'The best part of a bug is the “oh.”',
  'There’s still a little daylight in the screen.',
  'Maybe the next commit can wait.',
  'A tiny bus can take the long way home.',
]
export function thoughtCard(text: string) {
  return paint(960, 405, (c) => {
    const dusk = c.createLinearGradient(0, 0, 960, 405)
    dusk.addColorStop(0, '#100e28')
    dusk.addColorStop(1, '#482963')
    c.fillStyle = dusk
    c.fillRect(0, 0, 960, 405)
    for (let i = 1; i < 95; i++) {
      c.fillStyle = i % 4 ? '#beb2ff77' : '#ffeba9'
      c.fillRect((i * 347) % 960, (i * i * 31) % 405, 2, 2)
    }
    c.fillStyle = '#ffdea2'
    c.beginPath()
    c.arc(480, 88, 27, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#271839'
    c.beginPath()
    c.arc(491, 79, 25, 0, Math.PI * 2)
    c.fill()
    c.textAlign = 'center'
    c.fillStyle = '#fff5ea'
    c.font = '600 62px Caveat, cursive'
    c.fillText(text, 480, 222, 860)
    c.font = '500 23px sans-serif'
    c.fillStyle = '#cebcfc'
    c.fillText('M I D N I G H T    /    T E H R A N', 480, 318)
  })
}
