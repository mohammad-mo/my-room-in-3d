import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { bringBusHome, findBus } from '../bus-mission'
import { playBusHorn } from '../car-audio'
import { SPAWN } from '../car-physics'
import { schoolBus } from '../desk/miniatures'
import { Model } from '../desk/model'
import { paint } from '../desk/textures'

const floor = SPAWN.y
const mirror = new T.Vector3(-4.15, floor, 2.95)
const door = new T.Vector3(3.33, floor, 3.34)

// Waypoints stay in the open aisle between the desk chair and the bed.
function trail(following: boolean) {
  const turns = following
    ? [mirror, [-3, 0.65], [1.82, 0.5], [2.86, 1.93], door]
    : [[SPAWN.x, -1.05], [-2.8, 0.75], mirror]
  const path = new T.CatmullRomCurve3(
    turns.map((p) => (p instanceof T.Vector3 ? p : new T.Vector3(p[0], floor, p[1]))),
  )
  return path.getSpacedPoints(Math.ceil(path.getLength() / 0.68)).slice(0, -1)
}

function makeBus() {
  const m = new Model()
  schoolBus(m, [0, 0, 0], 0)
  m.batch()
  m.root.scale.setScalar(0.066)
  m.root.rotation.y = -2.7
  m.root.position.copy(mirror)
  // The original room uses baked light. Light only the miniature.
  for (const mesh of m.root.children) {
    if (mesh instanceof T.Mesh && mesh.material instanceof T.MeshStandardMaterial) {
      mesh.material.emissive.copy(mesh.material.color).multiplyScalar(0.47)
    }
  }
  return m
}

function starMap() {
  return paint(96, 96, (c) => {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 17 : 40
      c.lineTo(48 + Math.sin((i * Math.PI) / 5) * r, 48 - Math.cos((i * Math.PI) / 5) * r)
    }
    c.closePath()
    c.lineJoin = 'round'
    c.lineWidth = 7
    c.strokeStyle = '#ffae27'
    c.stroke()
    c.fillStyle = '#ffef8a'
    c.fill()
  })
}

export function BusRescue({
  carRef,
  following,
}: {
  carRef: RefObject<T.Object3D | null>
  following: boolean
}) {
  const bus = useMemo(makeBus, [])
  const star = useMemo(starMap, [])
  const stars = useMemo(() => trail(following), [following])
  const beacons = useRef<T.Group>(null)
  const lights = useRef<T.Group>(null)
  const portal = useRef<T.Group>(null)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  const car = useMemo(() => new T.Vector3(), [])
  const state = useRef({ nextHorn: 1.6, path: [] as T.Vector3[], arrival: 0 })
  useEffect(
    () => () => {
      bus.dispose()
      star.dispose()
    },
    [bus, star],
  )

  useFrame(({ clock }, delta) => {
    if (!carRef.current || !lights.current) return
    const t = clock.elapsedTime
    const s = state.current
    const toy = bus.root
    carRef.current.getWorldPosition(car)
    const motion = reduced.matches ? 0 : 1
    beacons.current?.children.forEach((point, i) => {
      point.position.y = floor + 0.18 + motion * 0.045 * Math.sin(t * 3 - i)
    })
    if (!following) {
      const distance = car.distanceTo(mirror)
      const pulse = t - (s.nextHorn - 3.1)
      lights.current.visible =
        reduced.matches ||
        (pulse >= 0 && pulse < 0.14) ||
        (pulse > 0.235 && pulse < 0.525)
      if (distance < 1.12 || t >= s.nextHorn) {
        playBusHorn(distance)
        s.nextHorn = t + 3.1
      }
      if (distance < 1.12) findBus()
      return
    }
    lights.current.visible = true
    // Trace the route actually driven, leaving a car length of space.
    // Rejoining after a reload or respawn starts the convoy on the bed.
    if (car.y < floor + 0.1) car.y = floor
    const last = s.path.at(-1)
    if (!last || last.distanceTo(car) > 2.5) {
      s.path.length = 0
      if (toy.position.distanceTo(car) > 2.5) {
        toy.position.copy(car)
        toy.position.z -= 0.84
        toy.rotation.y = Math.PI / 2
      }
      s.path.push(toy.position.clone())
    }
    if (!last || last.distanceTo(car) > 0.055) s.path.push(car.clone())
    let length = 0
    for (let i = s.path.length - 1; i > 0; i--) {
      length += s.path[i].distanceTo(s.path[i - 1])
      if (length > 0.88) {
        s.path.splice(0, i - 1)
        break
      }
    }
    if (portal.current) portal.current.rotation.z = t * 0.45 * motion
    if (!s.arrival && car.distanceTo(door) < 0.78) s.arrival = t
    const target = s.arrival ? door : s.path[0]
    const dx = target.x - toy.position.x,
      dz = target.z - toy.position.z
    if (Math.hypot(dx, dz) > 0.005) {
      const angle = Math.atan2(dz, -dx) - toy.rotation.y
      toy.rotation.y +=
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-11 * delta))
    }
    toy.position.lerp(target, 1 - Math.exp(-18 * delta))
    toy.position.y = Math.max(floor, toy.position.y)
    // On tight turns the car can back into its own trail. Give it room.
    const gap = Math.hypot(toy.position.x - car.x, toy.position.z - car.z)
    if (!s.arrival && gap < 0.76 && gap > 0) {
      toy.position.x = car.x + ((toy.position.x - car.x) * 0.76) / gap
      toy.position.z = car.z + ((toy.position.z - car.z) * 0.76) / gap
    }
    if (s.arrival) {
      const elapsed = t - s.arrival
      toy.scale.setScalar(
        0.066 * (1 - motion * T.MathUtils.smoothstep(elapsed, 0.26, 0.65)),
      )
      if (portal.current && motion) portal.current.scale.setScalar(1 + elapsed * 0.42)
      if (elapsed > 0.66 || reduced.matches) bringBusHome()
    }
  })

  return (
    <>
      <primitive object={bus.root}>
        <group ref={lights}>
          {[-1, 1].map((side) => (
            <sprite key={side} position={[-5.74, 2.27, 1.78 * side]} scale={5}>
              <spriteMaterial
                map={bus.glow}
                color="#ffdf94"
                transparent
                depthWrite={false}
                blending={T.AdditiveBlending}
              />
            </sprite>
          ))}
        </group>
        <mesh position={[0, 0.04, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[15, 9]} />
          <meshBasicMaterial
            map={bus.glow}
            transparent
            opacity={0.75}
            depthWrite={false}
            color="#190f22"
          />
        </mesh>
      </primitive>
      <group ref={beacons}>
        {stars.map((p) => (
          <sprite key={`${p.z},${p.x}`} position={p} scale={0.19}>
            <spriteMaterial map={star} transparent depthWrite={false} />
          </sprite>
        ))}
      </group>
      {following && (
        <group ref={portal} position={[door.x, floor + 0.65, door.z]}>
          <mesh>
            <torusGeometry args={[0.65, 0.038, 10, 64]} />
            <meshBasicMaterial color="#ffdc70" />
          </mesh>
          <sprite scale={2.6}>
            <spriteMaterial
              map={bus.glow}
              color="#ffbc5f"
              transparent
              depthWrite={false}
              blending={T.AdditiveBlending}
            />
          </sprite>
          {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((angle) => (
            <sprite
              key={angle}
              position={[0.65 * Math.cos(angle), 0.65 * Math.sin(angle), 0]}
              scale={0.2}
            >
              <spriteMaterial map={star} transparent depthWrite={false} />
            </sprite>
          ))}
        </group>
      )}
    </>
  )
}
