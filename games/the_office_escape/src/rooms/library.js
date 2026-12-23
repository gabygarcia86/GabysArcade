/*
 * All rooms by template id. To add a room: describe it in src/data/templates.js, then add
 * { build(r) { ... } } under the same id in one of these files (see the README).
 */
import structure from "./structure.js";
import funnyA from "./funny_a.js";
import funnyB from "./funny_b.js";
import funnyC from "./funny_c.js";
import funnyD from "./funny_d.js";
import funnyE from "./funny_e.js";
import spookyA from "./spooky_a.js";
import spookyB from "./spooky_b.js";
import ordinary from "./ordinary.js";
import arcade from "./arcade.js";

export const library = { ...structure, ...funnyA, ...funnyB, ...funnyC, ...funnyD, ...funnyE, ...spookyA, ...spookyB, ...ordinary, ...arcade };
