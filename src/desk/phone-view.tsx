import { Html } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { ArrowUpRight, CodeXml, Mail } from 'lucide-react'
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as T from 'three'
import { nothingPhone, type PhoneView, phoneCenter, phoneTilt } from './phone'
import type { Playback } from './playback'
import { effects } from './render'

const notificationInterval = 5 * 60 * 1000
const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
})

function PhoneScreen({ greeting }: { greeting: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setTimeout(
      () => setNow(new Date()),
      60010 - (now.getTime() % 60000),
    )
    return () => window.clearTimeout(id)
  }, [now])
  return (
    <nav className="phone-screen" aria-label="Social profiles">
      <time>{time.format(now)}</time>
      <div>
        {greeting && <span className="phone-welcome">{greeting}</span>}
        <a href="https://github.com/mohammad-mo" target="_blank" rel="noreferrer">
          <CodeXml />
          GitHub
          <ArrowUpRight />
        </a>
        <a
          href="https://www.linkedin.com/in/mohammad-mohammadi-7a65a820a/"
          target="_blank"
          rel="noreferrer"
        >
          <b aria-hidden="true">in</b>LinkedIn
          <ArrowUpRight />
        </a>
        <a href="mailto:mohammadmahone@gmail.com">
          <Mail />
          Email
          <ArrowUpRight />
        </a>
      </div>
    </nav>
  )
}

const lifted = new T.Quaternion().setFromEuler(new T.Euler(-phoneTilt, 0, 0))
type Pose = { position: T.Vector3; quaternion: T.Quaternion }

