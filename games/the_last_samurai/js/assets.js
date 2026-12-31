// The download queue. Nothing here loads everything at once: need() fetches what a screen or a chapter
// can't do without, and later() fetches the rest in the background. Every file is fetched only once.
// What the main menu and each chapter need is listed in js/needs.js.
//
// Names:  kit:village  kit:village_low  surf:dirt  img:foliage  char:samurai  anim:library
import { putSurface, surfaceUrl, setSurfaceSize, surfaceSize } from './surfaces.js';

const MAX_AT_ONCE = 4; // Small web servers drop connections when a page asks for everything together.
const TRIES = 5;
const RETRY_AFTER = 500; // ms, longer after each failure
const SILENT = 3000; // ms without any data before the file is asked for a second time
const DEAD = 30000; // ms without any data before a download is given up

export const images = {}; // name -> ImageBitmap or HTMLImageElement
const kinds = {}; // prefix -> { weight, load(rest, onShare) }

// Modules say how their own files are unpacked: handle('kit', 6, async (name, onShare) => ...).
export function handle(prefix, weight, load) { kinds[prefix] = { weight, load }; }

async function download(url, stop, onShare, onSilent) {
  let quiet = 0, dead = 0;
  const alive = () => {
    clearTimeout(quiet); clearTimeout(dead);
    // The extra moment is for data that came in while the game was busy.
    quiet = setTimeout(() => { quiet = setTimeout(onSilent, 500); }, SILENT);
    dead = setTimeout(() => stop.abort(), DEAD);
  };
  try {
    alive();
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}`), { missing: res.status === 404 });
    const total = Number(res.headers.get('content-length')) || 0;
    const chunks = [];
    let got = 0;
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      chunks.push(value);
      got += value.length;
      if (total) onShare(Math.min(1, got / total));
    }
    return new Blob(chunks, { type: res.headers.get('content-type') || '' });
  } finally { clearTimeout(quiet); clearTimeout(dead); }
}

// Asks again when a download fails, and also when it goes silent. A silent one keeps its chance:
// whichever finishes first is used, and the others are stopped.
export function fetchFile(url, onShare = () => {}) {
  const open = new Set();
  let tries = 0, share = 0, finished = false;
  return new Promise((resolve, reject) => {
    const start = () => {
      if (finished) return;
      const stop = new AbortController();
      open.add(stop);
      tries++;
      let asked = false;
      const again = () => { if (!asked && tries < TRIES) { asked = true; start(); } };
      download(url, stop, (v) => { if (v > share) onShare(share = v); }, again).then(resolve, (error) => {
        open.delete(stop);
        if (finished || (open.size && !error.missing)) return;
        if (error.missing || tries >= TRIES) reject(error); else setTimeout(start, RETRY_AFTER * 2 ** (tries - 1));
      });
    };
    start();
  }).finally(() => { finished = true; for (const stop of open) stop.abort(); });
}

// ---------------------------------------------------------------- the queue
const jobs = new Map(); // name -> { name, share, state, urgent, promise, resolve, reject }
let running = 0, held = false;

export const loaded = (names) => names.every((n) => jobs.get(n)?.state === 'done');

// While held, only files that something is waiting for are fetched. Unpacking a model takes a moment,
// which would show as a hiccup during a fight.
export function holdBackground(on) {
  if (on === held) return;
  held = on;
  pump();
}

function add(name, urgent) {
  let job = jobs.get(name);
  if (!job) {
    job = { name, share: 0, state: 'queued', urgent };
    job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    job.promise.catch(() => {}); // whoever waits for it handles it
    jobs.set(name, job);
  }
  job.urgent = job.urgent || urgent;
  return job;
}

function pump() {
  while (running < MAX_AT_ONCE) {
    const queued = [...jobs.values()].filter((j) => j.state === 'queued');
    const job = queued.find((j) => j.urgent) || (held ? null : queued[0]);
    if (!job) return;
    run(job);
  }
}

const split = (name) => { const i = name.indexOf(':'); return [name.slice(0, i), name.slice(i + 1)]; };

async function run(job) {
  running++;
  job.state = 'loading';
  const [prefix, rest] = split(job.name);
  try {
    await kinds[prefix].load(rest, (v) => { job.share = v; });
    job.share = 1;
    job.state = 'done';
    job.resolve();
  } catch (error) {
    console.warn(`Couldn't load ${job.name}`, error);
    if (jobs.get(job.name) === job) jobs.delete(job.name); // the next need() tries again
    job.reject(Object.assign(new Error(`Couldn't download ${job.name}`), { download: true }));
  } finally {
    running--;
    pump();
  }
}

// Resolves when all these files are ready. They go before everything in the background.
export async function need(names, onProgress = null) {
  const list = names.map((n) => add(n, true));
  pump();
  const size = (j) => kinds[split(j.name)[0]].weight;
  const total = list.reduce((s, j) => s + size(j), 0) || 1;
  const show = () => onProgress(list.reduce((s, j) => s + size(j) * j.share, 0) / total);
  const timer = onProgress && setInterval(show, 80);
  try { await Promise.all(list.map((j) => j.promise)); } finally { clearInterval(timer); }
  if (onProgress) onProgress(1);
}

// Fetches files in the background, in this order. A file that fails is fetched again when something needs it.
export function later(names) {
  for (const n of names) add(n, false);
  pump();
}

// ---------------------------------------------------------------- surfaces and pictures
handle('surf', 2, async (name, onShare) => {
  const set = surfaceSize() > 512 ? '1k' : '512';
  let a = 0, b = 0;
  const [c, p] = await Promise.all([
    fetchFile(surfaceUrl(name, set, 'c'), (v) => { a = v; onShare((a + b) / 2); }),
    fetchFile(surfaceUrl(name, set, 'p'), (v) => { b = v; onShare((a + b) / 2); }),
  ]);
  await putSurface(name, c, p);
});

// Another texture size means that every surface has to be unpacked again.
export function useSurfaceSize(size, anisotropy) {
  if (!setSurfaceSize(size, anisotropy)) return false;
  for (const name of [...jobs.keys()]) if (name.startsWith('surf:')) jobs.delete(name);
  return true;
}

const IMAGES = { foliage: 'assets/textures/foliage.webp' };
export function addImage(name, url) { IMAGES[name] = url; }
handle('img', 2, async (name, onShare) => {
  const link = URL.createObjectURL(await fetchFile(IMAGES[name], onShare));
  const img = new Image();
  img.src = link;
  try { await img.decode(); images[name] = img; } finally { URL.revokeObjectURL(link); }
});
