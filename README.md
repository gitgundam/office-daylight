# 10 AM · Office walkthrough

[Open the live walkthrough](https://gitgundam.github.io/office-daylight/) · [Window desk](https://gitgundam.github.io/office-daylight/?view=6) · [Guided tour](https://gitgundam.github.io/office-daylight/?tour)

Open **Office.html** in Chrome. It includes the renderer, scene, materials, and baked light. You can move the file to another machine and open it offline. WebGL 2 with floating-point render targets and hardware acceleration is required.

## Explore

**1** matches the aisle photograph. **6** matches the window workstation close-up. Both views are also available from the **?** menu. **Play tour** follows the camera route from the pantry to the meeting room and back to the dual-monitor workstation. The tour takes about 57 seconds. Move or drag to take over at the current position.

| Input | Action |
| --- | --- |
| W A S D | Walk |
| Shift | Walk faster |
| Move mouse | Look around immediately |
| Click inside the scene | Lock the pointer for unlimited turning |
| Escape | Release the mouse and show controls |
| Arrow keys | Turn and walk |
| T or Space | Start, pause or resume the tour |
| 1–9 | Aisle, certificate wall, reverse aisle, meeting room, first desk row, window workstation, pantry, central desks, mesh chairs |
| R | Return to the opening view |
| F | Toggle fullscreen |
| H | Open or close controls |
| E | Download a scene-linear OpenEXR frame |

On touchscreens the view defaults to landscape. Use the fixed nipplejs joystick to walk and drag on the right to look. Portrait screens use a rotated viewport with remapped touch axes. The system reduced-motion preference disables gait and motion-induced roll. The tilt in the window-desk view follows the original phone orientation.

## How it was made

The layout comes from the supplied walk. The two photographs set the camera poses, shade heights and placement of objects in the window aisle. Scale estimates use a 0.75 m desktop and a 19 mm keyboard switch pitch. The camera follows the route with distance-based gait and turn inertia.

The room, furniture, screens, printed graphics and plants are modeled in code. [MATERIALS.md](MATERIALS.md) records the Imagegen texture prompts. The renderer samples the stone per tile and derives local surface normals from the woven, plastic and laminate maps. The outdoor view combines geometry with a generated distant city panorama. The walkthrough contains no source video or reference photos.

When the local reference files are present, open [Compare.html](study/Compare.html) to move a split across the two matched views. Keep this viewer and its reference photos private. Neither the website nor the standalone file includes the comparison viewer.

The reconstruction keeps six paired workstation rows, the pantry corner, plant-topped storage, the certificate and feature walls, the far perpendicular desks, and the glass meeting room. The roller blinds block most direct sun. Slivers of daylight reach the sills and the floor through the remaining openings. Dimensions, the outdoor skyline, obscured objects and illegible sign text are inferred. The displays use invented content. People are omitted. The camera follows a hand-aligned route and can move freely within the modeled office.

## Lighting and display

- The offline diffuse solver in `tools/bake.cpp` uses Embree triangle intersections. It propagates sky, sun bounce and linear fixture lighting through a directional irradiance volume in four iterations. A cosine-weighted final gather produces the 4096 × 2798 lightmap for large surfaces and individual irradiance samples on curved and fine geometry. The included bake uses 768 samples per gather and a 15 cm probe grid. The densest worktop charts sample at about 6 mm intervals.
- The browser adds direct sunlight with filtered shadows, a room environment probe, planar reflections at floor and desk height and on nearby interior glass, screen-space contact occlusion and metered exposure. Lighting is fixed to one morning setting. There is no film grain, vignette, bloom or sharpening pass.
- The main framebuffer is linear RGBA16F. Standard displays get a highlight-compressed image. On browsers reporting a high dynamic range display, the app attempts extended WebGPU presentation. Where available, a 16-bit floating-point drawing buffer preserves linear values through the WebGL-to-WebGPU copy. A square-root-encoded transfer works on browsers without this buffer option. It falls back to SDR if extended presentation is unavailable. The OpenEXR contains the original linear render before the final camera pass, including values above 1.

## Develop and rebuild

Use Node 22. The bundled light data is sufficient for normal development.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

The build creates a static website in `dist/` and the independent offline file `Office.html`. The site accepts `?tour` to begin the guided walk on load and `?view=6` to jump to the window desk. For deployment serve the entire `dist/` folder including `maps/` and `daylight.bin.gz`. The offline HTML embeds the textures and compressed lighting data directly. A normal build uses the included light data and does not retrace the scene.

After changing geometry, lights or significant materials, rebake before building. The bake runs on macOS with Chrome, a C++17 compiler and the Embree 4 dynamic library. The Python wheel below supplies that library. Alternatively set `EMBREE` to its absolute path.

```sh
uv venv --python 3.12
uv pip install embreex==4.4.0.post1
npm run bake
npm run build
```

For a quick draft, use `npm run bake -- 48`. This replaces the bundled lighting. Run the full bake again before release.

## Browser checks

The scripts use Playwright with installed Chrome. Run `npm test` after building to exercise the offline file, walking, collision, look, tour controls, export, extended presentation and emulated touch input. Run `npm run tour` to play the entire guided walk and save browser captures in `study/playback/`. Set `URL` to test a local server instead.

For camera and material checks, run `node tools/match.js wide detail mesh paper shade stone` with the dev server running. `node tools/checkRoute.js` checks every 10 ms of the camera path against the collision model.

To compare with a local source video, run these from the project directory while the dev server is on its default port.

```sh
uv pip install opencv-python-headless
.venv/bin/python tools/extract.py /path/to/office.mp4
node tools/compare.js 0 21 32 49 64 96 128 144 160 200 224
```

The extraction writes every sixth frame to `study/`. Each comparison number is approximately a quarter-second unit. For example, `032.jpg` is the source view near eight seconds and `t32.jpg` is its rendered counterpart. All reference frames stay outside the distributable builds.

## Saved views

The `renders` directory contains full-HD browser stills and scene-linear EXRs of the two photo views. After a build, `node tools/stills.js` recreates them from the standalone file. To verify the EXRs independently, install the OpenEXR and numpy Python modules and run `tools/verifyExr.py`. The compiled site includes the third-party notices in `NOTICE.txt`.

The extended presentation shader uses the [WebGPU color encoding conventions](https://www.w3.org/TR/webgpu/#color-spaces). The local test machine reported standard dynamic range, so physical HDR highlight brightness was not assessed.
