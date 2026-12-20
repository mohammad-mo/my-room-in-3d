import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { Map as Course, Film, Pause, Play, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import * as T from 'three'
import { dualSense } from './dualsense'
import { Model } from './model'
import type { Playback } from './playback'
import type { SunsetRun } from './sunset-run'

// The pad is built clockwise from the right, first the D-pad then the symbols.
const labels = [
  'Right',
  'Brake',
  'Left',
  'Jump',
  'Restart',
  'Jump',
  'Shield',
  'Pause / resume',
  'Arthur video',
  'Jump',
  'Steer',
  'Steer',
]
const keys: Record<string, number> = {
  ArrowRight: 0,
  KeyD: 0,
  ArrowDown: 1,
  KeyS: 1,
  ArrowLeft: 2,
  KeyA: 2,
  ArrowUp: 3,
  KeyW: 3,
  KeyR: 4,
  Space: 5,
  KeyX: 5,
  KeyF: 6,
  KeyP: 7,
}
function createPad(hardware: T.Group) {
  const m = new Model()
  const { pad, buttons, sticks } = dualSense(m, hardware)
  pad.position.set(0, 0, 0)
  pad.rotation.set(Math.PI / 2 - 0.09, 0, 0)
  pad.traverse((node) => {
    node.layers.set(1)
    node.castShadow = node.receiveShadow = false
    node.raycast = () => {}
  })
  const hit = new T.MeshBasicMaterial({ visible: false })
  const caps = buttons.map((button, i) => {
    const { x, y, z } = button.position
    m.cylinder(pad, hit, x, 2, z, i < 4 ? 0.63 : 0.81, 0.45).name = String(i)
    return { button, y, until: 0 }
  })
  m.cylinder(pad, hit, 0, 2, 0, 1.05, 0.4).name = '8'
  m.box(pad, hit, 0, 2, -3, 5.3, 0.5, 2.8).name = '9'
  sticks.forEach((stick, i) => {
    m.cylinder(pad, hit, stick.position.x, 2.65, 0.075, 1.24, 0.75).name = String(10 + i)
  })
  return { m, caps, sticks }
}
type Input = { index: number; startX: number; startY: number; x: number; y: number }
export function PlayablePad({
  hardware,
  game,
  wallpaper,
  playback,
  watchVideo,
}: {
  hardware: T.Group
  game: SunsetRun
  wallpaper: T.Texture
  playback: Playback
  watchVideo: () => void
}) {
  const { m, caps, sticks } = useMemo(() => createPad(hardware), [hardware])
  const inputs = useMemo(() => new Map<string | number, Input>(), [])
  const invalidate = useThree((s) => s.invalidate)
  const canvas = useThree((s) => s.gl.domElement)
  const size = useThree((s) => s.size)
  const width = Math.min(size.width * 0.89, size.height * 0.49)
  useEffect(() => () => m.dispose(), [m])
  useEffect(() => game.subscribe(invalidate), [game, invalidate])
  const press = useCallback(
    (id: number | string, index: number, x = 0, y = 0) => {
      if (game.escaping) return
      if (index === 8) {
        watchVideo()
        return
      }
      inputs.set(id, { index, startX: x, startY: y, x: 0, y: 0 })
      if (caps[index]) caps[index].until = performance.now() + 90
      void playback.cue('pad')
      game.press(index === 9 ? 5 : index)
      invalidate()
    },
    [watchVideo, caps, inputs, playback, game, invalidate],
  )
  useEffect(() => {
    const up = (e: PointerEvent | KeyboardEvent) => {
      if (inputs.delete('code' in e ? e.code : e.pointerId)) invalidate()
    }
    const down = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !Object.hasOwn(keys, e.code)) return
      if (
        e.code === 'Space' &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(':focus-visible')
      )
        return
      e.preventDefault()
      if (!e.repeat) press(e.code, keys[e.code])
    }
    function move(e: PointerEvent) {
      const input = inputs.get(e.pointerId)
      if (!input || input.index < 10) return
      input.x = T.MathUtils.clamp((e.clientX - input.startX) / (width * 0.08), -1, 1)
      const y = T.MathUtils.clamp((e.clientY - input.startY) / (width * 0.08), -1, 1)
      if (y < -0.55 && input.y >= -0.55) game.press(5)
      input.y = y
      invalidate()
    }
    function blur() {
      inputs.clear()
      game.pause()
      invalidate()
    }
    window.addEventListener('blur', blur)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('blur', blur)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [game, inputs, width, invalidate, press])
  function clear() {
    canvas.style.cursor = ''
    canvas.title = ''
  }
  useEffect(
    () => () => {
      canvas.style.cursor = ''
      canvas.title = ''
    },
    [canvas],
  )
  useFrame(({ camera }, dt) => {
    // Hold the pad in camera space, separate from the cached desk.
    const height = 28 * Math.tan(T.MathUtils.degToRad(31 / 2))
    const center = size.width < size.height * 0.72 ? 0.645 : 0.69
    m.root.scale.setScalar((height * width) / size.height / 16)
    m.root.quaternion.copy(camera.quaternion)
    m.root.position
      .set(0, height * (0.5 - center), -14)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    const held = [...inputs.values()]
    let direction = 0,
      braking = false,
      moving = false
    const now = performance.now()
    for (const [i, { button, y, until }] of caps.entries()) {
      const down = held.some((key) => key.index === i)
      const pressed = down || now < until
      if (!down && pressed) moving = true
      const target = pressed ? y - 0.19 : y
      if (down && i === 0) direction++
      if (down && i === 2) direction--
      if (down && i === 1) braking = true
      button.position.y = pressed
        ? target
        : T.MathUtils.damp(button.position.y, target, 24, dt)
      if (Math.abs(button.position.y - target) > 0.002) moving = true
    }
    sticks.forEach((stick, i) => {
      const drag = held.find((key) => key.index === 10 + i)
      stick.rotation.z = -(drag?.x ?? 0) * 0.24
      stick.rotation.x = (drag?.y ?? 0) * 0.24
      direction += drag?.x ?? 0
      if (drag && drag.y > 0.55) braking = true
    })
    game.frame(
      dt,
      T.MathUtils.clamp(direction, -1, 1),
      braking,
      wallpaper.image as HTMLCanvasElement,
    )
    if (moving || game.status() === 'playing' || game.status() === 'escaping')
      invalidate()
  })
  return (
    <primitive
      object={m.root}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        canvas.title = labels[Number(e.object.name)]
        canvas.style.cursor = 'pointer'
      }}
      onPointerOut={clear}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (e.button === 0)
          press(e.pointerId, Number(e.object.name), e.clientX, e.clientY)
      }}
    />
  )
}

