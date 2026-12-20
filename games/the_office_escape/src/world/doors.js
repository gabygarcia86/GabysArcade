/*
 * What a door looks like from a room. Both rooms on an edge build the same door in the same
 * place, so only the current room's copy is shown, and walking through never shows a seam.
 * The open amount lives on the edge (edge.open, 0 to 1), so a door can't be open on one
 * side only.
 */
import * as THREE from "three";
import { instantiate } from "../core/assets.js";
import { glow, materials } from "../core/materials.js";
import { canvasTexture, panel, plateTexture, signTexture, stickyTexture } from "../core/signs.js";
import { CARD_COLORS } from "./puzzles.js";
import { TEMPLATES } from "../data/templates.js";
import { boxGeo } from "./geometry.js";
import { smooth } from "../core/util.js";
import { box } from "./collision.js";

const WOODS = ["#a8743f", "#8d5a30", "#c49a66", "#5f7482", "#6b4a3a", "#49655b", "#8a3f3a", "#d8d2c4"];

/** Which room an elevator's outer doors face. */
const front = (data, e) => (data.nodes[e.a].tpl === "elevator" ? e.b : e.a);
/** The card reader or keypad next to a door: how far from the middle of the door, and half the width of its sign. */
export const PAD = { at: (d) => d.w / 2 + (d.lift ? 0.62 : 0.42), half: 0.17 };
/** Does this room have the card reader or keypad of the door e on its side? */
export const hasPad = (data, e, id) => !!e?.lock && e.kind !== "secret" && id === (e.kind === "elevator" ? front(data, e) : e.a);

export class DoorView {
  constructor(room, d) {
    this.room = room; this.d = d;
    this.group = new THREE.Group();
    this.group.position.set(d.x - d.nx * 0.1, d.y, d.z - d.nz * 0.1);
    room.group.add(this.group);
    // blocks the way until the door has swung open
    const b = d.axis === "x" ? box(this.group.position.x, this.group.position.z, d.w, 0.2, { y0: d.y, y1: d.y + d.h }) : box(this.group.position.x, this.group.position.z, 0.2, d.w, { y0: d.y, y1: d.y + d.h });
    b.noStand = true; b.door = true;
    this.body = b;
    room.colliders.push(b);
    this.textures = [];
    if (d.edge) this.build();
  }

  build() {
    const { room, d } = this, e = d.edge, data = room.world.data;
    for (const t of this.textures) t.dispose();
    this.textures = [];
    this.group.clear();
    this.extra?.removeFromParent();
    this.extra = new THREE.Group(); // things on this room's own side of the wall
    this.extra.position.set(d.x, d.y, d.z);
    this.extra.rotation.y = d.yaw;
    room.group.add(this.extra);
    const mine = d.lift ? front(data, e) === room.node.id : e.a === room.node.id;
    this.group.rotation.y = d.yaw + (mine ? 0 : Math.PI);
    const rng = room.world.rng.fork(`door${e.id}`);
    this.kind = d.lift ? "elevator" : e.kind === "secret" ? "secret" : "door";
    if (this.kind === "elevator") this.buildElevator(e);
    else {
      const arcade = data.arcadeEdge === e.id;
      const color = e.color || (arcade ? "#33256b" : rng.pick(WOODS));
      this.model = instantiate("door", { colors: { Door: color, DoorFrame: arcade ? "#15102e" : "#4a4f58" }, hide: this.kind === "secret" ? ["Leaf"] : undefined });
      this.group.add(this.model);
      this.leaf = this.model.userData.parts.Leaf;
      if (this.kind === "secret") this.buildBookcase();
      else this.buildPlates(e, arcade);
      if (arcade) this.buildArcadeGlow();
    }
    this.buildLock(e);
    this.update();
  }

  texture(t) { this.textures.push(t); return t; }

