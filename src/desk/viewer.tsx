import { OrbitControls, useTexture } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import {
  ArrowUpRight,
  Box,
  Layers,
  Maximize,
  Minimize,
  Monitor,
  Moon,
  Mouse,
  Pause,
  Play,
  Power,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as T from 'three'
import { coaster } from './coffee'
import { Media } from './media'
import { rounded } from './parts'
import { type Playback, powerDelay, usePlayback } from './playback'
import { DeskRenderer } from './render'
import { panelTilt, screenCenter } from './shelf'
import { Steam } from './steam'
import { workstation } from './workstation'
import '@fontsource-variable/dm-sans'
import './viewer.css'

const panMin = new T.Vector3(-80, 0, -44)
const panMax = new T.Vector3(80, 120, 40)

const views = [
  { label: 'Overview', icon: Box, yaw: -0.19, tilt: 0.36, height: 19 },
  { label: 'Front', icon: Monitor, yaw: 0, tilt: 0.16, height: 22 },
  { label: 'Top', icon: Layers, yaw: 0, tilt: 1.55, height: 0 },
]

function Director({
  view,
  onOrbit,
  watching,
}: {
  watching: boolean
  view: { index: number }
  onOrbit: () => void
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { size, camera, invalidate } = useThree()
  const transition = useRef<{
    from: T.Spherical
    to: T.Spherical
    start: T.Vector3
    end: T.Vector3
    started: number
  } | null>(null)
  const previous = useRef<{
    target: T.Vector3
    offset: T.Spherical
    distance: number
  } | null>(null)
  const mounted = useRef(false)
  const moving = useRef(false)
  const aspect = size.width / size.height
  const portrait = aspect < 1
  // Leave the corners clear for the camera controls on short landscape screens.
  const distance =
    Math.max(size.height < 550 ? 239 : 215, portrait ? 314 / aspect + 50 : 364 / aspect) +
    (view.index === 2 ? 34 : 0)
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    moving.current = false
    const preset = views[view.index]
    let end = new T.Vector3(0, preset.height, view.index === 2 ? 0 : -3)
    let to = new T.Spherical(distance, Math.PI / 2 - preset.tilt, preset.yaw)
    if (watching) {
      previous.current ??= {
        target: orbit.target.clone(),
        distance,
        offset: new T.Spherical().setFromVector3(
          camera.position.clone().sub(orbit.target),
        ),
      }
      end = screenCenter.clone()
      // Match the physical panel tilt. On phones frame the square movie
      // itself, allowing the unoccupied sides of the monitor to run offscreen.
      const height = Math.max(
        42,
        33 / aspect,
        Math.min(53, 76 / aspect),
        size.height < 550 ? 49 : 0,
      )
      to = new T.Spherical(
        height / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
        Math.PI / 2 - panelTilt,
        0,
      )
    } else if (previous.current) {
      end = previous.current.target
      to = previous.current.offset.clone()
      to.radius *= distance / previous.current.distance
      previous.current = null
    }
    if (
      !mounted.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      orbit.target.copy(end)
      camera.position.setFromSpherical(to).add(end)
      transition.current = null
      orbit.update()
      mounted.current = true
    } else {
      transition.current = {
        from: new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target)),
        to,
        start: orbit.target.clone(),
        end,
        started: performance.now() + (watching ? powerDelay : 0),
      }
    }
    invalidate()
  }, [camera, invalidate, view, distance, watching, aspect, size.height])
  useFrame(() => {
    const t = transition.current,
      orbit = controls.current
    if (!t || !orbit) return
    const progress = T.MathUtils.clamp((performance.now() - t.started) / 720, 0, 1)
    const k = T.MathUtils.smootherstep(progress, 0, 1)
    orbit.target.lerpVectors(t.start, t.end, k)
    camera.position
      .setFromSphericalCoords(
        T.MathUtils.lerp(t.from.radius, t.to.radius, k),
        T.MathUtils.lerp(t.from.phi, t.to.phi, k),
        T.MathUtils.lerp(t.from.theta, t.to.theta, k),
      )
      .add(orbit.target)
    orbit.update()
    if (progress === 1) transition.current = null
    invalidate()
  })
  return (
    <OrbitControls
      ref={controls}
      enabled={!watching}
      enablePan
      panSpeed={0.82}
      minPolarAngle={0.015}
      maxPolarAngle={1.51}
      minAzimuthAngle={-1.22}
      maxAzimuthAngle={1.22}
      minDistance={11}
      maxDistance={distance * 1.35}
      dampingFactor={0.125}
      rotateSpeed={0.48}
      onStart={() => {
        transition.current = null
        moving.current = true
      }}
      onChange={() => {
        controls.current?.target.clamp(panMin, panMax)
        if (moving.current) {
          moving.current = false
          onOrbit()
        }
      }}
    />
  )
}

