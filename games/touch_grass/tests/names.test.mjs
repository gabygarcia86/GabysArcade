// Run: node --test "tests/*.test.mjs"
// The game and the Edge Function must agree on which nicknames are allowed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { nameProblem, rude, tidyName } from '../src/services/names.js';
import { MAX_POINTS_PER_SECOND } from '../src/config.js';

const server = fs.readFileSync(new URL('../supabase/functions/touch-grass-score/index.ts', import.meta.url), 'utf8');
const client = fs.readFileSync(new URL('../src/services/names.js', import.meta.url), 'utf8');
const sql = fs.readFileSync(new URL('../leaderboard.sql', import.meta.url), 'utf8');

test('good names pass', () => { for (const n of ['Gaby', 'Zoë', 'R2 D-2', '小草', 'a', 'Grass_Fan 99', 'Peacock', "O'Neil", 'x'.repeat(16)]) assert.equal(nameProblem(tidyName(n)), '', n); });
test('bad names are refused', () => { for (const n of ['', '   ', '<b>x</b>', 'a"b', 'a&b', '...', 'x'.repeat(17), 'a\u202eb', '\u200b', 'sh1t', 'f u c k']) assert.notEqual(nameProblem(tidyName(n)), '', JSON.stringify(n)); });
test('spaces are tidied', () => assert.equal(tidyName('  a \n  b  '), 'a b'));
test('harmless words are not blocked', () => { for (const n of ['Grape', 'Cocktail', 'Therapy']) assert.equal(rude(n), false, n); });
test('the server has the same rules', () => {
  const list = (s, name) => [...s.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual(list(server, 'BLOCKED'), list(client, 'BLOCKED'));
  for (const name of ['ALLOWED', 'HARMLESS']) { const get = (s) => s.match(new RegExp(`const ${name} = (/.*/[a-z]*);`))[1]; assert.equal(get(server), get(client), name); }
});
test('the most points a second is the same in the game, the function and the table', () => {
  assert.equal(Number(server.match(/POINTS_PER_SECOND = (\d+)/)[1]), MAX_POINTS_PER_SECOND);
  assert.equal(Number(sql.match(/duration_minutes \* 60 \* (\d+)/)[1]), MAX_POINTS_PER_SECOND);
});
