import { useFrame } from '@react-three/fiber'
import { ChevronLeft, ChevronRight, CodeXml, Glasses, RotateCcw, X } from 'lucide-react'
import { type RefObject, useEffect, useMemo } from 'react'
import * as T from 'three'
import { coaster } from './coffee'
import type { XYZ } from './model'
import { consolePosition, consoleYaw } from './playstation'
import { effects } from './render'
import { panelTilt, screenCenter, screenHeight, screenWidth, speakerX } from './shelf'
import { bulbCenter } from './tvarhand'
import './developer-vision.css'

type Detail = {
  title: string
  file: string
  code: string
  note: string
  center: XYZ
  pin?: XYZ
  size: XYZ
  rotation?: XYZ
}

// Centres and inspection volumes are in desk coordinates, in centimetres.
const details: Detail[] = [
  {
    title: 'Living wallpaper',
    file: 'textures.ts',
    code: 'c.drawImage(lake, 0, y, 480, 2, shift, y, 480, 2)',
    note: 'The lake shimmers as two-pixel strips of reflected sunlight slide sideways.',
    center: screenCenter.toArray(),
    size: [screenWidth, screenHeight, 0.6],
    rotation: [-panelTilt, 0, 0],
  },
  {
    title: 'Speaker cones',
    file: 'sounds.ts',
    code: 'const rms = Math.sqrt(energy / samples.length)',
    note: 'Bass energy drives both the speaker cones and the glow behind the monitor.',
    center: [speakerX[0], 25, -27.8],
    size: [9.5, 24.7, 5.2],
    rotation: [-0.175, 0.24, 0],
  },
  {
    title: 'Disc drive',
    file: 'disc.ts',
    code: 'disc.position.lerp(approach, lift).lerp(insideDrive, feed)',
    note: 'The disc lifts out of its case, lines up with the drive, then slides inside.',
    center: [consolePosition[0], 19.5, consolePosition[2]],
    pin: [-65, 14, -11],
    size: [11, 40, 26],
    rotation: [0, consoleYaw, 0],
  },
  {
    title: 'Coffee steam',
    file: 'steam.tsx',
    code: 'vec3 q=vec3(p.x,y-6.7*t,p.z);',
    note: 'A shader curls steam with 3D noise. The wisps fade over three minutes.',
    center: [coaster[0], 10.5, coaster[2]],
    size: [10, 21, 10],
  },
  {
    title: 'Moving keycaps',
    file: 'peripherals.ts',
    code: 'pos.setY(i, rest[i] - 0.165 * down)',
    note: 'All keys share one mesh. Only the pressed key’s vertices move.',
    center: [-5, 1.2, 21],
    size: [28.4, 1.8, 12.6],
  },
  {
    title: 'Desk clock',
    file: 'shelf.ts',
    code: 'const map = paint(28, 1, () => {})',
    note: 'A single row of 28 pixels lights all four digits, one pixel per segment.',
    center: [-3, 4.98, -19.2],
    size: [22, 9, 2.2],
  },
  {
    title: 'Nothing Glyphs',
    file: 'phone-view.tsx',
    code: 'bloom.opacity = Math.min(1, light * 0.36)',
    note: 'A sine wave pulses the rear LEDs and their glow behind the phone.',
    center: [30, 10.6, -3.7],
    size: [8, 16.4, 1.3],
    rotation: [-0.51, -0.14, 0],
  },
  {
    title: 'Lamp filament',
    file: 'lamp.tsx',
    code: 'bulb.emissiveIntensity = power * 5',
    note: 'Flick the switch twice quickly. Two flashes mimic a failing filament.',
    center: bulbCenter,
    size: [8, 12, 8],
  },
]

type Selection = { markers: RefObject<HTMLDivElement | null>; index: number }

const unit = new T.BoxGeometry()
export function VisionMarkers({ markers, index }: Selection) {
  const active = details[index]
  const { matrix, last, points, placed, layout } = useMemo(
    () => ({
      matrix: new T.Matrix4(),
      last: new T.Matrix4(),
      points: details.map(() => new T.Vector3()),
      placed: [] as T.Vector3[],
      layout: { width: 0, height: 0, selected: -1 },
    }),
    [],
  )

  // The desk renderer updates the camera at priority 1. Project once per camera
  // change, without starting a second animation loop or rerendering React.
  useFrame(({ camera, size: { width, height } }) => {
    const pins = markers.current?.children
    if (!pins?.length) return
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (
      last.equals(matrix) &&
      layout.width === width &&
      layout.height === height &&
      layout.selected === index
    )
      return
    last.copy(matrix)
    layout.width = width
    layout.height = height
    layout.selected = index
    placed.length = 0
    // Keep the selected pin when two targets converge in a narrow view.
    for (let n = 0; n < details.length; n++) {
      const i = n === 0 ? index : n <= index ? n - 1 : n
      const pin = pins[i] as HTMLButtonElement
      const point = points[i]
        .fromArray(details[i].pin ?? details[i].center)
        .applyMatrix4(matrix)
      point.x = Math.round(((point.x + 1) * width) / 2)
      point.y = Math.round(((1 - point.y) * height) / 2)
      // Nudge close pins out of each other’s tap areas by at most 12px.
      for (const other of placed) {
        const dx = point.x - other.x
        const dy = point.y - other.y
        const distance = Math.hypot(dx, dy)
        if (distance >= 30 && distance < 42) {
          point.x = other.x + (dx * 42) / distance
          point.y = other.y + (dy * 42) / distance
        }
      }
      const visible =
        Math.abs(point.z) <= 1 &&
        point.x >= 18 &&
        point.x <= width - 18 &&
        point.y >= 18 &&
        point.y <= height - 18 &&
        !placed.some((p) => Math.hypot(point.x - p.x, point.y - p.y) < 41.9)
      pin.style.visibility = visible ? 'visible' : 'hidden'
      if (!visible) continue
      placed.push(point)
      pin.style.transform = `translate3d(${point.x}px,${point.y}px,0)`
    }
  }, 2)

  return (
    <lineSegments
      position={active.center}
      scale={active.size}
      rotation={active.rotation ?? [0, 0, 0]}
      layers={effects}
      renderOrder={100}
      raycast={() => {}}
    >
      <edgesGeometry args={[unit]} />
      <lineBasicMaterial
        color="#c6ffed"
        transparent
        opacity={0.65}
        depthTest={false}
        depthWrite={false}
      />
    </lineSegments>
  )
}

