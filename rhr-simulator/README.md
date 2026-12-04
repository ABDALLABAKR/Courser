# Right-Hand Rule Simulator

An interactive 3D simulator for teaching the right-hand rules of electromagnetism. It is
built with Three.js (WebGL) and uses a rigged, realistic human right hand that poses itself
from the physics.

| Mode | Rule shown | Physics |
| --- | --- | --- |
| Straight wire | grip rule (thumb along I, fingers curl with B) | B = μ₀I / 2πr, B̂ = Î × r̂ |
| Force on a conductor | three-finger rule (thumb I, index B, middle F) | F = I(L × B), F = ILB sin θ |
| Moving charge | three-finger rule (thumb v, index B, middle v × B) | F = q(v × B), F = \|q\|vB sin θ, r = mv⊥/\|q\|B |
| Solenoid | grip rule (fingers along I, thumb along B inside) | B = μ₀nI (plus the exact finite-length centre value) |
| Current loop | grip rule (fingers along I, thumb along B at the centre) | B₀ = μ₀I / 2R, B(z) on the axis |

## Requirements

* Node.js 18 or newer (20+ recommended) and npm
* A browser with WebGL 2: current Chrome, Edge, Firefox or Safari

## Install and run

```bash
cd rhr-simulator
npm install        # installs three, lil-gui, katex and vite
npm run dev        # starts a local server and opens http://localhost:5173
```

To build a static copy you can host anywhere or open from a local web server:

```bash
npm run build      # writes dist/
npm run preview    # serves dist/ at http://localhost:4173
```

`dist/` works from any folder because the build uses relative paths. Browsers block WebGL
model loading from `file://` URLs, so serve it over HTTP: for example
`npx serve dist` or `python3 -m http.server -d dist`.

