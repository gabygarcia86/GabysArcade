/*
 * Browser tests: node tests/browser.mjs [group ...]     (all groups run side by side, one Chrome each)
 * Groups: save, touch, typing, board, sound, guns, scroll, scroll_big, layout, film. The online leaderboard is simulated, so nothing is sent.
 */
import { serve, launch, sleep, SAVE, SIZES } from "./browser_kit.mjs";

const ready = (p) => p.until("window.byteSize && byteSize.mode === 'ready'", 30000);
const title = async (p) => { await p.until("window.byteSize && byteSize.mode !== 'boot'", 30000); if (await p.eval("byteSize.mode === 'ready'")) { await p.key("Enter"); await p.until("document.querySelector('#splash').hidden"); } await p.eval("byteSize.app.toTitle()"); await p.until("byteSize.mode === 'title' && !byteSize.wipe"); };
const click = async (p, sel) => { const ok = await p.eval(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b || b.disabled) return false; b.click(); return true; })()`); if (!ok) throw new Error(`Can't click ${sel}`); await sleep(150); };
const play = async (p, id) => { await p.eval(`byteSize.app.play('${id}')`); await p.until(`byteSize.mode === 'play' && !byteSize.wipe && byteSize.id === '${id}'`); };
const saved = (p, path) => p.eval(`JSON.parse(localStorage.getItem('byteSize.save.v1')).${path}`);
const reload = async (p) => { await p.reload(); await ready(p); };

// Stands in for the Supabase client. window.net: "ok", "off" or "slow"
const FAKE = `window.rows = Array.from({ length: 9 }, (_, i) => ({ id: "r" + i, nickname: i ? "Player_" + i : "<b>x</b>", score: 90000 - i * 9000, worlds_completed: 2, levels_completed: 11, evolution: "megabyte", created_at: "2026-12-0" + (i + 1) }));
  window.net ??= "ok"; window.inserts = 0;`;
const MODULE = `export const createClient = () => ({ from() { const q = { select: () => q, order: () => q, limit: async () => { if (net === "off") throw new TypeError("Failed to fetch"); await new Promise((r) => setTimeout(r, 300)); return { data: [...rows].sort((a, b) => b.score - a.score).slice(0, 10) }; }, insert: async (r) => { await new Promise((r) => setTimeout(r, 300)); if (net === "off") throw new TypeError("Failed to fetch"); inserts++; rows.push({ ...r, created_at: new Date().toISOString() }); return { error: null }; } }; return q; } });`;
async function fakeServer(p) {
  await p.send("Fetch.enable", { patterns: [{ urlPattern: "*supabase*" }] });
  const old = p.socket.onmessage;
  p.socket.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Fetch.requestPaused") p.send("Fetch.fulfillRequest", { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/javascript" }, { name: "access-control-allow-origin", value: "*" }], body: Buffer.from(MODULE).toString("base64") }); else old(m); };
}

