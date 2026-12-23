import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { draft } from './airflow'
import { coaster, coffeeHeight } from './coffee'
import { effects } from './render'
import { randomSequence } from './textures'

// A small, tileable vector field. Hardware trilinear filtering keeps the
// moving samples continuous between cells without a large noise texture.
function flowField() {
  const size = 32
  const random = randomSequence(708)
  const bytes = new Uint8Array(size ** 3 * 4)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(random() * 256)
  const field = new T.Data3DTexture(bytes, size, size, size)
  field.format = T.RGBAFormat
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping
  field.minFilter = field.magFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

const vertexShader = `
varying vec3 local;
varying vec3 eye;
void main(){
 local=position;
 eye=cameraPosition-modelMatrix[3].xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const fragmentShader = `
precision highp sampler3D;
uniform mat4 projectionMatrix;
uniform sampler3D field;
uniform float time;
uniform float heat;
uniform float breeze;
uniform vec3 tint;
varying vec3 local;
varying vec3 eye;

vec3 noiseAt(vec3 p){
 vec3 cell=floor(p);
 vec3 f=fract(p);
 return texture(field,(cell+f*f*(3.-2.*f)+.5)/32.).rgb-.5;
}

float vapor(vec3 p){
 // Follow a rising parcel of air. The larger eddies carry smaller ones
 // with them, so the strands travel upwards while their edges unravel.
 float y=p.y+11.;
 float h=y/22.;
 // About 2.8 cm/s in the quiet air above a warm drink. Slow the
 // whole field together so the eddies stay attached as they rise.
 float t=time*.42;
 vec3 q=vec3(p.x,y-6.7*t,p.z);
 vec3 drift=noiseAt(q*vec3(.11,.19,.11)+vec3(.13*t,0.,.07*t));
 vec3 roll=noiseAt(q*vec3(.29,.31,.29)+1.15*drift+vec3(3.,.22*t,-.09*t));
 vec3 curl=noiseAt(q*.54+1.6*roll+drift+vec3(.17*t,-.31*t,0.));
 vec3 detail=noiseAt(q*1.1+1.2*curl+roll);
 vec2 flow=p.xz-vec2(.082+.09*breeze*h,-.022)*y+(1.1+5.*h)*drift.xz
   +(.68+3.45*h)*roll.xz+(.16+1.4*h)*curl.xz+.26*detail.xz;
 // A thin layer above the coffee separates into translucent folded sheets.
 // Each has a different orientation and a different rate of entrainment.
 float width=2.15+.065*y;
 float mist=exp(-dot(flow,flow)/(width*width));
 float a=flow.x+.28*flow.y+1.12+2.3*roll.y+1.9*drift.y+.49*curl.z;
 float b=flow.x-.43*flow.y-1.08+1.86*drift.z-1.75*roll.y+.7*curl.y;
 float c=flow.y+.78*flow.x+2.8*drift.x-1.05*curl.x;
 float sheets=exp(-19.*a*a)*(.68+.94*roll.x)
             +exp(-24.*b*b)*(.7-.98*roll.z)
             +exp(-14.*c*c)*(.53+.81*curl.y);
 float breaks=clamp(1.03+1.15*drift.y+.76*roll.y+.62*curl.y+.26*detail.z,.26,1.6);
 float density=mist*(.032+.11*exp(-.7*y)+sheets)*breaks;
 return density*smoothstep(.12,1.2,y)*(1.-smoothstep(.17,.95,h))/(1.+.055*y);
}

void main(){
 // Start at the far wall of the volume so the camera can enter it on close zooms.
 vec3 dir=normalize(eye-local);
 vec3 dist=abs(sign(dir)*vec3(8.,11.,8.)-local)/max(abs(dir),vec3(.00001));
 float span=min(length(eye-local),min(dist.x,min(dist.y,dist.z)));
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 // Short rays at the sides of the plume need fewer samples.
 // At desk-view distances the volume covers only a small patch of pixels.
 // Keep full sampling density for close-ups and integrate the same ray length.
 float density=mix(3.25,1.55,smoothstep(70.,190.,length(eye)));
 float steps=min(60.,ceil(span*density));
 float stepSize=span/max(1.,steps);
 vec3 p=local+dir*stepSize*jitter;
 float sum=0.;
 float moment=0.;
 for(int i=0;i<int(steps);i++){
   float sampleDensity=vapor(p);
   sum+=sampleDensity;
   moment+=sampleDensity*(float(i)+jitter);
   p+=dir*stepSize;
 }
 float alpha=1.-exp(-.56*sum*stepSize);
 alpha*=heat;
 if(alpha<.001)discard;
 // Depth-test at the centre of the visible mist, not at the back of the box.
 vec3 offset=local-eye+dir*(stepSize*moment/sum);
 vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*offset,1.);
 gl_FragDepth=clamp(.5+.5*clip.z/clip.w,0.,1.);
 gl_FragColor=vec4(tint,alpha);
 #include <colorspace_fragment>
}`

export function Steam({
  day,
  empty,
  brew,
  root,
  ripple,
}: {
  empty: boolean
  day: boolean
  brew: number
  root: T.Group
  ripple: T.Uniform<number>
}) {
  const liquid = useMemo(
    () =>
      root.children.find((o) => o instanceof T.Mesh && o.material.name === 'espresso'),
    [root],
  )
  const steamTarget = useMemo(() => root.getObjectByName('steam'), [root])
  const refill = useRef({ brew, from: 0, tapped: false })
  const mesh = useRef<T.Mesh<T.BoxGeometry, T.ShaderMaterial>>(null)
  const invalidate = useThree((s) => s.invalidate)
  const uniforms = useMemo(
    () => ({
      field: { value: flowField() },
      time: { value: 0 },
      heat: { value: 1 },
      breeze: { value: 0 },
      tint: { value: new T.Color() },
    }),
    [],
  )
  useEffect(() => {
    uniforms.tint.value.set(day ? '#fcfbf9' : '#c1cde0')
    invalidate()
  }, [day, invalidate, uniforms])
  useLayoutEffect(() => {
    if (refill.current.brew !== brew)
      refill.current = { brew, from: liquid?.position.y ?? 0, tapped: true }
    invalidate()
  }, [brew, invalidate, liquid])
  const animated = useRef(false)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    function update() {
      animated.current = !reduce.matches && !document.hidden
      invalidate()
    }
    update()
    reduce.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      reduce.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
      uniforms.field.value.dispose()
    }
  }, [invalidate, uniforms])
  const frustum = useMemo(() => new T.Frustum(), [])
  const projection = useMemo(() => new T.Matrix4(), [])
  useFrame(({ camera }, delta) => {
    if (!mesh.current) return
    const age = empty ? 180 : T.MathUtils.clamp((Date.now() - brew) / 1000, 0, 180)
    if (liquid) {
      // Drop the surface in tiny increments without forcing a full desk
      // render on every frame of the steam. Top it up on the next tap.
      const level =
        age < 0.8 && animated.current
          ? refill.current.from * (1 - T.MathUtils.smootherstep(age, 0, 0.8))
          : -Math.floor(age / 6) * 0.055 - 5.84 * T.MathUtils.smoothstep(age, 100, 180)
      liquid.position.y = level
      liquid.visible = age < 180
    }
    ripple.value = refill.current.tapped && animated.current && age < 1.9 ? age : 0
    if (refill.current.tapped && animated.current && age < 1.9) invalidate()
    mesh.current.material.uniforms.heat.value = 1 - T.MathUtils.smoothstep(age, 10, 180)
    mesh.current.visible = age < 180
    // Stop clicks on empty air once the last wisps have disappeared.
    if (steamTarget) steamTarget.layers.set(mesh.current.visible ? 0 : 1)
    if (!animated.current || age >= 180) return
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    if (!frustum.intersectsObject(mesh.current)) return
    uniforms.breeze.value = draft(performance.now() / 1000)
    mesh.current.material.uniforms.time.value += Math.min(delta, 0.06)
    invalidate()
  })
  return (
    <mesh
      layers={effects}
      ref={mesh}
      position={[coaster[0], coaster[1] + coffeeHeight + 11, coaster[2]]}
      raycast={() => {}}
    >
      <boxGeometry args={[16, 22, 16]} />
      <shaderMaterial
        side={T.BackSide}
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  )
}