function ContactShadows({ desk, shelf }: { desk: T.Texture; shelf: T.Texture }) {
  // ShapeGeometry takes UVs from the original XY points, so build the
  // coaster shadow in [0,1] before centering it on the felt.
  const padShape = useMemo(
    () => new T.ShapeGeometry(rounded(1, 1, 0.133, 0.5, 0.5)).translate(-0.5, -0.5, 0),
    [],
  )
  const [mat, pad] = useMemo(() => {
    // Reuse the corresponding area of the worktop bake on each piece of felt.
    function crop(x: number, z: number, width: number, depth: number) {
      const map = desk.clone()
      map.offset.set((80 + x - width / 2) / 160, (40 - z - depth / 2) / 80)
      map.repeat.set(width / 160, depth / 80)
      return map
    }
    return [crop(-6, 21, 89, 35), crop(coaster[0], coaster[2], 10, 10)]
  }, [desk])
  useEffect(
    () => () => {
      mat.dispose()
      pad.dispose()
      padShape.dispose()
    },
    [mat, pad, padShape],
  )
  return (
    <>
      {(
        [
          [desk, 0, 0.045, 0, 159.7, 79.7],
          [shelf, -3, 13.045, -27, 105.8, 22.8],
          [mat, -6, 0.445, 21, 88.9, 34.9],
          [pad, coaster[0], coaster[1] + 0.045, coaster[2], 9.87, 9.87],
        ] as const
      ).map(([map, x, y, z, w, d]) => (
        <mesh
          key={map.uuid}
          scale={[w, d, 1]}
          position={[x, y, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => {}}
        >
          {map === pad ? (
            <primitive object={padShape} attach="geometry" />
          ) : (
            <planeGeometry />
          )}
          <meshBasicMaterial
            alphaMap={map}
            transparent
            color="#09051a"
            depthWrite={false}
            opacity={0.88}
          />
        </mesh>
      ))}
    </>
  )
}

// The top of the invisible steam volume can project over the PS5.
// Give a visible object behind the mist first refusal for hover and click.
function targetName(e: ThreeEvent<MouseEvent>) {
  if (e.object.name !== 'steam') return e.object.name
  return (
    e.intersections.find(({ object }) => object.name !== 'steam')?.object.name ?? 'coffee'
  )
}

type DeskActions = {
  onReady: () => void
  toggleLamp: () => void
  playback: Playback
  swap: () => void
}
function Scene({
  day,
  lamp,
  swapped,
  onReady,
  toggleLamp,
  playback,
  swap,
}: DeskActions & { day: boolean; lamp: boolean; swapped: boolean }) {
  const [desk, shelf, cover, ink, atlas] = useTexture([
    '/desk-shadow.png',
    '/shelf-shadow.png',
    '/rdr2-cover.jpg',
    '/wall-ink.webp',
    '/bakedTexture3.jpg',
  ])
  const { m, clock, monitors, light, wall, led } = useMemo(() => {
    const map = cover.clone()
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const print = ink.clone()
    print.colorSpace = T.SRGBColorSpace
    print.anisotropy = 8
    return workstation(map, print, atlas)
  }, [cover, ink, atlas])
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const dirty = useRef(true)
  useEffect(() => {
    let id: number
    function tick() {
      clock.update()
      dirty.current = true
      invalidate()
      id = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 10)
    }
    tick()
    return () => {
      clearTimeout(id)
      m.dispose()
      light.sprite.material.dispose()
    }
  }, [clock, m, light, invalidate])
  useLayoutEffect(() => {
    dirty.current = true
    wall.color.set(day ? '#c2bbb3' : '#8c8987')
    light.bulb.color.set(lamp ? '#ffdb94' : '#b79271')
    light.bulb.emissiveIntensity = lamp ? 1.65 : 0
    light.filament.color.set(lamp ? '#fffef3' : '#7f4e34')
    light.sprite.visible = lamp
    invalidate()
  }, [light, lamp, invalidate, wall, day])
  const { phase } = playback
  useEffect(() => {
    if (phase !== 'off' || gl.domElement.title) {
      gl.domElement.title = ''
      gl.domElement.style.cursor = ''
    }
  }, [gl, phase])
  useLayoutEffect(() => {
    dirty.current = true
    const { screen, code, wallpaper, editorMap } = monitors
    screen.color.set(phase === 'off' ? '#ffffff' : '#000000')
    led.color.set(
      phase === 'off' ? '#293347' : phase === 'starting' ? '#328bff' : '#8bdfff',
    )
    screen.map = swapped ? editorMap : wallpaper
    code.map = swapped ? wallpaper : editorMap
    invalidate()
  }, [monitors, swapped, invalidate, phase, led])
  function pick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    if (e.delta > 5) return
    const name = targetName(e)
    if (name === 'lamp') toggleLamp()
    if (name === 'ps5') playback.power()
    if (phase !== 'off') {
      if (name === 'monitor') playback.toggleVideo()
      return
    }
    if (name === 'coffee') playback.greet()
    if (name === 'keyboard') playback.sample()
    if (name === 'monitor' || name === 'laptop') swap()
  }
  return (
    <>
      <ContactShadows desk={desk} shelf={shelf} />
      <DeskRenderer onReady={onReady} dirty={dirty} watching={phase !== 'off'} />
      <Steam day={day} />
      <Media playback={playback} glow={m.glow} />
      <hemisphereLight
        args={[
          day ? '#fff9f0' : '#c3d6e8',
          day ? '#e1e2f5' : '#a69b91',
          day ? 2.1 : 0.88,
        ]}
      />
      <directionalLight
        position={[90, 120, 54]}
        color={day ? '#fff2d6' : '#d1dff6'}
        intensity={day ? 2.14 : 1.04}
        castShadow
        shadow-autoUpdate={false}
        shadow-needsUpdate
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-107}
        shadow-camera-right={107}
        shadow-camera-top={98}
        shadow-camera-bottom={-98}
        shadow-camera-far={340}
        shadow-bias={-0.0002}
        shadow-normalBias={0.12}
        shadow-radius={7}
      />
      <pointLight
        position={[62.4, 42, -30]}
        intensity={lamp ? 3800 : 0}
        color="#ff9a42"
        distance={111}
      />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: This is a Three.js Group. The same actions have DOM buttons in DeskViewer. */}
      <primitive
        object={m.root}
        onClick={pick}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          const name = targetName(e)
          gl.domElement.style.cursor = name ? 'pointer' : ''
          if (name === 'coffee') {
            gl.domElement.title = "How you doin'?"
            return
          }
          if (name === 'ps5') {
            gl.domElement.title = 'Turn on PS5'
            return
          }
          if (phase !== 'off') {
            gl.domElement.title =
              name === 'monitor'
                ? phase === 'playing'
                  ? 'Pause video'
                  : 'Play video'
                : ''
            return
          }
          gl.domElement.title =
            name === 'lamp'
              ? 'Switch lamp'
              : name === 'keyboard'
                ? 'Play keyboard sample'
                : name
                  ? 'Swap screens'
                  : ''
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = ''
          gl.domElement.title = ''
        }}
      />
    </>
  )
}

