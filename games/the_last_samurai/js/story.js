// Narrative text: chapter openings, hidden scroll lore and the ending.
export const PROLOGUE = [
  'Autumn, in the last years of the warring clans.',
  'Hiroshi Kage returns from the mountain shrine to the village of Kagemura, where he was born.',
  'Smoke rises from the valley. The banners of the Akuma clan fly over the rooftops.',
  'His home is burning.',
];

export const CHAPTERS = {
  1: { intro: PROLOGUE, outro: [
    'There were too many of them.',
    'Hiroshi escapes through the village gate as Kagemura burns behind him.',
    'Kneeling in the ashes at the edge of the forest, he makes an oath:',
    '"Lord Akuma. I will find you. For every home you burned, I will not rest."',
  ] },
  2: { intro: ['The Akuma clan sends shadows after the one who escaped.', 'The bamboo forest of Takebayashi whispers with hidden blades.'], outro: ['The Shadow Assassin falls.', 'On her body, a letter sealed with a crimson hand: "The pass must be taken before the snow."'] },
  3: { intro: ['A forgotten temple guards the old mountain road.', 'Its monks are gone. Akuma\'s armoured guards have taken their place.'], outro: ['In the temple archive Hiroshi finds maps of every village in the valley.', 'Kagemura is circled in red. So are all the others.'] },
  4: { intro: ['The Frozen Pass. The only road north to the capital.', 'Whoever holds it holds the whole province.'], outro: ['The Iron Warlord kneels in the snow.', '"You think this was about your village? Fool. Akuma marches on the capital itself."'] },
  5: { intro: ['Beyond the pass lie the golden rice fields of Akagawa.', 'Akuma\'s army has set them alight to starve the valley.'], outro: ['The fields still burn, but the farmers have fled to safety.', 'Hiroshi follows the army\'s tracks toward a village that shows no lights at all.'] },
  6: { intro: ['The Village of Shadows. Rain. Silence. Red lanterns.', 'Move carefully. Unaware enemies fall to a single strike from behind.'], outro: ['The Crimson Blade was Ren, Hiroshi\'s sword-brother from the mountain shrine.', 'With his last breath: "I opened the gate of Kagemura for them. Forgive me... the regent paid Akuma to burn it all."'] },
  7: { intro: ['The palace garden of the regent who betrayed the valley.', 'Beauty hides traps, and the regent\'s elite guard.'], outro: ['The regent has already fled to Akuma\'s fortress.', 'Among the cherry blossoms, Hiroshi finds his clan\'s ancestral blade, stolen years ago.'] },
  8: { intro: ['The Fortress of Ashes, stronghold of the Akuma clan.', 'Its gates are guarded by the Dragon General.'], outro: ['The Dragon General falls, and the fortress begins to burn.', 'From the highest tower, a horn sounds. Lord Akuma is waiting.'] },
  9: { intro: ['The Path of Vengeance climbs toward Akuma\'s final keep.', 'The mountain is littered with the weapons of the fallen.'], outro: ['The storm gathers over the last fortress.', 'Hiroshi remembers why he lifted the sword in the first place. Not for revenge. For those who could not.'] },
  10: { intro: ['The courtyard of Lord Akuma.', 'Lightning tears the sky. One samurai remains.'], outro: [] },
};

export const ENDING = [
  'Lord Akuma falls to his knees. His blade lies broken on the stones.',
  'Hiroshi raises his sword... and lowers it.',
  '"Revenge would make me you. Live, and answer to the people you wronged."',
  'The storm breaks. For the first time in a long while, the sun rises over the valley.',
  'The villages will be rebuilt. The clans will remember the name Kage.',
  'And somewhere, a samurai finally rests.',
];

