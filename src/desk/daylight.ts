import * as T from 'three'

// The Blood atlas stores wood bounce, display spill and lamp bounce in RGB.
// PNG rows start at the top. Three flips the texture on upload.
export function windowShadows(
  atlas: T.Texture | undefined,
  wall: T.MeshStandardMaterial,
  ...surfaces: T.MeshStandardMaterial[]
) {
  const windowSun = new T.Vector3()
  const sources = new T.Vector3()
  const panel = new T.Color()
  for (const material of [wall, ...surfaces]) {
    const compile = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    const vertical = material === wall
    material.customProgramCacheKey = () => `window:${vertical}:${key}`
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      Object.assign(shader.uniforms, {
        windowSun: { value: windowSun },
        roomSources: { value: sources },
        panelTint: { value: panel },
        lightAtlas: { value: atlas },
      })
      shader.fragmentShader =
        'uniform vec3 windowSun, roomSources, panelTint; uniform sampler2D lightAtlas;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          vec3 roomPoint = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
          float dusk = roomSources.x;
          vec2 pane = roomPoint.xy + roomPoint.z * windowSun.xy;
          pane.y += .23 * pane.x;
          pane.x += .13 * pane.y;
          vec2 windowEdge = smoothstep(vec2(45.,41.),vec2(83.,82.),abs(pane-vec2(-31.,9.)));
          float beam = (1.-windowEdge.x) * (1.-windowEdge.y) * mix(.71,.67,dusk);
          vec3 shade = vec3(.24,.29,.43);
          vec3 sunbeam = mix(vec3(2.45,2.1,1.52), vec3(3.45,2.6,1.44),dusk);
          reflectedLight.directDiffuse *= mix(vec3(1.),mix(shade,sunbeam,beam),windowSun.z);
          vec2 lightUV = ${
            vertical
              ? 'vec2(.5+roomPoint.x/320., .5+(roomPoint.y+35.)/320.)'
              : 'vec2(.5+roomPoint.x/160., .25-roomPoint.z/160.)'
          };
          lightUV.y = ${vertical ? 'clamp(lightUV.y,.503,.997)' : 'clamp(lightUV.y,.003,.497)'};
          vec3 weights = texture2D(lightAtlas,lightUV).rgb;
          vec3 bounce = weights.r * vec3(.91,.42,.18) * windowSun.z;
          bounce += weights.b * vec3(1.35,.39,.07) * roomSources.y;
          bounce += weights.g * panelTint;
          ${
            vertical
              ? `
          float horizon = exp(-.00018*pow(abs(roomPoint.y-30.),2.)-.00008*roomPoint.x*roomPoint.x);
          bounce += vec3(1.46,.21,.23) * horizon * dusk * windowSun.z;
          `
              : ''
          }
          reflectedLight.indirectDiffuse += diffuseColor.rgb * bounce;
          `,
        )
    }
  }
  return { windowSun, sources, panel }
}
