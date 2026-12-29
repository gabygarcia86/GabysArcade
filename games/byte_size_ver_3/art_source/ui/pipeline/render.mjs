/*
 * Photographs the splash screen's scene and the 3D logo in the running game, at full size:
 *   BYTE_GPU=1 node art_source/ui/pipeline/render.mjs          add "logo" for the logo without the scene
 * It writes work/art.png, work/logoB.png and work/logoW.png (the logo on black and on white).
 * compose.py then makes the files the game loads.
 */
import { serve, launch } from "../../../tests/browser_kit.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const OUT = fileURLToPath(new URL("work/", import.meta.url)); mkdirSync(OUT, { recursive: true });
const save = (n, u) => writeFileSync(OUT + n, Buffer.from(u.split(",")[1], "base64"));
const site = await serve(), chrome = await launch(), p = await chrome.page(site.url, [1920, 1080, 1, false], {});
try {
  await p.until("window.BYTE?.ready", 40000); await p.click(300, 300); await p.until("BYTE.mode==='menu'", 8000);
  await p.eval(`(async()=>{const d=BYTE.dev;d.settings.quality="ultra";d.applyQuality();const m=await import("./src/films/director.js"),a=await import("./src/core/assets.js"),L=d.levelData("hub"),c=await import("./src/config.js");await a.loadAll(["boss_trojan_horse","boss_email_scam","boss_binary_beast","boss_master_corruptor","enemy_virus_basic","enemy_bug_crawler","enemy_mail_flyer","enemy_virus_float","enemy_bug_flyer","weapon_blaster","logo_byte_size_3","object_world_gate"]);
  d.menu()?.dispose();d.closeLevel();BYTE.mode="art";BYTE.hero.group.visible=false;const f=window.f=new m.Film("art",{});f.set(L);f.mood("corrupt",0);for(const e of L.objs)if(e.k==="worldGate"){f.prop("object_world_gate",{at:[e.x,e.y,e.z],yaw:e.yaw});f.beam(e.x,e.y,e.z,2.2,3,80,c.AREAS["w"+e.n].accent,.6)}
  const Z=-16,P=Math.PI,b=f.hero(0,{at:[-1.75,0,Z-3.7],yaw:P-.3,gun:0,armor:1});b.face.set("happy");b.actor.play("special",{once:true});const act=(n,at,s,yaw,clip,t=.5)=>{const q=f.actor(n,{at,s,yaw,clip:clip||"idle",shadow:s});q.t0=t;return q};
  act("character_pip",[-3.2,0,Z-2.6],1,P-.5,"cheer");act("enemy_virus_basic",[1.9,0,Z-3],1.35,P+.55,"attack",.3);act("enemy_bug_crawler",[3.9,0,Z-1.5],1.4,P+.6,"move");act("enemy_mail_flyer",[5.4,3.6,Z+1.5],1.5,P+.5,"move");act("enemy_virus_float",[-6.6,3.7,Z+2],1.5,P-.6,"move");act("enemy_bug_flyer",[-4.9,4.9,Z+3.4],1.3,P-.5,"move");act("boss_trojan_horse",[-8,0,Z+4.6],1.05,P-.55,"roar",.7);act("boss_email_scam",[8.4,0,Z+4.4],.95,P+.55,"roar",.6);act("boss_master_corruptor",[0,1,Z+30],2.6,P,"roar",.8);
  f.pos.set(0,1.35,Z-7.6);f.look.set(0,2.55,Z+4);f.fov=50;f.blur=.35;f.sway=0;f.near=[0,1,Z];for(let i=0;i<34;i++){f.update(1/60);}f.swirl([-1.75,0,Z-3.7],[0x35e6ff,0xffffff],1.2,1.6,18,{size:.22});const fx=await import("./src/game/fx.js");for(let i=0;i<20;i++){f.update(1/60);fx.updateFx(1/60)}d.gfx.cinema=.35;d.post.fade=1;const G=await import('./src/core/gfx.js');window.shot=()=>{f.update(0.0001);fx.updateFx(0.0001);d.gfx.cinema=.35;d.gfx.fov=50;G.render(0.0001,new d.T.Vector3(0,0,-14));return d.gfx.renderer.domElement.toDataURL('image/png')};return 1})()`);
  if (!process.argv.includes("logo")) save("art.png", await p.eval("shot()"));
  save("logoB.png", await p.eval(`(async()=>{const d=BYTE.dev,G=d.gfx,T=d.T;f.dispose();const a=await import("./src/core/assets.js");const l=a.make("logo_byte_size_3",{mat:{glow:1.2}});G.scene.add(l);const g=await import("./src/core/gfx.js");g.setArea("hub","",0);for(const o of G.scene.children)if(o!==l&&!o.isLight&&o!==G.camera&&!o.isLight)o.visible=o.isLight||o===G.sun.target;G.sky.visible=G.sea.visible=false;l.visible=true;G.scene.fog=null;G.sun.castShadow=false;G.sun.position.set(-3,6,9);G.sun.target.position.set(0,0,0);G.sun.target.updateMatrixWorld();const r=G.renderer,c=new T.PerspectiveCamera(12.6,2,.1,100),bb=new T.Box3().setFromObject(l),m=bb.getCenter(new T.Vector3());window.box=[bb.min.toArray(),bb.max.toArray()];c.position.set(m.x,m.y-1.1,13.4);c.lookAt(m);r.setPixelRatio(1);r.setSize(2000,1000,false);r.toneMapping=T.NeutralToneMapping;r.setRenderTarget(null);window.LG=(w)=>{r.setClearColor(w?0xffffff:0,1);r.clear();r.render(G.scene,c);return r.domElement.toDataURL("image/png")};return LG(0)})()`)); save("logoW.png", await p.eval("LG(1)")); console.log(await p.eval("JSON.stringify(box)"));
} finally { await chrome.close(); site.close(); }
process.exit(0);
