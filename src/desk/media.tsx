import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import type { Playback } from './playback'
import { effects } from './render'
import { panelTilt, screenCenter, screenHeight, speakerX } from './shelf'
import { paint } from './textures'

function noteTexture() {
  return paint(128, 128, (c) => {
    const note = new Path2D(
      'M47 85V16L108 6V85C108 109 64 115 64 94C64 81 80 74 94 76V35L61 41V97C61 121 17 127 17 105C17 93 33 84 47 85Z',
    )
    c.lineJoin = 'round'
    c.lineWidth = 9
    c.strokeStyle = '#342550'
    c.stroke(note)
    c.fillStyle = '#efe6ff'
    c.fill(note)
  })
}

function Notes() {
  const group = useRef<T.Group>(null)
  const map = useMemo(noteTexture, [])
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  const invalidate = useThree((s) => s.invalidate)
  const start = useRef(performance.now())
  useEffect(() => {
    const refresh = () => invalidate()
    reduce.addEventListener('change', refresh)
    return () => {
      reduce.removeEventListener('change', refresh)
      map.dispose()
    }
  }, [map, invalidate, reduce])
  useFrame(() => {
    if (!group.current) return
    const elapsed = (performance.now() - start.current) / 1000
    group.current.children.forEach((obj, i) => {
      const sprite = obj as T.Sprite
      const side = i % 2
      const age = elapsed / 2.1 - Math.floor(i / 2) * 0.5 - side * 0.09
      const t = reduce.matches ? 0.58 : age % 1
      sprite.visible = reduce.matches ? i < 2 : age >= 0
      const pop = T.MathUtils.smoothstep(t, 0, 0.15)
      const sway = Math.sin(t * 5.7 + i * 2)
      sprite.position.set(
        speakerX[side] + sway * 2 + (side ? 1 : -1) * t * 3,
        32 + 15 * t,
        -24 + 3 * t,
      )
      sprite.scale.setScalar((3.75 + 1.4 * (1 - t)) * pop)
      sprite.material.rotation = sway * 0.22
      sprite.material.opacity = pop * (1 - T.MathUtils.smoothstep(t, 0.6, 1))
    })
    if (!reduce.matches) invalidate()
  })
  return (
    <group ref={group}>
      {[0, 1, 2, 3].map((i) => (
        <sprite layers={effects} key={i} raycast={() => {}}>
          <spriteMaterial
            map={map}
            transparent
            depthWrite={false}
            toneMapped={false}
            color={i < 2 ? '#ffffff' : '#c3a6ff'}
          />
        </sprite>
      ))}
    </group>
  )
}

// Keep the native decoder's own surface attached to the monitor. The
// browser can composite every decoded frame without redrawing the room.
function Film({ video }: { video: HTMLVideoElement }) {
  const invalidate = useThree((s) => s.invalidate)
  const mount = useMemo(
    () => (host: HTMLDivElement | null) => {
      if (host) {
        host.appendChild(video)
        invalidate()
      } else video.remove()
    },
    [video, invalidate],
  )
  return (
    <Html
      transform
      position={screenCenter}
      rotation-x={-panelTilt}
      distanceFactor={(400 * screenHeight) / 720}
      pointerEvents="none"
      zIndexRange={[1, 1]}
    >
      <div ref={mount} className="desk-film" />
    </Html>
  )
}

export function Media({
  playback,
  glow,
  outage,
}: {
  playback: Playback
  glow: T.Texture
  outage: boolean
}) {
  const { stage, notes, phase, video } = playback
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    if (!stage) return
    camera.add(stage.listener)
    scene.add(...stage.emitters)
    return () => {
      camera.remove(stage.listener)
      scene.remove(...stage.emitters)
    }
  }, [stage, camera, scene])
  return (
    <>
      {!outage && notes && phase === 'off' && <Notes />}
      {phase !== 'off' && phase !== 'inserting' && <Film video={video} />}
      {phase !== 'off' &&
        [-1, 1].map((s) => (
          <group key={s}>
            <sprite
              position={[-68.2 + 2.7 * s, 36, -10.6 - 0.55 * s]}
              scale={[6, 13, 1]}
              raycast={() => {}}
            >
              <spriteMaterial
                map={glow}
                color="#347dff"
                blending={T.AdditiveBlending}
                opacity={0.88}
                depthWrite={false}
              />
            </sprite>
            <sprite
              position={[-40.25 + 3 * s, 4.12, -7 - 0.54 * s]}
              scale={[3.8, 4.6, 1]}
              raycast={() => {}}
            >
              <spriteMaterial
                map={glow}
                color="#397cff"
                blending={T.AdditiveBlending}
                opacity={0.72}
                depthWrite={false}
              />
            </sprite>
          </group>
        ))}
    </>
  )
}
