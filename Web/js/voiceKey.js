// Shared by the app and tools/voice-corpus.mjs: how speech is cut into recorded pieces, and the
// name (fingerprint) of each piece's clip. Clips are one sentence each; a sentence with a changing
// part (a name, a number) is cut further at commas so the fixed parts can still be recorded.

/** Normalised text of a piece: lower case, tidy spaces/quotes, no punctuation at the end. */
export function voiceText(s) {
  return String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ')
    .trim().replace(/[\s.,;:!?…]+$/, '');
}

/** 16-hex-digit fingerprint (two FNV-1a passes) of the normalised piece. */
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

/** Splits text into sentences (also after a colon), keeping the punctuation. */
export function voiceSentences(text) {
  return String(text).replace(/\s+/g, ' ').trim()
    .split(/(?<!\b(?:Mr|Mrs|Ms|Dr|St)\.)(?<=[.!?…])\s+(?=["'“‘(]?[A-Z0-9])|(?<=:)\s+/)
    .map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s));
}

/** Splits one sentence at commas / semicolons. */
export function voiceClauses(sentence) {
  return String(sentence).split(/(?<=[,;])\s+/).map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s));
}
