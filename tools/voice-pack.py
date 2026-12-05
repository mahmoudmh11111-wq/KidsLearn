"""Records the phrases listed by tools/voice-corpus.mjs in the natural Kokoro voices.

  node tools/voice-corpus.mjs > /tmp/corpus.json
  python3 tools/voice-pack.py /tmp/corpus.json path/to/kokoro-v1.0.int8.onnx path/to/voices-v1.0.bin

Writes Web/voice/e/<key>.mp3 (Emma, lessons) and Web/voice/o/<key>.mp3 (Ollie), skipping clips that
already exist, then Web/voice/pack.json. Needs: pip install kokoro-onnx soundfile; ffmpeg.
"""
import json, os, subprocess, sys, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro

corpus, model, voices = sys.argv[1:4]
helper = '--helper' in sys.argv  # a second process sharing the work: records only, no clean-up
# --shard i/n: record only every n-th phrase (by fingerprint), so several machines can share the work.
shard = next((a.split('=')[1] for a in sys.argv if a.startswith('--shard=')), None)
if shard:
    si, sn = map(int, shard.split('/'))
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Web', 'voice')
k = Kokoro(model, voices)
VOICES = {
    'e': dict(voice='bf_emma', speed=0.92, lang='en-gb', af='anull'),
    # Ollie: a bright voice pitched up so it sounds like a little owl (the app does the same live).
    'o': dict(voice='af_bella', speed=0.85, lang='en-us', af='asetrate=24000*1.18,aresample=24000'),
}
data = json.load(open(corpus))
if shard:
    for code in ('emma', 'ollie'):
        data[code] = [x for x in data[code] if int(x['k'], 16) % sn == si]
manifest = {}
for code, items in (('o', data['ollie']), ('e', data['emma'])):
    v = VOICES[code]
    os.makedirs(os.path.join(root, code), exist_ok=True)
    keys = []
    for n, item in enumerate(items):
        out = os.path.join(root, code, item['k'] + '.mp3')
        if not os.path.exists(out):
            samples, sr = k.create(item['t'], voice=v['voice'], speed=v['speed'], lang=v['lang'])
            with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
                sf.write(tmp.name, samples, sr)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp.name, '-af', v['af'], '-ac', '1', '-ar', '24000', '-b:a', '40k', out], check=True)
        keys.append(item['k'])
        if n % 50 == 0: print(code, n, '/', len(items), flush=True)
    manifest[code] = sorted(keys)
if helper: sys.exit(0)
# Drop clips nothing uses any more.
for code, keys in manifest.items():
    keep = set(keys)
    for f in os.listdir(os.path.join(root, code)):
        if f.endswith('.mp3') and f[:-4] not in keep: os.remove(os.path.join(root, code, f))
json.dump(manifest, open(os.path.join(root, 'pack.json'), 'w'), separators=(',', ':'))
print('done', {c: len(v) for c, v in manifest.items()})
