#!/bin/sh
# Re-bundles the 3D emoji (Microsoft Fluent Emoji 3D, MIT) for every emoji used in Web/.
# Run from the repo root:  sh tools/bundle_emoji.sh
set -e
tmp=$(mktemp -d)
(cd "$tmp" && npm pack @lobehub/fluent-emoji-3d@1.1.0 --silent >/dev/null && tar xzf lobehub-fluent-emoji-3d-*.tgz)
node tools/emoji_scan.mjs Web > "$tmp/used.json"
python3 - "$tmp" <<'PY'
import json, os, shutil, sys
tmp = sys.argv[1]; src = os.path.join(tmp, 'package/assets')
used = json.load(open(os.path.join(tmp, 'used.json')))
by = {'-'.join(x for x in f[:-5].split('-') if x != 'fe0f'): f for f in os.listdir(src)}
have = sorted(u for u in used if u in by)
os.makedirs('Web/img/emoji', exist_ok=True)
for u in have: shutil.copy(os.path.join(src, by[u]), f'Web/img/emoji/{u}.webp')
open('Web/js/emojiList.js', 'w').write("// 3D emoji bundled in Web/img/emoji (Microsoft Fluent Emoji, MIT licence).\n// Regenerate with tools/bundle_emoji.sh after adding new emoji to the app.\nexport const EMOJI_FILES = new Set(" + json.dumps(have) + ");\n")
print(f'{len(have)} emoji bundled, {len(used) - len(have)} without a 3D version')
PY
rm -rf "$tmp"
