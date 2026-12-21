import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import * as T from 'three'

export const effects = new T.Layers()
effects.set(1)

// Three r185 applies its canvas output transform to display targets (the
// same path it uses for XR). Store those already-encoded pixels in RGBA8 so
// glass, soft shadows and additive light blend exactly as on the canvas.
class DisplayCache extends T.WebGLRenderTarget {
  readonly isXRRenderTarget = true
}

// Copy both colour and depth so the mug, mic and other solid objects can
// still occlude steam and music notes as the viewer orbits the desk.
const vertex = `
void main(){
  gl_Position = vec4(position.xy, 0., 1.);
}`
const fragment = `
uniform sampler2D image;
uniform highp sampler2D depth;
void main(){
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  gl_FragColor = texelFetch(image, pixel, 0);
  gl_FragDepth = texelFetch(depth, pixel, 0).r;
}`

export function DeskRenderer({
  desktop,
  displayMatrix,
  dirty,
  onReady,
  watching,
  arcade,
}: {
  desktop: RefObject<HTMLDivElement | null>
  displayMatrix: T.Matrix4
  dirty: RefObject<boolean>
  onReady: () => void
  watching: boolean
  arcade: boolean
}) {
  const warmup = useRef(2)
  const projection = useMemo(() => new T.Matrix4(), [])
  const lastViewport = useRef({ width: 0, height: 0 })
  const quad = useRef<T.Mesh>(null)
  const { target, size, last, current, uniforms } = useMemo(() => {
    const target = new DisplayCache(1, 1, {
      internalFormat: 'RGBA8',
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
  useFrame(({ camera, gl, scene, invalidate, size: viewport }) => {
    if (!quad.current) return
    // The desk and frame fit inside a 140 cm radius. Use some of the empty
    // space in front of them for depth precision on distant portrait views.
    // The handheld controller sits 14 units from the camera even on tall screens.
    const near = arcade ? 3.5 : Math.max(3.5, (camera.position.length() - 140) * 0.125)
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Orbit damping can leave sub-pixel rounding noise after a wheel step.
    const moving = current.elements.some((v, i) => Math.abs(v - last.elements[i]) > 1e-8)
    if (moving) last.copy(current)
    const resized =
      lastViewport.current.width !== viewport.width ||
      lastViewport.current.height !== viewport.height
    if (desktop.current && (moving || resized)) {
      lastViewport.current.width = viewport.width
      lastViewport.current.height = viewport.height
      // Share the camera projection with CSS, in CSS pixels rather than
      // drawing-buffer pixels. WebGL handles depth, CSS only needs x/y/w.
      const w = viewport.width / 2,
        h = viewport.height / 2
      projection
        .makeScale(w, -h, 1)
        .setPosition(w, h, 0)
        .multiply(current)
        .multiply(displayMatrix)
      const e = projection.elements
      e[2] = e[6] = e[14] = 0
      e[8] = e[9] = e[11] = 0
      e[10] = 1
      desktop.current.style.transform = `matrix3d(${e.join(',')})`
    }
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
      {/* Fast Refresh can update shader strings while retaining the old GPU
          program. Remount when the source changes to avoid double sRGB encoding. */}
      <shaderMaterial
        key={vertex + fragment}
        uniforms={uniforms}
        depthFunc={T.AlwaysDepth}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  )
}
