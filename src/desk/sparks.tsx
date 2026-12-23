import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useImperativeHandle, useMemo, useRef } from 'react'
import * as T from 'three'
import { effects } from './render'

export type Burst = (at: T.Vector3, strength?: number) => void

// A bounded pool of glowing particles shared by taps and collisions.
export function Sparks({ ref, glow }: { ref: RefObject<Burst | null>; glow: T.Texture }) {
  const { invalidate } = useThree()
  const mesh = useRef<T.InstancedMesh>(null)
  const pool = useMemo(
    () =>
      Array.from({ length: 64 }, () => ({
        p: new T.Vector3(),
        v: new T.Vector3(),
        life: 0,
      })),
    [],
  )
  const scale = useMemo(() => new T.Vector3(), [])
  const matrix = useMemo(() => new T.Matrix4(), [])
  useImperativeHandle(
    ref,
    () =>
      (at, strength = 1) => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        let n = 0
        for (const spark of pool) {
          if (spark.life > 0) continue
          const a = n * 2.4
          const speed = strength * (8 + Math.random() * 16)
          spark.p.copy(at)
          spark.v.set(Math.cos(a) * speed, Math.sin(a) * speed + 8, Math.random() * speed)
          spark.life = 0.24 + Math.random() * 0.24
          if (++n === 16) break
        }
        invalidate()
      },
    [invalidate, pool],
  )
  useFrame(({ camera }, dt) => {
    const target = mesh.current
    if (!target) return
    let count = 0
    const t = Math.min(dt, 0.05)
    for (const spark of pool) {
      if (spark.life <= 0) continue
      spark.life = Math.max(0, spark.life - t)
      spark.v.y -= 55 * t
      spark.p.addScaledVector(spark.v, t)
      matrix.makeRotationFromQuaternion(camera.quaternion)
      matrix.scale(scale.setScalar(spark.life * 2.7))
      matrix.setPosition(spark.p)
      target.setMatrixAt(count++, matrix)
    }
    target.count = count
    if (count) {
      target.instanceMatrix.needsUpdate = true
      invalidate()
    }
  })
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, pool.length]}
      layers={effects}
      frustumCulled={false}
    >
      <planeGeometry />
      <meshBasicMaterial
        map={glow}
        color="#ffcb72"
        transparent
        depthWrite={false}
        blending={T.AdditiveBlending}
      />
    </instancedMesh>
  )
}
