/*
 * Card artwork. Every card is on one sprite sheet, made in Art Motion Studio (see the README):
 * assets/sprites/shuffle_cards.webp, and a .json file with each card's place on it.
 */
const SHEET = "assets/sprites/shuffle_cards";

// Keeps the finished pictures in memory, so a card never flickers when the board is redrawn.
const pictures = [];

async function loadPicture(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

function cutCard(sheet, { frame }) {
  const canvas = document.createElement("canvas");
  canvas.width = frame.w;
  canvas.height = frame.h;
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(sheet, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
  // Not toBlob: browsers put that off while the page is busy, which made loading 2 seconds longer.
  // JPEG is the fastest to make, and no card has see-through parts.
  const jpeg = atob(canvas.toDataURL("image/jpeg", 0.95).split(",")[1]);
  return URL.createObjectURL(new Blob([Uint8Array.from(jpeg, (char) => char.charCodeAt(0))], { type: "image/jpeg" }));
}

/**
 * Cuts the sheet into cards, then replaces each sprite name in `db` (from data/*.json) with the
 * address of its picture, ready for an <img> or a CSS background. Calls onProgress with 0 to 1.
 */
export async function loadCardArt(db, onProgress) {
  const [data, sheet] = await Promise.all([
    fetch(`${SHEET}.json`).then((res) => (res.ok ? res.json() : Promise.reject(new Error(`${SHEET}.json: ${res.status}`)))),
    loadPicture(`${SHEET}.webp`),
  ]);

  const slots = [
    ...[...db.cardList, ...db.locationList].map((def) => [def, "art"]),
    ...Object.keys(db.backs).map((kind) => [db.backs, kind]),
    [db, "locationBack"],
  ];
  const names = new Set(slots.map(([owner, key]) => owner[key]));
  const urls = {};
  let done = 0;
  await Promise.all(
    [...names].map(async (name) => {
      if (!data.frames[name]) throw new Error(`"${name}" isn't on the card sheet`);
      urls[name] = cutCard(sheet, data.frames[name]);
      pictures.push(await loadPicture(urls[name]));
      onProgress(++done / names.size);
    }),
  );
  for (const [owner, key] of slots) owner[key] = urls[owner[key]];
}
