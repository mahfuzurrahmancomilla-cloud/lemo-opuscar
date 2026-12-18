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

## Voiceover (no music)

An American male voice ("Brian", generated with vidIQ) reads one line per scene. The audio has no music.

| Starts | Line |
| --- | --- |
| 0.7 s | Your business deserves a digital team that's always on. |
| 5.15 s | Based in Dhaka, working for the US and UK. Your night is our working day. |
| 11.05 s | Video editing, social media, Meta ads, websites, content and reports. Everything your business needs online, in one team. *(played 10% faster to fit the scene)* |
| 19.6 s | Pay per job from five dollars, or monthly from forty. No surprises. |
| 25.2 s | Dhaka Tech Agency. Get your free quote on WhatsApp today. |

The five recorded lines are in `voiceover/`. The mix is loudness-normalised to -16 LUFS.

## Rebuild

```bash
npm install
```

```bash
node render.mjs
```

```bash
ffmpeg -y -i voiceover/line0.mp3 -i voiceover/line1.mp3 -i voiceover/line2.mp3 -i voiceover/line3.mp3 -i voiceover/line4.mp3 -filter_complex "[0]aresample=48000,adelay=700:all=1[a0];[1]aresample=48000,adelay=5150:all=1[a1];[2]aresample=48000,atempo=1.10,adelay=11050:all=1[a2];[3]aresample=48000,atempo=1.03,adelay=19600:all=1[a3];[4]aresample=48000,adelay=25200:all=1[a4];[a0][a1][a2][a3][a4]amix=inputs=5:normalize=0,highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-16:TP=-1.5:LRA=7,apad,atrim=0:30[out]" -map "[out]" -ar 48000 build/voiceover-mix.wav
```

```bash
ffmpeg -y -i build/video.mp4 -i build/voiceover-mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart dhaka-tech-agency-commercial.mp4
```

- `node render.mjs --stills 4,10,16,22,28` writes review stills to `build/stills/`.
- Open `index.html` through any static server (for example `npx vite`) to watch a live, looping preview in the browser.
- To change the copy, edit `overlay()` in `scene.js`. Services and prices live in `SERVICES`.

## Files

```
scene.js          the whole commercial: 5 Three.js scenes + 2D text overlay, driven by time
index.html        page shell (fonts, import map)
render.mjs        headless Chromium -> ffmpeg frame renderer
voiceover/        the five voiceover lines (MP3)
fonts/            Outfit + Manrope (SIL Open Font License, via Fontsource) and the 3D typeface made from Outfit
tools/make-typeface.mjs   converts a font into a Three.js typeface
```
