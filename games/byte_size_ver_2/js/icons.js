/* Small icons for the menus and the display while playing, written as pixels. */
import { makeCanvas } from "./assets.js";
const INK = { k: "#0a0a1c", r: "#ff3d5e", R: "#ff93a4", d: "#a3173f", g: "#3a3f66", G: "#565d90", o: "#ff9a3a", O: "#ffd08a", y: "#ffe052", Y: "#fff6b8", c: "#35d6ff", C: "#c4f6ff", b: "#2a5bd8", B: "#12307c", e: "#5dff9a", E: "#17a05c", p: "#ff5ad2", v: "#8d6bff", w: "#ffffff", s: "#b9c4e6", S: "#707cae" };
const ART = {
  heart: ["..kk.kk..", ".krrkrrk.", "krRRrrrdk", "krRrrrrdk", "krrrrrrdk", ".krrrrdk.", "..krrdk..", "...kdk...", "....k...."],
  heart_off: ["..kk.kk..", ".kggkggk.", "kgGgggggk", "kgggggggk", "kgggggggk", ".kgggggk.", "..kgggk..", "...kgk...", "....k...."],
  plate: ["kkkkkkkkk", "kOOOOoook", "kkkkkkkkk", "kOOkOoook", "kkkkkkkkk", ".kOOoook.", "..kkkkk..", "...kok...", "....k...."],
  plate_off: ["kkkkkkkkk", "kgggggggk", "kgkkkkkgk", "kgk...kgk", "kgk...kgk", ".kgk.kgk.", "..kgkgk..", "...kgk...", "....k...."],
  byte: ["..kkkkk..", ".kcCCcck.", "kcCkkkcbk", "kCckCkcbk", "kcckCkcbk", "kcckCkcbk", "kcckkkcbk", ".kccbbbk.", "..kkkkk.."],
  chip: [".k.k.k.k.", "kkkkkkkkk", ".kEEEEEk.", "kkEyyyEkk", ".kEyYyEk.", "kkEyyyEkk", ".kEEEEEk.", "kkkkkkkkk", ".k.k.k.k."],
  disk: ["kkkkkkkkk.", "kbssSskbbk", "kbssSskbbk", "kbsssskbbk", "kbbbbbbbbk", "kbwwwwwwbk", "kbwSSSSwbk", "kbwwwwwwbk", "kkkkkkkkkk"],
  disk_off: ["kkkkkkkkk.", "kgkkkkkggk", "kgkkkkkggk", "kgkkkkkggk", "kggggggggk", "kgkkkkkkgk", "kgkkkkkkgk", "kgkkkkkkgk", "kkkkkkkkkk"],
  life: ["..kkkkk..", ".kcccccbk", "kcCccccbk", "kckwckwbk", "kckkckkbk", "kcccccccb", "kccCCccbk", ".kccccbk.", "..kkkkk.."],
  lock: ["...kkk...", "..ksssk..", ".kskkksk.", ".ksk.ksk.", "kkkkkkkkk", "kyyyyyyok", "kyykkyyok", "kyyykyyok", "kkkkkkkkk"],
  star: ["....k....", "...kyk...", "...kyk...", "kkkyYykkk", "kyyYYyyok", ".kyyyyok.", ".kyyoyok.", "kyokkkyok", "kkk...kkk"],
  bolt: ["....kkkk.", "...kyyk..", "..kyyk...", ".kyyykkk.", "kyyyyyyk.", ".kkkyyk..", "..kyyk...", ".kyyk....", ".kkk....."],
  key: ["..kkk....", ".kyyyk...", "kyk.kyk..", "kyk.kyk..", ".kyyyk...", "..kyk....", "..kyyk...", "..kyk....", "..kyyk..."],
  pip: ["...kek...", "...kkk...", ".kkkkkkk.", "kEEEEEEEk", "kEwkEkwEk", "kEEEEEEEk", "kEeeeeeEk", ".kEEEEEk.", "..kkkkk.."],
  check: ["........k", ".......ke", "......kee", "k....keek", "ek..keek.", "eekkeek..", "keeeek...", ".keek....", "..kk....."],
  skull: [".kkkkkkk.", "kwwwwwwwk", "kwkkwkkwk", "kwkkwkkwk", "kwwwkwwwk", ".kwwwwwk.", ".kwkwkwk.", "..kkkkk..", "........."],
};
const urls = {};
export function iconURL(name) {
  if (urls[name]) return urls[name]; const a = ART[name]; if (!a) return "";
  const w = Math.max(...a.map((r) => r.length)), c = makeCanvas(w, a.length), g = c.getContext("2d"); a.forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { g.fillStyle = INK[p]; g.fillRect(x, y, 1, 1); } })); return (urls[name] = c.toDataURL());
}
// k: how much bigger than one menu pixel
export const icon = (name, k = 1, alt = "") => { const a = ART[name]; return a ? `<img class="ico" src="${iconURL(name)}" alt="${alt}" style="width:calc(var(--u) * ${Math.max(...a.map((r) => r.length)) * k})">` : ""; };
export const ICONS = Object.keys(ART);
