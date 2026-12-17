# Dhaka Tech Agency — 30 s 3D commercial

A 30-second, 1920×1080, 30 fps 3D motion commercial for **Dhaka Tech Agency**, aimed at small businesses in the **US and UK**. Its look follows the agency website: violet night palette, gold-gradient type, Outfit and Manrope fonts, striped violet glass cards and the violet glass knot.

![End card](poster.jpg)

**Final file:** `dhaka-tech-agency-commercial.mp4` (H.264 + AAC, ready for YouTube, LinkedIn, Facebook and Instagram feed).

## Storyboard

| Time | Scene | On-screen copy |
| --- | --- | --- |
| 0–5 s | Star dust swirls together into the violet glass knot, with gold and violet shapes orbiting it | *Your digital team. On demand.* · Video · Marketing · Websites · Automation · Reports |
| 5–11 s | Night-and-day globe: gold and lavender light arcs fly from Dhaka to London and New York. Labels: Dhaka 9:00 AM · day, London 3:00 AM · night, New York 10:00 PM · night | *Working for businesses in the US & UK.* → *Your night is our working day.* · Brief us before bed. Wake up to progress. |
| 11–19.5 s | A ring of 9 glass service cards turns past the camera, each with its icon and starting price | *Everything your business needs online.* |
| 19.5–24.5 s | Two glass price cards swing in with 3D gold prices: **$5** per job, **$40/mo** packages (Starter · Growth · Pro) | *Clear prices. No surprises.* |
| 24.5–30 s | Knot emblem, 3D **DHAKA TECH** wordmark flies in letter by letter | AGENCY · Get a free quote on WhatsApp · +880 1999 893812 · Prices from $5 |

The services and prices are the starting prices listed on the agency website. The times on the globe are correct for 9:00 AM in Dhaka in winter (UTC+6 → GMT and EST).

## Soundtrack

`music.py` synthesises an original 120 BPM track in A minor from scratch with numpy: a pad, a pluck arpeggio, sub bass, drums, a whoosh into each cut, and a riser that ends in an impact on the logo. It contains no samples or licensed audio. Every scene cut falls on a beat.

## Rebuild

```bash
npm install
```

```bash
python3 music.py
```

```bash
node render.mjs
```

```bash
ffmpeg -y -i build/video.mp4 -i build/music.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart dhaka-tech-agency-commercial.mp4
```

- `node render.mjs --stills 4,10,16,22,28` writes review stills to `build/stills/`.
- Open `index.html` through any static server (for example `npx vite`) to watch a live, looping preview in the browser.
- To change the copy, edit `overlay()` in `scene.js`. Services and prices live in `SERVICES`.

## Files

```
scene.js          the whole commercial: 5 Three.js scenes + 2D text overlay, driven by time
index.html        page shell (fonts, import map)
render.mjs        headless Chromium -> ffmpeg frame renderer
music.py          soundtrack synthesiser
fonts/            Outfit + Manrope (SIL Open Font License, via Fontsource) and the 3D typeface made from Outfit
tools/make-typeface.mjs   converts a font into a Three.js typeface
```