To build the copy that is hosted as a Claude artifact (the hand model is shipped as
base64 JSON there because the host does not serve `.glb`, and downloads go through the
viewer's confirmation):

```bash
npm run build:artifact   # writes dist-artifact/
```

To run the physics tests:

```bash
npm test
```

They cover forces, directions, the ±charge reversal, parallel vectors, tiny SI magnitudes,
the wire, solenoid and loop fields, mode memory and save/load.

## Using the simulator

* **Top bar:** mode tabs (keys 1–5), restart, play/pause, freeze frame, step-by-step mode
  with previous/next, video recording, hide interface and presentation mode.
* **Timeline (bottom):**
  * Click or drag to scrub. ◆ adds a keyframe at the playhead; drag a ◆ to move it, click
    one to select and jump to it, and the bin deletes the selected one.
  * The small ticks show when each object appears.
  * The bar also has playback speed and loop controls.
* **Information panel (top left):** typeset with KaTeX. It lists the given values with
  units, the equations, the substitution, the results, the directions and θ.
  * The eye button hides any single line.
  * Appearance → Information panel switches whole categories on or off.
  * Hidden lines are left out entirely in presentation mode.
* **Control panel (right):** collapsible folders. Only the folders that apply to the current
  mode are shown.
  * **Hand**:
    * Show or hide the hand, choose automatic or manual positioning, and pick the rule
      (mode default, three-finger or grip).
    * Size, motion smoothing, offset, grip roll and grip position.
    * Skin tint, roughness, normal-map strength, sheen and opacity.
    * Manual positioning adds rotation about X, Y and Z, position, and pose presets (open,
      relaxed, fist).
    * It also adds every joint: wrist flexion and deviation; thumb abduction, opposition,
      roll, MCP and IP; spread, MCP, PIP and DIP for each finger.
    * "Copy automatic pose" starts manual editing from the current physics pose.
  * **Electric current**:
    * Magnitude in A, ±X/±Y/±Z presets, components, azimuth and elevation, and Reverse.
    * For coils: magnitude, winding sense and Reverse.
    * Conventional-current dots, optional electron flow, flow speed and density.
    * Style of the I and r vectors.
  * **Magnetic field**:
    * Magnitude in T, direction, components, angles and Reverse.
    * Field-line density, colour, thickness and opacity; moving direction indicators.
    * ×/• symbols when the field points into or out of the screen: automatic, always or
      never.
    * Scene scale and the style of the B vector.
  * **Magnetic force**: the result, θ set directly, and the style of F, v × B and the θ arc
    (radius, colour, thickness, label).
  * **Charged particle**: particle presets (proton, electron, positron, alpha, antiproton),
    sign, |q| in C, mass, velocity in m/s (magnitude, direction, components, angles and a
    log slider), and the motion display (animation speed, orbit radius, size, trail, v(t)
    and F(t) on the particle, start point).
  * **Conductor**: length in m, thickness in mm, position, orientation, colour and the field
    point P.
  * **Solenoid / current loop**: turns, length, radius, current, axis, wire thickness,
    position and the on-axis field point.
  * **Animation**:
    * Play, restart, speed, duration, loop and freeze frame.
    * Step-by-step mode.
    * Keyframes: add, update, retime and delete.
    * Sequence: when each object appears, its fade-in time, when its animation starts, and
      the hand pose transition time.
  * **Camera**: perspective or orthographic, field of view, transition time, front, back,
    top, bottom, side and three-quarter views, any custom azimuth/elevation/distance,
    360° auto-rotate, and saved views (save, rename, restore, overwrite, delete). Drag to
    orbit, right-drag to pan, scroll to zoom.
  * **Appearance**: white, black, green-screen, light, dark, transparent or custom
    background; 16:9, 9:16 or 1:1 framing; grid, axes and labels; key light, ambient light,
    exposure and shadows; the caption.
  * **Export**:
    * PNG at the window size, 720p, 1080p, 1440p or 4K, optionally transparent.
    * Video recording at the chosen size, frame rate and bit rate. It can record the
      timeline from 0 and stop at the end.
    * Save and load configuration files (.json), and reset.
* **Keys:**

  | Key | Action |
  | --- | --- |
  | Space | play / pause |
  | R | restart |
  | ← → | step, or scrub ±0.5 s |
  | K | add a keyframe |
  | Delete | delete the selected keyframe |
  | P | save a PNG |
  | H | hide or show the interface |
  | F | presentation mode |
  | Esc | leave presentation mode |
  | 1–5 | switch mode |

### How the display stays consistent with the physics

* All directions come from right-handed cross products in a fixed frame: X right, Y up, Z
  out of the screen in the front view.
* The force arrow is hidden and the middle finger folds away when sin θ = 0, and a note
  explains why.
* For a negative charge the hand still shows v × B with the right hand; the F arrow, the
  orbit sense and the equations show the reversed force.
* The hand is solved for every change, the θ arc and its label always show the exact
  angle, and ×/• symbols follow the sign of B · (view direction).
* The particle's orbit sense and the direction of its F(t) are exact. Its radius and period
  are scaled so the motion is visible; the true values are listed in the information panel.

### Export notes

* PNG images and video are rendered from the 3D scene, which includes vectors, labels, the
  θ arc, symbols and the hand. The HTML information panel and the caption are **not** part
  of the exported pixels. Screen-record the browser window if you need them in a video.
* Video is MP4 (H.264) in Chrome, Edge and Safari, and WebM in Firefox, depending on what
  the browser's MediaRecorder supports.
* Green-screen (#00B140) and transparent backgrounds are meant for compositing. The ground
  grid and shadows are left out of transparent PNGs.

## Hand model (external asset)

The simulator needs **`public/models/right-hand.glb`**, which is included in this
repository.

* It is the Meshy AI hand you supplied. The source file is kept in
  `assets-src/meshy-hand-source.glb`.
* **The Meshy export was a left hand**, so it was mirrored into a right hand.
* It came **unrigged**, so it was rigged automatically with `tools/rig_hand.py`. The script
  finds the fingers, thumb and wrist from the silhouette, places 26 joints with anatomical
  phalanx ratios, and computes smooth skin weights. The textures are kept.

To re-create the file:

```bash
pip install numpy pillow
python3 tools/rig_hand.py assets-src/meshy-hand-source.glb public/models/right-hand.glb \
    --mirror --debug tools/rig-debug.png
```

`tools/rig-debug.png` shows the detected joints and the weights, so you can check them. If
detection is off for a different mesh, use `--dump-landmarks file.json`, edit the
coordinates, and re-run with `--landmarks file.json`.

### Using your own hand model

Any GLB with a skinned right hand works if it follows this rig contract (the names follow
the WebXR Hand Input joint names):

* Bones: `forearm` (root, optional), `wrist`, `thumb-metacarpal`,
  `thumb-phalanx-proximal`, `thumb-phalanx-distal`, `thumb-tip`, and for each of `index`,
  `middle`, `ring` and `pinky`: `<finger>-finger-metacarpal`, `-phalanx-proximal`,
  `-phalanx-intermediate`, `-phalanx-distal` and `-tip`.
* Identity rest rotations, units in metres, and the wrist at the origin.
* `asset.extras` gives the open-hand frame:
  `{"palmNormal": [0,0,-1], "fingerAxis": [0,1,0], "thumbSide": [-1,0,0]}`.

An unrigged mesh in an open, flat pose can be converted with `tools/rig_hand.py` as above.
Use `--mirror` for a left hand.

## Project layout

```
index.html               page shell
src/main.js              app: frame loop, actions, export, keyboard
src/state.js             the single state object (saved, loaded and keyframed as JSON)
src/physics/             pure physics: vectors, fields (elliptic-integral loop field, RK4
                         field lines), formatting, per-mode compute functions
src/hand/HandRig.js      GLB loading, forward kinematics, three-finger and grip IK
src/hand/HandController.js  automatic or manual placement with smoothing
src/scene/               stage (renderer, cameras, lights, export render), arrows, θ arc,
                         field lines and indicators, ×/• symbols, sources, particle, labels
src/anim/Timeline.js     clock, appearance sequence, step mode, keyframes
src/ui/                  info panel (KaTeX), control panels (lil-gui), top bar and timeline bar
src/export/Exporter.js   resolutions, PNG/video saving, configuration files
src/modes/modes.js       mode registry (titles, rules, groups, steps, default camera)
tests/                   physics unit tests (node --test)
tools/rig_hand.py        auto-rigger for the hand mesh; tools/harness/ is for headless checks
```

To add a demonstration, write a compute function in `src/physics/physics.js`, add a preset
in `src/state.js` and add a descriptor in `src/modes/modes.js`. The scene, hand, panels and
timeline are generic.