// Three hidden scrolls per level.
export const SCROLLS = {
  1: [
    { title: 'Mother\'s Letter', text: 'Hiroshi, the persimmons are ripe. Come home before the first frost. Your father\'s sword still waits above the hearth.' },
    { title: 'Village Ledger', text: 'Rice tax paid in full to the regent. Strange: his men counted our gates and our guards, not the rice.' },
    { title: 'A Child\'s Drawing', text: 'A crooked samurai with a red headband, a big sun and the words: "Big brother Hiroshi protects us."' },
  ],
  2: [
    { title: 'Ninja Orders', text: 'The survivor must not reach the pass. Use the bamboo. He cannot watch every shadow.' },
    { title: 'Shrine Prayer', text: 'Spirits of the bamboo grove, bend but never break. Teach us to do the same.' },
    { title: 'Woodcutter\'s Warning', text: 'Do not walk the forest at dusk. The stalks whisper names, and the names answer.' },
  ],
  3: [
    { title: 'Abbot\'s Journal', text: 'Armoured men came for the maps. We hid the bells\' secret: three rings open the inner sanctum.' },
    { title: 'Temple Sutra', text: 'Anger is a blade with no handle. Whoever grips it is cut first.' },
    { title: 'Monk\'s Last Words', text: 'They wear the crest of a crimson hand. Someone high in the capital pays them well.' },
  ],
  4: [
    { title: 'Supply Manifest', text: 'Two hundred spears, sixty bows, forty barrels of black powder. Destination: the capital road.' },
    { title: 'Frozen Diary', text: 'Day nine. The Iron Warlord makes us march at night. Three more men lost to the cold.' },
    { title: 'Cave Painting', text: 'Old pictures on the cave wall: a lone swordsman facing a horned giant beneath a red moon.' },
  ],
  5: [
    { title: 'Farmer\'s Plea', text: 'Take the rice, take the oxen. Only spare the children. We have nothing left to give.' },
    { title: 'Battle Plan', text: 'Burn the fields at sunset. Smoke will hide the march. The sumo brothers hold the bridge.' },
    { title: 'Torn Banner', text: 'A banner of the old Kage clan, kept hidden in a barn. The thread is faded but the crest is clear.' },
  ],
  6: [
    { title: 'Ren\'s Letter', text: 'Brother, if you read this, I am already lost. I did it for my mother\'s life. It was not worth it.' },
    { title: 'Night Watch Roster', text: 'Patrols every quarter hour. Never walk alone after the lanterns are lit.' },
    { title: 'Prayer Strip', text: 'May the rain wash away what we have done in this village.' },
  ],
  7: [
    { title: 'Regent\'s Contract', text: 'Lord Akuma will clear the valley villages. In return, the regent names him shogun. Sealed in red.' },
    { title: 'Gardener\'s Note', text: 'The old tea house is sealed now. The master hid something precious behind its walls.' },
    { title: 'Haiku', text: 'Petals on the blade / even the sharpest steel / cannot cut the spring.' },
  ],
  8: [
    { title: 'Dragon General\'s Oath', text: 'I serve the strongest. Today, that is Akuma. Tomorrow, it may be whoever ends him.' },
    { title: 'Quartermaster\'s Log', text: 'Arrows short. Gate timbers cracked. The prisoners in the east tower are to be moved at dawn.' },
    { title: 'Prisoner\'s Scratches', text: 'Kagemura. Akagawa. Takebayashi. Seventeen villages. Seventeen lines on the wall.' },
  ],
  9: [
    { title: 'A Fallen Soldier\'s Letter', text: 'If I die on this mountain, tell my son his father was a fool who followed the wrong lord.' },
    { title: 'Mountain Shrine Tablet', text: 'Those who climb for vengeance find only fog. Those who climb for others find the summit.' },
    { title: 'Akuma\'s Decree', text: 'Any who speak the name Kage will be put to the sword. The clan must be forgotten.' },
  ],
  10: [
    { title: 'Akuma\'s Childhood Poem', text: 'Once I too had a village. It burned, and no one came. So now I am the fire.' },
    { title: 'The Regent\'s Confession', text: 'I sold the valley for a title. Let whoever finds this know: the fault was mine.' },
    { title: 'Kage Clan Creed', text: 'The blade protects. The blade does not hunger. When the blade hungers, sheathe it.' },
  ],
};

export const CREDITS = [
  ['Game design, code and art', 'Built for Gaby\'s Arcade'],
  ['Engine', 'Three.js (MIT licence)'],
  ['Models and effects', 'Made in Blender and Art Motion Studio'],
  ['People and surfaces', 'Built on free CC0 work by MakeHuman and Poly Haven'],
  ['Music', 'Procedural Japanese-inspired score, generated live with the Web Audio API'],
  ['Sound', 'Synthesized in the browser, no samples'],
  ['Story', 'Hiroshi Kage and every character in this game are original'],
];
