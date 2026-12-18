"""Build the Bangla voiceover and the timing the video follows.

  python voice.py synth   synthesise every line of script.txt with the Bangla male VITS model
                          (bangla-speech-processing/bangla_tts_male, MIT licence) into audio/raw/
  python voice.py convert REF.wav [N]   convert audio/raw/ lines into the narrator's voice (OpenVoice v2) -> audio/vc/
  python voice.py google [VOICE]   clear native Bangla voice from Google Cloud Text-to-Speech -> audio/google/
                          (the API key is added by the environment's network secret for texttospeech.googleapis.com)
  python voice.py mix     deepen each line (-2.5 semitones, same speed), add warmth and even loudness,
                          lay the lines out with pauses, and write audio/voice.wav + audio/timing.json

The video (scene.js) reads audio/timing.json, so each visual beat starts exactly when its line is spoken.
"""
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.join(HERE, 'audio')
SR = 48000
PITCH = 2 ** (-1.0 / 12)          # slightly deeper, still crisp (bigger shifts blur Bangla consonants)
LEAD, GAP, SCENE_GAP, TAIL = 0.8, 0.42, 1.1, 4.5


def lines():
    out, scene = [], -1
    for l in open(os.path.join(HERE, 'script.txt'), encoding='utf8').read().splitlines():
        if l.startswith('##'):
            scene += 1; continue
        if l.strip():
            out.append((scene, l.strip()))
    return out


def synth(model_dir):
    from TTS.utils.synthesizer import Synthesizer
    syn = Synthesizer(tts_checkpoint=os.path.join(model_dir, 'pytorch_model.pth'),
                      tts_config_path=os.path.join(model_dir, 'config.json'), use_cuda=False)
    try:
        syn.tts_model.length_scale = 1.06   # a touch slower, more authoritative
    except Exception:
        pass
    import re
    os.makedirs(os.path.join(AUD, 'raw'), exist_ok=True)
    sr = syn.output_sample_rate
    for i, (_, text) in enumerate(lines()):
        path = os.path.join(AUD, 'raw', f'{i:02d}.wav')
        if os.path.exists(path):
            continue
        # one sentence at a time: the model can drop later sentences of a long input
        parts = [p.strip() for p in re.findall(r'[^।?!;]+[।?!;]?', text) if p.strip(' ।?!;,:')]
        wav = []
        for j, part in enumerate(parts):
            if j:
                wav += [0.0] * int(sr * 0.22)
            wav += list(syn.tts(part))
        syn.save_wav(wav, path)
        print('line', i, len(parts), 'sentences', flush=True)


def convert(ref, limit=None):
    from TTS.api import TTS
    vc = TTS('voice_conversion_models/multilingual/multi-dataset/openvoice_v2')
    os.makedirs(os.path.join(AUD, 'vc'), exist_ok=True)
    for i in range(len(lines()) if limit is None else limit):
        dst = os.path.join(AUD, 'vc', f'{i:02d}.wav')
        if not os.path.exists(dst):
            vc.voice_conversion_to_file(source_wav=os.path.join(AUD, 'raw', f'{i:02d}.wav'), target_wav=ref, file_path=dst)
            print('converted', i, flush=True)


GOOGLE_PREF = ['bn-IN-Chirp3-HD-Charon', 'bn-IN-Chirp3-HD-Iapetus', 'bn-IN-Chirp3-HD-Orus', 'bn-IN-Chirp3-HD-Algenib',
               'bn-IN-Wavenet-B', 'bn-IN-Standard-B']


def _gcall(path, body=None):
    import ssl, urllib.request
    cafile = os.environ.get('SSL_CERT_FILE') or ('/root/.ccr/ca-bundle.crt' if os.path.exists('/root/.ccr/ca-bundle.crt') else None)
    ctx = ssl.create_default_context(cafile=cafile)
    req = urllib.request.Request('https://texttospeech.googleapis.com/v1/' + path,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Content-Type': 'application/json; charset=utf-8'})
    with urllib.request.urlopen(req, context=ctx, timeout=120) as r:
        return json.loads(r.read())


def google(voice=None, limit=None):
    import base64
    if not voice:
        names = {v['name'] for v in _gcall('voices?languageCode=bn-IN')['voices']}
        voice = next(v for v in GOOGLE_PREF if v in names)
    print('voice', voice, flush=True)
    out = os.path.join(AUD, 'google'); os.makedirs(out, exist_ok=True)
    for i, (_, text) in enumerate(lines()[:limit]):
        dst = os.path.join(out, f'{i:02d}.wav')
        if os.path.exists(dst):
            continue
        body = {'input': {'text': text}, 'voice': {'languageCode': 'bn-IN', 'name': voice},
                'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': SR, 'speakingRate': 0.94}}
        try:
            res = _gcall('text:synthesize', body)
        except Exception:
            body['audioConfig'].pop('speakingRate'); res = _gcall('text:synthesize', body)
        open(dst, 'wb').write(base64.b64decode(res['audioContent']))
        print('line', i, flush=True)


def read_wav(path):
    with wave.open(path) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
        return x.reshape(-1, w.getnchannels()).mean(1)


def mix():
    os.makedirs(os.path.join(AUD, 'proc'), exist_ok=True)
    segs = []
    for i, (scene, _) in enumerate(lines()):
        gg, vc = os.path.join(AUD, 'google', f'{i:02d}.wav'), os.path.join(AUD, 'vc', f'{i:02d}.wav')
        dst = os.path.join(AUD, 'proc', f'{i:02d}.wav')
        if os.path.exists(gg):   # clear studio voice: keep it natural, only a little warmth
            src, colour = gg, 'highpass=f=60,equalizer=f=150:t=q:w=1:g=2,'
        else:                    # open-source voice: deepen it
            src = vc if os.path.exists(vc) else os.path.join(AUD, 'raw', f'{i:02d}.wav')
            colour = f'rubberband=pitch={PITCH:.4f}:formant=preserved,highpass=f=60,equalizer=f=140:t=q:w=1:g=3,highshelf=f=3500:g=-3,'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-af',
                        f'aresample={SR},' + colour +
                        'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
                        'acompressor=threshold=-18dB:ratio=3:attack=5:release=150',
                        '-ac', '1', '-ar', str(SR), dst], check=True)
        segs.append((scene, read_wav(dst)))
    t, timing, prev_scene = LEAD, [], 0
    for scene, x in segs:
        if timing:
            t += SCENE_GAP if scene != prev_scene else GAP
        timing.append({'start': round(t, 3), 'end': round(t + len(x) / SR, 3)})
        t += len(x) / SR; prev_scene = scene
    total = t + TAIL
    out = np.zeros(int(total * SR) + SR, np.float32)
    for (s, x), tm in zip(segs, timing):
        i = int(tm['start'] * SR); out[i:i + len(x)] += x
    out /= max(1e-6, np.abs(out).max()) / 0.9
    tmp = os.path.join(AUD, 'voice_raw.wav')
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9', '-ar', str(SR), '-ac', '2',
                    os.path.join(AUD, 'voice.wav')], check=True)
    os.remove(tmp)
    json.dump({'total': round(total, 3), 'lines': timing}, open(os.path.join(AUD, 'timing.json'), 'w'), indent=1)
    print(f'voice.wav {total:.1f} s, {len(timing)} lines')


if __name__ == '__main__':
    if sys.argv[1] == 'synth':
        synth(sys.argv[2])
    elif sys.argv[1] == 'google':
        google(sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '-' else None, int(sys.argv[3]) if len(sys.argv) > 3 else None)
    elif sys.argv[1] == 'convert':
        convert(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else None)
    else:
        mix()