function Lenses() {
  return (
    <svg className="vision-lenses" viewBox="0 0 1000 390" aria-hidden="true">
      <defs>
        <linearGradient id="acetate" x2="0.2" y2="1">
          <stop stopColor="#fff5da" stopOpacity=".72" />
          <stop offset=".28" stopColor="#ccbda9" stopOpacity=".23" />
          <stop offset=".73" stopColor="#c5cdf6" stopOpacity=".18" />
          <stop offset="1" stopColor="#fff3d4" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id="glass-tint" x2=".28" y2="1">
          <stop stopColor="#939aff" stopOpacity=".22" />
          <stop offset=".33" stopColor="#becaff" stopOpacity=".025" />
          <stop offset=".8" stopColor="#917ffe" stopOpacity=".01" />
          <stop offset="1" stopColor="#c3b4ff" stopOpacity=".12" />
        </linearGradient>
        <path
          id="vision-rim"
          d="M25 92 C26 34 85 17 215 15 S462 30 462 109 C462 168 436 278 406 319 C375 362 328 373 222 373 C109 373 70 355 49 296 C31 246 24 158 25 92Z"
        />
      </defs>
      <path
        d="M456 78 Q500 55 544 78"
        stroke="url(#acetate)"
        fill="none"
        style={{ strokeWidth: 14 }}
      />
      {[false, true].map((flip) => (
        <g
          key={String(flip)}
          transform={flip ? 'translate(1000 0) scale(-1 1)' : undefined}
        >
          <use
            href="#vision-rim"
            fill="url(#glass-tint)"
            stroke="url(#acetate)"
            strokeWidth="9"
          />
          <use
            href="#vision-rim"
            fill="none"
            stroke="#fff9ee"
            strokeOpacity=".47"
            strokeWidth="1.5"
          />
          <path
            d="M35 105 Q26 27 195 25"
            stroke="#ffffff85"
            strokeWidth="2"
            fill="none"
          />
        </g>
      ))}
    </svg>
  )
}

export function DeveloperVision({
  markers,
  index,
  select,
  reset,
}: Selection & {
  select: (next: number | null) => void
  reset: () => void
}) {
  const active = details[index]
  const previous = (index + details.length - 1) % details.length
  const next = (index + 1) % details.length
  useEffect(() => {
    function browse(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      const target = event.key === 'ArrowLeft' ? previous : next
      select(target)
      if (markers.current?.contains(document.activeElement)) {
        const pin = markers.current.children[target] as HTMLButtonElement
        pin.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', browse)
    return () => window.removeEventListener('keydown', browse)
  }, [previous, next, select, markers])
  return (
    <section className="vision" aria-label="Developer Vision">
      <Lenses />
      <div className="vision-tools glass">
        <Glasses /> Developer Vision
        <button type="button" onClick={reset} title="Reset view" aria-label="Reset view">
          <RotateCcw />
        </button>
        <button
          type="button"
          onClick={() => select(null)}
          title="Remove glasses"
          aria-label="Remove glasses"
        >
          <X />
        </button>
      </div>
      <div className="vision-pins" ref={markers}>
        {details.map(({ title }, i) => (
          <button
            type="button"
            key={title}
            aria-label={`Inspect ${title}`}
            title={title}
            aria-pressed={i === index}
            onClick={() => select(i)}
          >
            {i === index ? <CodeXml /> : <span />}
          </button>
        ))}
      </div>
      <div className="vision-card glass">
        <div className="vision-nav">
          <button
            type="button"
            aria-label="Previous object"
            onClick={() => select(previous)}
          >
            <ChevronLeft />
          </button>
          <span>
            {index + 1} / {details.length}
          </span>
          <button type="button" aria-label="Next object" onClick={() => select(next)}>
            <ChevronRight />
          </button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{active.title}</strong>
          <p>{active.note}</p>
          <div className="vision-code">
            <samp>{active.file}</samp>
            <code>{active.code}</code>
          </div>
        </div>
      </div>
    </section>
  )
}
