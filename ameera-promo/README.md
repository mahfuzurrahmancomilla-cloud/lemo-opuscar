# Ameera Luxe — vertical 3D promo (58 s, 1080×1920)

A modest-luxury promo with an Islamic look: gold mihrab-arch frames, an eight-pointed-star lattice, a crescent moon and hanging lanterns on deep emerald and black. It ends with a call to action: 01999893812 · facebook.com/Ameeraluxe.

Structure, using e-commerce ad techniques:
- **Hook:** three fast product flashes under "NEW COLLECTION / নতুন কালেকশন".
- **Logo reveal** with "Elegance in Modesty", then the Bangla tagline "শালীনতায় আভিজাত্য".
- **Collections:** Modest Wear (panjabi, three-piece), Signature Bags and Footwear, each product flying in inside a 3D gold arch.
- **Split-screen grid:** "Something for everyone".
- **Why Ameera Luxe:** three gold star badges.
- **End card:** a pulsing ORDER NOW button with a tap, plus phone and Facebook.

The sound is soft ambience, whooshes and shimmer, with no musical instruments (`sound.py`).

Rebuild:

```bash
npm install
```

```bash
python3 sound.py && node render.mjs
```

```bash
ffmpeg -y -i build/video.mp4 -i build/sound.wav -map 0:v -map 1:a -af "loudnorm=I=-22:TP=-2" -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart ameera-luxe-promo.mp4
```

`img/` holds the 15 product photos chosen from the supplied set, plus the logo.