  buildPlates(e, arcade) {
    const tex = this.texture(plateTexture(e.number, arcade ? "#45e0ff" : undefined, arcade ? "#070b16" : undefined));
    const note = this.visitedNote(e);
    for (const side of [1, -1]) {
      const p = panel(tex, 0.3, 0.15, { rough: 0.4 });
      p.position.set(0.485, 1.6, side * 0.04);
      if (side < 0) p.rotation.y = Math.PI;
      this.leaf.add(p);
      if (note && side === note.side) {
        const n = panel(this.texture(stickyTexture(note.text)), 0.2, 0.2);
        n.position.set(0.5, 1.36, side * 0.042);
        n.rotation.set(0, side < 0 ? Math.PI : 0, 0.05);
        this.leaf.add(n);
      }
    }
  }
  /** A door you've been through wears a note that says where it goes. */
  visitedNote(e) {
    const { room } = this, mine = e.a === room.node.id, other = mine ? e.b : e.a;
    if (!room.game.run.visited.has(other) || !room.game.run.opened.has(e.id)) return null;
    return { side: mine ? 1 : -1, text: `Been here:\n${TEMPLATES[room.world.data.nodes[other].tpl].name.replace(/^The /, "")}` };
  }

  buildBookcase() {
    const { room, d } = this;
    const L = room.span(d.wall) / 2;
    const along = d.u + 1.5 < L - 0.75 && !room.nearDoor(d.wall, d.u + 1.5, 0.75) ? 1 : -1;
    const tx = d.axis === "x" ? 1 : 0, tz = d.axis === "x" ? 0 : 1;
    this.slide = { x: tx * along * 1.45, z: tz * along * 1.45 };
    const shelf = instantiate("bookshelf");
    shelf.scale.set(1.36, 1.17, 1);
    this.shelf = new THREE.Group();
    this.shelf.add(shelf);
    const odd = new THREE.Mesh(boxGeo(0.05, 0.27, 0.2, "#ffd23f", "gloss"), materials.solid);
    odd.position.set(0.22, 1.31, 0.09);
    this.shelf.add(odd);
    this.odd = odd;
    this.shelf.rotation.y = d.yaw;
    this.shelfAt = { x: d.x + d.nx * 0.18, z: d.z + d.nz * 0.18 };
    room.group.add(this.shelf);
    const w = 1.36, dep = 0.36;
    this.shelfBody = d.axis === "x" ? box(this.shelfAt.x, this.shelfAt.z, w, dep) : box(this.shelfAt.x, this.shelfAt.z, dep, w);
    this.shelfBody.noStand = this.shelfBody.soft = true;
    room.colliders.push(this.shelfBody);
    // a draft gives it away
    room.every(1.5, 3, () => { if (this.room.here && d.edge.open < 0.1) room.burst("dust", d.x + d.nx * 0.45, 0.3, d.z + d.nz * 0.45, 3, { spread: [0.5, 0.2, 0.2], colors: ["#ffe9b0"] }); });
  }

