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

## Inspect the 3D models with Blood

The optional [Blood](https://github.com/anomalyco/blood) package in
`tools/room_assets` pins compiler 0.0.28. The website builds and runs without it.
On Linux with Clang 16+ or on supported macOS systems, run from the project root:

```bash
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
npm run blood:check
npm run blood:assets
```

The first npm command checks, lints and tests all three Blood packages. The second reports bytes,
meshes and nodes for `room.glb`, `desk-hardware.glb` and `tvarhand.glb` in
`public/`. It checks GLB 2.0 headers, JSON chunk bounds and nonempty mesh and
node arrays. It doesn't decode geometry or modify the models.

## Explore the desk

On a trackpad or mouse, left-drag to rotate and right-drag to pan. Shift and
left-drag also pans on a trackpad. Touch starts with one-finger
rotation and two-finger panning. Scroll or pinch to zoom. **Overview**, **Front** and **Top**
move the camera to fixed angles. Reset returns to the opening view.

Lighting follows the estimated solar elevation in Tehran. The IKEA lamp comes
on at night. Click the bulb to switch it independently. Toggle twice within 2.5 seconds
to blow the bulb. Click again to replace it and turn it on. The sun and moon set a
manual override. Click the same button again to resume automatic lighting.

**Desk extras** (the cloud icon) toggles rain and distant thunder, a late-night
preview and a short power outage. Rain audio has its own toggle, independent of
the music button. The sun moves once a minute, changing the shadows. Dust catches
the light near the bulb. Automatic late-night lighting runs from midnight to
5 AM in Tehran. The sun and moon controls clear the late-night preview.
An occasional outage lasts 4.4 seconds. Use **Restore power** or Escape to
end it early. Reduced motion disables surprise outages and freezes the weather.

Drag the white Xiaomi mouse across the mat. A quick flick lets it glide before
friction stops it. The keyboard and wrist rest limit its travel. Tap the Fifine
microphone to make it rock on its mount. Enable **Tap sparks** in Desk extras
for gold sparks on taps. Reduced motion disables the glide, rocking and sparks.

Tap the clear frames or choose **Developer Vision** in Desk extras to inspect
the desk. Tap a marker or use the left and right arrows to browse eight objects,
their 3D outlines and code excerpts. Drag and zoom as usual. Use the reset
button to return to the overview, then X or Escape to take off the glasses.

Click the sticky note to open the guestbook. Visitors can write a private note to Mohammad,
choose a paper color and optionally sign it. The mat always shows an invitation.

Click the clock to start a 25-minute Pomodoro. The digits turn coral and count
down in minutes and seconds. Click again to cancel. A two-note chime and mint
digits mark the finish, then the clock returns to Tehran time. The timer keeps
running in a background tab and resets if you reload or leave the desk.

Click the Pavilion or choose **Desk extras → Zorin OS** to open the simulated
desktop. The same live desktop appears on the 3D laptop, including open
windows and the Tehran clock. Its default wallpaper is Greg Rakozy’s
*Evening Desert* from the Zorin OS wallpaper package (Unsplash).

The dock launches Files, Terminal, Text Editor, Pictures, Music and
Settings. Try `help` in Terminal or open `docs/README.txt`. Commands only affect
the simulated desktop and desk. The editor saves `TXT.txt` in this browser.
Windows, wallpaper and Trash last for the current desk session. Music, rain,
the lamp and the focus timer are shared with the 3D scene. Choose **Back to
desk** or press Escape to return.

Click the LG to swap the editor and landscape between displays. Reopening
the Pavilion restores its desktop. Watch the lake shimmer, clouds drift and
stars twinkle. A shooting star crosses the sky every 12 seconds. The glasses and polished wood pick up
the image on the LG monitor. The sound button plays the ambient track.
Musical notes rise from both speakers and the cones flex with the bass in
each stereo channel. The combined bass gently brightens the wall behind
the monitor. Reduced motion disables this pulse.

Click the brass pull on the top-left drawer to look inside. Flip the
sunset print for a clue, tap the cassette to play or pause Ambient Gold,
or use the brass key to visit the original room. The USB opens a hidden
directory on the laptop. Select a file there or use the buttons below the
desk. **Eject** returns to the previous view. The drawer front, **Close**
and Escape return you to the previous camera view. The tape keeps playing
until paused or interrupted by the PS5.

Tap the Fifine microphone to hear a soft tap and see the indicator briefly
light up. **Enable mic** asks for audio permission on localhost or HTTPS.
The spectrum on the monitor uses Web Audio locally. It does not record,
transmit or play back the input. Stop the mic, press Escape or switch tabs
to release it.

Tap the Nothing Ear (a) case in front of the LG to open it. Tap
the tray or raised lid to close it. Reduced motion switches the lid instantly.

The microphone tap, controller press, lamp switch and phone buzz
play from the objects’ positions. The phone buzzes when picked up, when
Glyphs are enabled and softly during notification pulses after audio has
been activated. The buzz is a sound effect. See the [recording credits](public/sound/CREDITS.txt)
for the source of each sample in `public/sound/objects.wav`.

Tap either Pikachu for a jump and a chirp. Its friend answers a beat later.
Tap both within two seconds for a shared jump and a pixel heart. Double-tap one
for a mischievous leapfrog and a change of places. They also swap occasionally
while the desk is open. Reduced motion keeps the manual swap and skips the leap.
Tap the yellow school bus for a double honk and matching headlights.

The coffee cools over
three minutes. Click the empty mug to read a developer fortune, or use
**Finish coffee** in Desk extras to skip the wait. Click **Refill coffee**
to brew another cup. While the coffee is hot, click the mug or its steam to refill it, see the surface ripple
and hear [Joey’s “How you doin’?” greeting](https://pragmaticcomputingtips.com/2016/06/09/free-message-notification-hey-how-you-doin/)
from the cup. The recording is stored in `public/sound/joey.mp3`. Tap the mug
or steam three times within three seconds to reveal Joey’s secret on the LG.
Tap either screen to dismiss it or let it disappear after 4.5 seconds.

Keep tapping to reach **five taps in three seconds** for the Domino Effect.
The spill sets off a chain reaction across the desk. Use **Skip** or Escape
to end it early. Switching tabs also stops the sequence. Finishing it unlocks
**Controlled Chaos** in this browser. After a 30-second cooldown, another run
can reveal a different phone message. The temporary Zorin terminal and console
boot screen leave open apps and games untouched.

The clicked K380 key moves first, then other keys follow the typing rhythm.
The keyboard plays `public/sound/typing.wav`, a short mono excerpt with fades
from [Typing on Keychron V1 Ultra (Red Linear Switch)](https://commons.wikimedia.org/wiki/File:Typing_on_Keychron_V1_Ultra_%28Red_Linear_Switch%29.wav)
by C40115, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Click the white Xiaomi mouse for a quiet double-click. The left button flexes
twice, 200 ms apart, in sync with the positional audio. `public/sound/mouse.wav` adapts [Computer mouse clics](https://commons.wikimedia.org/wiki/File:Computer_mouse_clics.ogg)
by Mathieu Kappler. The mono excerpt was trimmed, filtered and normalized, with
a shorter gap between press and release to approximate the Silent Edition.
The recording and adaptation are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

The Nothing Phone (1) rests with its screen facing forward. Tap it to see the Tehran time and open
GitHub, LinkedIn or email. Use **Flip** to see the back, then tap **Glyphs**
or the back itself to toggle the lights. **Close** or Escape puts the phone
back on the stand and restores the camera. Automatic Glyph pulses and their soft
buzz start after five minutes and repeat every five minutes. Returning from a
hidden tab or quiet mode starts a fresh five-minute wait.

Click the DualSense to play **Sunset Run** on the LG. Jump over cones and collect
stars with the yellow bus. Drag either stick or hold left/right to steer, hold down
to brake and press ×, up, the touchpad or Space to jump. Square (F) gives a brief
shield. Triangle (P) pauses or resumes and circle (R) restarts. The best score
is saved in this browser. Escape returns to the desk.

**The Missing Bus** starts when you collect 20 stars across runs. Read the
ticket on the shelf, open the drawer and use the glowing key. In the 3D room,
follow the stars to the mirror with WASD, the arrow keys or the touch joystick.
Reverse away from the mirror and lead the bus to the glowing doorway. Your
progress is saved in this browser. Bringing the bus back gives it a gold star
and unlocks **Midnight City**. Use the map button to switch courses.

Click the PS5 tower or the Red Dead Redemption II case to pause music, hear
the power beep and watch the disc slide into the drive. The camera returns
to the LG monitor for the Arthur Morgan edit. Use **Skip insertion**, the PS
button on the playable controller or **Arthur video** to go straight to the
video. Reduced motion also skips the insertion. Click the screen during playback to pause or resume,
and use the sound button to mute the clip. **Exit PS5**, Escape and the end
of the clip return to the previous desk view. Music stays paused until you
resume it. Tab through the controls for keyboard access.

## Private guestbook

The desktop Dialog and mobile Drawer share a text-only form. The guestbook accepts
up to 100 characters and an optional 22-character name. Only the address in
`src/mail.ts` receives the email. The desk and API never list visitor notes.

The guestbook posts to `/api/guestbook` on Vite or Vercel. With either Resend
setting missing, the API validates and rate-limits the note, then the browser
sends it through FormSubmit. With both settings present, the API sends it
through Resend instead. A failed Resend request never switches providers.

To enable Resend, create a [sending key](https://resend.com/api-keys) and
choose a sender on a [verified domain](https://resend.com/domains). Set both
variables in `.env.local` for Vite and in the Vercel project environment for
deployment. Restart Vite or redeploy after changing them.

```dotenv
RESEND_API_KEY=your-server-key
GUESTBOOK_FROM="Desk Guestbook <notes@your-verified-domain.example>"
```

Keep both settings server-side. `GET /api/guestbook` reports the active provider
without sending mail or returning notes. The form waits for provider acceptance
before showing success. Visitors can reopen the form while waiting on the desk.
Unchanged retries through Resend reuse the same [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys).
The original room suggestion form and visit alerts still use FormSubmit.

The site no longer stores new notes in Redis, local files or browser storage.
It leaves any previously stored records untouched.

## Change the model and textures

The desk is a stylized reconstruction from room photos and product close-ups. Measurements are estimates.
The worktop is 160 × 80 cm. Model units are centimetres, with the origin on the
worktop, Y pointing up and positive Z toward the chair.

- `public/desk-hardware.glb` combines the CC BY 4.0 Sketchfab PS5, DualSense and
  graphite Logitech K380. Keep [model credits](public/desk-credits.html) with the asset.
  `hardware.ts` expands quantized positions before batching. The prefixes
  `Console_`, `Pad_` and `K380_` identify each model. The arcade uses the same
  controller with separate movable button and thumbstick groups.
- `public/tvarhand.glb` contains the [TVÄRHAND lamp by kirsten K.](https://3dwarehouse.sketchup.com/model/25b81993-95cf-4936-b9c9-ed672612ef28/Ikea-table-lamp-Tvarhand)
  from 3D Warehouse. Its bamboo base, stem and glass share the `Lamp_` prefix.
  `tvarhand.ts` keeps the bamboo foot and rebuilds the bent arm, socket, amber glass
  and spiral filament from the desk photo. `lamp.tsx` drives the glow and sparks.
- `src/desk/workstation.ts` assembles the desk, stands, wall art and lamp.
  `drawer.ts` builds the sliding tray and its keepsakes after batching.
  `pavilion.ts` builds the HP laptop, with keycaps and legends placed from the same layout.
- `phone.ts` builds the handset, wallpaper and Glyph lights. `phone-view.tsx`
  handles the live screen, social links and motion relative to the stand.
- `monitor.ts` models the LG panel, curved foot, hinge and rear connectors.
  The display, reflections and video share the same panel dimensions.
- `shelf.ts` contains the Z200 speakers and open seven-segment
  clock. Each digit has seven physical diffusers, driven by a 28-pixel texture
  that updates every minute for Tehran time or every second during a Pomodoro.
  Both separator LEDs blink together, one second on and one second off.
  `reflections.ts` projects the current screen texture onto the lenses and wood.
- `peripherals.ts` contains the keyboard, mouse and wrist rest. `accessories.ts`
  builds the microphone and cable. `shelf-items.ts` builds the glasses and earbuds.
  `feedback.tsx` controls the microphone indicator and the earbud case hinge.
  `miniatures.ts` builds the two figures and school bus. `playstation.ts` builds the
  console and defines its slot position. `disc.ts` animates the hinged game
  case and disc after batching. `dualsense.ts` builds the controller.
- `playback.ts` splits stereo audio between positional sources at the speakers,
  attaches a listener to the camera via `media.tsx`, and synthesizes the console
  beep. `sounds.ts` measures bass for the cone morph targets and generates the
  drive motor, timer chime, toy chirps and horn. `surprises.tsx` handles the shelf animations
  and Joey artwork. `media.tsx` draws the speaker notes and displays the supplied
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
  the desk while the steam, coffee, musical notes, speaker cones, Glyphs and
  displays animate on a separate layer. The wallpaper updates at 10 fps and
  pauses for hidden tabs, reduced motion, phone inspection and PS5 playback.
  The desk controls use scoped styles in `viewer.css`.

### Additional model references

The HP Pavilion 15 uses the wide center hinge in the desk owner's photo.
The [17-cd](https://sketchfab.com/3d-models/hp-pavilion-gaming-17-cd-172911d0a79c41a785ed8a542f937906), [Z200](https://sketchfab.com/3d-models/speaker-logitech-z200-fcf4f1aa9ff04d798938b0c87bb9fed6) and [Phone (1)](https://sketchfab.com/3d-models/nothing-phone-1-49ea3db10a3c4027adc213191463d490) listings did not offer downloadable files. The [microphone](https://sketchfab.com/3d-models/professional-microphone-624d7c03e56e44baa5891947e39093ea) download requires a Sketchfab account. The speakers, phone and laptop use local geometry based on the photos and previews. The microphone uses the original foam windscreen and boom arm from the desk photo.

Other candidates include a [seven-segment clock](https://sketchfab.com/3d-models/big-plus-3d-led-wall-clock-ec277e5f37f847c69308c29cfff1b526)
and a [1955 Chevrolet school bus](https://sketchfab.com/3d-models/chevrolet-6700-school-bus-1955-cc331aa446024d7bb61166efecffdd20).
These are reference links only. The working clock and miniature bus remain custom meshes.

### Daylight and surface maps

The window pattern follows the Tehran sun. Passing clouds soften it during
daylight. Rain replaces it with moving reflections that brighten with lightning.
In **Desk extras → Rainy evening**, Blood simulates droplets on the off-camera
window at 30 Hz. Moving drops collect smaller ones and leave fading trails.
The shader projects their light onto the wall and worktop. Reduced motion freezes cloud
and rain movement and disables lightning flashes.

The browser loads `public/rain.wasm` only when rain is active. To rebuild
it after editing `tools/rain/main.blood`, run `npm run build:rain` with Blood
0.0.28 and the wasm32 toolchain installed.

The back wall uses the supplied 695 × 927 sample in `public/desk-wallpaper.png`.
The full image spans the wall height and keeps its aspect ratio. The texture
continues past the sides of the front view for wider camera angles.
A mild sharpening filter preserves contrast when you zoom in.
The mug uses the plaster map for subtle variations in the glaze.

The site serves prebuilt WebP maps for wood, fabric, plaster and brushed metal.
To regenerate them, install Pillow and ModernGL in a Python environment with EGL
and run `python scripts/bake-grain.py /path/to/material-maker`. The script reads
shader nodes from a [Material Maker checkout](https://github.com/RodZill4/material-maker/tree/8ab66fa760e241a125cfcacf54a204778d349f51).
The normal website build needs only the exported maps.

### Contact shadows

The desk uses baked grayscale maps for soft contact shadows. The mouse
has its own shadow plane that slides with the shell and returns to the
static scene cache when it stops. Daylight,
evening and the lamp are independent of these maps, so changing the lighting or screen
art requires no new bake. After moving, adding or resizing objects, run

```bash
npm run bake:desk
```

Rebaking requires [Blood 0.0.28](#inspect-the-3d-models-with-blood).
`scripts/bake-desk.mjs` loads the workstation through Vite and passes triangles
to the native `tools/desk_baker` executable. Blood samples ambient light from
384 directions, counts blocked rays and filters the result into contact shadows.
Blood splits the directions across up to eight workers and combines their integer
hit counts before filtering, so the result is independent of CPU count.
For a quick preview use `BAKE_SAMPLES=64 npm run bake:desk`. The previous
baker used 192 samples. Run the default bake again before committing.
Blood also integrates diffuse light from the worktop and monitor into
`desk-light.png`. Its red, green and blue channels encode daylight bounce,
monitor spill and lamp bounce. The shader blends these with soft window light
and the live lights. The top half covers the wall and the bottom covers the desk.
If you move the monitor or lamp, update their dimensions and positions in
`tools/desk_baker/lighting.blood` before baking. Use **Desk extras → Golden hour**
to preview sunset. The script waits for all five maps before writing PNGs. Commit
the resulting `desk-light.png`, `desk-shadow.png`, `mouse-shadow.png`, `shelf-shadow.png` and
`shelf-empty.png` in `public/` with the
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
