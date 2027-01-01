/*
 * Where the machines of the arcade room stand: [x, z, turn]. Every game of arcade_games.js
 * needs a place, except The Office Escape, which has its own behind the pillar. Places
 * without a game get a plant, so the last ones in the list are the spare ones.
 */
const E = Math.PI / 2, W = -Math.PI / 2;
export const PLACES = [];
for (const z of [-5.4, -3.7, -2, 0.3, 2, 3.7]) PLACES.push([-11.4, z, E], [11.4, z, W]); // the side walls
for (const x of [5.4, 7.1, 8.8]) PLACES.push([-x, -8.4, 0], [x, -8.4, 0]); // the back wall
for (const z of [-2.2, -0.5, 1.2, 2.9, -3.9]) PLACES.push([-6.05, z, E], [-6.95, z, W], [6.95, z, E], [6.05, z, W]); // back to back in the middle
