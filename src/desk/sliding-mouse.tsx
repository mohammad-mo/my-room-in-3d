import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffectEvent, useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import type { Burst } from './sparks'

export function SlidingMouse({
  root,
  dirty,
  moving,
  onTap,
  burst,
  reduce,
}: {
  root: T.Group
  dirty: RefObject<boolean>
  moving: RefObject<boolean>
  onTap: () => void
  burst: RefObject<Burst | null>
  reduce: MediaQueryList
}) {
  const { camera, gl, invalidate } = useThree()
  const advance = useRef<((dt: number) => void) | null>(null)
  const tap = useEffectEvent(onTap)
  useLayoutEffect(() => {
    const canvas = gl.domElement
    const parts = root.children.filter(
      (o): o is T.Mesh<T.BufferGeometry, T.Material> =>
        o instanceof T.Mesh && o.name === 'mouse',
    )
    const ray = new T.Raycaster()
    const surface = new T.Plane(new T.Vector3(0, 1, 0), -2)
    const point = new T.Vector3()
    const mouse = new T.Vector3(27, 2, 16.3)
    const offset = new T.Vector3()
    const velocity = new T.Vector3()
    let held: PointerEvent | null = null
    let moved = false
    let dragging = false
    let captured = false
    let last = 0
    // Put the mouse back in the room cache when friction brings it to rest.
    function dynamic(active: boolean) {
      if (moving.current === active) return
      moving.current = active
      for (const part of parts) if (part.material.visible) part.layers.set(active ? 1 : 0)
      dirty.current = true
    }

    function aim(e: PointerEvent) {
      const r = canvas.getBoundingClientRect()
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height,
        ),
        camera,
      )
      return ray.ray.intersectPlane(surface, point)
    }
    function down(e: PointerEvent) {
      if (held) return
      captured = false
      if (!e.isPrimary || e.button !== 0 || e.shiftKey || !aim(e)) return
      // Avoid raycasting the whole workstation on unrelated presses.
      if (!ray.intersectObjects(parts, false).length) return
      if (ray.intersectObject(root)[0]?.object.name !== 'mouse') return
      // Capture before OrbitControls so a flick doesn't rotate the room.
      e.stopImmediatePropagation()
      canvas.setPointerCapture(e.pointerId)
      captured = true
      held = e
      dragging = false
      last = e.timeStamp
      offset.copy(mouse).sub(point)
      velocity.setScalar(0)
      canvas.style.cursor = 'grabbing'
    }
    function place(x: number, z: number) {
      // Allow for the shell radius at the keyboard, wrist rest and mat edges.
      mouse.x = T.MathUtils.clamp(x, 12.3, 35)
      mouse.z = T.MathUtils.clamp(z, 9.4, 18.4)
      if (mouse.x !== x) velocity.x *= -0.22
      if (mouse.z !== z) velocity.z *= -0.22
      for (const part of parts) part.position.set(mouse.x - 27, 0, mouse.z - 16.3)
      invalidate()
    }
    function move(e: PointerEvent) {
      if (!held || held.pointerId !== e.pointerId) return
      e.stopImmediatePropagation()
      if (!aim(e)) return
      if (!dragging && Math.hypot(e.clientX - held.clientX, e.clientY - held.clientY) < 4)
        return
      dragging = true
      moved = true
      dynamic(true)
      point.add(offset)
      velocity
        .copy(point)
        .sub(mouse)
        .multiplyScalar(1000 / Math.max(8, e.timeStamp - last))
        .clampLength(0, 70)
      last = e.timeStamp
      place(point.x, point.z)
    }
    function finish(e: PointerEvent) {
      if (!held || held.pointerId !== e.pointerId) return
      held = null
      canvas.style.cursor = ''
      if (e.type !== 'pointerup' || reduce.matches || e.timeStamp - last > 80)
        velocity.setScalar(0)
      if (!dragging && e.type === 'pointerup') {
        tap()
        burst.current?.(mouse)
      }
      invalidate()
    }
    // The native click after a captured gesture must not activate the object underneath.
    function click(e: MouseEvent) {
      if (captured) e.stopImmediatePropagation()
      captured = false
    }
    advance.current = (dt) => {
      if (held || !moving.current) return
      if (velocity.lengthSq() < 0.25) {
        dynamic(false)
        return
      }
      const decay = Math.exp(-9 * Math.min(dt, 0.05))
      const step = (1 - decay) / 9
      place(mouse.x + velocity.x * step, mouse.z + velocity.z * step)
      velocity.multiplyScalar(decay)
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('pointerup', finish, true)
    canvas.addEventListener('pointercancel', finish, true)
    canvas.addEventListener('lostpointercapture', finish)
    canvas.addEventListener('click', click, true)
    return () => {
      canvas.removeEventListener('pointerdown', down, true)
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('pointerup', finish, true)
      canvas.removeEventListener('pointercancel', finish, true)
      canvas.removeEventListener('lostpointercapture', finish)
      canvas.removeEventListener('click', click, true)
      if (held) {
        canvas.releasePointerCapture(held.pointerId)
        canvas.style.cursor = ''
      }
      advance.current = null
      if (moved) {
        for (const part of parts) {
          part.position.setScalar(0)
          part.layers.set(0)
        }
        moving.current = false
        dirty.current = true
        invalidate()
      }
    }
  }, [root, camera, gl, dirty, invalidate, moving, burst, reduce])
  useFrame((_, dt) => advance.current?.(dt))
  return null
}
