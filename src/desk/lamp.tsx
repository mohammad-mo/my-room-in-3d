import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { effects } from './render'
import { lampSocket } from './tvarhand'
import type { workstation } from './workstation'

const sparkCount = 14

export function Lamp({
  light,
  on,
  late,
  outage,
  fault,
  reduce,
  dirty,
  layers,
}: {
  light: ReturnType<typeof workstation>['light']
  on: boolean
  late: boolean
  outage: boolean
  fault: number | null
  reduce: MediaQueryList
  dirty: RefObject<boolean>
  layers: T.Layers
}) {
  const source = useRef<T.PointLight>(null)
  const sparks = useRef<T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>>(null)
  const points = useMemo(() => new Float32Array(sparkCount * 6), [])
  const invalidate = useThree((s) => s.invalidate)
  const arcing = useRef(false)
  const { bulb, filament, sprite, center } = light

  useLayoutEffect(() => {
    if (!source.current || !sparks.current) return
    const broken = fault !== null
    arcing.current = broken && !outage && !reduce.matches
    sparks.current.visible = false
    bulb.color.set(broken ? '#423732' : on ? '#ffdb94' : '#e3b859')
    bulb.opacity = broken ? 0.46 : on ? 0.16 : 0.19
    bulb.emissiveIntensity = on ? (late ? 0.88 : 1.65) : 0
    sprite.material.opacity = late ? 0.48 : 0.72
    filament.color.set(outage || broken ? '#120f15' : on ? '#fffef3' : '#ce7227')
    sprite.visible = on
    source.current.intensity = on ? (late ? 2200 : 3800) : 0
    dirty.current = true
    invalidate()
  }, [bulb, filament, sprite, on, late, outage, fault, reduce, dirty, invalidate])

  useFrame(() => {
    const burst = sparks.current
    if (!arcing.current || fault === null || !source.current || !burst) return
    const t = reduce.matches ? 1 : (performance.now() - fault) / 1000
    // A blown filament flares, sputters once, then cools to black.
    const fade = 1 - T.MathUtils.smoothstep(t, 0.25, 0.54)
    const power = fade * (Math.exp(-16 * t) + 0.53 * Math.exp(-26 * Math.abs(t - 0.154)))
    source.current.intensity = power * (late ? 2900 : 4800)
    bulb.emissiveIntensity = power * 5
    sprite.visible = power > 0
    sprite.material.opacity = power
    filament.color.setRGB(0.006 + fade, 0.005 + power, 0.008 + power * 0.62)
    dirty.current = true
    arcing.current = burst.visible = fade > 0
    if (!burst.visible) return
    burst.material.opacity = fade
    const position = burst.geometry.attributes.position
    for (let i = 0; i < sparkCount; i++) {
      const angle = i * 2.4
      const speed = 29 + ((i * 17) % 32)
      for (let end = 0; end < 2; end++) {
        const age = Math.max(0, t - (i % 3) * 0.024 - end * 0.048)
        position.setXYZ(
          i * 2 + end,
          Math.cos(angle) * speed * age,
          (Math.sin(angle) * speed - 4) * age - 74 * age ** 2,
          1 + age * (i % 5) * 3,
        )
      }
    }
    position.needsUpdate = true
    invalidate()
  })
  return (
    <>
      {/* A faint outer halo scatters through dust around the hot bulb. */}
      <sprite
        visible={on && fault === null && !outage}
        position={center}
        scale={[63, 63, 1]}
        raycast={() => {}}
      >
        <spriteMaterial
          map={sprite.material.map}
          color="#ffb768"
          transparent
          opacity={late ? 0.09 : 0.15}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </sprite>
      <pointLight
        ref={source}
        layers={layers}
        position={center}
        color="#ff9a42"
        distance={111}
      />
      <lineSegments
        ref={sparks}
        position={lampSocket}
        layers={effects}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[points, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          transparent
          color="#ffd899"
          blending={T.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
    </>
  )
}