// Every menu opened from the map must scroll with a finger or the wheel from the bottom of the screen, where the
// map's bar is, until its last button shows in full with nothing on top of it. A real press on it must work
const scrolls = (sizes) => async (p, ok) => {
  await ready(p); await p.eval("document.head.insertAdjacentHTML('beforeend', '<style>.panel { animation: none !important }</style>')");
  let size, n = 0, swipes = 0;
  const left = () => p.eval("(() => { const u = document.querySelector('#ui'); return Math.round(u.scrollHeight - u.clientHeight - u.scrollTop); })()");
  const scroll = async () => {
    const [w, h, , touch] = SIZES[size], x = Math.round(w / 2), y = h - 24, before = await left();
    if (touch) { await p.touch("touchStart", [[x, y]]); for (let k = 1; k <= 6; k++) { await p.touch("touchMove", [[x, y - h * 0.8 * k / 6]]); await sleep(12); } await p.touch("touchEnd", []); } else await p.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: 600 });
    for (let k = 0, was = before; k < 12; k++) { await sleep(50); const now = await left(); if (now === was && now !== before) break; was = now; }
    swipes++; return await left() < before;
  };
  // Before scrolling, no text or button may be under the pause, sound and full screen buttons
  const clear = async (what) => {
    const under = await p.eval("(() => { const u = document.querySelector('#ui'), c = document.querySelector('#corner').getBoundingClientRect(), walk = document.createTreeWalker(u, NodeFilter.SHOW_TEXT), out = new Set(); u.scrollTop = 0; while (walk.nextNode()) { const t = walk.currentNode, b = t.parentElement.closest('button'), g = document.createRange(); if (!t.data.trim()) continue; g.selectNodeContents(t); for (const r of b ? [b.getBoundingClientRect()] : g.getClientRects()) if (r.right > c.left && r.left < c.right && r.top < c.bottom && r.bottom > c.top) out.add(t.data.trim().slice(0, 20)); } return c.width ? [...out].join(', ') : 'no corner buttons'; })()");
    if (under) ok(false, `${size} ${what}: under the corner buttons: ${under}`);
  };
  const last = async (what) => {
    n++; await clear(what);
    while (await left() > 1 && await scroll());
    const r = await p.eval("(() => { const b = [...document.querySelectorAll('#ui button')].at(-1), r = b.getBoundingClientRect(), covered = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].filter(([x, y]) => !b.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))).length; return { covered, outside: r.top < 0 || r.bottom > innerHeight, at: [r.left + r.width / 2, r.top + r.height / 2] }; })()"), rest = await left();
    if (rest > 1 || r.covered || r.outside) ok(false, `${size} ${what}: the last button can't be reached, ${rest} px left ${JSON.stringify(r)}`);
    return r.at;
  };
  for (size of sizes) {
    await p.size(size); await sleep(150); await title(p); await p.eval("byteSize.app.toMap()"); await p.until("byteSize.mode === 'map' && !byteSize.wipe && !document.querySelector('#mapbar').hidden");
    await p.tap("#mapbar [data-a=up]"); await p.until("byteSize.menus.isOpen()");
    let at; for (const t of ["HEALTH", "FIREWALL", "AV GUN", "MOVEMENT"]) { await click(p, `[data-act="tab:${t}"]`); at = await last(`upgrades ${t}`); }
    await p.click(...at); await sleep(100); if (await p.eval("byteSize.menus.isOpen() || byteSize.paused")) { ok(false, `${size}: Back doesn't close the upgrades`); continue; }
    await p.key("Escape"); await p.until("byteSize.menus.isOpen()"); await last("pause");
    await click(p, "[data-act=upgrades]"); await last("pause, upgrades"); await click(p, "[data-act=back]");
    await click(p, "[data-act=options]"); for (const q of ["Sound", "Controls", "Touch", "Game"]) { await click(p, `[data-act="page:${q}"]`); await last(`options ${q}`); }
  }
  ok(swipes > 0, `${n} menus over the map start clear of the corner buttons and reach their last button at ${sizes.length} screen sizes (${swipes} scrolls)`);
};

