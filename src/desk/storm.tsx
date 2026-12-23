import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useRef } from 'react'
import * as T from 'three'
import type { Playback } from './playback'

// Shape a low rumble and several softer rolling echoes from one noise buffer.
function thunder(listener: T.AudioListener, distance: number) {
  const ctx = listener.context
  const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let low = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate
    low = 0.97 * low + 0.03 * (2 * Math.random() - 1)
    const attack = Math.min(1, t / 0.09)
    const roll = 0.66 + 0.25 * Math.sin(t * 7) + 0.09 * Math.sin(t * 19)
    samples[i] = low * attack * roll * Math.exp(-t * 0.72) * Math.min(1, 5 - t)
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.playbackRate.value = 0.85 + Math.random() * 0.25
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(950 - distance * 145, ctx.currentTime)
  filter.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 3)
  const gain = ctx.createGain()
  gain.gain.value = 0.95 - distance * 0.13
  const pan = ctx.createStereoPanner()
  pan.pan.value = -0.48 + Math.random() * 0.5
  source.connect(filter).connect(gain).connect(pan).connect(listener.gain)
  source.onended = () => {
    source.disconnect()
    filter.disconnect()
    gain.disconnect()
    pan.disconnect()
  }
  source.start()
  return () => source.stop()
}

export function Storm({
  lightning,
  stage,
  dirty,
  layers,
}: {
  lightning: RefObject<number>
  stage: Playback['stage']
  dirty: RefObject<boolean>
  layers: T.Layers
}) {
  const light = useRef<T.DirectionalLight>(null)
  const start = useRef(-Infinity)
  const proximity = useRef(0)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let next = 0,
      echo = 0
    let stop: (() => void) | undefined
    function strike() {
      const distance = 1.6 + Math.random() * 2.9
      if (!reduce.matches) {
        proximity.current = 1 - (distance - 1.6) / 2.9
        start.current = performance.now()
        invalidate()
      }
      echo = window.setTimeout(() => {
        if (stage?.listener.context.state === 'running' && !document.hidden)
          stop = thunder(stage.listener, distance)
      }, distance * 1000)
      next = window.setTimeout(strike, 26000 + Math.random() * 42000)
    }
    function clear() {
      clearTimeout(next)
      clearTimeout(echo)
      stop?.()
      stop = undefined
      start.current = -Infinity
      lightning.current = 0
      if (light.current) light.current.intensity = 0
      dirty.current = true
      invalidate()
    }
    function schedule() {
      clear()
      if (!document.hidden) next = window.setTimeout(strike, 3000 + Math.random() * 3000)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    reduce.addEventListener('change', schedule)
    return () => {
      clear()
      document.removeEventListener('visibilitychange', schedule)
      reduce.removeEventListener('change', schedule)
    }
  }, [stage, dirty, invalidate, lightning])
  useFrame(() => {
    if (!light.current || start.current === -Infinity) return
    const age = performance.now() - start.current
    const glow =
      T.MathUtils.smoothstep(age, 0, 110) * (1 - T.MathUtils.smootherstep(age, 110, 850))
    lightning.current = glow * (0.5 + 0.5 * proximity.current)
    light.current.intensity = 2.3 * lightning.current
    dirty.current = true
    if (age >= 850) start.current = -Infinity
    else invalidate()
  })
  return (
    <directionalLight
      ref={light}
      layers={layers}
      position={[-85, 70, 26]}
      color="#aacfff"
      intensity={0}
    />
  )
}
