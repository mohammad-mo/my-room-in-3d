import * as T from 'three'
import { panelTilt, screenCenter, screenHeight, screenWidth } from './shelf'

// Project only the emitting panel, without rendering a second scene. Both
// surfaces use the monitor's live map, including the screen-swap action.
export function reflectDisplay(
  wood: T.MeshStandardMaterial,
  lens: T.MeshStandardMaterial,
  screen: T.MeshBasicMaterial,
) {
  const picture = new T.Uniform(screen.map)
  const intensity = new T.Uniform(1)
  const up = new T.Vector3(0, Math.cos(panelTilt), -Math.sin(panelTilt))
  const normal = new T.Vector3(0, Math.sin(panelTilt), Math.cos(panelTilt))

  function apply(material: T.MeshStandardMaterial, glass: boolean) {
    material.customProgramCacheKey = () => (glass ? 'lensReflection' : 'woodReflection')
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        picture,
        intensityReflection: intensity,
        panelCenter: { value: screenCenter },
        panelUp: { value: up },
        panelNormal: { value: normal },
        panelSize: { value: new T.Vector2(screenWidth, screenHeight) },
      })
      const varying = 'varying vec3 surfacePoint; varying vec2 lensPoint;\n'
      shader.vertexShader =
        varying +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       surfacePoint=(modelMatrix*vec4(position,1.)).xyz;
       lensPoint=uv;
     `,
        )
      shader.fragmentShader =
        varying +
        `
       uniform sampler2D picture;
       uniform vec3 panelUp,panelNormal,panelCenter;
       uniform vec2 panelSize;
       uniform float intensityReflection;
     ` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       vec3 eyeRay=normalize(cameraPosition-surfacePoint);
       ${glass ? lensProjection : woodProjection}
       #include <opaque_fragment>
     `,
        )
    }
  }
  apply(wood, false)
  apply(lens, true)
  return (on: boolean) => {
    picture.value = screen.map
    intensity.value = on ? 1 : 0
  }
}

// The grain spreads the reflected panel vertically. Keep the edges soft
// and use lower mip levels on the rougher tabletop.
const woodProjection = `
  vec3 ray=reflect(-eyeRay,vec3(0.,1.,0.));
  ray.y+=.36*(1.-abs(eyeRay.y));
  float facing=-dot(ray,panelNormal);
  float travel=dot(surfacePoint-panelCenter,panelNormal)/max(.001,facing);
  vec3 point=surfacePoint+ray*travel-panelCenter;
  vec2 st=vec2(point.x,dot(point,panelUp))/panelSize+.5;
  float edge=(1.-smoothstep(.38,.57,abs(st.x-.5)))*(1.-smoothstep(.26,.73,abs(st.y-.5)));
  float top=smoothstep(.88,.99,inverseTransformDirection(normal,viewMatrix).y);
  float strength=top*edge*smoothstep(.02,.35,facing)*smoothstep(0.,.22,eyeRay.y);
  vec3 sheen=texture2D(picture,clamp(st,.01,.99),3.7).rgb;
  outgoingLight+=intensityReflection*strength*sheen*.155;
  // Broad diffuse spill from the nearest part of the live monitor image.
  vec2 offset = surfacePoint.xz - panelCenter.xz;
  float falloff = exp(-dot(offset*vec2(.024,.042),offset*vec2(.024,.042)));
  vec3 wash = texture2D(picture,vec2(clamp(.5+offset.x/panelSize.x,.05,.95),.3),5.).rgb;
  outgoingLight += intensityReflection * top * falloff * wash * diffuseColor.rgb * .36;
`

// A slightly convex lens compresses the image across each eye. Use the
// unbatched outline coordinates for curvature and the eye ray for parallax.
const lensProjection = `
  vec2 st=vec2((abs(lensPoint.x)-3.83)*sign(lensPoint.x),lensPoint.y)/vec2(6.6,5.7);
  st=st*(1.+.45*dot(st,st))+.5;
  st+=vec2(-eyeRay.x*.38,(eyeRay.y-.4)*.64);
  float edge=1.-smoothstep(.39,.55,max(abs(st.x-.5),abs(st.y-.5)));
  float strength=edge*smoothstep(.0,.32,eyeRay.y)*smoothstep(0.,.3,eyeRay.z)*intensityReflection;
  vec3 reflected=texture2D(picture,clamp(st,.01,.99),.45).rgb;
  // A partial thumbprint near the rim only catches the monitor at an angle.
  vec2 mark = (lensPoint-vec2(5.6,-1.05))*vec2(1.,.76);
  float radius = length(mark + .05*sin(mark.yx*5.));
  float ridge = sin(87.*radius) * (1.-smoothstep(.012,.065,fwidth(radius)));
  float smudge = (1.-smoothstep(.42,.94,radius)) * (.55+.45*ridge);
  outgoingLight+=reflected*strength*(1.35-.21*smudge);
  diffuseColor.a+=strength*smudge*.045;
  diffuseColor.a+=strength*.115;
`
