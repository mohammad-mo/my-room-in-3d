import { useFrame, useThree } from '@react-three/fiber'
import { FastForward, Trophy } from 'lucide-react'
import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import * as T from 'three'
import { coaster, coffeeHeight } from './coffee'
import { busPosition, busYaw } from './miniatures'
import type { Playback } from './playback'
import { effects } from './render'
import { paint } from './textures'
import './domino.css'

// Milliseconds from the fifth tap. Use the same timeline for sound, props and camera.
const at = {
  spill: 0,
  impact: 1950,
  terminal: 2550,
  shelf: 3930,
  drive: 4640,
  panic: 5700,
  wide: 6090,
  short: 6830,
  console: 7630,
  dark: 8680,
  notify: 10680,
  recover: 12900,
  done: 14500,
}
type Cue = keyof typeof at
const cues = Object.keys(at) as Cue[]
type Run = { alternate: boolean; reduced: boolean }
const achievement = 'desk.controlled-chaos'

export function useDomino(playback: Playback, panic: () => void, away: boolean) {
  const [run, setRun] = useState<Run | null>(null)
  const [{ cue, start: beatStart }, setBeat] = useState<{ cue: Cue; start: number }>({
    cue: 'spill',
    start: 0,
  })
  const [unlocked, setUnlocked] = useState(false)
  const cooldown = useRef(0)
  const earned = useRef(false)
  function start() {
    const now = performance.now()
    if (run || now < cooldown.current) return false
    try {
      earned.current ||= localStorage.getItem(achievement) === '1'
    } catch {
      /* Storage is optional. */
    }
    cooldown.current = Infinity
    setBeat({ cue: 'spill', start: now })
    setRun({
      alternate: earned.current && Math.random() < 0.2,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    return true
  }
  const finish = useCallback(() => {
    cooldown.current = performance.now() + 30000
    setRun(null)
  }, [])
  const advance = useEffectEvent((next: Cue) => {
    setBeat({ cue: next, start: performance.now() })
    switch (next) {
      case 'impact':
        playback.sample(new T.Vector3(8, 1.7, 20))
        break
      case 'drive':
        if (!away) playback.honk()
        break
      case 'panic':
        panic()
        playback.squeak(false, true)
        break
      case 'short':
        playback.zap()
        playback.stage?.buzz()
        break
      case 'console':
        void playback.cue('pad')
        playback.stage?.beep(0.12)
        break
      case 'notify':
        void playback.cue('phone')
        break
      case 'recover':
        playback.greet()
        break
      case 'done':
        finish()
        if (!earned.current) {
          earned.current = true
          setUnlocked(true)
          try {
            localStorage.setItem(achievement, '1')
          } catch {
            /* Private browsing. */
          }
        }
        break
    }
  })
  useLayoutEffect(() => {
    if (!run) return
    // Schedule one cue at a time so a slow frame can't collapse the whole
    // scene (or the two seconds of silence) into one React update.
    const next = cues[cues.indexOf(cue) + 1]
    const id = window.setTimeout(() => advance(next), at[next] - at[cue])
    return () => clearTimeout(id)
  }, [run, cue])
  useEffect(() => {
    if (!run) return
    function cancel(event: Event) {
      if (document.hidden || (event instanceof KeyboardEvent && event.key === 'Escape'))
        finish()
    }
    window.addEventListener('keydown', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      document.removeEventListener('visibilitychange', cancel)
    }
  }, [run, finish])
  useEffect(() => {
    if (!unlocked) return
    const id = window.setTimeout(() => setUnlocked(false), 4200)
    return () => clearTimeout(id)
  }, [unlocked])
  const phone = !!run && (cue === 'dark' || cue === 'notify')
  const shot: 'desk' | 'shelf' | 'wide' | 'laptop' | null =
    !run || cue === 'recover' || phone
      ? null
      : run.reduced
        ? 'wide'
        : at[cue] < at.terminal
          ? 'desk'
          : cue === 'terminal'
            ? 'laptop'
            : at[cue] < at.wide
              ? 'shelf'
              : 'wide'
  return {
    run,
    start,
    shot,
    phone,
    cue,
    unlocked,
    skip: finish,
    terminal: !!run && at[cue] >= at.terminal && at[cue] < at.dark,
    origin: beatStart - at[cue],
    fault: run && cue === 'short' ? beatStart : null,
    power: !!run && cue === 'console',
  }
}
export type Domino = ReturnType<typeof useDomino>

export function DominoOverlay({ domino }: { domino: Domino }) {
  const { run, cue, skip, unlocked } = domino
  if (!run)
    return unlocked ? (
      <div className="domino-award" role="status">
        <Trophy size={22} />
        <div>
          <small>Achievement unlocked</small>Controlled Chaos
        </div>
      </div>
    ) : null
  return (
    <div className="domino" data-domino={cue}>
      <div className="domino-shade" />
      {cue === 'notify' && (
        <div className="domino-message" role="status">
          <small>
            <i /> Nothing Phone (1) <span>now</span>
          </small>
          {run.alternate
            ? 'Have you tried turning the coffee off and on again?'
            : 'Mohammad, what have you done? 💀'}
        </div>
      )}
      <button type="button" onClick={skip} aria-label="Skip chain reaction">
        Skip <FastForward size={14} />
      </button>
    </div>
  )
}

// Momentary boot screen only. Avoid starting a video or changing the game state.
export function bootScreen() {
  return paint(1024, 432, (c) => {
    const glow = c.createRadialGradient(512, 254, 15, 512, 254, 495)
    glow.addColorStop(0, '#1c68b8')
    glow.addColorStop(0.52, '#0a285a')
    glow.addColorStop(1, '#020613')
    c.fillStyle = glow
    c.fillRect(0, 0, 1024, 432)
    for (let i = 0; i < 32; i++) {
      c.beginPath()
      c.moveTo(-20, 220 + i * 2)
      c.bezierCurveTo(285, 120 + i * 4, 630, 550 - i * 6, 1050, 182 - i * 3)
      c.strokeStyle = 'rgba(121,208,255,0.22)'
      c.stroke()
    }
    c.strokeStyle = '#e3f6ff'
    c.shadowColor = '#88daff'
    c.shadowBlur = 22
    c.lineWidth = 10
    c.lineCap = 'round'
    c.beginPath()
    c.arc(512, 198, 51, -1, Math.PI + 1)
    c.moveTo(512, 135)
    c.lineTo(512, 190)
    c.stroke()
  })
}

// The batches are already in desk coordinates. Pivot them about their real
// contact points and return each batch to its original render pass on exit.
export function DominoMotion({
  root,
  dirty,
  run,
  origin,
  glow,
  stage,
}: {
  root: T.Group
  dirty: RefObject<boolean>
  run: Run
  origin: number
  glow: T.Texture
  stage: Playback['stage']
}) {
  const invalidate = useThree((s) => s.invalidate)
  const drops = useRef<T.Group>(null)
  const mouseShadow = useRef<T.Mesh>(null)
  const busShadow = useRef<T.Mesh>(null)
  const pool = useRef<T.Group>(null)
  useLayoutEffect(() => {
    invalidate()
  })
  const update = useRef<(t: number) => void>(null)
  useLayoutEffect(() => {
    const parts = (name: string) =>
      root.children.filter(
        (o) => o.name === name && o instanceof T.Mesh && o.material.visible,
      )
    const cup = parts('coffee').filter(
        (o) => o instanceof T.Mesh && o.material.name !== 'espresso',
      ),
      mouse = parts('mouse'),
      bus = parts('school-bus'),
      pad = parts('controller')
    const badge = root.getObjectByName('bus-badge')
    const pivot = new T.Vector3(...busPosition)
    const offset = new T.Vector3()
    const original = [...cup, ...mouse, ...bus, ...pad].map((o) => ({
      o,
      mask: o.layers.mask,
    }))
    if (!run.reduced) for (const { o } of original) o.layers.set(1)
    dirty.current = true
    const smooth = T.MathUtils.smoothstep
    update.current = (t) => {
      const tilt = run.reduced
        ? 0
        : Math.sin(t * 0.022) * 0.065 * smooth(t, 100, 650) * (1 - smooth(t, 780, 1160))
      for (const part of cup) {
        part.rotation.z = tilt
        part.position.x = coaster[0] * (1 - Math.cos(tilt)) + coaster[1] * Math.sin(tilt)
        part.position.y =
          coaster[1] * (1 - Math.cos(tilt)) -
          coaster[0] * Math.sin(tilt) +
          3.6 * Math.abs(tilt)
      }
      if (drops.current)
        for (const [i, drop] of drops.current.children.entries()) {
          const u = (t - 760 - i * 38) / 475
          drop.visible = !run.reduced && u >= 0 && u < 1
          if (drop.visible)
            drop.position.set(
              coaster[0] + 4 + u * (10 + (i % 3)),
              (coffeeHeight + coaster[1]) * (1 - u) + 14 * u * (1 - u),
              coaster[2] - 1.5 - u * (2 + (i % 4)),
            )
        }
      pool.current?.scale.setScalar(
        run.reduced ? Number(t >= at.impact) : smooth(t, 1200, 1640),
      )
      if (run.reduced) return
      // The mouse's left edge starts at x=23.9, the keyboard ends at x=9.
      const slide = smooth(t, 1260, at.impact) - 0.115 * smooth(t, at.impact, 2180)
      for (const part of mouse) part.position.set(-14.9 * slide, 0, 3.8 * slide)
      if (mouseShadow.current)
        mouseShadow.current.position.set(27 - 14.9 * slide, 0.452, 16.3 + 3.8 * slide)
      const drive = smooth(t, at.drive, at.panic + 200)
      const yaw = -busYaw * smooth(drive, 0, 0.42)
      offset.set(-14.7 * drive, 0, 2.4 * smooth(drive, 0, 0.44))
      for (const part of bus) {
        part.rotation.y = yaw
        part.position
          .copy(pivot)
          .applyQuaternion(part.quaternion)
          .negate()
          .add(pivot)
          .add(offset)
      }
      if (busShadow.current) {
        busShadow.current.visible = !!bus[0]?.visible
        busShadow.current.position.copy(pivot).add(offset).y += 0.06
        busShadow.current.rotation.z = busYaw + yaw
      }
      if (badge?.visible && badge.position.x !== pivot.x + offset.x) {
        badge.position.copy(pivot).add(offset)
        badge.rotation.y = busYaw + yaw
        dirty.current = true
      }
      if (stage) stage.bus.position.copy(pivot).add(offset).y += 2.3
      const age = t - at.console
      const rumble = smooth(age, 0, 140) * (1 - smooth(age, 640, 1040))
      for (const part of pad)
        part.position.set(
          0.36 * rumble * Math.sin(age * 0.101),
          0.11 * rumble * Math.abs(Math.sin(age * 0.066)),
          0,
        )
    }
    invalidate()
    return () => {
      update.current = null
      for (const { o, mask } of original) {
        o.layers.mask = mask
        o.rotation.set(0, 0, 0)
        o.position.set(0, 0, 0)
      }
      if (badge) {
        badge.position.copy(pivot)
        badge.rotation.y = busYaw
      }
      if (stage) stage.bus.position.copy(pivot).y += 2.3
      dirty.current = true
      invalidate()
    }
  }, [root, dirty, invalidate, run, stage])
  useFrame(() => {
    const elapsed = performance.now() - origin
    update.current?.(elapsed)
    if (
      !run.reduced &&
      (elapsed < 2200 ||
        (elapsed >= at.drive && elapsed < at.panic + 200) ||
        (elapsed >= at.console && elapsed < at.dark))
    )
      invalidate()
  })
  return (
    <>
      {!run.reduced && (
        <>
          <mesh ref={mouseShadow} layers={effects} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[11, 18]} />
            <meshBasicMaterial
              map={glow}
              color="#09051a"
              transparent
              depthWrite={false}
            />
          </mesh>
          <mesh ref={busShadow} layers={effects} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[19, 9]} />
            <meshBasicMaterial
              map={glow}
              color="#09051a"
              transparent
              depthWrite={false}
            />
          </mesh>
        </>
      )}
      <group ref={drops}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <mesh key={i} layers={effects} visible={false}>
            <sphereGeometry args={[0.14 + (i % 3) * 0.065, 10, 8]} />
            <meshStandardMaterial color="#522610" roughness={0.14} />
          </mesh>
        ))}
      </group>
      <group ref={pool} position={[-46, 0.447, 23]} scale={0} rotation-y={0.28}>
        {[
          [0, 0, 3.15, 1.8],
          [-2.2, -0.6, 1.75, 1.15],
          [1.8, 0.95, 1.25, 1.1],
          [3.75, -0.7, 0.52, 0.46],
          [4.8, 0.1, 0.24, 0.23],
        ].map(([x, z, w, d]) => (
          <mesh key={x} layers={effects} position={[x, 0, z]} scale={[w, 0.08, d]}>
            <sphereGeometry args={[1, 24, 10]} />
            <meshStandardMaterial color="#4d2413" roughness={0.12} />
          </mesh>
        ))}
      </group>
    </>
  )
}
