// Shared by the app and tools/voice-corpus.mjs: turns a sentence into the name of its recorded clip.
export function voiceText(s) {
  return String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}
/** 16-hex-digit fingerprint (two FNV-1a passes) of the normalised sentence. */
export function voiceKey(s) {
  const t = voiceText(s);
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193) ^ (b >>> 15);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