const GROUPS = {
  save: ["desktop", SAVE(2, 0), async (p, ok) => {
    await title(p);
    // Buy an upgrade; it must survive a reload
    await click(p, "[data-act=upgrades]"); await click(p, '[data-act="tab:AV GUN"]'); await click(p, '[data-act="buy:damage"]');
    ok(await saved(p, "upgrades.damage") === 1 && await saved(p, "bp") === 5600, "an upgrade is paid for and saved");
    await click(p, "[data-act=back]");
    await reload(p); ok(await p.eval("byteSize.save.upgrades.damage") === 1, "the upgrade is there after a reload");
    await title(p); await play(p, "03");
    ok(await p.eval("byteSize.stage.stats.damage") === 1.25 && await p.eval("byteSize.stage.load.weaponLevel") === 2, "the upgrade works in the level");
    // Keys
    const x0 = await p.eval("byteSize.stage.p.x"); await p.key("ArrowRight", { hold: 400 }); ok(await p.eval("byteSize.stage.p.x") > x0 + 20, "the arrow key moves");
    const x1 = await p.eval("byteSize.stage.p.x"); await p.key("KeyA", { hold: 400 }); ok(await p.eval("byteSize.stage.p.x") < x1 - 10, "A moves back");
    await sleep(500); const y0 = await p.eval("byteSize.stage.p.y"); await p.key("Space", { hold: 180 }); ok(await p.eval("byteSize.stage.p.y") < y0 - 8, "Space jumps");
    await p.key("KeyZ"); await sleep(40); ok(await p.eval("byteSize.stage.shots.length") > 0, "Z shoots");
    const w0 = await p.eval("byteSize.stage.p.weapon"); await p.key("KeyX"); await sleep(80); ok(await p.eval("byteSize.stage.p.weapon") !== w0, "X changes weapon");
    // Pause stops time
    await p.key("Escape"); await p.until("byteSize.paused"); const t = await p.eval("byteSize.stage.t"); await sleep(400);
    ok(await p.eval("byteSize.stage.t") === t && await p.eval("!!document.querySelector('[data-act=resume]')"), "Escape pauses and the clock stands still");
    await p.key("Escape"); await sleep(300); ok(!await p.eval("byteSize.paused") && await p.eval("byteSize.stage.t") > t, "Escape again resumes");
    // Finish the level: results, then the next node opens
    await p.eval("(() => { const s = byteSize.stage, g = s.objects.find((o) => o.t === 'goal'); s.newDisks[0] = true; s.p.x = g.px; s.p.y = g.py - 24; })()");
    await p.until("document.querySelector('[data-act=next]')"); ok(await saved(p, "levels['03'].done") === true, "a finished level is saved"); ok((await saved(p, "weapons")).includes(1), "its weapon is unlocked");
    await sleep(700); await click(p, "[data-act=next]"); await p.until("byteSize.mode === 'map' && !byteSize.wipe");
    // Walk to the next level with the keyboard and start it
    await p.key("ArrowRight"); await p.until("byteSize.map.node === '4' && !byteSize.map.walking"); await p.key("Enter"); await p.until("byteSize.mode === 'play' && byteSize.id === '04' && !byteSize.wipe"); ok(true, "walking the map and Enter start the next level");
    // Game over: the four options and the checkpoint
    await p.eval("(() => { const s = byteSize.stage, c = s.objects.find((o) => o.t === 'checkpoint'); s.p.x = c.px; s.p.y = c.py - 24; })()"); await sleep(200);
    await p.eval("(() => { const s = byteSize.stage; s.p.inv = 0; s.p.armor = 0; s.p.hearts = 1; s.hurt(1, 0, { always: true }); })()");
    await p.until("document.querySelector('#ui.bsod')"); await sleep(800);
    ok(await p.eval("['restart','submit','board','menu','revive'].every((a) => document.querySelector(`[data-act=${a}]`))") && await p.eval("document.querySelector('#ui').textContent.includes('0x0000BYTE')"), "the blue screen has every option");
    await click(p, "[data-act=revive]"); await p.until("byteSize.mode === 'play' && !byteSize.stage.over && !byteSize.wipe"); ok(await p.eval("byteSize.stage.p.hearts") >= 3, "Restore Checkpoint continues the level");
    // Change a key
    await p.key("Escape"); await sleep(200); await click(p, "[data-act=options]"); await click(p, '[data-act="page:Controls"]'); await click(p, '[data-act="key:jump"]'); await p.key("KeyK"); await sleep(150);
    ok(await p.eval("byteSize.settings.keys.jump.join()") === "KeyK", "a key can be changed"); await click(p, "[data-act=keys]"); ok(await p.eval("byteSize.settings.keys.jump.join()") === "Space", "and restored");
    // Reset needs a confirmation
    await click(p, '[data-act="page:Game"]'); await click(p, "[data-act=reset]"); ok(await p.eval("!!document.querySelector('[role=alertdialog]')"), "reset asks first"); await click(p, "[data-act=yes]"); await p.until("byteSize.mode === 'title' && !byteSize.wipe");
    ok(await p.eval("byteSize.save.bp === 0 && !byteSize.save.started") && await p.eval("!!document.querySelector('[data-act=start].big') && !document.querySelector('[data-act=continue]')"), "reset clears the save and Continue disappears");
    await click(p, "[data-act=start]"); await p.until("byteSize.mode === 'film' && !byteSize.wipe"); await click(p, "#skip"); await p.until("byteSize.mode === 'map' && !byteSize.wipe"); ok(true, "Start plays the intro and Skip leads to the map");
  }],
  touch: ["landscape", SAVE(4, 0), async (p, ok) => {
    const box = (id) => p.eval(`(() => { const r = document.querySelector('[data-ctl=${id}]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; })()`);
    const near = (a, b, d = 3) => a.every((v, k) => Math.abs(v - b[k]) <= d);
    await title(p); await play(p, "02"); await p.eval("byteSize.stage.p.inv = 9999");
    const [px, py, pw] = await box("pad"), x0 = await p.eval("byteSize.stage.p.x");
    await p.touch("touchStart", [[px + pw * 0.35, py]]); await sleep(350); ok(await p.eval("byteSize.stage.p.x") > x0 + 15, "the pad moves right");
    const [jx, jy] = await box("jump"); const y0 = await p.eval("byteSize.stage.p.y"); await p.touch("touchStart", [[px + pw * 0.35, py], [jx, jy]]); await sleep(170); ok(await p.eval("byteSize.stage.p.y") < y0 - 6, "jumping while running works with two fingers"); await p.touch("touchEnd", []);
    const t1 = await p.eval("byteSize.stage.t"); await p.until(`byteSize.stage.t > ${t1 + 50}`); // game frames, because a busy computer runs slower
    ok(!await p.eval("document.querySelector('[data-ctl=pad]').classList.contains('right')") && Math.abs(await p.eval("byteSize.stage.p.vx")) < 0.05, "letting go stops");
    const [fx, fy] = await box("fire"); await p.touch("touchStart", [[fx, fy]]); await sleep(120); ok(await p.eval("byteSize.stage.p.cool > 0 || byteSize.stage.shots.length > 0"), "Shoot shoots"); await p.touch("touchEnd", []);
    const open = async () => { await click(p, "#corner [data-a=pause]"); await sleep(150); await click(p, "[data-act=options]"); await click(p, '[data-act="page:Touch"]'); await click(p, "[data-act=layout]"); };
    const resume = async () => { await click(p, "[data-act=back]"); await click(p, "[data-act=resume]"); await p.until("!byteSize.paused"); }; // the touch buttons are hidden while paused
    const drag = async (id, dx, dy) => { const [x, y] = await box(id); await p.touch("touchStart", [[x, y]]); await p.touch("touchMove", [[x + dx / 2, y + dy / 2]]); await p.touch("touchMove", [[x + dx, y + dy]]); await p.touch("touchEnd", []); await sleep(80); };
    const first = await box("jump");
    await open(); const t = await p.eval("byteSize.stage.t"), shots = await p.eval("byteSize.stage.shots.length");
    await drag("jump", -150, -60); await click(p, "#touchbar [data-a=more]"); await click(p, "#touchbar [data-a=more]");
    const moved = await box("jump"); ok(near([moved[0], moved[1]], [first[0] - 150, first[1] - 60]) && moved[2] > first[2] + 8, "a control can be dragged and enlarged");
    ok(await p.eval("byteSize.stage.t") === t && await p.eval("byteSize.stage.shots.length") === shots, "the game stands still while editing");
    // Nothing may start the game while the editor or Options is open
    const still = async (what) => { await sleep(250); ok(await p.eval("byteSize.paused") && await p.eval("byteSize.stage.t") === t, what); };
    await p.tap("#corner [data-a=pause]"); await still("the pause button can't start the game while editing"); ok(await p.eval("document.body.classList.contains('editing')"), "and the editor stays open");
    await p.eval("document.dispatchEvent(new Event('fullscreenchange'))"); await p.tap("#corner [data-a=mute]"); await still("nor can sound or a change of full screen"); await p.tap("#corner [data-a=mute]");
    await p.key("Escape"); await still("Escape closes only the editor"); ok(await p.eval("!document.body.classList.contains('editing') && !!document.querySelector('[data-act=layout]') && getComputedStyle(document.querySelector('#touch')).display === 'none'"), "and leads back to Options, without the touch buttons");
    await p.tap("#corner [data-a=pause]"); await still("the pause button can't start the game from Options");
    await p.key("Escape"); await still("Escape in Options leads to the Paused screen"); ok(await p.eval("document.activeElement.dataset.act") === "options", "where Options is selected, not Resume");
    await p.tap("#corner [data-a=pause]"); await p.until(`!byteSize.paused && byteSize.stage.t > ${t}`); ok(await p.eval("getComputedStyle(document.querySelector('#touch')).display !== 'none'"), "there the pause button resumes, with the touch buttons");
    await p.tap("#corner [data-a=pause]"); await sleep(150); ok(await p.eval("byteSize.paused && !!document.querySelector('[data-act=resume]')"), "and pauses again");
    await click(p, "[data-act=resume]"); await open(); await drag("jump", -150, -60); await click(p, "#touchbar [data-a=more]"); await click(p, "#touchbar [data-a=more]");
    await click(p, "#touchbar [data-a=save]"); await click(p, "[data-act=back]"); await click(p, "[data-act=resume]"); await p.until("!byteSize.paused"); ok(near(await box("jump"), moved), "a saved layout works right after resuming");
    await reload(p); await title(p); await play(p, "02"); ok(near(await box("jump"), moved), "the layout is back after a reload");
    await p.size("phone"); await sleep(300); const up = await box("jump"); ok(Math.abs(up[0] / 390 - moved[0] / 844) < 0.06 && Math.abs(up[1] / 844 - moved[1] / 390) < 0.06, "and keeps its place when the screen turns"); await p.size("landscape"); await sleep(300);
    await open(); await drag("jump", 100, 30); await click(p, "#touchbar [data-a=cancel]"); await resume(); ok(near(await box("jump"), moved), "Cancel undoes the changes");
    await open(); await drag("fire", 200, -400); const f = await box("fire"), c = await p.eval("(() => { const r = document.querySelector('#corner').getBoundingClientRect(); return [r.left, r.bottom]; })()"); ok(f[0] + f[2] / 2 <= c[0] + 1 || f[1] - f[2] / 2 >= c[1] - 1, "controls can't cover the corner buttons"); await click(p, "#touchbar [data-a=cancel]");
    await click(p, "[data-act=touch]"); await resume(); ok(near(await box("jump"), first), "Restore default layout works");
    await click(p, "#corner [data-a=pause]"); await click(p, "[data-act=options]");
    await p.eval("(() => { const e = document.querySelector('[data-set=size]'); e.value = 0.6; e.dispatchEvent(new Event('input')); })()"); await resume(); ok(await p.eval("[...document.querySelectorAll('.ctl')].every((e) => e.offsetWidth >= 44)") , "the smallest size is still 44 pixels");
  }],
  typing: ["small", `${FAKE}${SAVE(4, 0)}`, async (p, ok) => {
    await fakeServer(p);
    for (const [name, size] of [["320 x 568", "small"], ["360 x 740", [360, 740, 3, true]], ["landscape", [740, 360, 3, true]]]) {
      await p.size(size); await sleep(200); await title(p); await click(p, "[data-act=board]"); await sleep(200); await click(p, "[data-act=submit]");
      ok(await p.eval("document.activeElement.tagName") !== "INPUT", `${name}: the field isn't focused by itself`);
      const inside = await p.eval("(() => { const f = document.querySelector('form').getBoundingClientRect(), b = document.querySelector('.panel').getBoundingClientRect(); return [...document.querySelectorAll('form *')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right; }) && document.querySelector('#ui').scrollWidth <= innerWidth; })()"); ok(inside, `${name}: the form fits its box`);
      ok(await p.eval("parseFloat(getComputedStyle(document.querySelector('input')).fontSize)") >= 16, `${name}: the font is at least 16 px`);
      await p.eval("document.querySelector('input').focus()"); await sleep(1000);
      const q = await p.eval("(() => { const r = document.querySelector('input').getBoundingClientRect(); return [r.top, r.bottom / innerHeight]; })()"); ok(q[0] >= 0 && q[1] <= 0.3, `${name}: the field is in the top part of the screen (${Math.round(q[1] * 100)}%)`);
      // A keyboard that the browser does report
      await p.eval("(() => { const vv = visualViewport; Object.defineProperty(vv, 'height', { configurable: true, value: innerHeight * 0.5 }); vv.dispatchEvent(new Event('resize')); })()"); await sleep(150);
      const r = await p.eval("document.querySelector('input').getBoundingClientRect().bottom / innerHeight"); ok(r <= 0.35, `${name}: still visible above a reported keyboard`);
      const t = await p.eval("byteSize.mode"); await p.type("Ab z"); await sleep(60); ok(await p.eval("document.querySelector('input').value").then((v) => v.includes("Ab")) && await p.eval("byteSize.mode") === t, `${name}: typing doesn't steer the game`);
      await p.eval("delete visualViewport.height; document.querySelector('input').blur()"); await sleep(500); ok(await p.eval("document.querySelector('#ui').style.paddingBottom") === "", `${name}: the layout is restored`);
    }
  }],
  board: ["desktop", `${FAKE}${SAVE(4, 0)}`, async (p, ok) => {
    await fakeServer(p); await title(p); await click(p, "[data-act=board]"); ok(await p.eval("!!document.querySelector('.spin')"), "a loading sign shows"); await p.until("document.querySelector('tbody tr')");
    ok(await p.eval("document.querySelectorAll('tbody tr').length") === 9 && !await p.eval("!!document.querySelector('td b')"), "scores show and names can't inject HTML");
    await click(p, "[data-act=submit]");
    const send = async (name) => { await p.eval(`(() => { const f = document.querySelector('form'); f.nick.value = ${JSON.stringify(name)}; f.requestSubmit(); f.requestSubmit(); })()`); await sleep(200); };
    for (const bad of ["ab", "has space", "x".repeat(17), "sh1t", "<img>"]) { await send(bad); ok(await p.eval("!!document.querySelector('.msg .red')") && await p.eval("inserts") === 0, `"${bad.slice(0, 17)}" is refused`); }
    await send("Gaby_Test"); await p.until("document.querySelector('tr.me')"); ok(await p.eval("inserts") === 1 && await p.eval("document.querySelector('tr.me').textContent.includes('Gaby_Test')"), "a double click sends one score, and it's highlighted");
    await click(p, "[data-act=back]"); await click(p, "[data-act=board]"); await sleep(500); ok(!await p.eval("!!document.querySelector('[data-act=submit]')"), "the same score can't be sent twice");
    // Offline
    await p.eval("net = 'off'; byteSize.save.submitted = 0"); await click(p, "[data-act=back]"); await click(p, "[data-act=board]"); await sleep(300); ok(await p.eval("document.querySelector('.msg').textContent.includes(\"Can't reach\")"), "a friendly message without a connection");
    await click(p, "[data-act=submit]"); await send("Offline_1"); await p.until("document.querySelector('tr.me')"); ok(await p.eval("document.querySelector('.msg').textContent.includes('saved on this device')"), "the score is kept on the device"); await p.eval("net = 'ok'"); await click(p, "[data-act=retry]"); await send("Offline_1"); await p.until("inserts === 2"); ok(true, "and can be sent later");
  }],
  sound: ["phone", `${SAVE(4, 0)} Object.defineProperty(navigator, "audioSession", { value: { type: "auto" } }); { const A = window.AudioContext; window.AudioContext = class extends A { constructor() { super(); window.ctx = this; window.resumes = 0; } get state() { return window.fakeState || super.state; } resume() { window.resumes++; window.fakeState = null; return super.resume(); } }; }`, async (p, ok) => {
    await ready(p); ok(!await p.eval("!!window.ctx"), "no sound before the first tap");
    await p.touch("touchStart", [[190, 500]]); await p.touch("touchEnd", []); await p.until("byteSize.mode === 'title'"); await sleep(400);
    ok(await p.eval("ctx.state") === "running" && await p.eval("navigator.audioSession.type") === "playback", "the first tap starts the sound, with the playback session"); ok(await p.eval("byteSize.audioState().song") === "menu", "the menu music plays");
    await p.eval("fakeState = 'interrupted'; resumes = 0"); await p.touch("touchStart", [[190, 60]]); await p.touch("touchEnd", []); await sleep(100); ok(await p.eval("resumes") > 0, "a tap brings back interrupted sound");
    await play(p, "01"); await p.eval("fakeState = 'interrupted'; resumes = 0; document.dispatchEvent(new Event('visibilitychange'))"); ok(await p.eval("resumes") > 0, "so does returning to the page");
    await click(p, "#corner [data-a=mute]"); ok(await p.eval("byteSize.settings.muted && document.querySelector('#corner [data-a=mute]').getAttribute('aria-pressed') === 'true' && JSON.parse(localStorage.getItem('byteSize.settings.v1')).muted"), "mute shows its state and is remembered");
    for (const s of await p.eval("import('./js/audio.js').then((a) => { a.setMuted(false); window.audio = a; return a.SFX_NAMES; })")) await p.eval(`audio.sfx('${s}')`);
    for (const s of await p.eval("audio.SONG_NAMES")) { await p.eval(`audio.playMusic('${s}')`); await sleep(220); } ok(true, "every effect and song plays without an error");
  }],
  film: ["desktop", SAVE(5, 0), async (p, ok) => {
    await p.until("window.byteSize && byteSize.mode !== 'boot'");
    // Every evolution and the ending from start to finish, faster than life, in a wide and a tall picture
    for (const [W, H] of [[444, 250], [286, 372]]) for (const f of [1, 2, 3, 4, 5]) {
      const r = await p.eval(`(async () => { const { Cinema, ending } = await import("./js/cinema.js"), { evolve } = await import("./js/evolution.js"), c = Object.assign(document.createElement("canvas"), { width: ${W}, height: ${H} }), g = c.getContext("2d", { alpha: false }), film = ${f} > 4 ? new Cinema(ending) : new Cinema(evolve, { form: ${f}, world: ${f} }); let n = 0; while (!film.done && n < 9000) { film.step(); if (film.text?.n >= film.text?.text.length) film.tap(); if (n++ % 4 === 0) film.draw(g, ${W}, ${H}); if (n % 60 === 0) await new Promise((r) => setTimeout(r)); } return [film.done, n]; })()`);
      if (!r[0] || r[1] < 1000) ok(false, `film ${f} at ${W} x ${H}: ${r}`);
    }
    ok(true, "all four evolutions and the ending play to the end");
    const beat = async (w) => { await p.eval(`byteSize.app.play("boss_${w}")`); await p.until("byteSize.mode === 'play' && byteSize.stage?.level.boss && !byteSize.stage.over && !byteSize.wipe"); await p.eval(`byteSize.stage.over = "boss"; byteSize.stage.overT = 0; 0`); await p.until("document.querySelector('[data-act=next]')"); await sleep(700); await click(p, "[data-act=next]"); await p.until("byteSize.mode === 'film' && !byteSize.wipe"); };
    await beat(1); ok(await p.eval("byteSize.formOf") === 1, "beating the first boss starts the film"); await sleep(500);
    // The graphics card lets go of everything. Text must come back: compare a word before and after
    const word = "(async () => { const { drawText } = await import('./js/font.js'), c = document.createElement('canvas'), g = c.getContext('2d'); drawText(g, 'BYTE', 2, 2); return g.getImageData(0, 0, 40, 14).data.reduce((a, b) => a + b, 0); })()", ink = await p.eval(word);
    await p.eval("window.back = 0; document.querySelector('#game').addEventListener('contextrestored', () => { back = 1; }); 0"); p.send("Browser.crashGpuProcess").catch(() => {}); await p.until("window.back"); await sleep(300);
    ok(ink > 0 && await p.eval(word) === ink, "text comes back after the graphics are reset");
    await click(p, "#skip"); await p.until("byteSize.mode === 'map' && !byteSize.wipe"); ok(await p.eval("byteSize.map.world") === 2, "then the next world opens");
    await beat(1); ok(true, "the film plays again when the boss is beaten again"); await click(p, "#skip"); await p.until("byteSize.mode === 'map' && !byteSize.wipe"); ok(await p.eval("byteSize.map.world") === 1, "and the player stays in that world");
  }],
  guns: ["desktop", SAVE(5, 1), async (p, ok) => {
    await ready(p); await title(p); await play(p, "01"); await p.eval("byteSize.settings.shake = false; 0");
    // Shots, flash, beam and charge glow must start at the tip of the gun in the art: every form, both ways, standing, running and jumping
    const bad = await p.eval(`(async () => {
      const { Stage } = await import("./js/stage.js"), { Renderer } = await import("./js/render.js").then((m) => ({ Renderer: Object.values(m).find((q) => q.prototype?.gunTip) })), S = byteSize.stage, out = [], none = { x: 0, up: false, down: false, downP: false, upP: false, jump: false, jumpP: false, fire: false, fireP: false, swapP: false };
      const save = { form: S.load.form, w: S.p.weapon, x: S.p.x, y: S.p.y }; S.enemies.length = 0; let n = 0;
      for (let form = 0; form < 5; form++) for (let w = 0; w < 5; w++) for (const face of [1, -1]) for (const how of ["stand", "run", "air"]) {
        S.load.form = form; const p = S.p; Object.assign(p, { x: save.x, y: how === "air" ? save.y - 40 : save.y, vx: 0, vy: 0, face, weapon: w, energy: 100, cool: 0, charge: 0, fireT: 0, stun: 0 }); S.shots.length = 0; S.bolts.length = 0;
        if (w === 3) p.charge = 75;
        const go = { ...none, x: how === "run" ? face : 0, fire: w !== 3 }; S.step(go);
        const tip = Renderer.prototype.gunTip.call({}, "character_" + ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"][form], p), first = S.shots[0];
        n++; if (!tip || !first) { out.push([form, w, face, how, "no shot", p.anim].join()); continue; }
        const ahead = (first.x - (p.x + p.w / 2)) * face - Math.abs(tip[0]), up = first.y - (p.y + p.h) - tip[1];
        if (ahead < -1 || ahead > 17 || Math.abs(up) > 4) out.push([form, w, face, how, p.anim, ahead.toFixed(1), up.toFixed(1)].join());
      }
      // Something touching the hero is still hit by every weapon
      const { spawnEnemy } = await import("./js/enemies.js");
      for (let w = 0; w < 5; w++) { const p = S.p; Object.assign(p, { x: save.x, y: save.y, vx: 0, vy: 0, face: 1, weapon: w, energy: 100, cool: 0, charge: w === 3 ? 75 : 0, inv: 60 }); S.shots.length = 0; const e = [spawnEnemy(S, "crawler", p.x + p.w + 6, p.y + p.h)].flat()[0]; e.y = p.y + p.h - e.h; e.hp = 500; e.appear = 0; S.enemies = [e]; for (let k = 0; k < 3; k++) S.step({ ...none, fire: w !== 3 && !k }); if (e.hp >= 500) out.push("weapon " + w + " misses a bug right in front"); }
      return [n, out];
    })()`);
    ok(!bad[1].length, `${bad[0]} shots start at the tip of the gun, and close enemies are hit ${bad[1].slice(0, 8).join(" | ")}`);
  }],
  scroll: ["phone", SAVE(4, 1), scrolls(["phone", "small", "landscape"])],
  scroll_big: ["desktop", SAVE(4, 1), scrolls(["desktop", "big", "tablet", "tabletLand"])],
  layout: ["small", `${FAKE}${SAVE(25, 4)}`, async (p, ok) => {
    await fakeServer(p); await ready(p); await p.eval("document.head.insertAdjacentHTML('beforeend', '<style>.panel { animation: none !important }</style>')"); // measured at full size
    // Nothing may be wider than the screen, and buttons must be big enough, on every menu at every size
    const wide = async (what) => { const bad = await p.eval("(() => { const u = document.querySelector('#ui'), out = []; if (u.scrollWidth > innerWidth + 1) out.push('too wide'); for (const b of u.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.push('small: ' + b.textContent); if (b.scrollWidth > b.clientWidth + 1) out.push('cut off: ' + b.textContent.trim().slice(0, 30)); if (r.left < 0 || r.right > innerWidth) out.push('outside: ' + b.textContent.slice(0, 30)); } return out.join(', '); })()"); if (bad) ok(false, `${what}: ${bad}`); };
    for (const s of Object.keys(SIZES)) {
      await p.size(s); await sleep(120); await title(p); await wide(`${s} title`);
      for (const [a, subs] of [["levels", ["w:3", "w:5"]], ["upgrades", ["tab:HEALTH", "tab:FIREWALL", "tab:AV GUN", "tab:MOVEMENT"]], ["options", ["page:Sound", "page:Controls", "page:Touch", "page:Game"]], ["credits", []], ["board", []]]) { await click(p, `[data-act=${a}]`); await wide(`${s} ${a}`); for (const q of subs) { await click(p, `[data-act="${q}"]`); await wide(`${s} ${q}`); } await click(p, "[data-act=back]"); }
      await p.eval("byteSize.menus.final()"); await wide(`${s} final`);
      await p.eval("byteSize.menus.bsod({ score: 123456, kills: 200, disks: 40, time: 5000, joke: 'x', revive() {}, restart() {}, map() {}, menu() {} })"); await wide(`${s} blue screen`);
    }
    ok(true, `every menu fits at ${Object.keys(SIZES).length} screen sizes`);
    // The portrait title: the logo is as wide as the screen allows and never touches the menu
    const shapes = [[320, 568, 2, true], [360, 640, 3, true], [390, 844, 3, true], [430, 932, 3, true], [393, 640, 1, false], [480, 520, 1, false], [570, 635, 1, false], [820, 1180, 2, true], [1080, 1300, 1, false]];
    for (const z of shapes) {
      await p.size(z); await sleep(120); await title(p); await sleep(400);
      const r = await p.eval("(() => { const l = document.querySelector('#logo'), a = l.getBoundingClientRect(), b = document.querySelector('.title').getBoundingClientRect(); return { shown: !l.hidden, wide: a.width / innerWidth, top: a.top, gap: b.top - a.bottom, over: b.bottom - innerHeight }; })()");
      if (!r.shown || r.wide < 0.85 || r.wide > 1 || r.top < 0 || r.gap < 0 || r.over > 0) ok(false, `logo at ${z[0]} x ${z[1]}: ${JSON.stringify(r)}`);
    }
    ok(true, `the logo was checked above the menu at ${shapes.length} portrait sizes`);
    await p.size("landscape"); await sleep(300); ok(await p.eval("document.querySelector('#logo').hidden"), "landscape draws the logo in the picture");
  }],
};

const srv = await serve(), pick = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GROUPS);
let failed = 0;
await Promise.all(pick.map(async (name) => {
  const [size, before, f] = GROUPS[name], b = await launch(), out = [];
  const ok = (good, what) => { out.push(`  ${good ? "ok  " : "FAIL"} ${what}`); if (!good) failed++; };
  let p;
  try { p = await b.page(srv.url, size, { before }); await f(p, ok); } catch (e) { ok(false, `stopped: ${e.message}`); }
  for (const q of new Set(p?.problems || [])) ok(false, `console: ${q}`);
  await b.close();
  console.log(`${name}\n${out.join("\n")}`);
}));
srv.close();
console.log(failed ? `${failed} problem(s).` : "All browser tests passed.");
process.exitCode = failed ? 1 : 0;
