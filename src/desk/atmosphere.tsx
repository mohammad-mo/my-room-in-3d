import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { overlayDepth } from './model'
import { effects } from './render'
import { paint, randomSequence } from './textures'

function windowLight() {
  const rand = randomSequence(433)
  const drops = Array.from({ length: 240 }, () => ({
    x: rand() * 512,
    y: rand() * 512,
    s: rand(),
    phase: rand() * 6.28,
  }))
  const map = paint(512, 512, () => {})
  map.anisotropy = 1
  const c = map.image.getContext('2d') as CanvasRenderingContext2D
  const haze = c.createRadialGradient(265, 260, 5, 265, 260, 250)
  haze.addColorStop(0, '#a4cdff80')
  haze.addColorStop(1, '#73abff00')
  function draw(time: number) {
    c.clearRect(0, 0, 512, 512)
    c.fillStyle = haze
    c.fillRect(0, 0, 512, 512)
    c.globalCompositeOperation = 'source-atop'
    c.lineCap = 'round'
    for (const { x, y, s, phase } of drops) {
      const speed = s ** 3
      const t = time * (0.3 + s) + phase
      const py = ((y + time * (7 + speed * 72) + Math.sin(t) * speed * 36) % 555) - 20
      const px = x + Math.sin(t * 0.7) * 3
      const len = 2 + speed * 24 * (1 + 0.6 * Math.cos(t))
      c.strokeStyle = 'rgba(15,35,67,.53)'
      c.lineWidth = 1 + 3 * s
      c.beginPath()
      c.moveTo(px, py)
      c.lineTo(px + 1, py - len)
      c.stroke()
      c.strokeStyle = 'rgba(227,247,255,.92)'
      c.lineWidth = 0.8 + 1.6 * s
      c.beginPath()
      c.moveTo(px + 1.6, py + 1)
      c.lineTo(px + 2.2, py - len * 0.65)
      c.stroke()
    }
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#0009'
    c.fillRect(245, 0, 8, 512)
    c.fillRect(0, 221, 512, 8)
    c.globalCompositeOperation = 'source-over'
    map.needsUpdate = true
  }
  draw(0)
  return { map, draw }
}

function dustSeeds() {
  const random = randomSequence(2221)
  return Array.from({ length: 72 }, () => [
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 6.28,
  ])
}

export function Air({
  fireflies,
  rain,
  dust,
  dustPosition,
  glow,
}: {
  fireflies: boolean
  rain: boolean
  dust: boolean
  dustPosition: T.Vector3
  glow: T.Texture
}) {
  const windowPane = useMemo(windowLight, [])
  const seeds = useMemo(dustSeeds, [])
  const motes = useMemo(
    () => new T.BufferAttribute(new Float32Array(seeds.length * 3), 3),
    [seeds],
  )
  const flies = useMemo(
    () => ({
      positions: new T.BufferAttribute(new Float32Array(24), 3),
      colors: new T.BufferAttribute(new Float32Array(24), 3),
    }),
    [],
  )
  const invalidate = useThree((s) => s.invalidate)
  const last = useRef(-1)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  useEffect(() => () => windowPane.map.dispose(), [windowPane])
  useEffect(() => {
    if (!rain && !dust && !fireflies) return
    let timer: number
    function schedule() {
      clearInterval(timer)
      invalidate()
      if (!document.hidden && !reduced.matches)
        timer = window.setInterval(() => invalidate(), 50)
    }
    schedule()
    reduced.addEventListener('change', schedule)
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearInterval(timer)
      reduced.removeEventListener('change', schedule)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [rain, dust, fireflies, invalidate, reduced])
  useFrame(() => {
    if (!rain && !dust && !fireflies) return
    const t = reduced.matches ? 0 : performance.now() / 1000
    if (fireflies) {
      for (let i = 0; i < flies.positions.count; i++) {
        const [x, y, z, phase] = seeds[i]
        const drift = t * (0.39 + 0.12 * z) + phase
        const glow = 0.03 + Math.max(0, Math.sin(t * (1.15 + x * 0.42) + phase * 3)) ** 4
        flies.positions.setXYZ(
          i,
          x * 69 + 7 * Math.sin(drift),
          31 + y * 23 + 4 * Math.sin(drift * 1.6),
          13 + z * 13 + 4 * Math.cos(drift),
        )
        flies.colors.setXYZ(i, glow, glow * 0.88, glow * 0.15)
      }
      flies.positions.needsUpdate = flies.colors.needsUpdate = true
    }
    if (dust) {
      seeds.forEach(([x, y, z, offset], i) => {
        motes.setXYZ(
          i,
          14 * x + 2 * Math.sin(t * 0.42 + offset),
          y * 13 + 2.6 * Math.cos(t * 0.32 + offset),
          z * 10 + 2 * Math.sin(t * 0.26 + offset),
        )
      })
      motes.needsUpdate = true
    }
    if (rain && t - last.current > 0.064) {
      windowPane.draw(t)
      last.current = t
    }
  })
  return (
    <>
      <points
        layers={effects}
        visible={fireflies}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <primitive object={flies.positions} attach="attributes-position" />
          <primitive object={flies.colors} attach="attributes-color" />
        </bufferGeometry>
        <pointsMaterial
          map={glow}
          vertexColors
          transparent
          size={9}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
      <points
        layers={effects}
        visible={dust}
        position={dustPosition}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <primitive object={motes} attach="attributes-position" />
        </bufferGeometry>
        <pointsMaterial
          map={glow}
          color="#ffe3a2"
          transparent
          size={1.18}
          opacity={0.66}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
      <mesh
        layers={effects}
        visible={rain}
        position={[-78, 45, -44.7]}
        rotation-z={-0.08}
        raycast={() => {}}
      >
        <planeGeometry args={[106, 132]} />
        <meshBasicMaterial
          {...overlayDepth}
          transparent
          opacity={0.79}
          depthWrite={false}
          map={windowPane.map}
          blending={T.AdditiveBlending}
        />
      </mesh>
      {/* Cached frames already include the contact shadows. Blend the rain
          after them during camera motion as well. */}
      <mesh
        renderOrder={1}
        layers={effects}
        visible={rain}
        position={[-40, 0.052, -0.5]}
        rotation={[-Math.PI / 2, 0, -0.32]}
        raycast={() => {}}
      >
        <planeGeometry args={[116, 92]} />
        <meshBasicMaterial
          {...overlayDepth}
          transparent
          opacity={0.68}
          depthWrite={false}
          map={windowPane.map}
          blending={T.AdditiveBlending}
        />
      </mesh>
    </>
  )
}
