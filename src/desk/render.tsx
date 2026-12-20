import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import * as T from 'three'

export const effects = new T.Layers()
effects.set(1)

// Copy both colour and depth so the mug, mic and other solid objects can
// still occlude steam and music notes as the viewer orbits the desk.
const vertex = `
varying vec2 coord;
void main(){
  coord = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`
const fragment = `
uniform sampler2D image;
uniform highp sampler2D depth;
varying vec2 coord;
void main(){
  gl_FragColor = texture2D(image, coord);
  gl_FragDepth = texture2D(depth, coord).r;
  #include <colorspace_fragment>
}`

export function DeskRenderer({
  dirty,
  onReady,
  watching,
}: {
  dirty: RefObject<boolean>
  onReady: () => void
  watching: boolean
}) {
  const warmup = useRef(2)
  const quad = useRef<T.Mesh>(null)
  const { target, size, last, current, uniforms } = useMemo(() => {
    const target = new T.WebGLRenderTarget(1, 1, {
      colorSpace: T.SRGBColorSpace,
      depthTexture: new T.DepthTexture(1, 1),
      samples: 2,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    })
    return {
      target,
      size: new T.Vector2(),
      last: new T.Matrix4(),
      current: new T.Matrix4(),
      uniforms: {
        image: { value: target.texture },
        depth: { value: target.depthTexture },
      },
    }
  }, [])
  useEffect(() => () => target.dispose(), [target])
  useFrame(({ camera, gl, scene, invalidate }) => {
    if (!quad.current) return
    camera.updateMatrixWorld()
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const moving = !last.equals(current)
    last.copy(current)
    const mask = camera.layers.mask
    if (moving || watching) {
      // Draw directly during camera motion. Playback uses the native video
      // surface and doesn't need a continuous WebGL loop.
      dirty.current = true
      quad.current.visible = false
      camera.layers.enable(1)
    } else {
      gl.getDrawingBufferSize(size)
      if (dirty.current || target.width !== size.x || target.height !== size.y) {
        target.setSize(size.x, size.y)
        camera.layers.set(0)
        gl.setRenderTarget(target)
        gl.render(scene, camera)
        gl.setRenderTarget(null)
        dirty.current = false
      }
      quad.current.visible = true
      camera.layers.set(1)
    }
    gl.render(scene, camera)
    camera.layers.mask = mask

    // Scene mounts after the textures resolve. Warm up both the direct
    // and cached render paths, even when reduced motion disables steam.
    if (warmup.current > 0) {
      warmup.current--
      if (warmup.current) invalidate()
      else void document.fonts.ready.then(onReady)
    }
  }, 1)
  return (
    <mesh
      ref={quad}
      layers={effects}
      frustumCulled={false}
      renderOrder={-1000}
      raycast={() => {}}
    >
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        depthFunc={T.AlwaysDepth}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  )
}