  buildElevator(e) {
    this.model = instantiate("elevator");
    this.group.add(this.model);
    const p = this.model.userData.parts;
    this.left = p.DoorL; this.right = p.DoorR;
    this.lx = this.left.position.x; this.rx = this.right.position.x;
    const data = this.room.world.data;
    const label = data.floors[data.nodes[front(data, e)].floor].label;
    const secret = data.nodes[e.b].tpl === "hidden_floor";
    this.sign = this.texture(canvasTexture(128, 64, (g) => this.drawSign(g, secret ? "??" : label)));
    const m = panel(this.sign, 0.176, 0.088, { glow: 1.4 }); // in front of the dark plate above the doors
    m.position.set(0, 2.23, 0.158);
    this.group.add(m);
    this.floorLabel = secret ? "??" : label;
  }
  drawSign(g, text) { g.fillStyle = "#170705"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#ff6a3c"; g.font = "700 48px Oxanium, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 64, 35); }
  setSign(text) { if (this.signText !== text) { this.signText = text; this.sign?.redraw((g) => this.drawSign(g, text)); } }

  buildArcadeGlow() {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.035), glow("#45e0ff", 2.2));
    strip.position.set(0, 0.02, 0.09);
    const strip2 = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.02), glow("#a283ff", 2.2));
    strip2.position.set(0, 2.085, 0.09);
    this.group.add(strip, strip2);
    this.room.lamp(this.d.x + this.d.nx * 0.4, 0.25, this.d.z + this.d.nz * 0.4, { color: "#45a0ff", power: 0.9, reach: 3 });
    this.room.loop("arcadefar", this.d.x, 1, this.d.z, { vol: 0.5 });
  }

  buildLock(e) {
    const l = e.lock;
    if (!hasPad(this.room.world.data, e, this.room.node.id)) return;
    const x = PAD.at(this.d);
    const open = () => this.room.game.run.flags.has(l.flag);
    const dev = instantiate(l.type === "code" ? "keypad" : "card_reader");
    dev.scale.setScalar(l.type === "code" ? 1.25 : 1.35);
    dev.position.set(x, 1.2, 0);
    this.extra.add(dev);
    const color = l.type === "card" ? CARD_COLORS[l.color] : l.type === "code" ? "#45e0ff" : "#ff9a3c";
    const lampOn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), glow(color, 1.6));
    const lampOk = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), glow("#4dff88", 1.8));
    for (const m of [lampOn, lampOk]) { m.position.set(x, 1.42, 0.03); this.extra.add(m); }
    this.lockLamps = () => { lampOn.visible = !open(); lampOk.visible = open(); };
    const text = { card: `${l.color || ""} keycard only`.toUpperCase(), form: "PLEASE INSERT FORM 27-B", code: "AUTHORIZED FUN ONLY", remote: `LOCKED. CONTROLLED FROM DOOR ${l.roomDoor}` }[l.type];
    const s = panel(this.texture(signTexture(text, l.type === "card" ? "paper" : "plate", 384, 240)), 0.34, 0.2125);
    s.position.set(x, 1.6, 0.012);
    this.extra.add(s);
    if (l.type === "card") {
      const bar = new THREE.Mesh(boxGeo(0.34, 0.035, 0.012, color, "gloss"), materials.solid);
      bar.position.set(x, 1.725, 0.012);
      this.extra.add(bar);
    }
  }

  /** The prompt for this door, in capitals like the rest of the HUD. */
  get label() {
    const e = this.d.edge, run = this.room.game.run;
    if (e.goal === 1 || e.open > 0.4) return "";
    if (this.kind === "elevator") return this.room.node.tpl === "elevator" ? "OPEN DOORS" : "CALL ELEVATOR";
    if (this.kind === "secret") return "PULL THE ODD BOOK";
    if (e.lock && !run.flags.has(e.lock.flag)) return { card: `USE ${(e.lock.color || "").toUpperCase()} KEYCARD`, form: "INSERT FORM 27-B", code: "ENTER CODE", remote: "TRY DOOR" }[e.lock.type];
    return `OPEN DOOR ${e.number}`;
  }

  update() {
    const e = this.d.edge;
    if (!e) return;
    const t = e.open || 0;
    this.body.off = t > 0.6;
    this.lockLamps?.();
    if (this.kind === "door") this.leaf.rotation.y = smooth(t) * 1.62 * (e.swing || 1);
    else if (this.kind === "elevator") { const s = smooth(t) * 0.63; this.left.position.x = this.lx - s * Math.sign(-this.lx || 1); this.right.position.x = this.rx + s * Math.sign(this.rx || 1); }
    else {
      const s = smooth(t);
      const x = this.shelfAt.x + this.slide.x * s, z = this.shelfAt.z + this.slide.z * s;
      this.shelf.position.set(x, 0, z);
      this.shelfBody.x = x; this.shelfBody.z = z;
      this.odd.rotation.x = Math.min(1, t * 6) * 0.5;
    }
  }
  dispose() { for (const t of this.textures) t.dispose(); }
}
