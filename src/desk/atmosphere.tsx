import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo } from 'react'
import * as T from 'three'
import { draft, eddy } from './airflow'
import { overlayDepth } from './model'
import { effects } from './render'
import { paint, randomSequence } from './textures'

// Store three independent sheets of streaks in the RGB channels. The GPU
// scrolls them at different speeds without uploading a canvas every frame.
function windowLight() {
  const rand = randomSequence(433)
  const map = paint(512, 512, (c) => {
    c.fillStyle = 'black'
    c.fillRect(0, 0, 512, 512)
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'round'
    for (let i = 0; i < 240; i++) {
      const s = rand(),
        x = rand() * 504 + 4,
        y = rand() * 512
      const length = 2 + s ** 3 * 28
      c.strokeStyle = s < 0.5 ? '#d00000' : s < 0.82 ? '#00dd00' : '#0000ee'
      c.lineWidth = 0.8 + 1.6 * s
      for (const top of [y, y + 512]) {
        c.beginPath()
        c.moveTo(x, top)
        c.lineTo(x + 1, top - length)
        c.stroke()
      }
    }
  })
  map.colorSpace = T.NoColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  return { streaks: new T.Uniform(map), weather: new T.Uniform(new T.Vector3()) }
}

const rainVertex = `
varying vec2 pane;
void main(){
  pane=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const rainFragment = `
uniform sampler2D streaks;
uniform vec3 weather;
uniform vec2 intensity;
varying vec2 pane;

void main(){
  float time=weather.x, wind=weather.y, flash=weather.z;
  vec2 p=pane;
  p.x+=wind*(p.y-.5)*.06;
  float drops=texture2D(streaks,p+vec2(0.,time*.018)).r
    +texture2D(streaks,p+vec2(wind*.007,time*.056)).g
    +texture2D(streaks,p+vec2(wind*.014,time*.143)).b;
  vec2 bar=abs(pane-vec2(.486,.56));
  float frame=mix(.4,1.,smoothstep(.006,.01,min(bar.x,bar.y)));
  float haze=max(0.,1.-length(pane-vec2(.52,.49))*2.05);
  vec3 light=mix(vec3(.37,.60,1.),vec3(.81,.94,1.),min(drops,1.));
  gl_FragColor=vec4(light,.50*haze*frame*(intensity.x+flash*intensity.y));
  #include <colorspace_fragment>
}`

function dustSeeds() {
  const random = randomSequence(2221)
  return Array.from({ length: 72 }, () => [
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 2 - 1,
    random() * 6.28,
  ])
}

export function Air({
  lightning,
  fireflies,
  rain,
  dust,
  dustPosition,
  glow,
}: {
  lightning: RefObject<number>
  fireflies: boolean
  rain: boolean
  dust: boolean
  dustPosition: T.Vector3
  glow: T.Texture
}) {
  const pane = useMemo(windowLight, [])
  const wall = useMemo(
    () => ({ ...pane, intensity: new T.Uniform(new T.Vector2(0.72, 0.28)) }),
    [pane],
  )
  const desk = useMemo(
    () => ({ ...pane, intensity: new T.Uniform(new T.Vector2(0.56, 0.42)) }),
    [pane],
  )
  const seeds = useMemo(dustSeeds, [])
  const motes = useMemo(
    () => new T.BufferAttribute(new Float32Array(seeds.length * 3), 3),
    [seeds],
  )
  const flies = useMemo(
    () => ({
      positions: new T.BufferAttribute(new Float32Array(24), 3),
      colors: new T.BufferAttribute(new Float32Array(24), 3),
    }),
    [],
  )
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
  useEffect(() => () => pane.streaks.value.dispose(), [pane])
  useEffect(() => {
    if (!rain && !dust && !fireflies) return
    let timer: number
    function schedule() {
      clearInterval(timer)
      invalidate()
      if (!rain && !document.hidden && !reduced.matches)
        timer = window.setInterval(() => invalidate(), 50)
    }
    schedule()
    reduced.addEventListener('change', schedule)
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearInterval(timer)
      reduced.removeEventListener('change', schedule)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [rain, dust, fireflies, invalidate, reduced])
  useFrame(() => {
    if (!rain && !dust && !fireflies) return
    const t = reduced.matches ? 0 : performance.now() / 1000
    if (fireflies) {
      for (let i = 0; i < flies.positions.count; i++) {
        const [x, y, z, phase] = seeds[i]
        const drift = t * (0.39 + 0.12 * z) + phase
        const glow = 0.03 + Math.max(0, Math.sin(t * (1.15 + x * 0.42) + phase * 3)) ** 4
        flies.positions.setXYZ(
          i,
          x * 69 + 7 * Math.sin(drift),
          31 + y * 23 + 4 * Math.sin(drift * 1.6),
          13 + z * 13 + 4 * Math.cos(drift),
        )
        flies.colors.setXYZ(i, glow, glow * 0.88, glow * 0.15)
      }
      flies.positions.needsUpdate = flies.colors.needsUpdate = true
    }
    if (dust) {
      const breeze = draft(t)
      seeds.forEach(([x, y, z, offset], i) => {
        motes.setXYZ(
          i,
          14 * x + 2.4 * breeze + 1.8 * eddy(t, offset),
          y * 13 + 2.8 * eddy(t, offset + 10),
          z * 10 + 2 * eddy(t, offset + 20),
        )
      })
      motes.needsUpdate = true
    }
    if (rain) {
      pane.weather.value.set(t, draft(t), lightning.current)
      if (!document.hidden && !reduced.matches) invalidate()
    }
  })
  return (
    <>
      <points
        layers={effects}
        visible={fireflies}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <primitive object={flies.positions} attach="attributes-position" />
          <primitive object={flies.colors} attach="attributes-color" />
        </bufferGeometry>
        <pointsMaterial
          map={glow}
          vertexColors
          transparent
          size={9}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
      <points
        layers={effects}
        visible={dust}
        position={dustPosition}
        frustumCulled={false}
        raycast={() => {}}
      >
        <bufferGeometry>
          <primitive object={motes} attach="attributes-position" />
        </bufferGeometry>
        <pointsMaterial
          map={glow}
          color="#ffe3a2"
          transparent
          size={1.18}
          opacity={0.66}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
      <mesh
        layers={effects}
        visible={rain}
        position={[-78, 45, -44.7]}
        rotation-z={-0.08}
        raycast={() => {}}
      >
        <planeGeometry args={[106, 132]} />
        <shaderMaterial
          {...overlayDepth}
          transparent
          uniforms={wall}
          vertexShader={rainVertex}
          fragmentShader={rainFragment}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </mesh>
      {/* Cached frames already include the contact shadows. Blend the rain
          after them during camera motion as well. */}
      <mesh
        renderOrder={1}
        layers={effects}
        visible={rain}
        position={[-40, 0.052, -0.5]}
        rotation={[-Math.PI / 2, 0, -0.32]}
        raycast={() => {}}
      >
        <planeGeometry args={[116, 92]} />
        <shaderMaterial
          {...overlayDepth}
          transparent
          uniforms={desk}
          vertexShader={rainVertex}
          fragmentShader={rainFragment}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </mesh>
    </>
  )
}
