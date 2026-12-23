import * as T from 'three'

// Project the same window onto the wall, shelf and work surface. Modulate
// direct light only, so the room's contact shadows and reflections survive.
export function windowShadows(...materials: T.MeshStandardMaterial[]) {
  const windowSun = new T.Uniform(new T.Vector3())
  for (const material of materials) {
    const compile = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => `window:${key}`
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.windowSun = windowSun
      shader.fragmentShader =
        'uniform vec3 windowSun;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          vec3 roomPoint = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
          vec2 pane = roomPoint.xy + roomPoint.z * windowSun.xy;
          pane -= vec2(-46.,24.);
          pane.x += .19 * pane.y;
          vec2 border = smoothstep(vec2(49.,64.),vec2(64.,84.),abs(pane));
          float frame = smoothstep(0.,5.,abs(pane.x)) * smoothstep(0.,6.,abs(pane.y-9.));
          float lightPatch = frame * (1.-border.x) * (1.-border.y);
          vec3 transmission = mix(vec3(.79,.78,.77),vec3(1.63,1.52,1.32),lightPatch);
          reflectedLight.directDiffuse *= mix(vec3(1.), transmission, windowSun.z);
          `,
        )
    }
  }
  return windowSun.value
}
