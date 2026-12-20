# Mohammad’s desk in 3D

The current setup opens at `/` or `/#desk`. The **Original room** link opens the
previous portfolio at `/#room`, including its car, mirror, hotspots and audio.
Both scenes run in Three.js with React Three Fiber and Drei.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`).

Create a production build with:

```bash
npm run build
npm run preview
```

## Explore the desk

Drag to orbit, scroll or pinch to zoom, and right-drag or drag with two fingers to pan. **Overview**, **Front** and **Top**
move the camera to fixed angles. Reset returns to the opening view. The sun and
moon select daylight with the IKEA lamp off or evening with the lamp on.
Click the bulb to override it, either display to swap screens, or the compact
keyboard to hear the original sample. The sound button plays the ambient track.
Musical notes rise from both speakers while music plays. Click the mug or its
steam to hear [Joey’s “How you doin’?” greeting](https://pragmaticcomputingtips.com/2016/06/09/free-message-notification-hey-how-you-doin/)
from the cup. The recording is stored in `public/sound/joey.mp3`.

Click the PS5 or DualSense to pause music, hear the power beep and watch the
Arthur Morgan edit on the LG monitor. Click the screen to pause or resume,
and use the sound button to mute the clip. **Exit PS5**, Escape and the end
of the clip return to the previous desk view. Music stays paused until you
resume it. Tab through the controls for keyboard access.

## Change the model and textures

The desk is a stylized reconstruction from room photos and product close-ups. Measurements are estimates.
The worktop is 160 × 80 cm. Model units are centimetres, with the origin on the
worktop, Y pointing up and positive Z toward the chair.

- `src/desk/workstation.ts` assembles the desk, stands, wall art and lamp.
  `pavilion.ts` builds the HP laptop, with keycaps and legends placed from the same layout.
- `shelf.ts` contains the LG display, Z200 speakers and open seven-segment
  clock. Each digit has seven physical diffusers, driven by a 28-pixel texture
  that updates every minute in the Tehran time zone.
- `peripherals.ts` contains the keyboard, mouse and wrist rest. `accessories.ts`
  builds the microphone and cable. `shelf-items.ts` builds the glasses and earbuds.
  `miniatures.ts` builds the two figures and school bus. `playstation.ts` builds the
  console and game case, and `dualsense.ts` builds the controller.
- `playback.ts` splits stereo audio between positional sources at the speakers,
  attaches a listener to the camera via `media.tsx`, and synthesizes the console
  beep. `media.tsx` also draws the speaker notes and displays the supplied
  square clip from `public/video/arthur-morgan.mp4`, loaded on first power-on.
  A native video element follows the monitor during the camera move.
- `coffee.ts` shapes the ceramic mug and wraps the original Joey print from
  `bakedTexture3.jpg` around it. The coffee has a curved edge and crema. `steam.tsx` renders
  the rising mist in a small volume above the coffee. Animation pauses when
  off screen, when the tab is hidden or when reduced motion is enabled.
- `parts.ts` defines common shapes. `model.ts` merges static geometry by material
  and click target.
- `textures.ts` draws the grain, felt, reflections, wall, original landscape
  and editor on canvases. The framed print uses `public/wall-ink.webp`, a texture
  sampled from the artwork in the reference photo without the surrounding room
  or camera metadata.
  The case uses [Rockstar Games’ Red Dead Redemption II cover art](https://en.wikipedia.org/wiki/File:Red_Dead_Redemption_II.jpg)
  in `public/rdr2-cover.jpg`.
- `src/desk/viewer.tsx` controls the camera, lighting, texture updates and
  interaction. The renderer draws on demand, including when the minute changes.
  While the camera is stationary, `render.tsx` retains the colour and depth of
  the desk so only the steam and musical notes need to animate.
  The desk controls use scoped styles in `viewer.css`.

The desk uses two baked grayscale maps for soft contact shadows. Daylight,
evening and the lamp are independent of these maps, so changing the lighting or screen
art requires no new bake. After moving, adding or resizing objects, run

```bash
npm run bake:desk
```

This runs `scripts/bake-desk.mjs` locally. It loads the same geometry through
Vite and averages 192 projections of the objects across a hemisphere. Commit
the resulting `public/desk-shadow.png` and `public/shelf-shadow.png` with the
geometry changes. The mat and coaster each sample a crop of the desk map. If you resize the
worktop, mat or riser, also adjust the projection bounds in the bake script and
the receiver planes in `ContactShadows`. No Blender project is required.

## Original room files

```text
src/
  App.tsx                       page UI, loader, and audio state
  components/
    experience.tsx              Canvas, camera, controls, and mirror
    room.tsx                    GLB, baked materials, shaders, animations
    hotspots.tsx                3D-anchored UI and camera focus requests
    controls-guide.tsx           mouse/touch navigation coaching
    audio-controls.tsx           ambient soundtrack control
  shaders/                      panel and coffee-steam shaders
  styles.css                    Tailwind CSS import only
public/
  room.glb                      Blender export
  bakedTexture*.jpg             baked scene textures
  draco/                        GLB decoder files
  sound/                        ambient and interaction audio
```

## How the original room works

- `Canvas` owns the renderer, scene, and camera lifecycle.
- `useGLTF` and `useTexture` load and cache the existing room assets.
- `useFrame` updates shader time uniforms and the keyboard animation.
- `useAnimations` plays the animation clips embedded in `room.glb`.
- Drei `Html` hotspots use room-only raycast occlusion, so walls hide markers reliably.
- A camera director follows curved paths to fixed front-facing hotspot views. Because the
  contact post is physically outside the back wall, that hotspot cuts directly to its
  unobstructed outer-side camera pose instead of orbiting through the wall.
- Device-aware control hints explain orbit, tilt, zoom, and pan gestures.
- The loader waits for assets, model setup, and multiple rendered frames before revealing the scene.
- The original interface uses Tailwind utilities in the TSX components.
- Native CSS cursors provide grab, grabbing, and pointer feedback without JavaScript.
- `OrbitControls` and Three.js `Reflector` replace manual renderer setup.

## Change the original room

- Edit the title and intro in `src/App.tsx`.
- Edit hotspot text, links, positions, icons, or camera waypoints in
  `src/components/hotspots.tsx`.
- Edit the camera and controls in `src/components/experience.tsx`.
- When the Blender model changes, replace `public/room.glb`. Keep mesh names stable or
  update the material assignment table in `src/components/room.tsx`.

## Code quality

The app uses TypeScript throughout and Biome for formatting and linting. Run both the Biome
check and the TypeScript compiler with:

```bash
npm run check
```

The original room still uses its six baked JPEGs and Blender UVs. Replacing the GLB with different UVs requires matching texture exports. The desk bake does not modify those assets.
