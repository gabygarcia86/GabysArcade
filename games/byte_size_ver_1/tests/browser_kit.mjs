/*
 * Runs the game in headless Chrome for the browser tests. No packages needed: a small static server
 * for the whole arcade and the DevTools protocol over Node's own WebSocket.
 * Chrome can only reach this computer, so a test can never send a score or count as a visit.
 * Upright phones: "Turn your device" (js/splash.js) stays off here, because a tall window on a computer
 * uses the same layouts and these tests check them. Pass rotate: true to page() to have it.
 * Chrome's profile goes in BYTE_TMP (or the system's temp folder) and is deleted afterwards.
 */
import http from "node:http";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const CHROME = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".ico": "image/x-icon", ".ttf": "font/ttf", ".mp3": "audio/mpeg" };
export const SIZES = { desktop: [1280, 720, 1, false], big: [1920, 1080, 1, false], phone: [390, 844, 3, true], small: [320, 568, 2, true], landscape: [844, 390, 3, true], tablet: [820, 1180, 2, true], tabletLand: [1180, 820, 2, true] };
const NO_ROTATE = `{ const real = window.matchMedia.bind(window); window.matchMedia = (q) => real(q === "(orientation: portrait) and (pointer: coarse)" ? "not all" : q); }`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function serve() {
  const s = http.createServer((q, r) => {
    const p = join(ROOT, normalize(decodeURIComponent(q.url.split("?")[0])));
    const file = existsSync(p) && statSync(p).isDirectory() ? join(p, "index.html") : p;
    if (!file.startsWith(normalize(ROOT)) || !existsSync(file)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    createReadStream(file).pipe(r);
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${s.address().port}/games/byte_size_ver_1/`, close: () => { s.closeAllConnections?.(); s.close(); } })));
}
export async function launch() {
  const base = process.env.BYTE_TMP || tmpdir();
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, "byte-chrome-")), profile = join(dir, "profile");
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--hide-scrollbars", "about:blank"], { stdio: "ignore", env: { ...process.env, TEMP: dir, TMP: dir } });
  // Chrome picks a free port itself and writes it down
  let port = 0;
  for (let k = 0; k < 100 && !port; k++) { try { const n = +readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; await (await fetch(`http://127.0.0.1:${n}/json/version`)).json(); port = n; } catch { await sleep(200); } }
  if (!port) { proc.kill(); throw new Error("Chrome didn't start"); }
  return {
    port,
    async page(url, size = "desktop", { before = "", rotate = false } = {}) {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
      const ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(), problems = [];
      let n = 0;
      await new Promise((ok) => (ws.onopen = ok));
      ws.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (!w) return; clearTimeout(w.timer); d.error ? w.no(new Error(d.error.message)) : w.ok(d.result); return; }
        if (d.method === "Runtime.exceptionThrown") problems.push(`exception: ${d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text}`);
        if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) problems.push(`${d.params.type}: ${d.params.args.map((a) => a.description || a.value).join(" ")}`);
        if (d.method === "Network.responseReceived" && d.params.response.status >= 400) problems.push(`${d.params.response.status} ${d.params.response.url}`);
        if (d.method === "Page.loadEventFired") loaded?.();
        if (d.method === "Network.loadingFailed" && !d.params.canceled && d.params.errorText !== "net::ERR_NAME_NOT_RESOLVED") problems.push(`failed: ${d.params.errorText}`);
      };
      const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n, timer = setTimeout(() => { wait.delete(id); no(new Error(`Chrome didn't answer ${method}`)); }, 30000); wait.set(id, { ok, no, timer }); ws.send(JSON.stringify({ id, method, params })); });
      // Commands sent while a page is being replaced can get lost, so wait until it has loaded
      let loaded = null;
      const go = async (method, params) => { const done = new Promise((ok, no) => { const t = setTimeout(() => no(new Error("The page didn't load")), 30000); loaded = () => { clearTimeout(t); ok(); }; }); await send(method, params); await done; loaded = null; };
      const p = {
        problems, send, socket: ws, reload: () => go("Page.reload"),
        async size(name) { const [w, h, dpr, touch] = Array.isArray(name) ? name : SIZES[name]; await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: touch, screenOrientation: { type: w > h ? "landscapePrimary" : "portraitPrimary", angle: w > h ? 90 : 0 } }); await send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 }); },
        async eval(code) { const r = await send("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
        async until(code, ms = 15000) { const end = Date.now() + ms; while (Date.now() < end) { if (await p.eval(`!!(${code})`)) return true; await sleep(60); } throw new Error(`Waited too long for: ${code}`); },
        async shot(file) { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(file, Buffer.from(r.data, "base64")); },
        async key(code, { hold = 0 } = {}) { const key = { Space: " ", Enter: "Enter", Escape: "Escape" }[code] || code.replace(/^Key/, "").toLowerCase(), vk = { Space: 32, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9 }[code] || code.charCodeAt(3); const o = { code, key: code.startsWith("Arrow") ? code : key, windowsVirtualKeyCode: vk }; await send("Input.dispatchKeyEvent", { type: "keyDown", ...o, ...(code === "Enter" ? { text: "\r" } : code === "Space" ? { text: " " } : {}) }); if (hold) await sleep(hold); await send("Input.dispatchKeyEvent", { type: "keyUp", ...o }); },
        async type(text) { for (const c of text) await send("Input.dispatchKeyEvent", { type: "char", text: c }); },
        async click(x, y) { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); },
        async touch(type, points) { await send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); },
        async tap(sel) { const r = await p.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); if (!r) throw new Error(`No ${sel}`); await p.click(...r); },
        close: () => ws.close(),
      };
      await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Emulation.setFocusEmulationEnabled", { enabled: true });
      await p.size(size);
      await send("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("gabysArcade.previewUntil", String(Date.now() + 864e5));${rotate ? "" : NO_ROTATE}${before}` });
      await go("Page.navigate", { url });
      return p;
    },
    async close() {
      try { const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(), ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok)); ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); } catch { proc.kill(); }
      await new Promise((ok) => { proc.on("exit", ok); setTimeout(ok, 4000); });
      for (let k = 0; k < 10; k++) try { rmSync(dir, { recursive: true, force: true }); break; } catch { await sleep(300); }
    },
  };
}
// A save with the given number of finished levels and bosses
export const SAVE = (levels, bosses, more = "{}") => `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; const s = { v: 1, started: true, intro: true, bp: 6000, chips: 12, weapons: [0,1,2,3,4], levels: {}, disks: {}, worlds: { 1: true }, bosses: [], bonus: {}, warps: {} }; for (let i = 1; i <= ${levels}; i++) { const id = String(i).padStart(2, "0"); s.levels[id] = { done: true, best: 4000 + i * 100, time: 90 }; s.disks[id] = [true, i % 2 === 0, i % 3 === 0]; } for (let i = 0; i < 5; i++) { s.bosses.push(i < ${bosses}); if (i < ${bosses}) s.worlds[Math.min(5, i + 2)] = true; } Object.assign(s, ${more}); localStorage.setItem("byteSize.save.v1", JSON.stringify(s)); }`;
