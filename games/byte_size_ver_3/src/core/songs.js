/*
 * The soundtrack, written as notes and played by the synthesizer in audio.js. All tunes are original.
 * One bar is 16 steps. notes: name[octave]:steps ("." rests, no number means 2 steps), "|" between bars.
 * chords: one per bar. bass, arp and drums name patterns that follow the chords, pad is a soft choir
 * behind them (0 to 1), echo repeats the lead (0 to 1).
 */
export const SONGS = {
  // Main menu: wide and hopeful, the last chapter begins
  menu: { bpm: 108, lead: "saw", bass: "root", arp: "sparkle", drums: "soft", vol: 0.9, pad: 1, echo: 0.55,
    chords: "F C Dm Bb F Am Bb C Dm Bb F C Bb Gm C C",
    notes: `C5:6 F5 A5:8 | G5:6 E5 C5:8 | D5:6 F5 A5:4 D6:4 | C6:4 Bb5:4 F5:6 .
      C5:4 F5:4 A5:4 C6:4 | B5:2 C6:6 A5:4 E5:4 | D5:4 F5:4 Bb5:4 A5:4 | G5:12 .:4
      A5:6 F5 D5:4 F5:4 | Bb5:6 F5 D5:4 F5:4 | C6:6 A5 F5:4 A5:4 | G5:4 C6:4 E6:6 .
      F6:6 D6 Bb5:4 D6:4 | D6:4 Bb5:4 G5:4 Bb5:4 | C6:8 G5:4 E5:4 | C5 E5 G5 C6 E6:4 .:4` },
  // The Computer Core: curious, room to explore
  hub: { bpm: 112, lead: "triangle", bass: "walk", arp: "up", drums: "groove", vol: 0.95, pad: 0.7, echo: 0.45,
    chords: "C G Am F C Em F G Am Em F C Dm F G G",
    notes: `E5:4 G5 C6 B5:4 G5:4 | D5:4 G5 B5 A5:4 G5:4 | C5 E5 A5:4 G5 E5 C5:4 | F5:4 A5 G5 F5 E5 D5:4
      E5:4 G5 C6 E6:4 C6:4 | B5:4 G5 E5 G5:4 B5:4 | A5 C6 A5 F5 C5:4 F5:4 | G5:6 A5 B5:4 .:4
      C6:4 B5 A5 E5:4 A5:4 | G5:4 F#5 E5 B4:4 E5:4 | F5:4 A5 C6 A5:4 F5:4 | E5 G5 C6 G5 E5:4 .:4
      D5:4 F5 A5 D6:4 A5:4 | C6 A5 F5 A5 C6:4 F6:4 | D6:4 B5 G5 D6:4 F6:4 | E6 D6 B5 G5 D5:4 .:4` },
  // The Motherboard: a sunny morning run through town
  world1: { bpm: 136, lead: "pulse", bass: "bounce", arp: "up", drums: "pop", vol: 0.95, pad: 0.45, echo: 0.3,
    chords: "G D Em C G D C D Em C G D Em C D D",
    notes: `D5 G5 B5:3 A5:1 G5:4 D5:4 | F#5 A5 D6:3 B5:1 A5:6 . | G5 B5 E6:3 D6:1 B5:4 G5:4 | E5 G5 C6:3 B5:1 A5:4 G5:4
      D5 G5 B5:3 A5:1 G5 B5 D6:4 | F#5 A5 D6:3 E6:1 D6 A5 F#5:4 | E5 G5 C6 B5 A5 G5 E5:4 | F#5:4 A5:4 D6:6 .
      E6:3 D6:1 B5 G5 E5:4 G5 B5 | C6:3 B5:1 G5 E5 C5:4 E5 G5 | B5:3 A5:1 G5 D5 B4:4 D5 G5 | A5:3 B5:1 A5 F#5 D5:4 . .
      G5 E5 G5 B5 E6 B5 G5 E5 | G5 E5 G5 C6 E6 C6 G5 E5 | F#5 A5 D6 F#6 E6 D6 A5 F#5 | D6:4 A5:4 D5:4 .:4` },
  // The Memory Matrix: neon at midnight
  world2: { bpm: 120, lead: "saw", bass: "pump", arp: "fast", drums: "dance", vol: 0.85, pad: 0.85, echo: 0.45,
    chords: "Am F C G Am F Dm E F G Am Am F G E E",
    notes: `A4:3 C5:3 E5 A5:6 G5 | F5:3 E5:3 C5 A4:6 . | G4:3 C5:3 E5 G5:6 A5 | B5:3 A5:3 G5 D5:6 .
      A5:3 B5:3 C6 E6:4 C6 A5 | F6:3 E6:3 C6 A5:6 . | D6:3 C6:3 A5 F5:4 A5 D6 | B5:4 G#5 E5 B5:6 .
      C6 A5 F5 A5 C6 F6 C6 A5 | D6 B5 G5 B5 D6 G6 D6 B5 | E6:6 C6 A5:4 C6:4 | E6 D6 C6 B5 A5:6 .
      A5 C6 F6:4 E6 C6 A5:4 | B5 D6 G6:4 F6 D6 B5:4 | G#5 B5 E6 B5 G#6:4 E6 B5 | E6:6 D6 B5:4 G#5:4` },
  // The Graphics Galaxy: every color at once
  world3: { bpm: 146, lead: "pulse", bass: "bounce", arp: "sparkle", drums: "pop", vol: 0.92, pad: 0.55, echo: 0.35,
    chords: "Bb F Gm Eb Bb F Eb F Gm Dm Eb Bb Cm Eb F F",
    notes: `F5:1 .:1 F5:1 .:1 Bb5 D6 C6:3 Bb5:1 F5:4 | A5:1 .:1 A5:1 .:1 C6 F6 D6:3 C6:1 A5:4 | Bb5:3 A5:1 G5 D5 G5:4 Bb5:4 | G5 Bb5 Eb6 D6 Bb5:6 .
      F5:1 .:1 F5:1 .:1 Bb5 D6 F6:3 D6:1 Bb5:4 | C6:1 .:1 C6:1 .:1 A5 F5 C6:3 D6:1 F6:4 | Eb6:3 D6:1 Bb5 G5 Eb5:4 G5:4 | A5 C6 F6:4 C6:4 . .
      D6:3 Bb5:1 G5 Bb5 D6 G6 D6 Bb5 | A5:3 F5:1 D5 F5 A5 D6 A5 F5 | G5 Bb5 Eb6 G6 F6 Eb6 Bb5:4 | F6:6 D6 Bb5:4 F5:4
      Eb6 C6 G5 C6 Eb6:4 G6:4 | G6 Eb6 Bb5 Eb6 G6:4 Bb6:4 | A6 F6 C6 F6 A6 F6 C6 A5 | F5 A5 C6 Eb6 F6:4 . .` },
  // The Processor Kingdom: hammers, steam and ticking clocks
  world4: { bpm: 132, lead: "saw", bass: "gallop", arp: "roll", drums: "metal", vol: 0.82, pad: 0.5, echo: 0.2,
    chords: "Dm Dm Bb C Dm F Gm A Bb C Dm Dm Gm Bb A A",
    notes: `D5:3 D5:1 F5 A5 D6:4 C6 A5 | G5:3 F5:1 E5 F5 D5:6 . | Bb4:3 D5:1 F5 Bb5 A5:4 F5 D5 | E5:4 G5 C6 G5:6 .
      D6:3 C6:1 A5 F5 D5:4 F5 A5 | C6:3 A5:1 F5 C5 F5:4 A5:4 | Bb5 G5 D5 G5 Bb5 D6 G6 D6 | C#6:4 A5 E5 A5:6 .
      F6:4 D6 Bb5 F5:4 Bb5 D6 | E6:4 C6 G5 E5:4 G5 C6 | F6 E6 D6 A5 F5 A5 D6 F6 | A6:6 F6 D6:4 . .
      G6 D6 Bb5 G5 D6:4 Bb5:4 | F6 D6 Bb5 F5 D6:4 Bb5:4 | E6 C#6 A5 E5 A5 C#6 E6 G6 | E6:3 C#6:3 A5 E5:4 . .` },
  // The Storage Dimension: cold, huge and a little sad
  world5: { bpm: 116, lead: "triangle", bass: "pump", arp: "roll", drums: "groove", vol: 1, pad: 1, echo: 0.6,
    chords: "Bm G D A Bm G Em F# G A Bm F#m G Em F# F#",
    notes: `F#5:6 B5 D6:4 C#6:4 | B5:6 A5 G5:4 D5:4 | F#5:6 A5 D6:4 F#6:4 | E6:8 C#6:4 .:4
      D6:6 C#6 B5:4 F#5:4 | G5:4 B5:4 D6:4 G6:4 | E6:4 D6:4 B5:4 G5:4 | A#5:4 C#6:4 F#5:6 .
      B5:3 D6:3 G6 F#6:4 D6:4 | A5:3 C#6:3 E6 A6:4 E6:4 | F#6:6 D6 B5:4 D6:4 | C#6:6 A5 F#5:4 A5:4
      G5 B5 D6 G6 F#6 D6 B5 G5 | E5 G5 B5 E6 D6 B5 G5 E5 | F#5 A#5 C#6 F#6 E6 C#6 A#5 F#5 | C#6:8 A#5:4 .:4` },
  // The Matrix: cool, strange, slightly out of phase
  matrix: { bpm: 126, lead: "pulse", bass: "pump", arp: "fast", drums: "dance", vol: 0.85, pad: 0.9, echo: 0.65,
    chords: "Em Em C D Em G Am B",
    notes: `E5:1 .:3 E5:1 .:3 G5:1 .:1 F#5 E5:4 | B4:1 .:3 E5:1 .:3 D5:4 B4:4 | C5:1 .:3 E5:1 .:3 G5:1 .:1 A5 G5:4 | F#5:1 .:3 A5:1 .:3 D6:4 A5:4
      B5:3 E6:3 G6 F#6:4 E6:4 | D6:3 B5:3 G5 D5:4 G5:4 | C6:3 A5:3 E5 A5:4 C6:4 | D#6:4 B5:4 F#5:4 .:4` },
  // Secret areas
  secret: { bpm: 144, lead: "pulse", bass: "bounce", arp: "fast", drums: "pop", vol: 0.88, pad: 0.4, echo: 0.3,
    chords: "D G A D Bm G E A",
    notes: `D5 F#5 A5 D6 A5 F#5 A5:4 | G5 B5 D6 G6 D6 B5 G5:4 | A5 C#6 E6 A6 E6 C#6 A5:4 | F#6 D6 A5 F#5 D5:4 . .
      B5 D6 F#6 D6 B5 F#5 B5:4 | G5 B5 D6 B5 G5 D5 G5:4 | E5 G#5 B5 E6 D6 B5 G#5 E5 | A5 C#6 E6 G6 E6:4 . .` },
  // Bosses 1 to 4
  boss: { bpm: 162, lead: "saw", bass: "gallop", arp: "fast", drums: "rock", vol: 0.82, pad: 0.4, echo: 0.2,
    chords: "Gm Gm Ab Gm Gm Bb Ab D Cm Gm Eb D Cm Eb D D",
    notes: `G5 G5 Bb5 G5 D6 C6 Bb5 G5 | G5 G5 Bb5 G5 Db6:4 C6:4 | Ab5 Ab5 C6 Ab5 Eb6 C6 Ab5 Eb5 | D5 G5 Bb5 D6 G5:4 . .
      G6:3 F6:1 D6 Bb5 G5:4 Bb5 D6 | F6:3 D6:1 Bb5 F5 Bb5:4 D6:4 | Eb6 C6 Ab5 C6 Eb6 Ab6 Eb6 C6 | F#6 D6 A5 D6 F#6:4 . .
      Eb6:4 C6 G5 C6:4 Eb6 G6 | D6:4 Bb5 G5 Bb5:4 D6 G6 | Bb5 Eb6 G6 Eb6 Bb5 G5 Eb5 G5 | A5 D6 F#6 D6 A6:4 . .
      G6 Eb6 C6 Eb6 G6 C7 G6 Eb6 | G6 Eb6 Bb5 Eb6 G6 Bb6 G6 Eb6 | F#6 A6 D6 F#6 A5 D6 F#5 A5 | D5 F#5 A5 C6 D6:4 . .` },
  // The Master Corruptor
  final: { bpm: 174, lead: "saw", bass: "gallop", arp: "roll", drums: "rock", vol: 0.84, pad: 0.75, echo: 0.25,
    chords: "Am Am F E Am C Dm E F G Am C Dm Am E E",
    notes: `A5 E5 A5 C6 E6 C6 A5 E5 | A5 E5 A5 C6 D#6 D6 C6 A5 | F5 A5 C6 F6 E6 C6 A5 F5 | E5 G#5 B5 E6 D6 B5 G#5 E5
      A6:3 G6:1 E6 C6 A5:4 C6 E6 | G6:3 E6:1 C6 G5 E5:4 G5 C6 | F6 D6 A5 D6 F6 A6 F6 D6 | E6 B5 G#5 B5 E6:4 G#6:4
      A6:4 F6 C6 F6:4 A6:4 | B6:4 G6 D6 G6:4 B6:4 | C7:4 A6 E6 A6:4 C7:4 | B6 G6 E6 C6 G5 C6 E6 G6
      A6 F6 D6 F6 A6 F6 D6 A5 | C6 E6 A6 E6 C6 A5 E5 C5 | B5 E6 G#6 E6 B6:4 G#6:4 | E6 D6 B5 G#5 E5:4 . .` },
  // Films
  intro: { bpm: 86, lead: "triangle", bass: "root", arp: "sparkle", drums: "none", vol: 1, pad: 1, echo: 0.6,
    chords: "F Dm Bb C F Am Bb C",
    notes: `C5:8 F5:4 A5:4 | G5:6 F5 D5:8 | D5:8 F5:4 Bb5:4 | A5:6 G5 E5:4 .:4
      C6:8 A5:4 F5:4 | C6:6 B5 A5:4 E5:4 | D6:6 C6 Bb5:4 F5:4 | G5:8 C6:4 .:4` },
  danger: { bpm: 130, lead: "saw", bass: "pump", arp: "fast", drums: "metal", vol: 0.8, pad: 0.8, echo: 0.3,
    chords: "Cm Ab Fm G",
    notes: `C5:3 C5:3 Eb5 G5:4 F#5 G5 | C6:4 Ab5 Eb5 C5:4 Eb5:4 | F5:3 F5:3 Ab5 C6:4 B5 C6 | B5:4 G5 D5 G4:4 . .` },
  evolve: { bpm: 152, lead: "pulse", bass: "pump", arp: "fast", drums: "rock", vol: 0.88, pad: 0.9, echo: 0.3,
    chords: "Ab Bb Cm Cm Ab Bb C C F G Am C F G C C",
    notes: `C5 Eb5 Ab5 Eb5 C5 Eb5 Ab5 C6 | D5 F5 Bb5 F5 D5 F5 Bb5 D6 | Eb5 G5 C6 G5 Eb5 G5 C6 Eb6 | G5 C6 Eb6 C6 G5 Eb5 C5:4
      Eb5 Ab5 C6 Ab5 Eb5 Ab5 C6 Eb6 | F5 Bb5 D6 Bb5 F5 Bb5 D6 F6 | E6:4 C6 G5 E5:4 G5:4 | C6:8 G5 C6 E6 G6
      A6:4 F6 C6 A5:4 C6:4 | G6:4 D6 B5 G5:4 B5:4 | E6:4 C6 A5 E5:4 A5:4 | G5 C6 E6 C6 G6:4 E6:4
      F6 E6 D6 C6 A5:4 C6:4 | D6 C6 B5 A5 G5:4 B5:4 | C6:12 .:4 | C5 E5 G5 C6 E6:4 .:4` },
  // A world is saved: short, proud, loops well under a film
  victory: { bpm: 128, lead: "saw", bass: "bounce", arp: "up", drums: "pop", vol: 0.84, pad: 0.9, echo: 0.4,
    chords: "C F G C Am F G C",
    notes: `C5:3 C5:1 G5:4 E5:3 F5:1 G5:4 | A5:6 G5 F5:4 C5:4 | B4:3 D5:1 G5:4 B5:4 A5 G5 | E5:6 F5 G5:8
      A5:3 A5:1 C6:4 B5:3 A5:1 E5:4 | F5:6 G5 A5:4 C6:4 | D6:4 C6 A5 B5:4 D6:4 | C6:8 G5:4 .:4` },
  // The end of the trilogy: the menu tune at a walking pace, with everyone singing along
  ending: { bpm: 116, lead: "pulse", bass: "walk", arp: "sparkle", drums: "groove", vol: 0.95, pad: 1, echo: 0.45,
    chords: "F C Dm Bb F C Bb C Dm Am Bb F Gm Bb C C F C Dm Bb F C Bb F",
    notes: `C5:6 F5 A5:8 | G5:6 E5 C5:4 E5:4 | D5:6 F5 A5:4 D6:4 | C6:4 Bb5:4 F5:6 .
      A5:6 C6 F6:4 C6:4 | E6:6 C6 G5:4 C6:4 | D6:4 C6:4 Bb5:4 F5:4 | G5:8 C6:4 .:4
      D6:6 A5 F5:4 A5:4 | C6:6 A5 E5:4 A5:4 | Bb5:6 F5 D5:4 F5:4 | A5:6 F5 C5:4 F5:4
      G5:4 Bb5:4 D6:4 G6:4 | F6:4 D6:4 Bb5:4 F5:4 | E5 G5 C6 E6 G6:4 E6:4 | C6:8 .:8
      F6:6 E6 C6:4 A5:4 | G6:6 E6 C6:4 G5:4 | A6:6 F6 D6:4 A5:4 | Bb5:4 D6:4 F6:6 .
      C6:4 F6:4 A6:4 F6:4 | G6:4 E6:4 C6:4 G5:4 | F6:4 D6:4 Bb5:4 D6:4 | F6:12 .:4` },
  // The Blue Screen: an elevator that stopped between two floors
  bsod: { bpm: 60, lead: "triangle", bass: "root", arp: "none", drums: "none", vol: 0.9, pad: 0.7, echo: 0.5,
    chords: "Am Fm Am E",
    notes: `E5:4 C5:4 A4:4 C5:4 | F5:6 Ab5 C5:8 | E5:4 A5:4 G#5:4 A5:4 | B5:6 G#5 E5:4 .:4` },
};

