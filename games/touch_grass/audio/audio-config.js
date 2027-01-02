// Which sound files the game plays. Everything here is optional: while an entry is empty (''), the game makes that
// sound or song itself. How to add files is explained in README.md in this folder.

// Music. A name of a file in audio/music/, or a list of names that play one after the other.
export const TRACKS = {
  menu: '', // main menu, workshop and leaderboards
  zen: '', // Zen Mode
  timed: '', // Timed Mode
};

// Sounds that go on and on. Files in audio/ambience/. They have to loop without a gap.
export const LOOPS = {
  wind: '',
  rain: '',
  snow: '', // the hush of falling snow
  grass: '', // blades brushing past while the robot moves
  ufo: '', // the hum of the flying saucers in Zen Mode
};

// Short sounds. Files in audio/sfx/. A list of names plays a random one each time.
export const SOUNDS = {
  step: '', // foot in the grass
  stone: '', // foot on a stone path
  servo: '', // the robot's joints
  jump: '',
  land: '',
  roll: '',
  touch: '', // hands reach into the grass
  point: '', // a floating number appears
  golden: '', // a golden tuft is found
  goldenDone: '', // and used up
  thunder: '',
  tick: '', // the last ten seconds
  finish: '', // time is up
  record: '', // a new best score
  start: '',
  click: '',
  back: '',
  buy: '',
  deny: '',
  ufoArrive: '', // flying saucers come in (Zen Mode)
  ufoFound: '', // one of them shines on the robot
  ufoLeave: '', // and they shoot away again

  // The robot's gags in the main menu
  toot: '', // a small one
  squeak: '', // a tiny one
  fart: '', // all the others. A file here also replaces the tune he plays with them
  blast: '', // lift-off
  balloon: '', // the air rushes out
  wind: '', // a silent one
  burp: '',
  hic: '',
  ah: '', // ah... ah...
  sneeze: '',
  giggle: '',
  kiss: '',
  whistle: '',
  snore: '',
  sleep: '', // the battery is empty
  wake: '', // and full again
  dizzy: '',
  boing: '',
  pop: '',
  bonk: '',
  squish: '',
  quack: '',
  strum: '', // guitar
  tada: '',
  up: '', // something flies up
  down: '', // and down again
};

// How loud each file plays, 1 = as it is. Only needed when a file is too loud or too quiet.
export const LEVELS = { zen: 1 };
