import { OrbitControls, useGLTF } from '@react-three/drei'
import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useLoader,
  useThree,
} from '@react-three/fiber'
import {
  ArrowUpRight,
  Box,
  FlipHorizontal,
  KeyRound,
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
  X,
  Zap,
} from 'lucide-react'
import {
  type ComponentRef,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as T from 'three'
import { takeHomecoming, turnRoomKey, useBusStage } from '../bus-mission'
import { draft } from './airflow'
import { ArcadeBar, PlayablePad } from './arcade'
import { Air } from './atmosphere'
import { coaster } from './coffee'
import { DeveloperVision, VisionMarkers } from './developer-vision'
import { discSeated, feedStart, insertionDuration } from './disc'
import {
  type Discoveries,
  type Focus,
  files,
  Paper,
  useDiscoveries,
  useDisplays,
} from './discoveries'
import { bootScreen, type Domino, DominoMotion, DominoOverlay, useDomino } from './domino'
import { Atmosphere, FocusControls, MicrophoneOffer } from './extra-controls'
import { Feedback } from './feedback'
import { Guestbook } from './guestbook'
import { Lamp } from './lamp'
import { Media } from './media'
import { switches, useMonitorSleep, usePreference, useVisit } from './memory'
import { busPosition } from './miniatures'
import { sleepingPanel } from './monitor'
import { rounded } from './parts'
import { type PhoneView, phoneCenter, phoneTilt } from './phone'
import { Phone } from './phone-view'
import { type Playback, powerDelay, usePlayback } from './playback'
import { warmMedia } from './preload'
import { DeskRenderer } from './render'
import { panelTilt, screenCenter } from './shelf'
import { SlidingMouse } from './sliding-mouse'
import { type Burst, Sparks } from './sparks'
import { Steam } from './steam'
import { Storm } from './storm'
import { SunsetRun } from './sunset-run'
import {
  type Jump,
  joeyCard,
  ShelfEffects,
  type Toy,
  thoughtCard,
  thoughts,
} from './surprises'
import { VolumeKnob } from './volume'
import { workstation } from './workstation'
import Zorin from './zorin'
import '@fontsource-variable/dm-sans'
import './viewer.css'
import './extras.css'
import { useSun } from './sunlight'

// Load source images without eagerly uploading them. The 4K Blender atlas
// is only read by a canvas for the mug print, and other maps use tiled clones.
const deskTextures = [
  '/desk-shadow.png',
  '/shelf-shadow.png',
  '/rdr2-cover.jpg',
  '/wall-ink.webp',
  '/bakedTexture3.jpg',
  '/shelf-empty.png',
  '/desk-grain.webp',
  '/desk-weave.webp',
  '/desk-plaster.webp',
  '/desk-brushed.webp',
  '/desk-wallpaper.png',
  '/mouse-shadow.png',
  '/desk-light.png',
]

// The moving cones and liquid share the room lights but redraw separately
// from the cached desk during animation.
const roomLights = new T.Layers()
roomLights.enable(1)
const powerWhite = new T.Color(0xffffff)

type ScreenLayout = 'desktop' | 'swapped' | 'editor'
const hints: Record<string, string> = {
  coffee: "Refill coffee · How you doin'?",
  keyboard: 'Play typing sound',
  mouse: 'Drag to slide · Tap to click',
  mic: 'Tap microphone · Live spectrum',
  notes: 'Desk guestbook',
  glasses: 'Wear glasses · Developer Vision',
  insert: 'Insert Red Dead Redemption II disc',
  monitor: 'Swap screens',
  volume: 'Drag up or right to raise speaker volume',
  laptop: 'Open Zorin OS',
  bus: 'Honk the school bus',
  figure: 'Jump · Double-tap for mischief',
  plush: 'Jump · Double-tap for mischief',
  ps5: 'Turn on PS5',
  controller: 'Play Sunset Run · PS5 controller',
  lamp: 'Switch lamp',
}

const panMin = new T.Vector3(-80, 0, -44)
const panMax = new T.Vector3(80, 120, 40)

const views = [
  { label: 'Overview', icon: Box, yaw: -0.19, tilt: 0.36, height: 19 },
  { label: 'Front', icon: Monitor, yaw: 0, tilt: 0.16, height: 22 },
  { label: 'Top', icon: Layers, yaw: 0, tilt: 1.55, height: 0 },
]

function Director({
  shot,
  focus,
  view,
  onOrbit,
  inspecting,
  inserting,
  watching,
  drawerOpen,
}: {
  shot: Domino['shot']
  focus: Focus
  inspecting: boolean
  drawerOpen: boolean
  inserting: boolean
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
    // Keep the upper drawer pull above the gesture hints on wide screens.
    if (view.index === 0) end.y = Math.min(end.y, 8 + (distance - 215) * 0.2)
    let to = new T.Spherical(distance, Math.PI / 2 - preset.tilt, preset.yaw)
    if (watching || inspecting || drawerOpen || focus || shot) {
      previous.current ??= {
        target: orbit.target.clone(),
        distance,
        offset: new T.Spherical().setFromVector3(
          camera.position.clone().sub(orbit.target),
        ),
      }
      if (shot) {
        const [x, y, z, width, height, tilt, yaw] = {
          desk: [-22, 6, 18, 119, 62, 0.64, 0.04],
          laptop: [54, 26, -4, 64, 43, 0.26, -0.43],
          shelf: [-7, 20, -19, 101, 49, 0.32, 0.1],
          wide: [0, 20, 0, 191, 94, 0.31, 0.08],
        }[shot]
        end.set(x, y, z)
        to = new T.Spherical(
          Math.max(height, width / aspect) / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - tilt,
          yaw,
        )
      } else if (drawerOpen) {
        end.set(-58, -14.5, 58)
        const height = Math.max(50, 46 / aspect, size.height < 550 ? 60 : 0)
        to = new T.Spherical(
          height / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          0.35,
          0,
        )
      } else if (focus === 'arcade') {
        const height = Math.max(76, 74 / aspect)
        end = screenCenter.clone()
        end.y -= height * (aspect < 0.72 ? 0.15 : 0.205)
        to = new T.Spherical(
          height / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - panelTilt,
          0,
        )
      } else if (focus === 'ticket' || focus === 'home') {
        end.set(...busPosition)
        const home = focus === 'home'
        if (home) end.y += 3
        const width = home ? 15 : 13
        to = new T.Spherical(
          Math.max(
            home ? 30 : 24,
            width / (2 * Math.tan(T.MathUtils.degToRad(31 / 2)) * aspect),
          ),
          home ? 1.18 : 0.4,
          home ? -0.3 : 0,
        )
      } else if (focus === 'usb' || focus === 'zorin') {
        end.set(59.94, 30.27, -5.63)
        to = new T.Spherical(
          (focus === 'zorin'
            ? Math.min(19.425, 34.53 / aspect)
            : Math.max(32, 40 / aspect, size.height < 550 ? 41 : 0)) /
            (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - 0.155,
          -0.51,
        )
      } else if (focus === 'fortune') {
        end.set(coaster[0], 5, coaster[2])
        to = new T.Spherical(
          Math.max(16, 14 / aspect, size.height < 550 ? 20 : 0) /
            (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          0.02,
          0,
        )
      } else if (inserting) {
        end.set(-62, 6.9, -2)
        to = new T.Spherical(
          Math.max(27, 35 / aspect) / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - 0.34,
          -0.92,
        )
      } else if (inspecting) {
        end = phoneCenter.clone()
        const frameHeight = Math.max(
          22.8,
          10.4 / aspect,
          16 / Math.max(0.4, 1 - 176 / size.height),
        )
        to = new T.Spherical(
          frameHeight / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - phoneTilt,
          0,
        )
      } else {
        end = screenCenter.clone()
        // Match the physical panel tilt. On phones frame the square movie
        // itself, allowing the unoccupied sides of the monitor to run offscreen.
        const height = Math.max(
          42,
          (focus === 'mic' ? 69 : 33) / aspect,
          Math.min(53, 76 / aspect),
          size.height < 550 ? 49 : 0,
        )
        to = new T.Spherical(
          height / (2 * Math.tan(T.MathUtils.degToRad(31 / 2))),
          Math.PI / 2 - panelTilt,
          0,
        )
      }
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
        started: performance.now() + (watching && !inserting ? powerDelay : 0),
      }
    }
    invalidate()
  }, [
    camera,
    shot,
    focus,
    invalidate,
    view,
    distance,
    drawerOpen,
    watching,
    inspecting,
    inserting,
    aspect,
    size.height,
  ])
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
      enabled={!watching && !inspecting && !drawerOpen && !focus && !shot}
      mouseButtons={{
        LEFT: T.MOUSE.ROTATE,
        MIDDLE: T.MOUSE.DOLLY,
        RIGHT: T.MOUSE.PAN,
      }}
      touches={{ ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN }}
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
        if (!drawerOpen && !transition.current)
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
  useEffect(() => () => padShape.dispose(), [padShape])
  const [mat, pad] = useMemo(() => {
    // Reuse the corresponding area of the worktop bake on each piece of felt.
    function crop(x: number, z: number, width: number, depth: number) {
      const map = desk.clone()
      map.offset.set((80 + x - width / 2) / 160, (40 - z - depth / 2) / 80)
      map.repeat.set(width / 160, depth / 80)
      return map
    }
    const mat = crop(-6, 21, 89, 35)
    return [mat, crop(coaster[0], coaster[2], 10, 10)]
  }, [desk])
  useEffect(
    () => () => {
      mat.dispose()
      pad.dispose()
    },
    [mat, pad],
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
  if (e.object.name === 'directory') return 'laptop'
  if (e.object.name !== 'steam') return e.object.name
  return (
    e.intersections.find(({ object }) => object.name !== 'steam')?.object.name ?? 'coffee'
  )
}

function fileAt(e: ThreeEvent<MouseEvent>) {
  if (e.object.name !== 'directory' || !e.uv) return -1
  const row = Math.floor(((1 - e.uv.y) * 720 - 222) / 75)
  return e.uv.x * 1280 < 338 && row >= 0 && row < files.length ? row : -1
}

type DeskActions = {
  domino: Domino
  desktop: RefObject<HTMLDivElement | null>
  arcade: SunsetRun | null
  playPad: () => void
  watchVideo: () => void
  extras: Discoveries
  late: boolean
  sunX: number
  golden: number
  fireflies: boolean
  greeting: string
  asleep: boolean
  thought: string
  monitorHint: string
  drawerOpen: boolean
  flipped: boolean
  toggleDrawer: () => void
  flipPhoto: () => void
  taps: number
  tapMic: () => void
  open: boolean
  toggleCase: () => void
  phone: PhoneView
  glyphs: boolean
  tapPhone: () => void
  onReady: () => void
  playback: Playback
  brightness: number
  fault: number | null
  lamp: boolean
  screenLayout: ScreenLayout
  toggleLamp: () => void
  swap: () => void
  brew: number
  refill: () => void
  jumps: Jump | null
  horn: number
  honk: () => void
  secret: boolean
  jump: (toy: Toy) => void
}
function Scene({
  domino,
  desktop,
  arcade,
  playPad,
  watchVideo,
  extras,
  late,
  sunX,
  golden,
  fireflies,
  greeting,
  asleep,
  thought,
  monitorHint,
  drawerOpen,
  flipped,
  toggleDrawer,
  flipPhoto,
  taps,
  tapMic,
  open,
  toggleCase,
  phone,
  glyphs,
  tapPhone,
  onReady,
  playback,
  brightness,
  lamp,
  fault,
  screenLayout,
  toggleLamp,
  swap,
  brew,
  refill,
  jumps,
  jump,
  horn,
  honk,
  secret,
}: DeskActions) {
  const swapped = screenLayout === 'swapped'
  const [{ scene: hardware }, { scene: fixture }] = useGLTF(
    ['/desk-hardware.glb', '/tvarhand.glb'],
    false,
  )
  const [
    desk,
    shelf,
    cover,
    ink,
    atlas,
    emptyShelf,
    grain,
    weave,
    plaster,
    brushed,
    wallPhoto,
    mouseShadow,
    lightAtlas,
  ] = useLoader(T.TextureLoader, deskTextures)
  const {
    m,
    knob,
    input,
    frames,
    glasses,
    drawer,
    mic,
    earbuds,
    spill,
    game,
    clock,
    monitors,
    cones,
    reflect,
    ripple,
    light,
    wall,
    lighting,
    led,
    padLight,
    dock,
    resizeTargets,
    showBus,
  } = useMemo(() => {
    const map = cover.clone()
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const print = ink.clone()
    print.colorSpace = T.SRGBColorSpace
    print.anisotropy = 8
    return workstation(hardware, fixture, map, print, atlas, {
      grain,
      weave,
      plaster,
      brushed,
      wallPhoto,
      mouseShadow,
      lightAtlas,
    })
  }, [
    hardware,
    fixture,
    cover,
    ink,
    atlas,
    grain,
    weave,
    plaster,
    brushed,
    wallPhoto,
    mouseShadow,
    lightAtlas,
  ])
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const narrow = useThree((s) => s.size.width < 630)
  useLayoutEffect(() => resizeTargets(narrow), [resizeTargets, narrow])
  const dirty = useRef(true)
  useLayoutEffect(() => {
    // Rotate the baked cup about the coaster, leaving its tilt animation free.
    const flip = new T.Matrix4()
      .makeRotationY(Math.PI)
      .setPosition(2 * coaster[0] - 0.45, 0, 2 * coaster[2])
    for (const part of m.root.children) {
      if (part.name !== 'coffee' || !(part instanceof T.Mesh) || !part.material.visible)
        continue
      if (!!part.userData.left === (extras.mug === 'left')) continue
      part.geometry.applyMatrix4(flip)
      part.userData.left = extras.mug === 'left'
    }
    dirty.current = true
    invalidate()
  }, [m, extras.mug, invalidate])
  const lightning = useRef(0)
  const sunLight = useRef<T.DirectionalLight>(null)
  const mission = useBusStage()
  const away = mission !== 'parked' && mission !== 'rescued'
  useLayoutEffect(() => {
    showBus(away, mission === 'rescued')
    if (sunLight.current) sunLight.current.shadow.needsUpdate = true
    dirty.current = true
    invalidate()
  }, [showBus, mission, away, invalidate])
  const { wearing, rain, focus, empty } = extras
  const outage = extras.outage || domino.phone
  const movingProps =
    domino.run && !domino.phone && domino.cue !== 'recover' ? domino.run : null
  const movingMouse = useRef(false)
  const sliding = !!movingProps && !movingProps.reduced
  const silent = extras.outage || (domino.phone && domino.cue === 'dark')
  const { folder, meter } = useDisplays(extras)
  useLayoutEffect(() => {
    for (const frame of frames) frame.visible = !wearing
    glasses.layers.set(wearing ? 1 : 0)
    if (sunLight.current) {
      sunLight.current.position.set(sunX, 120 - 78 * golden, 54)
      sunLight.current.shadow.needsUpdate = true
    }
    dirty.current = true
    invalidate()
  }, [frames, glasses, wearing, invalidate, sunX, golden])
  useLayoutEffect(() => {
    if (!outage) return
    // Dim baked highlights along with the live lights. The battery-powered phone
    // is a separate model, so its rear LEDs keep shining.
    const restore = new Map<T.Material, () => void>()
    m.root.traverse((o) => {
      if (!(o instanceof T.Mesh) || restore.has(o.material)) return
      const mat = o.material
      if (mat instanceof T.MeshStandardMaterial) {
        const old = mat.envMapIntensity
        mat.envMapIntensity = 0.015
        restore.set(mat, () => {
          mat.envMapIntensity = old
        })
      } else if (mat instanceof T.MeshBasicMaterial) {
        const old = mat.color.clone()
        mat.color.multiplyScalar(0.018)
        restore.set(mat, () => mat.color.copy(old))
      }
    })
    dirty.current = true
    invalidate()
    return () => {
      for (const fn of restore.values()) fn()
      dirty.current = true
      invalidate()
    }
  }, [outage, m, invalidate])
  const { deadline, clockAction, playing, stage } = playback
  useEffect(() => {
    let id: number
    let lastMinute = -1
    function tick() {
      clearTimeout(id)
      if (document.hidden) return
      const now = Date.now()
      const left = deadline === null ? null : Math.max(0, deadline - now)
      const seconds = left === null ? null : Math.ceil(left / 1000)
      const minute = Math.floor(now / 60000)
      // The separator renders independently of the cached digits.
      if (seconds !== null || minute !== lastMinute) {
        clock.update(seconds)
        lastMinute = minute
        dirty.current = true
      }
      const on = !outage && (seconds ?? Math.floor(now / 1000)) % 2 === 0
      clock.dots.visible = clock.bloom.visible = on
      invalidate()
      if (!outage && left !== 0) {
        const delay = left === null ? 1000 - (now % 1000) : ((left - 1) % 1000) + 1
        id = window.setTimeout(tick, delay + 5)
      }
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [clock, deadline, invalidate, outage])
  useEffect(
    () => () => {
      m.dispose()
      light.sprite.material.dispose()
    },
    [m, light],
  )
  const reduce = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  const { windowSun, sources, panel } = lighting
  const bulbOn = lamp && !domino.fault && !outage && !domino.power
  const coolScreen = swapped || domino.power || playback.phase !== 'off'
  useLayoutEffect(() => {
    sources.set(golden, bulbOn ? (late ? 0.55 : 1) : 0, 0)
    panel
      .set(coolScreen ? '#527aff' : '#c455ff')
      .multiplyScalar(
        outage || asleep ? 0 : (1 - brightness * 0.93) * (late ? 0.42 : 0.88),
      )
    dirty.current = true
    invalidate()
  }, [
    sources,
    panel,
    bulbOn,
    late,
    golden,
    coolScreen,
    brightness,
    asleep,
    outage,
    invalidate,
  ])

  // Passing clouds change illumination, not geometry. Reuse the shadow map
  // and refresh the cached room only when the light level actually changes.
  useLayoutEffect(() => {
    const sun = sunLight.current
    if (!sun) return
    const base = outage ? 0.035 : late ? 0.36 : 0.55 + 2.45 * brightness + 1.85 * golden
    const daylight = outage || late || rain ? 0 : Math.min(1, brightness + golden)
    let timer: number | undefined
    let previous = -1
    const update = () => {
      const cloud = reduce.matches
        ? 0
        : T.MathUtils.smoothstep(draft(performance.now() * 0.00042), -0.32, 0.72)
      const cover = daylight * cloud
      if (Math.abs(cover - previous) < 0.012) return
      previous = cover
      windowSun.set(sunX / 168, 1.02 - golden * 0.46, daylight * (1 - cover * 0.36))
      sun.intensity = base * (1 - cover * 0.23)
      dirty.current = true
      invalidate()
    }
    function schedule() {
      clearInterval(timer)
      if (document.hidden) return
      previous = -1
      update()
      if (daylight && !reduce.matches) timer = window.setInterval(update, 500)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    reduce.addEventListener('change', schedule)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', schedule)
      reduce.removeEventListener('change', schedule)
    }
  }, [brightness, golden, invalidate, late, outage, rain, reduce, sunX, windowSun])
  const travel = useRef({ extension: 0, turn: 0 })
  useFrame((_, delta) => {
    const state = travel.current
    const open = Number(drawerOpen)
    const turn = Number(flipped)
    if (state.extension !== open || state.turn !== turn) {
      const step = reduce.matches ? 1 : Math.min(delta, 0.24)
      const approach = (from: number, to: number, duration: number) =>
        to > from
          ? Math.min(to, from + step / duration)
          : Math.max(to, from - step / duration)
      // Lower the print before it reaches the underside of the desk.
      if (state.extension !== open) {
        state.extension = approach(state.extension, open, drawerOpen ? 0.71 : 0.82)
        dirty.current = true
      }
      if (!turn || state.extension === 1)
        state.turn = approach(state.turn, turn, drawerOpen ? 0.62 : 0.26)
      drawer.pose(
        T.MathUtils.smootherstep(state.extension, 0, 1),
        T.MathUtils.smoothstep(state.turn, 0, 1),
      )
      invalidate()
    }
    if (drawerOpen && playing && !reduce.matches)
      for (const reel of drawer.reels) reel.rotation.z -= delta * 1.8
  })
  const envelope = useRef(0)
  useFrame((_, delta) => {
    const animate = !outage && playing && stage && !reduce.matches && !document.hidden
    let bass = 0
    cones.forEach((move, i) => {
      move(animate ? stage.meters[i].read() : 0, !!animate, dirty)
      if (animate) bass += stage.meters[i].level / cones.length
    })
    // Let each beat bloom gently and decay more slowly. Keep the room cached.
    const level = envelope.current
    envelope.current =
      asleep || outage || reduce.matches || phase !== 'off'
        ? 0
        : T.MathUtils.damp(level, bass, bass > level ? 14 : 5, delta)
    if (envelope.current < 0.001) envelope.current = 0
    spill.opacity = envelope.current * (0.095 - 0.061 * brightness)
    spill.visible = spill.opacity > 0
    if (animate || spill.visible) invalidate()
  })
  useLayoutEffect(() => {
    dirty.current = true
    wall.color.set('#b4b4b4').lerp(new T.Color('#fafafa'), brightness)
    invalidate()
  }, [invalidate, wall, brightness])
  useLayoutEffect(() => {
    if (!stage || !silent) return
    const volume = stage.listener.getMasterVolume()
    stage.listener.setMasterVolume(0)
    return () => {
      stage.listener.setMasterVolume(volume)
    }
  }, [stage, silent])
  useLayoutEffect(() => {
    if (!arcade) return
    const parts = m.root.children.filter((o) => o.name === 'controller')
    for (const part of parts) part.visible = false
    dirty.current = true
    return () => {
      for (const part of parts) part.visible = true
      dirty.current = true
    }
  }, [m, arcade])
  const { phase } = playback
  const powered = !outage && (!!arcade || domino.power || phase !== 'off')
  const powerStart = useRef<number | null>(null)
  useLayoutEffect(() => {
    padLight.set(powered ? '#328bff' : '#000000')
    dirty.current = true
    if (outage || reduce.matches || (!powered && !led.visible)) {
      powerStart.current = null
      led.visible = powered
      led.color.set('#ffffff')
      led.opacity = 1
    } else {
      powerStart.current = performance.now()
      led.visible = true
    }
    invalidate()
  }, [powered, outage, led, padLight, invalidate, reduce])
  // Decoder readiness varies. Keep the light sequence independent of playback.
  useFrame(() => {
    if (powerStart.current === null) return
    const t = (performance.now() - powerStart.current) / (powered ? 2200 : 1250)
    if (powered) {
      led.color.set('#1265ff').lerp(powerWhite, T.MathUtils.smoothstep(t, 0.55, 1))
      led.opacity = 0.65 + 0.35 * Math.cos(t * Math.PI * 4)
    } else {
      led.color.set('#ffffff')
      led.opacity =
        (0.6 + 0.4 * Math.cos(t * Math.PI * 2)) * (1 - T.MathUtils.smoothstep(t, 0.74, 1))
    }
    if (t >= 1) {
      led.visible = powered
      led.opacity = 1
      powerStart.current = null
    } else invalidate()
  })
  const inserting = phase === 'inserting'
  const animation = useRef({ elapsed: 0, stopMotor: null as null | (() => void) })
  useLayoutEffect(() => {
    const state = animation.current
    state.elapsed = 0
    game.animate(inserting)
    if (!inserting) game.pose(0)
    invalidate()
    return () => {
      state.stopMotor?.()
      state.stopMotor = null
    }
  }, [game, inserting, invalidate])
  useFrame((_, delta) => {
    if (!inserting || document.hidden) return
    const state = animation.current
    // Keep every stage visible even if a frame stalls on a small device.
    const previous = state.elapsed
    state.elapsed += Math.min(delta, 0.1)
    game.pose(state.elapsed)
    if (playback.muted && state.stopMotor) {
      state.stopMotor()
      state.stopMotor = null
    }
    if (previous < feedStart && state.elapsed >= feedStart && stage && !playback.muted)
      state.stopMotor = stage.loadDisc()
    // Reframe the screen while the empty case folds shut, before frame one.
    if (previous < discSeated && state.elapsed >= discSeated) playback.seatDisc()
    if (state.elapsed >= insertionDuration || reduce.matches) playback.finishInsertion()
    invalidate()
  })
  useEffect(() => {
    if (
      focus ||
      outage ||
      phase !== 'off' ||
      phone !== 'docked' ||
      drawerOpen ||
      gl.domElement.title
    ) {
      gl.domElement.title = ''
      gl.domElement.style.cursor = ''
    }
  }, [gl, phase, phone, drawerOpen, focus, outage])
  const card = useMemo(
    () =>
      asleep
        ? sleepingPanel()
        : domino.power
          ? bootScreen()
          : secret
            ? joeyCard()
            : thought
              ? thoughtCard(thought)
              : null,
    [asleep, secret, domino.power, thought],
  )
  useEffect(() => () => card?.dispose(), [card])
  useLayoutEffect(() => {
    dirty.current = true
    const { screen, code, wallpaper, editorMap } = monitors
    spill.color.set(swapped ? '#929bff' : '#fe8cc4')
    screen.color.set(
      phase === 'off' && !outage ? (late ? '#ffd4aa' : '#ffffff') : '#000000',
    )
    if (asleep) screen.color.multiplyScalar(0.018 + brightness * 0.31)
    const live =
      !outage &&
      focus !== 'usb' &&
      (domino.terminal || focus === 'zorin' || screenLayout === 'desktop')
    code.opacity = live ? 0 : 1
    code.color.set(live || outage ? '#000000' : late ? '#ffdab6' : '#ffffff')
    screen.map =
      arcade?.texture ?? meter ?? card ?? (swapped ? editorMap : wallpaper.texture)
    code.map = folder ?? (focus === 'usb' || swapped ? wallpaper.texture : editorMap)
    reflect(phase === 'off' && !asleep && !outage && !meter && !arcade)
    invalidate()
    return () => {
      // Keep both original textures reachable for model disposal.
      screen.map = wallpaper.texture
      code.map = editorMap
    }
  }, [
    arcade,
    domino.terminal,
    monitors,
    screenLayout,
    swapped,
    invalidate,
    phase,
    reflect,
    card,
    brightness,
    asleep,
    spill,
    focus,
    folder,
    meter,
    outage,
    late,
  ])
  const animateWallpaper =
    !asleep &&
    (!thought || swapped) &&
    !arcade &&
    phase === 'off' &&
    phone === 'docked' &&
    !drawerOpen &&
    (!secret || swapped) &&
    !outage &&
    focus !== 'zorin' &&
    focus !== 'mic' &&
    focus !== 'fortune'
  useEffect(() => {
    if (!animateWallpaper) return
    // Pixel art only needs a few frames per second, even after the coffee cools.
    let timer: number
    function schedule() {
      clearInterval(timer)
      if (document.hidden || reduce.matches) return
      timer = window.setInterval(() => {
        monitors.wallpaper.update(performance.now() / 1000)
        invalidate()
      }, 100)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    reduce.addEventListener('change', schedule)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', schedule)
      reduce.removeEventListener('change', schedule)
    }
  }, [animateWallpaper, monitors, reduce, invalidate])
  const burst = useRef<Burst | null>(null)
  function pick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    if (e.delta > 5 || phone !== 'docked' || outage) return
    if (focus) {
      if (focus === 'ticket' && targetName(e) === 'bus') {
        extras.close()
        toggleDrawer()
      }
      if (focus === 'usb' && e.object.name === 'directory') {
        const file = fileAt(e)
        if (extras.file === 2) extras.setFile(0)
        else if (file !== -1) extras.setFile(file)
      }
      return
    }
    const name = targetName(e)
    if (drawerOpen) {
      gl.domElement.title = ''
      if (name === 'drawer') toggleDrawer()
      if (name === 'photo') flipPhoto()
      if (name === 'usb') {
        toggleDrawer()
        extras.usb()
      }
      if (name === 'tape') playback.toggleSound()
      if (name === 'key') turnRoomKey()
      return
    }
    if (extras.sparks && name && phase === 'off') burst.current?.(e.point)
    if (name === 'drawer' && phase === 'off') toggleDrawer()
    if (name === 'lamp') toggleLamp()
    if (name === 'ps5') playback.power()
    if (phase !== 'off') {
      if (name === 'monitor') playback.toggleVideo()
      return
    }
    if (name === 'controller') playPad()
    if (name === 'figure' || name === 'plush') jump(name)
    if (name === 'bus') away ? extras.showTicket() : honk()
    if (name === 'coffee') empty ? extras.read() : refill()
    if (name === 'notes') extras.book.setOpen(true)
    if (name === 'glasses') extras.setVision(0)
    if (name === 'keyboard') playback.sample(e.point)
    if (name === 'mouse') playback.clickMouse()
    if (name === 'mic') tapMic()
    if (name === 'earbuds') toggleCase()
    if (name === 'insert') playback.insert()
    if (name === 'clock') playback.pomodoro()
    if (name === 'monitor' || (secret && name === 'laptop')) swap()
    else if (name === 'laptop') extras.openDesktop()
  }
  return (
    <>
      {extras.sparks && <Sparks ref={burst} glow={m.glow} />}
      {!domino.run &&
        !focus &&
        !outage &&
        !drawerOpen &&
        phone === 'docked' &&
        phase === 'off' &&
        !wearing && (
          <SlidingMouse
            root={m.root}
            dirty={dirty}
            moving={movingMouse}
            onTap={playback.clickMouse}
            burst={burst}
            reduce={reduce}
          />
        )}
      {arcade && (
        <PlayablePad
          hardware={hardware}
          game={arcade}
          wallpaper={monitors.wallpaper.texture}
          playback={playback}
          watchVideo={watchVideo}
        />
      )}
      <ContactShadows desk={desk} shelf={away || sliding ? emptyShelf : shelf} />
      {movingProps && (
        <DominoMotion
          root={m.root}
          dirty={dirty}
          run={movingProps}
          origin={domino.origin}
          glow={m.glow}
          stage={stage}
        />
      )}
      <DeskRenderer
        desktop={desktop}
        displayMatrix={monitors.displayMatrix}
        onReady={onReady}
        arcade={!!arcade}
        dirty={dirty}
        watching={(phase !== 'off' && !inserting) || phone !== 'docked'}
      />
      <ShelfEffects root={m.root} glow={m.glow} jump={jumps} horn={horn} dirty={dirty} />
      <VolumeKnob
        knob={knob}
        volume={playback.volume}
        setVolume={playback.setVolume}
        dirty={dirty}
        enabled={
          !focus &&
          !outage &&
          !drawerOpen &&
          !domino.run &&
          phone === 'docked' &&
          phase === 'off'
        }
      />
      <Feedback
        syncKeys={
          !focus &&
          !outage &&
          !drawerOpen &&
          !extras.menu &&
          !extras.book.open &&
          !domino.run &&
          phone === 'docked' &&
          phase === 'off'
        }
        sliding={sliding}
        movingMouse={movingMouse}
        input={input}
        dirty={dirty}
        typing={playback.typing}
        mouseTap={playback.mouseTap}
        mic={mic}
        earbuds={earbuds}
        glow={m.glow}
        taps={taps}
        open={open}
        reduce={reduce}
      />
      {extras.storm &&
        !outage &&
        phase === 'off' &&
        phone === 'docked' &&
        !drawerOpen &&
        !domino.run &&
        !focus &&
        extras.mic.state !== 'live' && (
          <Storm lightning={lightning} stage={stage} dirty={dirty} layers={roomLights} />
        )}
      <Air
        lightning={lightning}
        fireflies={fireflies}
        rain={rain && !outage && phase === 'off' && phone === 'docked'}
        dustPosition={light.sprite.position}
        sun={windowSun}
        sunlight={
          !rain && !outage && brightness > 0.3 && phase === 'off' && phone === 'docked'
        }
        dust={bulbOn && phase === 'off' && phone === 'docked'}
        glow={m.glow}
      />
      <Paper extras={extras} />
      <Steam
        empty={empty}
        root={m.root}
        ripple={ripple}
        day={brightness > 0.45}
        brew={brew}
      />
      <Phone
        greeting={greeting}
        outage={outage}
        stage={stage}
        quiet={phase !== 'off' || drawerOpen || outage || !!focus || !!domino.run}
        dock={dock}
        view={phone}
        glyphs={glyphs}
        dirty={dirty}
        onTap={tapPhone}
      />
      {domino.power && (
        <sprite position={[-39.7, 6, -3]} scale={[11, 5, 1]}>
          <spriteMaterial
            map={m.glow}
            color="#268bff"
            transparent
            opacity={0.68}
            blending={T.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      )}
      <Media playback={playback} glow={m.glow} outage={outage} />
      <pointLight
        layers={roomLights}
        position={[-3, 32, -17]}
        color={coolScreen ? '#729aff' : '#ff81ab'}
        intensity={outage || asleep ? 0 : (1850 - brightness * 1500) * (late ? 0.6 : 1)}
        distance={74}
      />
      <pointLight
        layers={roomLights}
        position={[54, 23, 3]}
        color={swapped ? '#fe8cc4' : '#928fff'}
        intensity={outage ? 0 : 185 - brightness * 85}
        distance={26}
      />
      <hemisphereLight
        layers={roomLights}
        args={[
          new T.Color('#83a8ff')
            .lerp(new T.Color('#e3edff'), brightness)
            .lerp(new T.Color('#f7b4cb'), golden),
          new T.Color('#735c87').lerp(new T.Color('#ffcea3'), brightness),
          outage ? 0.044 : late ? 0.48 : 0.69 + 1.03 * brightness,
        ]}
      />
      <directionalLight
        layers={roomLights}
        ref={sunLight}
        position-y={120}
        position-z={54}
        color={new T.Color('#92adff')
          .lerp(new T.Color('#fff2d6'), brightness)
          .lerp(new T.Color('#ff893e'), golden)}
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
      <Lamp
        light={light}
        on={bulbOn}
        late={late}
        outage={outage}
        fault={domino.fault ?? fault}
        reduce={reduce}
        dirty={dirty}
        layers={roomLights}
      />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: This is a Three.js Group. The same actions have DOM buttons in DeskViewer. */}
      <primitive
        object={m.root}
        onClick={pick}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          if (focus === 'usb') {
            const label =
              extras.file === 2 && e.object.name === 'directory'
                ? 'Back to directory'
                : files[fileAt(e)]
            gl.domElement.title = label ?? ''
            gl.domElement.style.cursor = label ? 'pointer' : ''
            return
          }
          if (phone !== 'docked' || (focus && focus !== 'ticket') || outage) return
          if (away && targetName(e) === 'bus') {
            gl.domElement.title =
              focus === 'ticket' ? 'Open drawer' : 'Read the bus ticket'
            gl.domElement.style.cursor = 'pointer'
            return
          }
          if (focus) return
          const name = targetName(e)
          if (drawerOpen || (name === 'drawer' && phase === 'off')) {
            const actions: Record<string, string> = {
              drawer: drawerOpen ? 'Close drawer' : 'Open secret drawer',
              photo: flipped ? 'Put photo back' : 'Flip photo',
              key: 'Visit original room',
              usb: 'Explore mystery USB',
              tape: playing ? 'Pause tape' : 'Play Ambient Gold',
            }
            gl.domElement.title = actions[name] ?? ''
            gl.domElement.style.cursor = actions[name] ? 'pointer' : ''
            return
          }
          const hint =
            phase === 'off'
              ? name === 'lamp' && fault !== null
                ? 'Replace blown bulb'
                : name === 'coffee' && empty
                  ? 'Read coffee fortune'
                  : name === 'clock'
                    ? clockAction
                    : name === 'earbuds'
                      ? earAction(open)
                      : secret && (name === 'monitor' || name === 'laptop')
                        ? 'Dismiss Joey’s message'
                        : name === 'monitor'
                          ? monitorHint
                          : hints[name]
              : name === 'monitor'
                ? inserting
                  ? 'Skip insertion'
                  : phase === 'playing'
                    ? 'Pause video'
                    : 'Play video'
                : ''
          gl.domElement.title = hint ?? ''
          gl.domElement.style.cursor = hint ? 'pointer' : ''
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = ''
          gl.domElement.title = ''
        }}
      />
    </>
  )
}

function earAction(open: boolean) {
  return `${open ? 'Close' : 'Open'} Nothing Ear (a) case`
}

export function DeskViewer() {
  // Start images alongside the GLBs, only when this route is opened.
  useEffect(() => {
    useLoader.preload(T.TextureLoader, deskTextures)
  }, [])
  const [ready, setReady] = useState(false)
  const playback = usePlayback()
  const visit = useVisit(ready)
  useEffect(() => {
    if (ready) return warmMedia()
  }, [ready])
  const { phase, playing, muted, stop } = playback
  const watching = phase !== 'off'
  const [drawerView, setDrawerView] = useState<'closed' | 'open' | 'photo'>('closed')
  const drawerOpen = drawerView !== 'closed'
  const flipped = drawerView === 'photo'
  function toggleDrawer() {
    void playback.cue(drawerOpen ? 'drawerClose' : 'drawerOpen')
    setDrawerView(drawerOpen ? 'closed' : 'open')
  }
  const flipPhoto = () => setDrawerView(flipped ? 'open' : 'photo')
  const [micTaps, setMicTaps] = useState(0)
  function tapMic() {
    extras.mic.offer()
    void playback.cue('mic')
    setMicTaps((n) => n + 1)
  }
  const [caseOpen, setCaseOpen] = useState(false)
  const toggleCase = () => setCaseOpen((v) => !v)
  const [phone, setPhone] = useState<PhoneView>('docked')
  const [glyphs, setGlyphs] = usePreference('glyphs', true, [true, false])
  const inspecting = phone !== 'docked'
  const flip = () => setPhone(phone === 'front' ? 'back' : 'front')
  function toggleGlyphs() {
    if (!glyphs) void playback.cue('phone')
    setGlyphs((v) => !v)
  }
  function tapPhone() {
    if (watching || drawerOpen || extras.outage || extras.focus) return
    if (phone === 'docked') void playback.cue('phone')
    if (phone === 'back') toggleGlyphs()
    else flip()
  }
  const closeView = useEffectEvent(() => {
    if (drawerOpen) toggleDrawer()
    else if (inspecting) setPhone('docked')
    else stop()
  })
  useEffect(() => {
    if (!watching && !inspecting && !drawerOpen) return
    function onEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') closeView()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [watching, inspecting, drawerOpen])
  const [screenLayout, setScreenLayout] = usePreference<ScreenLayout>(
    'layout',
    'desktop',
    ['desktop', 'editor', 'swapped'],
  )
  const [secret, setSecret] = useState(0)
  const taps = useRef<number[]>([])
  useEffect(() => {
    if (!secret) return
    const timer = window.setTimeout(() => setSecret(0), 4500)
    return () => clearTimeout(timer)
  }, [secret])
  useEffect(() => {
    if (watching || inspecting || drawerOpen) {
      taps.current = []
      setSecret(0)
    }
  }, [watching, inspecting, drawerOpen])
  const [thought, setThought] = useState('')
  const [preview, setPreview] = useState(false)
  const [flies, setFlies] = useState<boolean | null>(null)
  useEffect(() => {
    if (!thought) return
    const id = setTimeout(() => setThought(''), 8500)
    return () => clearTimeout(id)
  }, [thought])
  function swap() {
    if (secret) setSecret(0)
    else if (late && !thought)
      setThought(thoughts[Math.floor(Math.random() * thoughts.length)])
    else {
      setThought('')
      setScreenLayout((v) => (v === 'swapped' ? 'editor' : 'swapped'))
    }
  }
  const sun = useSun()
  const [manual, setManual] = usePreference('day', null, switches)
  const [brew, setBrew] = useState(Date.now)
  const mission = useBusStage()
  const away = mission !== 'parked' && mission !== 'rescued'
  const [jumps, setJumps] = useState<Jump | null>(null)
  const domino = useDomino(
    playback,
    () => {
      setJumps({
        first: 'figure',
        together: true,
        trick: false,
        panic: true,
        swapped: !!jumps?.swapped,
        start: performance.now(),
      })
    },
    away,
  )
  const busy = watching || inspecting || drawerOpen || !!domino.run
  const extras = useDiscoveries(playback.unlockWeather, busy, brew, visit)
  const { outage, focus, vision, setVision } = extras
  const usingLaptop = focus === 'zorin'
  const [covered, setCovered] = useState(false)
  const expanded = usingLaptop && covered
  const desktop = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!usingLaptop) {
      setCovered(false)
      return
    }
    setScreenLayout('desktop')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCovered(true)
      return
    }
    const timer = window.setTimeout(() => setCovered(true), 720)
    return () => clearTimeout(timer)
  }, [usingLaptop, setScreenLayout])
  const markers = useRef<HTMLDivElement>(null)
  const arcade = useMemo(() => (focus === 'arcade' ? new SunsetRun() : null), [focus])
  const escaped = useEffectEvent(() => {
    if (arcade?.status() === 'gone') {
      playback.honk()
      extras.showTicket()
    }
  })
  useEffect(() => arcade?.subscribe(escaped), [arcade])
  useEffect(() => () => arcade?.dispose(), [arcade])
  const returned = useEffectEvent(() => {
    if (takeHomecoming()) {
      extras.celebrate()
    }
  })
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(returned, 400)
    return () => clearTimeout(timer)
  }, [ready])
  const arrivalHorn = useEffectEvent(honk)
  useEffect(() => {
    if (focus !== 'home') return
    const timer = setTimeout(arrivalHorn, 750)
    return () => clearTimeout(timer)
  }, [focus])
  function playPad() {
    playback.startArcade()
    extras.arcade()
  }
  function watchVideo() {
    extras.close()
    playback.power()
  }
  const [lateOverride, setLateOverride] = usePreference('late', null, switches)
  const late = !preview && (lateOverride ?? (manual === null && sun.late))
  const golden =
    (preview ? 1 : manual === null && !late ? sun.golden : 0) * (extras.rain ? 0.25 : 1)
  const monitorHint = thought
    ? 'Swap screens'
    : late
      ? 'Read a midnight thought'
      : 'Swap screens'
  useEffect(() => {
    if (!late || busy || focus || secret) setThought('')
  }, [late, busy, focus, secret])
  const brightness = late
    ? 0
    : (preview ? 0.68 : manual === null ? sun.light : Number(manual)) *
      (extras.rain ? 0.53 : 1)
  const day = brightness > 0.45
  const [lampOverride, setLampOverride] = usePreference('lamp', null, switches)
  const [fault, setFault] = useState<number | null>(null)
  const lastSwitch = useRef(-Infinity)
  const lamp = !outage && fault === null && (lampOverride ?? !day)
  function resetLamp() {
    lastSwitch.current = -Infinity
    setFault(null)
    setLampOverride(null)
  }
  function toggleLamp() {
    const now = performance.now()
    void playback.cue(lamp ? 'off' : 'on')
    if (fault !== null) {
      resetLamp()
      setLampOverride(true)
      return
    }
    if (now - lastSwitch.current < 2500) {
      lastSwitch.current = -Infinity
      setFault(now)
      playback.zap()
      return
    }
    lastSwitch.current = now
    setLampOverride(!lamp)
  }

  function refill() {
    setBrew(Date.now())
    const time = performance.now()
    taps.current = taps.current.filter((t) => time - t < 3000)
    taps.current.push(time)
    if (taps.current.length === 5) {
      taps.current = []
      if (normal && domino.start()) {
        setSecret(0)
        return
      }
    }
    playback.greet()
    if (taps.current.length === 3) setSecret(time)
  }
  const [horn, setHorn] = useState(0)
  function honk() {
    const time = performance.now()
    if (horn && time - horn < 640) return
    setHorn(time)
    playback.honk()
  }
  // Pointer events can arrive before the next canvas render on a double tap.
  const lastTap = useRef<Jump | null>(null)
  function jump(toy: Toy) {
    const time = performance.now()
    const prev = lastTap.current
    if (jumps?.trick && time - jumps.start < 1400) return
    const together =
      !!prev &&
      !prev.together &&
      !prev.trick &&
      prev.first !== toy &&
      time - prev.start < 2000
    const trick = prev?.first === toy && time - prev.start < 860
    const next = {
      first: toy,
      start: time,
      together,
      trick,
      swapped: !!jumps?.swapped !== trick,
    }
    lastTap.current = next
    setJumps(next)
    playback.squeak(toy === 'plush', together)
  }
  const prank = useEffectEvent(() => {
    if (
      document.hidden ||
      busy ||
      extras.focus ||
      extras.outage ||
      extras.book.open ||
      extras.menu ||
      extras.mic.state
    )
      return
    const start = performance.now()
    if (jumps && start - jumps.start < 2000) return
    setJumps({
      first: 'figure',
      start,
      together: false,
      trick: true,
      swapped: !jumps?.swapped,
    })
  })
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) prank()
    }, 75000)
    return () => clearInterval(timer)
  }, [])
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
  const normal = !busy && !focus && !outage
  const asleep = useMonitorSleep(
    ready &&
      normal &&
      !playing &&
      !extras.menu &&
      !extras.book.open &&
      vision === null &&
      playback.deadline === null,
  )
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
      <div
        ref={desktop}
        className="pavilion-display"
        data-expanded={expanded}
        data-late={late}
        inert={!expanded}
      >
        <Zorin
          domino={domino.terminal}
          extras={extras}
          playback={playback}
          lamp={lamp}
          toggleLamp={toggleLamp}
          expanded={expanded}
        />
      </div>
      <section
        className="desk-view"
        aria-label="Interactive 3D desk"
        aria-busy={!ready}
        inert={!ready || usingLaptop || !!domino.run}
      >
        <Canvas
          flat
          shadows="percentage"
          frameloop={expanded ? 'never' : 'demand'}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true }}
          camera={{ position: [0, 78, 185], fov: 31, near: 3.5, far: 2000 }}
        >
          <color attach="background" args={['#27203c']} />
          <Director
            shot={domino.shot}
            focus={focus}
            drawerOpen={drawerOpen}
            inspecting={inspecting || domino.phone}
            watching={watching}
            inserting={playback.closeUp}
            view={view}
            onOrbit={() => setFree(true)}
          />
          {vision !== null && <VisionMarkers markers={markers} index={vision} />}
          <Scene
            domino={domino}
            desktop={desktop}
            arcade={arcade}
            playPad={playPad}
            watchVideo={watchVideo}
            extras={extras}
            late={late}
            sunX={preview ? -105 : sun.x}
            golden={golden}
            greeting={visit.greeting}
            fireflies={normal && !day && (flies ?? sun.summer) && !extras.rain}
            asleep={asleep}
            thought={thought}
            monitorHint={monitorHint}
            drawerOpen={drawerOpen}
            flipped={flipped}
            toggleDrawer={toggleDrawer}
            flipPhoto={flipPhoto}
            taps={micTaps}
            tapMic={tapMic}
            open={caseOpen}
            toggleCase={toggleCase}
            phone={domino.phone ? 'back' : phone}
            glyphs={glyphs}
            tapPhone={tapPhone}
            onReady={() => setReady(true)}
            brightness={brightness}
            lamp={lamp}
            fault={fault}
            toggleLamp={toggleLamp}
            swap={swap}
            screenLayout={screenLayout}
            brew={brew}
            refill={refill}
            horn={horn}
            honk={honk}
            secret={!!secret}
            jumps={jumps}
            jump={jump}
            playback={playback}
          />
        </Canvas>
        <div className="shading" />
        {vision !== null && (
          <DeveloperVision
            markers={markers}
            index={vision}
            select={setVision}
            reset={() => select(0)}
          />
        )}
        <Guestbook open={extras.book.open} onOpenChange={extras.book.setOpen} />
        {normal && <MicrophoneOffer mic={extras.mic} />}
        {!outage && !arcade && !usingLaptop && !domino.run && (
          <header>
            <div className="utilities">
              {normal && (
                <Atmosphere
                  golden={preview}
                  toggleGolden={() => setPreview(!preview)}
                  flies={!day && (flies ?? sun.summer) && !extras.rain}
                  toggleFlies={() => {
                    if (!day && (flies ?? sun.summer) && !extras.rain) {
                      setFlies(false)
                      return
                    }
                    setFlies(true)
                    setPreview(false)
                    setManual(false)
                    extras.setRain(false)
                  }}
                  extras={extras}
                  late={late}
                  toggleLate={() => {
                    setPreview(false)
                    setLateOverride(!late)
                    resetLamp()
                  }}
                />
              )}
              <div className="glass modes">
                {[Sun, Moon].map((Icon, i) => (
                  <button
                    type="button"
                    key={i ? 'night' : 'day'}
                    aria-label={i ? 'Night' : 'Day'}
                    title={manual === !i ? 'Resume Tehran daylight' : i ? 'Night' : 'Day'}
                    aria-pressed={i === Number(!day)}
                    onClick={() => {
                      setPreview(false)
                      setLateOverride(null)
                      setManual(manual === !i ? null : !i)
                      resetLamp()
                    }}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="glass vision-audio"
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
        )}
        {normal && (
          <div className="desk-actions">
            <button
              type="button"
              className="glass"
              onClick={() => extras.book.setOpen(true)}
            >
              Open guestbook
            </button>
            <button
              type="button"
              className="glass"
              onClick={() => setVision(vision === null ? 0 : null)}
            >
              {vision === null ? 'Try on glasses' : 'Take off glasses'}
            </button>
            <button type="button" className="glass" onClick={toggleDrawer}>
              Open secret drawer
            </button>
            <button type="button" className="glass" onClick={tapMic}>
              Tap microphone
            </button>
            <button type="button" className="glass" onClick={toggleCase}>
              {earAction(caseOpen)}
            </button>
            <button type="button" className="glass" onClick={tapPhone}>
              Inspect Nothing Phone (1)
            </button>
            <button type="button" className="glass" onClick={refill}>
              Play Joey’s greeting
            </button>
            <button
              type="button"
              className="glass"
              onClick={away ? extras.showTicket : honk}
            >
              {away ? 'Read the bus ticket' : 'Honk the school bus'}
            </button>
            <button type="button" className="glass" onClick={playback.clickMouse}>
              Click Xiaomi mouse
            </button>
            <button type="button" className="glass" onClick={playback.insert}>
              Insert Red Dead Redemption II disc
            </button>
            <button type="button" className="glass" onClick={playPad}>
              Play PS5 controller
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
              {fault !== null ? 'Replace blown bulb' : 'Desk lamp'}
            </button>
            <button type="button" className="glass" onClick={extras.openDesktop}>
              Open Zorin OS
            </button>
            <button type="button" className="glass" onClick={swap}>
              {secret ? 'Dismiss Joey’s message' : monitorHint}
            </button>
            <button type="button" className="glass" onClick={playback.pomodoro}>
              {playback.clockAction}
            </button>
            <button type="button" className="glass" onClick={() => playback.sample()}>
              Play typing sound
            </button>
            <button type="button" className="glass" onClick={() => jump('figure')}>
              Make Pikachu jump
            </button>
            <button type="button" className="glass" onClick={() => jump('plush')}>
              Make the plush jump
            </button>
          </div>
        )}
        {drawerOpen && (
          <div className="desk-actions">
            <button type="button" className="glass" onClick={turnRoomKey}>
              Use key to visit original room
            </button>
          </div>
        )}
        {domino.run ? null : outage ? (
          <footer className="cinema">
            <div className="glass angles">
              <button type="button" onClick={extras.close}>
                <Power />
                Restore power
              </button>
            </div>
          </footer>
        ) : arcade ? (
          <ArcadeBar game={arcade} watchVideo={watchVideo} close={extras.close} />
        ) : focus === 'ticket' || focus === 'home' ? (
          <footer className="cinema arcade">
            <span className="mission-caption" role="status">
              {focus === 'ticket'
                ? 'The bus is missing! Check the drawer.'
                : 'Bus rescued! Midnight City unlocked.'}
            </span>
            <div className="glass angles">
              <button
                type="button"
                onClick={() => {
                  if (focus === 'ticket') {
                    extras.close()
                    toggleDrawer()
                  } else playPad()
                }}
              >
                {focus === 'ticket' ? 'Open drawer' : 'Play Midnight City'}
              </button>
              <button type="button" onClick={extras.close}>
                <X /> Close
              </button>
            </div>
          </footer>
        ) : usingLaptop ? null : focus ? (
          <FocusControls extras={extras} refill={refill} />
        ) : drawerOpen ? (
          <footer className="cinema drawer-controls">
            {away && !flipped && (
              <button type="button" className="glass bus-key" onClick={turnRoomKey}>
                <KeyRound />{' '}
                {mission === 'following'
                  ? 'Guide the bus home'
                  : 'Use key to find the bus'}
              </button>
            )}
            <span className="drawer-description" aria-live="polite">
              {flipped
                ? 'A little secret. Tap the mug three times.'
                : 'The drawer holds a sunset photo, a USB drive, an Ambient Gold cassette and a key to the original room.'}
            </span>
            <div className="glass angles">
              <button
                type="button"
                onClick={() => {
                  toggleDrawer()
                  extras.usb()
                }}
              >
                USB
              </button>
              <button type="button" onClick={flipPhoto}>
                <FlipHorizontal />
                {flipped ? 'Put back' : 'Flip photo'}
              </button>
              <button type="button" onClick={playback.toggleSound}>
                {playing ? <Pause /> : <Play />}
                {playing ? 'Pause tape' : 'Play tape'}
              </button>
              <i />
              <button type="button" aria-label="Close drawer" onClick={toggleDrawer}>
                <X /> Close
              </button>
            </div>
          </footer>
        ) : inspecting ? (
          <footer className="cinema phone-controls">
            <div className="glass angles">
              <button type="button" onClick={flip}>
                <FlipHorizontal />
                Flip
              </button>
              {phone === 'back' && (
                <button type="button" aria-pressed={glyphs} onClick={toggleGlyphs}>
                  <Zap />
                  Glyphs
                </button>
              )}
              <i />
              <button type="button" onClick={() => setPhone('docked')}>
                <X />
                Close
              </button>
            </div>
          </footer>
        ) : watching ? (
          <footer className="cinema">
            <div className="glass angles">
              <button
                type="button"
                disabled={phase === 'starting'}
                onClick={playback.toggleVideo}
              >
                {phase === 'playing' ? <Pause /> : <Play />}
                {phase === 'inserting'
                  ? 'Skip insertion'
                  : phase === 'starting'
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
        ) : vision !== null ? null : (
          <footer>
            <div className="gesture">
              <Mouse />
              Drag to rotate <span />{' '}
              <span className="scroll">
                Scroll to zoom
                <span className="pan"> · Drag white mouse</span>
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
      <DominoOverlay domino={domino} />
      <div className="desk-loader" role="status" aria-hidden={ready}>
        Loading…
      </div>
    </>
  )
}