export function Phone({
  dock,
  greeting,
  view,
  glyphs,
  outage,
  quiet,
  stage,
  dirty,
  onTap,
}: {
  greeting: string
  dock: Pose
  view: PhoneView
  outage: boolean
  quiet: boolean
  stage: Playback['stage']
  glyphs: boolean
  dirty: RefObject<boolean>
  onTap: () => void
}) {
  const { m, glyph, bloom, hit } = useMemo(nothingPhone, [])
  const holder = useRef<T.Group>(null)
  const shade = useRef<T.MeshBasicMaterial>(null)
  const invalidate = useThree((s) => s.invalidate)
  const narrow = useThree((s) => s.size.width < 630)
  useLayoutEffect(() => {
    // Leave room for a fingertip when the desk is scaled down in portrait.
    hit.scale.set(
      narrow && view === 'docked' ? 1.65 : 1,
      narrow && view === 'docked' ? 1.25 : 1,
      1,
    )
  }, [hit, narrow, view])
  const animation = useRef<{
    start: number
    from: number
    spin: number
    light: number
    targetLight: number
    duration: number
  } | null>(null)
  const progress = useRef(0)
  const spill = useRef<T.SpriteMaterial>(null)
  const pulse = useRef<number | null>(null)
  const notify = useEffectEvent(() => {
    pulse.current = performance.now()
    if (stage?.listener.context.state === 'running') void stage.cue('phone', 0.48)
    invalidate()
  })
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number
    function schedule() {
      clearInterval(timer)
      pulse.current = null
      invalidate()
      if (glyphs && view !== 'front' && !quiet && !document.hidden && !reduce.matches)
        timer = window.setInterval(() => notify(), notificationInterval)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    reduce.addEventListener('change', schedule)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', schedule)
      reduce.removeEventListener('change', schedule)
    }
  }, [glyphs, view, quiet, invalidate])
  useEffect(() => () => m.dispose(), [m])
  useLayoutEffect(() => {
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    animation.current = {
      start: performance.now(),
      from: progress.current,
      spin: m.root.rotation.y,
      light: glyph.emissiveIntensity,
      targetLight: outage ? 3 : view === 'back' && glyphs ? 1.8 : 0,
      duration:
        instant || (view === 'docked' && progress.current === 0)
          ? 0
          : progress.current !== Number(view !== 'docked')
            ? 720
            : m.root.rotation.y !== (view === 'back' ? Math.PI : 0)
              ? 540
              : 230,
    }
    invalidate()
  }, [outage, view, glyphs, glyph, m, invalidate])
  useFrame(() => {
    const a = animation.current
    if (!holder.current || !shade.current || !spill.current) return
    if (!a) {
      const seconds =
        pulse.current === null ? 2.4 : (performance.now() - pulse.current) / 1000
      const breath = seconds >= 2.4 ? 0 : Math.sin((Math.PI * seconds) / 2.4) ** 2
      // The rear LEDs throw a dim, cool halo behind the handset on its stand.
      spill.current.opacity = view === 'docked' ? (outage ? 0.7 : breath * 0.58) : 0
      const light = (outage ? 3 : view === 'back' && glyphs ? 1.8 : 0) + breath * 1.35
      glyph.emissiveIntensity = light
      bloom.opacity = Math.min(1, light * 0.36)
      bloom.visible = light > 0
      if (pulse.current !== null) {
        if (seconds >= 2.4) pulse.current = null
        else invalidate()
      }
      return
    }
    spill.current.opacity = 0
    const t = a.duration
      ? T.MathUtils.smootherstep(performance.now() - a.start, 0, a.duration)
      : 1
    progress.current = T.MathUtils.lerp(a.from, Number(view !== 'docked'), t)
    const lift = progress.current
    holder.current.position.lerpVectors(dock.position, phoneCenter, lift)
    holder.current.position.y += Math.sin(Math.PI * lift) * 3.3
    holder.current.quaternion.slerpQuaternions(dock.quaternion, lifted, lift)
    m.root.rotation.y = T.MathUtils.lerp(a.spin, view === 'back' ? Math.PI : 0, t)
    shade.current.opacity = 0.69 * lift
    shade.current.visible = lift > 0
    glyph.emissiveIntensity = T.MathUtils.lerp(a.light, a.targetLight, t)
    bloom.opacity = glyph.emissiveIntensity * 0.36
    bloom.visible = bloom.opacity > 0
    dirty.current = true
    if (t < 1) invalidate()
    else animation.current = null
  })
  return (
    <>
      <mesh
        position={[30, 16.9, 8]}
        rotation-x={-phoneTilt}
        renderOrder={90}
        raycast={() => {}}
      >
        <planeGeometry args={[240, 160]} />
        <meshBasicMaterial
          ref={shade}
          color="#0b081b"
          transparent
          depthWrite={false}
          visible={false}
        />
      </mesh>
      <group ref={holder}>
        <sprite
          layers={effects}
          position={[0, 0, -1.15]}
          scale={[18, 28, 1]}
          raycast={() => {}}
        >
          <spriteMaterial
            ref={spill}
            transparent
            opacity={0}
            map={m.glow}
            color="#b4e1ff"
            depthWrite={false}
            blending={T.AdditiveBlending}
          />
        </sprite>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: The desk also provides keyboard accessible controls. */}
        <primitive
          object={m.root}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation()
            if (e.delta <= 5) onTap()
          }}
          onPointerMove={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation()
            const canvas = e.nativeEvent.target as HTMLCanvasElement
            canvas.style.cursor = 'pointer'
            canvas.title =
              view === 'docked'
                ? 'Nothing Phone (1)'
                : view === 'front'
                  ? 'Flip phone'
                  : 'Toggle Glyph lights'
          }}
          onPointerOut={(e: ThreeEvent<PointerEvent>) => {
            const canvas = e.nativeEvent.target as HTMLCanvasElement
            canvas.style.cursor = ''
            canvas.title = ''
          }}
        >
          {view === 'front' && (
            <Html
              transform
              position={[0, 0, 0.443]}
              distanceFactor={8}
              pointerEvents="none"
              zIndexRange={[1, 1]}
            >
              <PhoneScreen greeting={greeting} />
            </Html>
          )}
        </primitive>
      </group>
    </>
  )
}
