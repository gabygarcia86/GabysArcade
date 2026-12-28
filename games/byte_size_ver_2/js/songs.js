/*
 * The soundtrack, written as notes and played by the synthesizer in audio.js. All tunes are original.
 * One bar is 16 steps. notes: name[octave]:steps ("." rests, no number means 2 steps), "|" between bars.
 * chords: one per bar. bass, arp and drums name patterns that follow the chords, pad is a soft choir
 * behind them (0 to 1), echo repeats the lead (0 to 1).
 */
export const SONGS = {
  // Main menu: a computer waking up on a sunny morning
  menu: { bpm: 122, lead: "pulse", bass: "walk", arp: "up", drums: "groove", vol: 0.95, pad: 0.6, echo: 0.4,
    chords: "D A Bm G D A G A Bm G D A G Em A A",
    notes: `F#5:3 A5:3 F#5 D5:4 E5 F#5 | E5:3 C#5:3 A4 E5:6 . | D5:3 F#5:3 B5 A5:4 F#5 D5 | G5:4 F#5 E5 D5:6 .
      F#5:3 A5:3 D6 C#6:4 A5 F#5 | E5:3 A5:3 C#6 B5:4 A5 E5 | B5:4 A5 G5 F#5:4 E5 D5 | E5:8 A4 C#5 E5 A5
      B5:4 F#5 D5 B5:4 A5 F#5 | G5:4 D5 B4 G5:4 F#5 G5 | A5:4 F#5 D5 A5:4 G5 F#5 | E5:4 C#5 E5 A5:6 .
      B4 D5 G5 B5 A5 G5 F#5 G5 | E5 G5 B5 E6 D6 B5 G5 E5 | C#5 E5 A5 C#6 B5 A5 G5 E5 | A5:6 E5 C#5:4 . .` },
  // World map
  map: { bpm: 104, lead: "triangle", bass: "root", arp: "sparkle", drums: "soft", vol: 1, pad: 0.7, echo: 0.5,
    chords: "G Em C D G Bm C D",
    notes: `B4:4 D5 G5 F#5:4 D5:4 | E5:4 G5 B5 A5:4 G5:4 | E5:4 D5 C5 E5:4 G5:4 | F#5:6 E5 D5:4 .:4
      G5:4 A5 B5 D6:4 B5:4 | F#5:4 A5 B5 A5:4 F#5:4 | G5 E5 C5 E5 G5 C6 B5 G5 | A5:6 F#5 D5:4 .:4` },
  // Graphics Card Galaxy: bright and bouncy
  world1: { bpm: 138, lead: "pulse", bass: "bounce", arp: "up", drums: "pop", vol: 0.95, pad: 0.45, echo: 0.3,
    chords: "E B C#m A E B A B A E F#m B A E B B",
    notes: `E5 G#5 B5:3 G#5:1 E5:4 B4 E5 | D#5 F#5 B5:3 F#5:1 D#5:6 . | C#5 E5 G#5:3 E5:1 C#6:4 B5 G#5 | A5:4 G#5 E5 C#5:6 .
      E5 G#5 B5:3 C#6:1 B5:4 G#5 E5 | F#5 D#5 B4 D#5 F#5:4 A5:4 | G#5 F#5 E5 C#5 A4:4 C#5 E5 | D#5 E5 F#5 A5 B5:6 .
      C#6:3 A5:3 E5 C#6:3 B5:3 A5 | B5:3 G#5:3 E5 B4:4 E5 G#5 | A5:3 F#5:3 C#5 A5:3 G#5:3 F#5 | F#5:4 D#5:4 B4:4 . .
      C#5 E5 A5 C#6 E6:4 C#6 A5 | B4 E5 G#5 B5 E6:4 B5 G#5 | D#6 B5 F#5 D#5 B4 D#5 F#5 A5 | B5:4 F#5:4 D#5:4 . .` },
  // RAM City: neon at midnight
  world2: { bpm: 118, lead: "saw", bass: "pump", arp: "fast", drums: "dance", vol: 0.85, pad: 0.8, echo: 0.45,
    chords: "F#m D A E F#m D Bm C# D E F#m A Bm D C# C#",
    notes: `C#5:6 F#5 A5:4 G#5 F#5 | A5:4 F#5 D5 F#5:6 . | E5:6 A5 C#6:4 B5 A5 | B5:4 G#5 E5 G#5:6 .
      F#5:3 G#5:3 A5 C#6:4 A5 F#5 | D6:3 C#6:3 A5 F#5:4 A5:4 | B5:3 A5:3 F#5 D5:4 F#5 B5 | G#5:4 F5 C#5 G#5:6 .
      F#5 A5 D6:4 C#6 A5 F#5:4 | G#5 B5 E6:4 D6 B5 G#5:4 | C#6:3 A5:3 F#5 C#6:4 F#6:4 | E6:4 C#6 A5 E5:4 A5:4
      D6 B5 F#5 B5 D6 F#6 D6 B5 | C#6 A5 F#5 A5 D6 A5 F#5 D5 | C#5 F5 G#5 B5 C#6:4 B5 G#5 | F5:4 G#5:4 C#6:4 . .` },
  // CPU Core: iron, steam and a hammer that never stops
  world3: { bpm: 130, lead: "saw", bass: "gallop", arp: "roll", drums: "metal", vol: 0.82, pad: 0.5, echo: 0.2,
    chords: "Gm Gm Eb F Gm Bb Eb D Cm Gm Eb Bb Cm Eb D D",
    notes: `G4:3 G4:1 Bb4 D5 G5:4 F5 D5 | C5:3 Bb4:1 A4 Bb4 G4:6 . | Eb5:3 Eb5:1 G5 Bb5 A5:4 G5 Eb5 | F5:4 C5 A4 F5:6 .
      G5:3 F5:1 D5 G5 Bb5:4 A5 G5 | F5:3 D5:1 Bb4 D5 F5:4 Bb5:4 | G5 Bb5 Eb6:4 D6 Bb5 G5 Eb5 | F#5:4 A5 D6 A5:4 F#5:4
      C6:4 G5 Eb5 C5:4 Eb5 G5 | Bb5:4 G5 D5 Bb4:4 D5 G5 | G5 Eb5 Bb4 Eb5 G5 Bb5 Eb6 D6 | D6:4 Bb5 F5 D5:4 F5:4
      Eb5 G5 C6 G5 Eb6:4 C6:4 | D6 Bb5 G5 Eb5 Bb5:4 G5:4 | A5 F#5 D5 F#5 A5 D6 F#6 D6 | C6:3 A5:3 F#5 D5:4 . .` },
  // Motherboard Madness: twitchy, quick, a little sneaky
  world4: { bpm: 148, lead: "pulse", bass: "walk", arp: "fast", drums: "groove", vol: 0.88, pad: 0.45, echo: 0.35,
    chords: "Bm Bm G A Bm F#m G F# Em Bm G D Em G F# F#",
    notes: `B4:1 .:1 B4:1 .:1 D5 F#5 E5:3 D5:1 B4:4 | F#5:1 .:1 F#5:1 .:1 A5 F#5 E5:3 D5:1 C#5:4 | G5:3 F#5:1 E5 D5 B4:4 D5:4 | C#5 E5 A5 G5 E5:6 .
      B5:1 .:1 B5:1 .:1 A5 F#5 D5:3 E5:1 F#5:4 | A5:3 F#5:1 C#5 F#5 A5:4 C#6:4 | B5 A5 G5 D5 G5:4 B5:4 | A#5:4 F#5 C#5 F#5:6 .
      E5:1 G5:1 B5 E6:4 D6 B5 G5:4 | D5:1 F#5:1 B5 D6:4 C#6 B5 F#5:4 | G5 B5 D6 B5 G5 D5 B4 D5 | F#5:4 A5:4 D6:4 A5:4
      G5 E5 B4 E5 G5 B5 E6 B5 | D6 B5 G5 B5 D6 G6 D6 B5 | C#6 A#5 F#5 A#5 C#6 E6 C#6 A#5 | F#5:4 E5:4 C#5:4 . .` },
  // Hard Drive Hell: a haunted machine
  world5: { bpm: 112, lead: "triangle", bass: "pump", arp: "roll", drums: "metal", vol: 1, pad: 1, echo: 0.55,
    chords: "Fm Db Ab C Fm Db Bbm C Fm Ab Db Eb Bbm Fm C C",
    notes: `F5:6 G5 Ab5:4 C6:4 | Bb5:4 Ab5:4 F5:4 Db5:4 | Eb5:6 Ab5 C6:4 Eb6:4 | E5:4 G5:4 C6:6 .
      Ab5:6 G5 F5:4 C5:4 | Db5:4 F5:4 Ab5:4 F5:4 | Bb5:6 Ab5 F5:4 Db5:4 | C5:4 E5:4 G5:4 Bb5:4
      C6:3 Ab5:3 F5 C6:4 Db6 C6 | Eb6:3 C6:3 Ab5 Eb5:4 Ab5:4 | F6:3 Db6:3 Ab5 F5:4 Ab5:4 | G5:4 Bb5:4 Eb6:4 Db6:4
      Db6 Bb5 F5 Bb5 Db6 F6 Db6 Bb5 | C6 Ab5 F5 Ab5 C6 F6 C6 Ab5 | Bb5 G5 E5 G5 C6 E6 C6 G5 | E5:6 F5 E5:4 . .` },
  // Secret areas
  secret: { bpm: 96, lead: "triangle", bass: "root", arp: "fast", drums: "none", vol: 1, pad: 0.9, echo: 0.7,
    chords: "Cm Ab Eb Bb Cm Ab Fm G",
    notes: `G5:4 Eb5 C5 G5:4 Ab5 G5 | Eb5:6 C5 Ab4:4 C5:4 | Bb5:4 G5 Eb5 Bb5:4 C6 Bb5 | F5:6 D5 Bb4:4 .:4
      C6:4 G5 Eb5 C5:4 Eb5 G5 | C6:4 Ab5 Eb5 C5:4 Eb5:4 | F5 Ab5 C6 F6 Eb6 C6 Ab5 F5 | G5:4 B5:4 D6:4 .:4` },
  // Bosses 1 to 4
  boss: { bpm: 164, lead: "saw", bass: "gallop", arp: "fast", drums: "rock", vol: 0.82, pad: 0.4, echo: 0.2,
    chords: "Em Em F Em Em G F B Am Em C B Am C B B",
    notes: `E5 E5 G5 E5 Bb5 A5 G5 E5 | E5 E5 G5 E5 B5:4 G5:4 | F5 F5 A5 F5 C6 A5 F5 C5 | B4 E5 G5 B5 E5:4 . .
      E6:3 D6:1 B5 G5 E5:4 G5 B5 | D6:3 B5:1 G5 D5 G5:4 B5:4 | C6 A5 F5 A5 C6 F6 E6 C6 | D#6 B5 F#5 B5 D#6:4 . .
      C6:4 A5 E5 A5:4 C6 E6 | B5:4 G5 E5 G5:4 B5 E6 | G5 C6 E6 C6 G5 E5 C5 E5 | F#5 B5 D#6 B5 F#6:4 . .
      E6 C6 A5 C6 E6 A6 E6 C6 | E6 C6 G5 C6 E6 G6 E6 C6 | D#6 F#6 B5 D#6 F#5 B5 D#5 F#5 | B4 D#5 F#5 A5 B5:4 . .` },
  // The Digital Corruption
  final: { bpm: 172, lead: "saw", bass: "gallop", arp: "roll", drums: "rock", vol: 0.84, pad: 0.7, echo: 0.25,
    chords: "Cm Cm Ab G Cm Ab Fm G Eb Bb Cm Ab Fm Cm G G",
    notes: `C5 G5 C6 G5 Eb6 D6 C6 G5 | C5 G5 C6 G5 F#6 F6 Eb6 C6 | Ab5 C6 Eb6:4 D6 C6 Ab5:4 | G5:4 B5 D6 G6:4 . .
      Eb6:3 D6:1 C6 G5 Eb5:4 G5 C6 | C6:3 Bb5:1 Ab5 Eb5 C5:4 Eb5 Ab5 | F5 Ab5 C6 F6 Eb6 C6 Ab5 F5 | D6 B5 G5 B5 D6:4 F6:4
      G6:4 Eb6 Bb5 Eb6:4 G6:4 | F6:4 D6 Bb5 D6:4 F6:4 | Eb6:4 C6 G5 C6:4 Eb6:4 | C6 Eb6 Ab6 Eb6 C6 Ab5 Eb5 C5
      F6 C6 Ab5 C6 F6 Ab6 G6 F6 | Eb6 C6 G5 C6 Eb6 G6 F6 Eb6 | D6 B5 G5 B5 D6 F6 Ab6 F6 | G5 B5 D6 F6 G6:4 . .` },
  // Films
  intro: { bpm: 84, lead: "triangle", bass: "root", arp: "sparkle", drums: "none", vol: 1, pad: 1, echo: 0.6,
    chords: "D Bm G A D F#m G A",
    notes: `A4:8 D5:4 F#5:4 | E5:6 D5 B4:8 | B4:8 D5:4 G5:4 | F#5:6 E5 C#5:4 .:4
      A5:8 F#5:4 D5:4 | A5:6 G#5 F#5:4 C#5:4 | B5:6 A5 G5:4 D5:4 | E5:8 A5:4 .:4` },
  danger: { bpm: 132, lead: "saw", bass: "pump", arp: "fast", drums: "metal", vol: 0.8, pad: 0.8, echo: 0.3,
    chords: "Dm Bb Gm A",
    notes: `D5:3 D5:3 F5 A5:4 G#5 A5 | D6:4 Bb5 F5 D5:4 F5:4 | G5:3 G5:3 Bb5 D6:4 C#6 D6 | C#6:4 A5 E5 A4:4 . .` },
  evolve: { bpm: 150, lead: "pulse", bass: "pump", arp: "fast", drums: "rock", vol: 0.88, pad: 0.9, echo: 0.3,
    chords: "Bb C Dm Dm Bb C D D G A Bm D G A D D",
    notes: `D5 F5 Bb5 F5 D5 F5 Bb5 D6 | E5 G5 C6 G5 E5 G5 C6 E6 | F5 A5 D6 A5 F5 A5 D6 F6 | A5 D6 F6 D6 A5 F5 D5:4
      F5 Bb5 D6 Bb5 F5 Bb5 D6 F6 | G5 C6 E6 C6 G5 C6 E6 G6 | F#6:4 D6 A5 F#5:4 A5:4 | D6:8 A5 D6 F#6 A6
      B6:4 G6 D6 B5:4 D6:4 | A6:4 E6 C#6 A5:4 C#6:4 | F#6:4 D6 B5 F#5:4 B5:4 | A5 D6 F#6 D6 A6:4 F#6:4
      G6 F#6 E6 D6 B5:4 D6:4 | E6 D6 C#6 B5 A5:4 C#6:4 | D6:12 .:4 | D5 F#5 A5 D6 F#6:4 .:4` },
  // The new form steps out of the light: the evolve tune, slower and proud
  evolved: { bpm: 126, lead: "saw", bass: "bounce", arp: "up", drums: "pop", vol: 0.84, pad: 0.9, echo: 0.4,
    chords: "D G A D Bm G E A D G F#m Bm G A D D",
    notes: `D5:3 D5:1 A5:4 F#5:3 G5:1 A5:4 | B5:6 A5 G5:4 D5:4 | C#5:3 E5:1 A5:4 C#6:4 B5 A5 | F#5:6 G5 A5:8
      B5:3 B5:1 D6:4 C#6:3 B5:1 F#5:4 | G5:6 A5 B5:4 D6:4 | E6:4 D6 B5 G#5:4 B5:4 | A5:3 B5:1 C#6 D6 E6:8
      F#6:6 E6 D6:4 A5:4 | B5:3 D6:1 G6:4 F#6 E6 D6 B5 | C#6:6 A5 F#5:4 A5:4 | D6:6 C#6 B5:4 F#5:4
      G5 B5 D6 G6 F#6:4 E6:4 | E6 C#6 A5 C#6 E6:4 A6:4 | F#6:6 E6 D6:8 | D5 A5 D6 F#6 D6:4 .:4` },
  ending: { bpm: 112, lead: "pulse", bass: "walk", arp: "sparkle", drums: "groove", vol: 0.95, pad: 0.9, echo: 0.45,
    chords: "D A Bm F#m G D G A D A Bm F#m G A D D",
    notes: `F#5:6 E5 D5:4 F#5:4 | A5:6 F#5 E5:4 C#5:4 | D5:6 F#5 B5:4 A5:4 | A5:8 F#5:4 .:4
      G5:6 B5 D6:4 B5:4 | A5:6 F#5 D5:4 F#5:4 | G5:4 F#5:4 E5:4 B4:4 | C#5:4 E5:4 A5:4 .:4
      D6:6 C#6 A5:4 F#5:4 | E6:6 C#6 A5:4 E5:4 | D6:6 B5 F#5:4 B5:4 | C#6:4 A5:4 F#5:4 C#5:4
      B5:4 A5:4 G5:4 D5:4 | E5 A5 C#6 E6 C#6:4 A5:4 | D6:12 .:4 | D5 F#5 A5 D6 F#6:4 .:4` },
  bsod: { bpm: 62, lead: "triangle", bass: "root", arp: "none", drums: "none", vol: 0.9, pad: 0.7, echo: 0.5,
    chords: "Em Cm Em B",
    notes: `B4:4 G4:4 E4:4 G4:4 | C5:6 Eb5 G4:8 | B4:4 E5:4 D#5:4 E5:4 | F#5:6 D#5 B4:4 .:4` },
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
