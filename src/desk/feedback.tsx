import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import type { Playback } from './playback'
import { effects } from './render'
import type { workstation } from './workstation'

const idle = new T.Color('#324345')
const peak = new T.Color('#97ffdd')

type FeedbackProps = Pick<ReturnType<typeof workstation>, 'mic' | 'earbuds' | 'input'> &
  Pick<Playback, 'typing' | 'mouseTap'> & {
    dirty: RefObject<boolean>
    syncKeys: boolean
    sliding: boolean
    movingMouse: RefObject<boolean>
    glow: T.Texture
    taps: number
    open: boolean
    reduce: MediaQueryList
  }

export function Feedback({
  input,
  typing,
  mouseTap,
  syncKeys,
  sliding,
  movingMouse,
  dirty,
  mic,
  earbuds,
  glow,
  taps,
  open,
  reduce,
}: FeedbackProps) {
  const light = useRef<T.Sprite>(null)
  const halo = useRef<T.SpriteMaterial>(null)
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    if (typing) input.type(typing.start, typing.point)
    invalidate()
  }, [input, typing, invalidate])
  useLayoutEffect(() => {
    input.click(mouseTap)
    invalidate()
  }, [input, mouseTap, invalidate])
  useLayoutEffect(() => {
    if (!syncKeys) return
    function key(e: KeyboardEvent) {
      if (e.repeat) return
      if (
        e.type === 'keydown' &&
        (e.defaultPrevented ||
          e.isComposing ||
          (e.target instanceof HTMLElement &&
            (e.target.isContentEditable ||
              e.target.closest(
                'input, textarea, select, [role="textbox"], [role="dialog"]',
              ))))
      )
        return
      if (input.key(e.code, e.type === 'keydown')) invalidate()
    }
    function release() {
      input.release()
      invalidate()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', release)
    return () => {
      release()
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', release)
    }
  }, [syncKeys, input, invalidate])
  const spring = useRef({ speed: 0, angle: 0 })
  const flash = useRef(-Infinity)
  const lid = useRef({ from: 0, start: 0, duration: 0 })
  useLayoutEffect(() => {
    if (!taps) return
    if (!reduce.matches) spring.current.speed = Math.min(4, spring.current.speed + 3)
    flash.current = performance.now()
    invalidate()
  }, [taps, invalidate, reduce])
  useLayoutEffect(() => {
    const from = earbuds.hinge.rotation.x
    const travel = Math.abs((open ? -1.87 : 0) - from) / 1.87
    lid.current = {
      from,
      start: performance.now(),
      duration: (open ? 450 : 340) * travel,
    }
    invalidate()
  }, [open, earbuds, invalidate])
  useFrame((_, dt) => {
    const state = spring.current
    if (state.speed || state.angle) {
      for (let t = Math.min(dt, 0.05); t > 0; t -= 1 / 120) {
        const h = Math.min(t, 1 / 120)
        state.speed -= (330 * state.angle + 12 * state.speed) * h
        state.angle += state.speed * h
      }
      if (reduce.matches || Math.abs(state.angle) + Math.abs(state.speed) / 18 < 0.001)
        state.speed = state.angle = 0
      mic.joint.rotation.z = state.angle
      light.current?.position
        .copy(mic.diode)
        .sub(mic.pivot)
        .applyQuaternion(mic.joint.quaternion)
        .add(mic.pivot)
      // Move only the suspended mic between passes at the start and end.
      const moving = !!(state.angle || state.speed)
      if (mic.joint.layers.isEnabled(1) !== moving) {
        mic.joint.traverse((o) => {
          if (
            !(o instanceof T.Mesh) ||
            (o.material.visible && o.material !== mic.indicator)
          )
            o.layers.set(moving ? 1 : 0)
        })
        dirty.current = true
      }
      invalidate()
    }
    const now = performance.now()
    if (input.update(now, dirty, sliding || movingMouse.current)) invalidate()
    const motion = lid.current
    if (motion.duration) {
      const t = reduce.matches ? 1 : Math.min(1, (now - motion.start) / motion.duration)
      const ease = T.MathUtils.smoothstep(t, 0, 1)
      earbuds.hinge.rotation.x = T.MathUtils.lerp(motion.from, open ? -1.87 : 0, ease)
      earbuds.status.color.set(earbuds.hinge.rotation.x < -0.2 ? '#f2fffc' : '#595e62')
      const layer = t === 1 ? 0 : 1
      if (!earbuds.movingParts[0].layers.isEnabled(layer) || t === 1) {
        for (const part of earbuds.movingParts) part.layers.set(layer)
        dirty.current = true
      }
      if (t === 1) motion.duration = 0
      else invalidate()
    }
    if (flash.current === -Infinity || !halo.current) return
    const age = now - flash.current
    const strength = 1 - T.MathUtils.smoothstep(age, 85, 480)
    mic.indicator.color.lerpColors(idle, peak, strength)
    halo.current.opacity = strength * 0.68
    if (strength > 0) invalidate()
    else flash.current = -Infinity
  })
  return (
    <sprite
      ref={light}
      layers={effects}
      position={mic.diode}
      scale={4.6}
      raycast={() => {}}
    >
      <spriteMaterial
        ref={halo}
        map={glow}
        color="#58ffc0"
        transparent
        opacity={0}
        depthWrite={false}
        blending={T.AdditiveBlending}
      />
    </sprite>
  )
}
