// Seeded randomness and the duel-log hash: the same seed always gives the same duel.
// mulberry32 is a tiny deterministic PRNG; fnv1aHex is a 32-bit FNV-1a hash, shown on the
// replay screen so anyone can check that a replay is the same duel.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 8 hex chars of the FNV-1a hash of a string. */
export function fnv1aHex(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