export function DeskViewer() {
  const [ready, setReady] = useState(false)
  const playback = usePlayback()
  const { phase, playing, muted, stop } = playback
  const watching = phase !== 'off'
  useEffect(() => {
    if (!watching) return
    function onEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') stop()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [watching, stop])
  const [swapped, setSwapped] = useState(false)
  const toggleLamp = () => setLamp((v) => !v)
  const swap = () => setSwapped((v) => !v)
  const [day, setDay] = useState(true)
  const [lamp, setLamp] = useState(false)
  const [view, setView] = useState({ index: 0 })
  const [free, setFree] = useState(false)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const select = (index: number) => {
    setFree(false)
    setView({ index })
  }
  const audible = watching ? !muted : playing
  const audioLabel = watching
    ? muted
      ? 'Unmute video'
      : 'Mute video'
    : playing
      ? 'Pause ambience'
      : 'Play ambience'
  const Sound = audible ? Volume2 : VolumeX
  const Expand = full ? Minimize : Maximize
  return (
    <>
      <section
        className="desk-view"
        aria-label="Interactive 3D desk"
        aria-busy={!ready}
        inert={!ready}
      >
        <Canvas
          flat
          shadows="percentage"
          frameloop="demand"
          dpr={[1, 1.5]}
          gl={{ antialias: true }}
          camera={{ position: [0, 78, 185], fov: 31, near: 3.5, far: 2000 }}
        >
          <color attach="background" args={['#27203c']} />
          <Director watching={watching} view={view} onOrbit={() => setFree(true)} />
          <Scene
            onReady={() => setReady(true)}
            day={day}
            lamp={lamp}
            toggleLamp={toggleLamp}
            swap={swap}
            swapped={swapped}
            playback={playback}
          />
        </Canvas>
        <div className="shading" />
        <header>
          <div className="utilities">
            <div className="glass modes">
              {[Sun, Moon].map((Icon, i) => (
                <button
                  type="button"
                  key={i ? 'night' : 'day'}
                  aria-label={i ? 'Night' : 'Day'}
                  title={i ? 'Night' : 'Day'}
                  aria-pressed={i === Number(!day)}
                  onClick={() => {
                    setDay(!i)
                    setLamp(Boolean(i))
                  }}
                >
                  <Icon />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="glass"
              aria-label={audioLabel}
              title={audioLabel}
              onClick={playback.toggleSound}
            >
              <Sound />
            </button>
            {document.fullscreenEnabled && (
              <button
                type="button"
                className="glass"
                title={full ? 'Exit fullscreen' : 'Fullscreen'}
                aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
                onClick={() =>
                  full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                }
              >
                <Expand />
              </button>
            )}
          </div>
        </header>
        {!watching && (
          <div className="desk-actions">
            <button type="button" className="glass" onClick={playback.greet}>
              Play Joey’s greeting
            </button>
            <button type="button" className="glass" onClick={playback.power}>
              Turn on PS5
            </button>
            <button
              type="button"
              className="glass"
              aria-pressed={lamp}
              onClick={toggleLamp}
            >
              Desk lamp
            </button>
            <button type="button" className="glass" onClick={swap}>
              Swap screens
            </button>
            <button type="button" className="glass" onClick={playback.sample}>
              Play keyboard sample
            </button>
          </div>
        )}
        {watching ? (
          <footer className="cinema">
            <div className="glass angles">
              <button
                type="button"
                disabled={phase === 'starting'}
                onClick={playback.toggleVideo}
              >
                {phase === 'playing' ? <Pause /> : <Play />}
                {phase === 'starting'
                  ? 'Starting PS5…'
                  : phase === 'playing'
                    ? 'Pause video'
                    : phase === 'error'
                      ? 'Retry video'
                      : 'Play video'}
              </button>
              <i />
              <button type="button" onClick={stop}>
                <Power />
                Exit PS5
              </button>
            </div>
          </footer>
        ) : (
          <footer>
            <div className="gesture">
              <Mouse />
              Drag to rotate <span />{' '}
              <span className="scroll">
                Scroll to zoom<span className="pan"> · Right-drag to pan</span>
              </span>
              <span className="pinch">Pinch to zoom</span>
            </div>
            <nav className="glass angles" aria-label="Camera views">
              {views.map(({ icon: Icon, label }, i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={!free && view.index === i}
                  onClick={() => select(i)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
              <i />
              <button
                type="button"
                title="Reset view"
                aria-label="Reset view"
                onClick={() => select(0)}
              >
                <RotateCcw />
              </button>
            </nav>
            <a href="#room">
              Original room <ArrowUpRight />
            </a>
          </footer>
        )}
      </section>
      <div className="desk-loader" role="status" aria-hidden={ready}>
        Loading…
      </div>
    </>
  )
}
