# Sabeel Foundation Mosque Complex — 3D Model

An original, **conceptual** 3D model of the Sabeel Foundation Mosque Complex, *“A Masjid Beyond Prayer – a centre for faith, knowledge and humanity”*, with an interactive web viewer and a downloadable GLB file.

> **Conceptual design — not a final approved architectural plan.** Sizes, positions and details are illustrative. A final design will be produced by qualified architects.

![Approach at golden hour](renders/front-golden.jpg)

| | |
| --- | --- |
| ![Aerial, day](renders/aerial-day.jpg) | ![Aerial, night](renders/aerial-night.jpg) |
| ![Courtyard at golden hour](renders/courtyard-golden.jpg) | ![Minarets at night](renders/minaret-night.jpg) |
| ![Chahar bagh garden](renders/garden-day.jpg) | |

## What's in the model

| Zone | Buildings |
| --- | --- |
| **A · Worship** | Central mosque with a pearl-white dome on a windowed drum, four corner domes, a grand iwan with gold-framed pointed arch and muqarnas, two lattice minarets; marble courtyard (sahn) framed by domed arcades, a long reflecting pool with fountain jets and two domed ablution kiosks |
| **B · Education** | L-shaped Quran & Hadith Academy around a garden court; children's maktab |
| **C · Research & knowledge** | Circular library with a geometric screen and lantern dome; conference & seminar centre with a tall glazed arcade |
| **D · Community** | Character & leadership centre with roof terraces; community hall with pergola |
| **E · Humanitarian** | Humanitarian services centre; welfare & distribution hub with canopy |
| **F · Outdoor & supporting** | Gateway iwan with arcaded wings and small minarets; entrance plaza with an eight-pointed star medallion and palm avenue; chahar bagh garden with water channels; boundary wall |

The architectural vocabulary is consistent throughout: two-centred pointed arches, stepped *kangura* crenellations, glazed turquoise-and-gold friezes, eight-pointed star *jali* screens, warm limestone and polished marble.

## The viewer

- **Light:** Day · Golden hour · Night, with smooth transitions. At night the windows, screens, minaret lanterns and lamps glow, and uplights wash the facades.
- **Views:** Aerial · Approach · Courtyard · Garden, plus free orbit, pan and zoom.
- **Explore:** click any building to highlight it (outline) and read its name in English and বাংলা and its purpose. **Labels** shows every building, and **Tour** visits each one in turn.
- **Rendering:** ACES tone mapping, soft shadows, ground-truth ambient occlusion (GTAO), bloom, a real-time reflecting pool, and an image-based environment. Quality drops automatically on phones.

URL options: `?preset=day|golden|night`, `?view=aerial|front|courtyard|garden|minaret|library`, `?select=<building-slug>`, `?quality=high|low`.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Build for production (outputs `dist/`):

```bash
npm run build
```

### Deploy on GitHub Pages

The workflow in `.github/workflows/pages.yml` builds and deploys on every push to `main`. Enable it once: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### One-file HTML

```bash
npm run build && node scripts/single-html.mjs
```

This writes `sabeel-mosque-complex-3d.html`, which opens by double-click with no server. Fonts load from Google Fonts when online.

## The GLB model

`public/model/sabeel-mosque-complex.glb` is a binary glTF 2.0 file, in metres with +Y up. Open it in Blender, SketchUp (via a plugin), Unreal or Unity, or any glTF viewer.

- Each building is a top-level node named by its slug, for example `central-mosque`, `library-research-centre` or `courtyard`. The node's glTF `extras` hold its name in English and Bangla, its zone and a description.
- These slugs match the Sabeel Foundation website's master plan. In the website admin, register the GLB under **3D model versions** and every building stays clickable in the site's 3D explorer.

To regenerate it after changing the model (needs Playwright, `npm i -D playwright`):

```bash
npm run build && npm run export:glb
```

To re-render the images in `renders/`:

```bash
npm run build && npm run render
```

## Project structure

```
src/
  data.ts             buildings, zones, names (EN/বাংলা), positions
  main.ts             viewer: lighting presets, post-processing, selection, tour, export mode
  model/
    complex.ts        every building, the site and the landscape
    kit.ts            pointed arches, arcades, domes, windows, crenellations, trees
    materials.ts      materials, day→night blending, metre-scaled UVs
    textures.ts       procedural stone, marble, lattice, frieze, lawn textures
scripts/              GLB export, renders, single-file HTML
public/model/         exported GLB
renders/              showcase images
```

All geometry and textures are generated in code, so there are no third-party assets and no licensing concerns.