export function ArcadeBar({
  game,
  close,
  watchVideo,
}: {
  game: SunsetRun
  close: () => void
  watchVideo: () => void
}) {
  const phase = useSyncExternalStore(game.subscribe, game.status)
  if (phase === 'escaping' || phase === 'gone')
    return (
      <footer className="cinema arcade" role="status">
        The bus is leaving Sunset Run…
      </footer>
    )
  const label = { ready: 'Start', playing: 'Pause', paused: 'Resume', over: 'Retry' }[
    phase
  ]
  return (
    <footer className="cinema arcade">
      <div className="arcade-help">× / Space jump　 ← → steer　 □ / F shield</div>
      <div className="glass angles">
        <button
          type="button"
          onClick={(e) => {
            game.toggle()
            e.currentTarget.blur()
          }}
        >
          {phase === 'playing' ? <Pause /> : <Play />}
          {label}
        </button>
        {game.unlocked && (
          <button
            type="button"
            aria-label="Switch course"
            title="Switch course"
            onClick={(e) => {
              game.switchCourse()
              e.currentTarget.blur()
            }}
          >
            <Course />
          </button>
        )}
        <button type="button" onClick={watchVideo}>
          <Film />
          {game.unlocked ? 'Video' : 'Arthur video'}
        </button>
        <button type="button" onClick={close}>
          <X />
          Exit
        </button>
      </div>
    </footer>
  )
}
