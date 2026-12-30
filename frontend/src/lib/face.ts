/** The people of the sample have a face that was chosen. Everybody else gets one from their name. */
const CHOSEN: Record<string, [seed: string, tint: string]> = {
  "Nadia Berrada": ["Aneka", "#ffd8b8"],
  "Tomas Lind": ["Felix", "#c9e4ff"],
  "Amina Diallo": ["Sophia", "#ffd3dd"],
  "Jonas Weber": ["Jack", "#d9f2c4"],
  "Priya Nair": ["Mia", "#e4d8ff"],
  "Leo Marchetti": ["Oliver", "#ffe79a"],
  "Grace Osei": ["Zoe", "#bff0e4"],
};
const TINTS = ["#ffd8b8", "#c9e4ff", "#ffd3dd", "#d9f2c4", "#e4d8ff", "#ffe79a", "#bff0e4"];

/** A number from a name, always the same one. */
export function numberOf(name: string) {
  let n = 7;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return n;
}
export const seedOf = (name: string) => CHOSEN[name]?.[0] ?? name;
export const tintOf = (name: string) => CHOSEN[name]?.[1] ?? TINTS[(numberOf(name) >>> 3) % TINTS.length];
export const faceOf = (name: string) => `/face/${encodeURIComponent(name)}`;
