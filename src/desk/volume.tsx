import { Html } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import type { Playback } from './playback'

export function VolumeKnob({
  knob,
  dirty,
  enabled,
  volume,
  setVolume,
}: Pick<Playback, 'volume' | 'setVolume'> & {
  knob: T.Object3D
  dirty: RefObject<boolean>
  enabled: boolean
}) {
  const { camera, gl, invalidate } = useThree()
  const [show, setShow] = useState(false)
  const level = useRef(volume)
  useLayoutEffect(() => {
    level.current = volume
    knob.rotation.z = (0.5 - volume / 100) * Math.PI * 1.5
    dirty.current = true
    invalidate()
  }, [knob, volume, dirty, invalidate])
  useEffect(() => {
    if (!enabled) return
    const canvas = gl.domElement
    const ray = new T.Raycaster()
    let drag: { id: number; x: number; y: number; start: number } | null = null
    let hide = 0
    function down(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary || drag) return
      const box = canvas.getBoundingClientRect()
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - box.left) * 2) / box.width - 1,
          1 - ((e.clientY - box.top) * 2) / box.height,
        ),
        camera,
      )
      if (!ray.intersectObject(knob).length) return
      // Claim only a knob press before OrbitControls starts rotating the room.
      e.stopImmediatePropagation()
      canvas.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: level.current }
      clearTimeout(hide)
      setShow(true)
      canvas.style.cursor = 'grabbing'
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      e.stopImmediatePropagation()
      const delta = e.clientX - drag.x + drag.y - e.clientY
      setVolume(T.MathUtils.clamp(Math.round(drag.start + delta / 1.6), 0, 100))
    }
    function finish(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      drag = null
      canvas.style.cursor = ''
      hide = window.setTimeout(() => setShow(false), 900)
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('lostpointercapture', finish)
    return () => {
      canvas.removeEventListener('pointerdown', down, true)
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('lostpointercapture', finish)
      if (drag) {
        canvas.releasePointerCapture(drag.id)
        canvas.style.cursor = ''
      }
      clearTimeout(hide)
      setShow(false)
    }
  }, [enabled, knob, gl, camera, setVolume])
  return show ? (
    <Html
      position={knob.getWorldPosition(new T.Vector3())}
      center
      pointerEvents="none"
      zIndexRange={[2, 2]}
    >
      <output className="speaker-level">{volume}%</output>
    </Html>
  ) : null
}
