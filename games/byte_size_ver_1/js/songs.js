/*
 * The soundtrack, written as notes and played by the synthesizer in audio.js. All tunes are original.
 * One bar is 16 steps. lead: note[octave]:steps ("." rests, no number means 2 steps). chords: one per
 * bar. Bass, arpeggio and drums are patterns that follow the chords.
 */
export const SONGS = {
  menu: {
    bpm: 132, lead: "square", bass: "walk", arp: "up", drums: "pop", vol: 1,
    chords: "C G Am F C G F G Am F C G Am F G G",
    notes: `E5:3 D5:1 C5 G4 C5:4 D5 E5 | D5:3 C5:1 B4 G4 D5:6 . | C5:3 B4:1 A4 E4 A4:4 B4 C5 | A4:3 G4:1 F4 A4 C5:6 .
      E5:3 D5:1 C5 G4 E5:4 F5 G5 | G5:3 F5:1 E5 D5 B4:4 G4:4 | A4 C5 F5:4 E5 D5 C5:4 | D5:6 B4 G4:4 . .
      A5:4 E5 C5 A4:4 B4 C5 | A5:4 F5 C5 A4:4 C5 F5 | G5:4 E5 C5 G4:4 C5 E5 | D5:4 B4 G4 D5:4 E5 F5
      E5 A5 G5 E5 C5:4 E5:4 | F5 A5 G5 F5 C5:4 A4:4 | B4 D5 G5:4 F5 D5 B4:4 | G4 A4 B4 C5 D5 E5 F5 G5`,
  },
  map: {
    bpm: 108, lead: "triangle", bass: "root", arp: "roll", drums: "soft", vol: 0.9,
    chords: "F Dm Bb C F Dm Gm C",
    notes: `C5:4 A4 F4 A4:4 C5:4 | D5:4 C5 A4 F4:8 | D5:4 Bb4 F4 Bb4:4 D5:4 | C5:8 G4:4 .:4
      F5:4 C5 A4 C5:4 F5:4 | E5:4 D5 A4 D5:8 | Bb4 D5 G5:4 F5 D5 Bb4:4 | C5:4 E5:4 G5:4 .:4`,
  },
  world1: {
    bpm: 142, lead: "square", bass: "bounce", arp: "up", drums: "pop", vol: 1,
    chords: "G D Em C G D C D Em Bm C G Am Em C D",
    notes: `B4 D5 G5 D5 B4 D5 G4:4 | A4 D5 F#5 D5 A4:4 D5:4 | B4 E5 G5 E5 B4 E5 G4:4 | C5 E5 G5 E5 C5:4 . .
      B4 D5 G5 A5 B5:4 G5:4 | A5:3 G5:1 F#5 D5 A4:4 D5:4 | E5 E5 D5 C5 E5:4 G5:4 | F#5 E5 D5 A4 D5:6 .
      G5:3 F#5:1 E5 B4 G4:4 E5:4 | F#5:3 E5:1 D5 B4 F#4:4 D5:4 | E5 D5 C5 E5 G5:4 E5:4 | D5 B4 G4 B4 D5:4 . .
      C5 E5 A5 G5 E5 C5 A4:4 | B4 E5 G5 F#5 E5 B4 G4:4 | C5 D5 E5 G5 A5:4 G5:4 | F#5 G5 A5 F#5 D5:4 . .`,
  },
  world2: {
    bpm: 152, lead: "square", bass: "pump", arp: "fast", drums: "dance", vol: 0.95,
    chords: "Dm Bb F C Dm Bb Gm A Dm C Bb F Gm Dm A A",
    notes: `D5:3 F5:3 A5 G5:3 F5:3 E5 | D5:3 F5:3 Bb5 A5:6 . | C5:3 F5:3 A5 G5:3 F5:3 C5 | E5:3 G5:3 C5 E5:6 .
      D5:3 F5:3 A5 C6:3 A5:3 F5 | Bb5:3 A5:3 F5 D5:6 . | G5:3 Bb5:3 D5 G5:3 F5:3 D5 | E5:3 C#5:3 A4 E5:6 .
      A5:1 .:1 A5:1 .:1 F5 D5 A5:4 G5 F5 | G5:1 .:1 G5:1 .:1 E5 C5 G5:4 F5 E5 | F5:1 .:1 F5:1 .:1 D5 Bb4 F5:4 E5 D5 | C5:4 F5:4 A5:4 C6:4
      Bb5 A5 G5 F5 D5:4 G5:4 | A5 G5 F5 E5 D5:4 F5:4 | E5 F5 G5 E5 C#5 E5 A4:4 | A4 C#5 E5 G5 A5:4 . .`,
  },
  world3: {
    bpm: 124, lead: "triangle", bass: "root", arp: "sparkle", drums: "groove", vol: 1.05,
    chords: "F Em Dm C Bb F G C F Am Bb C Dm Bb C C",
    notes: `A5:6 G5 E5:4 C5:4 | B4:6 D5 G5:8 | A5:6 F5 D5:4 A4:4 | C5:4 D5:4 E5:4 G5:4
      F5:6 D5 Bb4:4 D5:4 | C5:6 F5 A5:8 | B5:6 G5 D5:4 G5:4 | C6:8 G5:4 .:4
      C6:3 A5:3 F5 C5:4 F5:4 | B5:3 A5:3 E5 C5:4 E5:4 | D6:3 Bb5:3 F5 D5:4 F5:4 | E5:4 G5:4 C6:4 E6:4
      D6 C6 A5 F5 D5:4 F5:4 | D6 C6 Bb5 F5 D5:4 F5:4 | E5 G5 C6 G5 E5 G5 C5:4 | D5 E5 G5 C6 E6:4 . .`,
  },
  world4: {
    bpm: 158, lead: "sawtooth", bass: "gallop", arp: "fast", drums: "rock", vol: 0.85,
    chords: "Em Em C D Em Em Am B Em G D Am C G B B",
    notes: `E5:3 E5:1 G5 E5 B4:4 E5:4 | F#5:3 G5:1 F#5 E5 D5:4 B4:4 | C5:3 E5:1 G5 E5 C5:4 G5:4 | F#5:3 E5:1 D5 F#5 A5:4 . .
      E5:3 E5:1 G5 B5 A5:4 G5:4 | F#5 G5 A5 G5 F#5 E5 D5 B4 | C5 E5 A5 G5 E5:4 C5:4 | D#5 F#5 B5 A5 F#5:4 . .
      B5:4 G5 E5 B5:4 A5 G5 | D6:4 B5 G5 D5:4 G5:4 | A5:4 F#5 D5 A5:4 G5 F#5 | E5:4 A5 C6 B5 A5 E5:4
      G5 E5 C5 E5 G5:4 C6:4 | B5 G5 D5 G5 B5:4 D6:4 | D#6:4 B5 F#5 D#5:4 F#5:4 | B4 D#5 F#5 A5 B5:4 . .`,
  },
  world5: {
    bpm: 146, lead: "square", bass: "pump", arp: "roll", drums: "rock", vol: 0.95,
    chords: "Cm Cm Ab G Cm Eb Fm G Ab Bb Cm Cm Ab Fm G G",
    notes: `C5:4 G4 C5 Eb5:4 D5 C5 | G5:4 F#5 G5 Eb5:4 C5:4 | Ab5:4 G5 Eb5 C5:4 Eb5:4 | D5:4 B4 G4 D5:6 .
      C5:4 G4 C5 Eb5:4 G5:4 | Bb5:4 G5 Eb5 G5:4 Bb5:4 | Ab5 G5 F5 Eb5 F5:4 C5:4 | B4 D5 G5 F5 D5:4 . .
      C6:3 Ab5:3 Eb5 C6:3 Bb5:3 Ab5 | D6:3 Bb5:3 F5 D6:3 C6:3 Bb5 | Eb6:4 D6 C6 G5:4 Eb5:4 | C5 Eb5 G5 C6 B5 G5 Eb5 C5
      Ab5:4 C6 Ab5 Eb5:4 Ab5:4 | F5:4 Ab5 F5 C5:4 F5:4 | G5 F5 D5 B4 G4 B4 D5 F5 | G5:6 F#5 G5:4 . .`,
  },
  boss: {
    bpm: 168, lead: "sawtooth", bass: "gallop", arp: "fast", drums: "rock", vol: 0.85,
    chords: "Am Am F E Am G F E Dm Am Bb E Am F E E",
    notes: `A4 A4 C5 A4 E5 A4 C5 A4 | A4 A4 D#5 A4 D5 A4 C5 B4 | F5:4 E5 C5 A4:4 C5:4 | B4 G#4 E5 B4 G#5:4 . .
      A5 A5 G5 E5 C5 E5 A5:4 | B5 B5 A5 G5 D5 G5 B5:4 | C6 B5 A5 F5 C5 F5 A5:4 | G#5 A5 B5 G#5 E5:4 . .
      F5:3 D5:1 A5 F5 D5:4 F5:4 | E5:3 C5:1 A5 E5 C5:4 E5:4 | D5:3 Bb4:1 F5 D5 Bb5:4 F5:4 | E5 F5 G#5 B5 E6:4 . .
      A5:1 .:1 A5:1 .:1 C6 A5 E5 A5 D#6 A5 | A5:1 .:1 A5:1 .:1 C6 A5 F5 A5 C6 A5 | B5 G#5 E5 G#5 B5 D6 C6 B5 | G#5:4 E5:4 B4:4 . .`,
  },
  final: {
    bpm: 178, lead: "sawtooth", bass: "gallop", arp: "roll", drums: "rock", vol: 0.88,
    chords: "Dm Bb Gm A Dm Bb C A Dm F Eb A Gm Dm A A",
    notes: `D5 F5 A5 D6 A5 F5 D5 F5 | D5 F5 Bb5 D6 Bb5 F5 D5 F5 | G5 Bb5 D6:4 C#6 D6 Bb5 G5 | A5:4 E5 C#5 A4:4 . .
      D6:3 C6:1 A5 F5 D5:4 A5:4 | D6:3 C6:1 Bb5 F5 D5:4 Bb5:4 | E6:3 D6:1 C6 G5 E5:4 C6:4 | C#6 E6 A5 C#6 E6:4 . .
      F6:4 E6 D6 A5:4 D6:4 | F6:4 C6 A5 F5:4 C6:4 | Eb6:4 Bb5 G5 Eb5:4 Bb5:4 | C#6:4 A5 E5 C#6:4 E6:4
      D6 Bb5 G5 Bb5 D6 G6 F6 D6 | D6 A5 F5 A5 D6 F6 E6 D6 | C#6 D6 E6 C#6 A5 C#6 E5 A5 | A4 C#5 E5 G5 A5 C#6 E6 G6`,
  },
  bonus: {
    bpm: 172, lead: "square", bass: "bounce", arp: "up", drums: "pop", vol: 0.95,
    chords: "C F G C Am Dm G C",
    notes: `G5 E5 C5 E5 G5 E5 C5:4 | A5 F5 C5 F5 A5 F5 C5:4 | B5 G5 D5 G5 B5 D6 B5 G5 | C6:4 G5:4 E5:4 . .
      A5 A5 E5 C5 A5 A5 E5 C5 | D5 F5 A5 F5 D5 F5 A5 D6 | B5 A5 G5 F5 D5 E5 F5 G5 | C6 G5 E5 G5 C5:4 . .`,
  },
  intro: {
    bpm: 92, lead: "triangle", bass: "root", arp: "sparkle", drums: "none", vol: 0.9,
    chords: "Am F C G Am F Dm E",
    notes: `A4:8 E5:4 C5:4 | A4:8 C5:4 F5:4 | E5:8 G4:4 C5:4 | D5:12 .:4
      A5:8 G5:4 E5:4 | F5:8 E5:4 C5:4 | D5:6 E5 F5:4 A5:4 | G#5:8 E5:4 .:4`,
  },
  bsod: {
    bpm: 66, lead: "triangle", bass: "root", arp: "none", drums: "none", vol: 0.8,
    chords: "Am Em F E",
    notes: `E5:4 D5:4 C5:4 B4:4 | B4:8 G4:4 .:4 | A4:4 C5:4 B4:4 A4:4 | G#4:12 .:4`,
  },
  // While Byte changes: it keeps climbing
  evolve: {
    bpm: 156, lead: "sawtooth", bass: "pump", arp: "fast", drums: "rock", vol: 0.8,
    chords: "Dm Dm Bb C Dm F Gm A",
    notes: `D5 A4 D5 F5 E5 D5 A4:4 | D5 A4 D5 F5 A5:4 G5:4 | F5 D5 F5 Bb5 A5 F5 D5:4 | G5 E5 G5 C6 Bb5 G5 E5:4
      A5 F5 A5 D6 C6 A5 F5:4 | C6 A5 C6 F6 E6 C6 A5:4 | D6 Bb5 G5 Bb5 D6:4 G6:4 | E6 C#6 A5 C#6 E6 G6 A6:4`,
  },
  evolved: {
    bpm: 144, lead: "square", bass: "gallop", arp: "up", drums: "rock", vol: 0.92,
    chords: "C G Am F C G F G",
    notes: `C5:3 E5:1 G5:4 C6:6 B5 | D6:4 B5:4 G5:8 | C6:3 B5:1 A5:4 E5:4 A5:4 | A5:3 G5:1 F5 A5 C6:8
      E6:4 D6 C6 G5:4 C6:4 | D6:3 C6:1 B5 D6 G6:8 | F6:4 E6 D6 C6:4 A5:4 | B5 C6 D6 E6 G6:4 . .`,
  },
  ending: {
    bpm: 118, lead: "square", bass: "walk", arp: "sparkle", drums: "groove", vol: 1,
    chords: "C G Am Em F C F G C G Am F C G C C",
    notes: `G5:6 E5 C5:4 E5:4 | D5:6 B4 G4:4 D5:4 | C5:6 E5 A5:4 G5:4 | E5:8 B4:4 .:4
      F5:6 A5 C6:4 A5:4 | G5:6 E5 C5:4 E5:4 | F5:4 E5:4 D5:4 A4:4 | B4:4 D5:4 G5:4 .:4
      C6:6 B5 G5:4 E5:4 | D6:6 B5 G5:4 D5:4 | C6:6 A5 E5:4 A5:4 | A5:4 G5:4 F5:4 C5:4
      E5:4 G5:4 C6:4 E6:4 | D6:4 B5:4 G5:4 B5:4 | C6:12 .:4 | C5 E5 G5 C6 E6:4 .:4`,
  },
};

// ---------------------------------------------------------------- Reading the notes
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteNumber(n) { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return m ? SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (+m[3] + 1) * 12 : null; }
export function chord(name) { const m = /^([A-G])(#|b)?(m)?$/.exec(name), root = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 36; return [root, root + (m[3] ? 3 : 4), root + 7]; }
export function compile(song) {
  const chords = song.chords.split(" ").map(chord), steps = chords.length * 16, lead = Array(steps).fill(null);
  let at = 0;
  for (const tok of song.notes.replace(/\|/g, " ").split(/\s+/).filter(Boolean)) { const [n, l] = tok.split(":"), len = +(l || 2); if (n !== ".") lead[at] = { n: noteNumber(n), len }; at += len; }
  return { ...song, wave: song.lead, chords, steps, lead, written: at };
}
