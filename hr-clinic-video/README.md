# HR Clinic BD · পর্ব ০২ — ভালো কর্মী টিকছে না? যে ৩টা ভুল সব মালিক করেন

A 3D motion explainer for the Business Clinic BD YouTube channel (1920×1080, 30 fps). The visual style follows the channel intro: deep navy, gold accents, the round BC logo and Bangla kinetic text.

- `script.txt` is the voiceover script: 8 scenes, 86 lines. Numbers and English terms are written out in Bangla so they're pronounced correctly.
- `plan.js` defines one visual beat per line: 3D photo panels with the supplied photos, extruded mistake numbers, a logo coin, glass list cards, a cycle ring, the 10-employee example in 3D, and subscribe, comment and WhatsApp cards.
- `scene.js` is the Three.js engine. It reads `audio/timing.json`, so each beat starts as its line is spoken, and draws synced Bangla captions.
- `voice.py` builds the voiceover. It synthesises the lines with a Bangla male voice, deepens them by 2.5 semitones at the same speed, adds warmth and evens the loudness.
- `build.sh` mixes the voice, renders and muxes `hr-clinic-bd-ep02.mp4`.

`node render.mjs --segs` writes one review still per segment to `build/stills/`.