// ---------------------------------------------------------------- Reading the notes
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, shift = (c) => (c === "#" ? 1 : c === "b" ? -1 : 0);
export function noteNumber(n) { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return m ? SEMI[m[1]] + shift(m[2]) + (+m[3] + 1) * 12 : null; }
export function chord(name) { const m = /^([A-G])(#|b)?(m)?$/.exec(name), root = SEMI[m[1]] + shift(m[2]) + 36; return [root, root + (m[3] ? 3 : 4), root + 7]; }
export function compile(song) {
  const chords = song.chords.split(" ").map(chord), steps = chords.length * 16, lead = Array(steps).fill(null); let at = 0;
  for (const tok of song.notes.replace(/\|/g, " ").split(/\s+/).filter(Boolean)) { const [n, l] = tok.split(":"), len = +(l || 2); if (n !== ".") lead[at] = { n: noteNumber(n), len }; at += len; }
  // Long notes get a second voice: the next note of the chord below
  for (let i = 0; i < steps; i++) if (lead[i]?.len >= 4) { const c = chords[Math.floor(i / 16)].map((v) => v % 12); for (let d = 3; d < 10; d++) if (c.includes((lead[i].n - d) % 12)) { lead[i].low = lead[i].n - d; break; } }
  return { ...song, wave: song.lead, chords, steps, lead, written: at };
}
