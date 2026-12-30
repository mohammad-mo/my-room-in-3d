import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo } from 'react'
import * as T from 'three'
import { draft, eddy } from './airflow'
import { Rain } from './rain'
import { effects } from './render'
import { randomSequence } from './textures'

function dustSeeds() {
  const random = randomSequence(2221)
  return Array.from({ length: 72 }, () => [
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 6.28,
  ])
}

function sampleWind(output: Float32Array, t: number, seeds: number[][]) {
  for (let i = 0; i < seeds.length; i++) {
    const offset = seeds[i][3]
    output[3 * i] = eddy(t, offset)
    output[3 * i + 1] = eddy(t, offset + 10)
    output[3 * i + 2] = eddy(t, offset + 20)
  }
}

export function Air({
  lightning,
  fireflies,
  rain,
  dust,
  sun,
  sunlight,
  dustPosition,
  glow,
}: {
  lightning: RefObject<number>
  fireflies: boolean
  rain: boolean
  dust: boolean
  sun: T.Vector3
  sunlight: boolean
  dustPosition: T.Vector3
  glow: T.Texture
}) {
  const seeds = useMemo(dustSeeds, [])
  const wind = useMemo(
    () => ({
      start: new Float32Array(seeds.length * 3),
      end: new Float32Array(seeds.length * 3),
      tick: Number.NEGATIVE_INFINITY,
    }),
    [seeds],
  )
  const motes = useMemo(
    () => new T.BufferAttribute(new Float32Array(seeds.length * 3), 3),
    [seeds],
  )
  const sunDust = useMemo(
    () => ({
      positions: new T.BufferAttribute(new Float32Array(seeds.length * 3), 3),
      colors: new T.BufferAttribute(new Float32Array(seeds.length * 3), 3),
    }),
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
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  useEffect(() => {
    if (!rain && !dust && !sunlight && !fireflies) return
    let timer: number
    function schedule() {
      clearInterval(timer)
      invalidate()
      if (!rain && !document.hidden && !reduced.matches)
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
  }, [rain, dust, sunlight, fireflies, invalidate, reduced])
  useFrame(() => {
    if (!rain && !dust && !sunlight && !fireflies) return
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
    if (dust || sunlight) {
      // The airflow evolves slowly. Share two samples per axis across the
      // lamp and sun, interpolating on frames between 100 ms boundaries.
      const tick = Math.floor(t * 10)
      if (tick !== wind.tick) {
        if (tick === wind.tick + 1) wind.start.set(wind.end)
        else sampleWind(wind.start, tick / 10, seeds)
        sampleWind(wind.end, (tick + 1) / 10, seeds)
        wind.tick = tick
      }
      const fraction = t * 10 - tick
      const breeze = dust ? draft(t) : 0
      seeds.forEach(([x, y, z, offset], i) => {
        const j = i * 3
        const dx = T.MathUtils.lerp(wind.start[j], wind.end[j], fraction)
        const dy = T.MathUtils.lerp(wind.start[j + 1], wind.end[j + 1], fraction)
        const dz = T.MathUtils.lerp(wind.start[j + 2], wind.end[j + 2], fraction)
        if (dust)
          motes.setXYZ(
            i,
            14 * x + 2.4 * breeze + 1.8 * dx,
            13 * y + 2.8 * dy,
            10 * z + 2 * dz,
          )
        if (!sunlight) return
        const px = -32 + x * 43 + 4 * dx
        const py = 31 + 27 * y + 4 * dy
        const pz = 17 + z * 22 + 3 * dz
        const paneX = px + pz * sun.x
        const paneY = py + pz * sun.y + 0.23 * paneX
        const glow =
          sun.z *
          (1 - T.MathUtils.smoothstep(Math.abs(paneX + 0.13 * paneY + 31), 45, 83)) *
          (1 - T.MathUtils.smoothstep(Math.abs(paneY - 9), 41, 82)) *
          (0.55 + 0.4 * Math.sin(t + offset))
        sunDust.positions.setXYZ(i, px, py, pz)
        sunDust.colors.setXYZ(i, glow, glow * 0.75, glow * 0.38)
      })
      if (sunlight) sunDust.positions.needsUpdate = sunDust.colors.needsUpdate = true
      if (dust) motes.needsUpdate = true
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
        visible={sunlight}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <primitive object={sunDust.positions} attach="attributes-position" />
          <primitive object={sunDust.colors} attach="attributes-color" />
        </bufferGeometry>
        <pointsMaterial
          map={glow}
          vertexColors
          transparent
          size={1.35}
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
      {rain && <Rain lightning={lightning} reduced={reduced} />}
    </>
  )
}
