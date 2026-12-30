import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { draft } from './airflow'
import { overlayDepth } from './model'
import { effects } from './render'
import { randomSequence } from './textures'

const width = 1024
const height = 256
const interval = 1 / 30

interface RainEngine extends WebAssembly.Exports {
  memory: WebAssembly.Memory
  __wasm_call_ctors(): void
  blood_alloc(size: number, alignment: number): number
  rain_step(
    drops: number,
    length: number,
    field: number,
    pixels: number,
    dt: number,
    wind: number,
  ): void
}

async function simulation(signal: AbortSignal) {
  const response = await fetch('/rain.wasm', { signal })
  if (!response.ok) throw new Error(response.statusText)
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const engine = instance.exports as RainEngine
  engine.__wasm_call_ctors()
  const count = 980 * 4
  const p = engine.blood_alloc(count * 8, 16)
  const q = engine.blood_alloc(width * height, 16)
  const beads = new Float64Array(engine.memory.buffer, p, count)
  const pixels = new Uint8Array(engine.memory.buffer, q, width * height)
  const random = randomSequence(442)
  function step(wind: number) {
    for (let i = 0; i < count; i += 4) {
      if (beads[i + 2] > 0) continue
      beads[i] = random() * width
      beads[i + 1] = random() * height
      beads[i + 2] = 0.72 + random() ** 3 * 2.25 + (random() < 0.055 ? 2.5 : 0)
      beads[i + 3] = 0
    }
    engine.rain_step(p, count, q, pixels.length, interval, wind)
  }
  return { pixels, step }
}

const vertex = `
varying vec2 pane;
void main(){
  pane=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragment = `
uniform sampler2D water;
uniform vec3 weather;
varying vec2 pane;

float streak(vec2 p, float scale, float speed) {
  p.x+=p.y*(.028+.035*weather.y);
  p*=vec2(34.,6.)*scale;
  p.y+=weather.x*speed;
  p.y+=fract(sin(floor(p.x)*13.1)*312.97);
  vec2 id=floor(p);
  float seed=fract(sin(dot(id,vec2(71.3,37.7)))*4358.3);
  vec2 d=fract(p)-vec2(.12+.76*seed,.5);
  return (1.-smoothstep(.0,.09,abs(d.x)))*(1.-smoothstep(0.,.32,abs(d.y)))*seed;
}

void main(){
  // Project the off-camera window's light onto the original wall and wood.
  vec2 uv=vec2(.32+.36*pane.x,pane.y);
  float h=texture2D(water,uv).r;
  float rain=streak(pane,1.7,8.)+.65*streak(pane,2.8,10.);
  float drops=min(1.,.38*h+.36*rain);
  float haze=max(0.,1.-length(pane-vec2(.52,.49))*2.05);
  vec3 light=mix(vec3(.37,.60,1.),vec3(.81,.94,1.),drops);
  #ifdef WORKTOP
    float intensity=.56+.42*weather.z;
  #else
    float intensity=.72+.28*weather.z;
  #endif
  gl_FragColor=vec4(light,haze*intensity*(.5+.38*drops));
  #include <colorspace_fragment>
}`

export function Rain({
  lightning,
  reduced,
}: {
  lightning: RefObject<number>
  reduced: MediaQueryList
}) {
  const invalidate = useThree((s) => s.invalidate)
  const sim = useRef<Awaited<ReturnType<typeof simulation>> | null>(null)
  const elapsed = useRef(0)
  const uniforms = useMemo(() => {
    const water = new T.DataTexture(
      new Uint8Array(width * height),
      width,
      height,
      T.RedFormat,
    )
    water.minFilter = water.magFilter = T.LinearFilter
    water.needsUpdate = true
    return {
      water: new T.Uniform(water),
      weather: new T.Uniform(new T.Vector3()),
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const water = uniforms.water.value
    simulation(controller.signal)
      .then((engine) => {
        if (controller.signal.aborted) return
        sim.current = engine
        engine.step(0)
        water.image.data = engine.pixels
        water.needsUpdate = true
        invalidate()
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          console.warn('Rain running without glass droplets', error)
      })
    return () => {
      controller.abort()
      sim.current = null
      water.dispose()
    }
  }, [uniforms, invalidate])
  useFrame((_, delta) => {
    const weather = uniforms.weather.value
    weather.z = lightning.current
    if (reduced.matches || document.hidden) return
    const dt = Math.min(delta, 0.1)
    weather.x += dt
    weather.y = draft(weather.x)
    if (sim.current) {
      elapsed.current += dt
      while (elapsed.current >= interval) {
        sim.current.step(weather.y)
        uniforms.water.value.needsUpdate = true
        elapsed.current -= interval
      }
    }
    invalidate()
  })
  return (
    <>
      <mesh
        layers={effects}
        position={[-78, 45, -44.7]}
        rotation-z={-0.08}
        raycast={() => {}}
      >
        <planeGeometry args={[106, 132]} />
        <shaderMaterial
          {...overlayDepth}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </mesh>
      <mesh
        layers={effects}
        renderOrder={1}
        position={[-40, 0.052, -0.5]}
        rotation={[-Math.PI / 2, 0, -0.32]}
        raycast={() => {}}
      >
        <planeGeometry args={[116, 92]} />
        <shaderMaterial
          {...overlayDepth}
          defines={{ WORKTOP: 1 }}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </mesh>
    </>
  )
}
