// Pictures of the shapes, fun parts and templates. They're all on one sprite sheet, made in Art
// Motion Studio (see the README): a .webp picture and a .json file with each one's place on it.
const SHEET = "assets/sprites/wonder_thumbs";

const urls = new Map(); // Finished pictures by name, so a redrawn panel shows them at once.

const sheet = (async () => {
  const picture = new Image();
  picture.src = `${SHEET}.webp`;
  const [response] = await Promise.all([fetch(`${SHEET}.json`), picture.decode()]);
  if (!response.ok) throw new Error(`${SHEET}.json: ${response.status}`);
  return { picture, frames: (await response.json()).frames };
})();
sheet.catch((error) => console.warn("The shape pictures didn't load.", error));

// Empty edges were trimmed off in the sheet, so each picture is put back in its full size.
async function cut(name) {
  const { picture, frames } = await sheet;
  const { frame, spriteSourceSize: place, sourceSize } = frames[name];
  const canvas = document.createElement("canvas");
  canvas.width = sourceSize.w;
  canvas.height = sourceSize.h;
  canvas.getContext("2d").drawImage(picture, frame.x, frame.y, frame.w, frame.h, place.x, place.y, frame.w, frame.h);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  if (!urls.has(name)) urls.set(name, URL.createObjectURL(blob));
  return urls.get(name);
}

/** An <img> for one picture on the sheet. It fills in by itself once the sheet has loaded. */
export function thumbImage(name, size) {
  const img = new Image(size, size);
  img.alt = "";
  img.draggable = false;
  if (urls.has(name)) img.src = urls.get(name);
  else cut(name).then((url) => { img.src = url; }, () => {}); // The label still says what it is.
  return img;
}
