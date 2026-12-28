# Byte Size Ver. 1.0: game design

## Idea

Something has got into the computer, and the only file small enough to be overlooked is Byte. The game is a run-and-gun platformer with a world map. It should feel quick, fair and a bit silly: every joke is a computer joke, and every danger shows itself before it hurts.

## Progress

Play a level, take bytes and chips back to the upgrade shop, beat the boss, watch Byte evolve, move to the next world. Disks, secrets, bonus rooms and warps are for players who look around.

| After boss | Form | New ability |
| --- | --- | --- |
| Start | Byte | Runs, jumps and shoots |
| 1 | Kilobyte | **Data Slam:** press down in the air to pound the ground and smash blocks |
| 2 | Megabyte | **RGB Magnet:** pickups fly towards you |
| 3 | Gigabyte | **Heat Sink:** weapon energy recharges twice as fast |
| 4 | Terabyte | **Self-Repair:** worn armor slowly patches itself |

All levels can be finished as a plain Byte with no upgrades. That matters because warps let players skip bosses, and with them evolutions. Skipped bosses must still be beaten before The Master Virus opens.

## Worlds and levels

| World | Levels | Main ideas |
| --- | --- | --- |
| 1 Motherboard Mayhem | Welcome to the Motherboard, Circuit City, Capacitor Canyon, The Overclocked Factory, The Virus Nest | Basics, moving platforms, fans and climbing, crushers, ambushes |
| 2 RAM Rampage | Memory Lane, Cache Me If You Can, The Data Stream, RAM Rush, Memory Overload | Vanishing blocks, switches and gates, streams that carry you, a chase, a climb above rising data |
| 3 Graphics Card Galaxy | Pixel Plains, Shader Showdown, Rendering Rapids, GPU Overdrive, The Artifact Zone | Springs, color-switched blocks, rides over water, giant fans, floors that fall |
| 4 CPU Core Chaos | Core Command, Heat Sink Highway, Logic Gate Labyrinth, Overclocked, Critical Temperature | Flames, fast enemies, a maze, crushers in rhythm, a climb above rising heat |
| 5 Hard Drive Hell | The Storage Sector, File System Frenzy, Recycle Bin Run, Firewall Fortress, The Final Download | Spinning platters, folders with doors, a second chase, a fortress, everything at once |

Every level has three disks, at least one secret and checkpoints. Each world also has a hidden bonus room (Silicon Valley, Lucky RAM Dip, Pixel Rain, Overclock Sprint, The Temp Folder) and a warp door to the Backdoor Lounge, which offers a choice of two other worlds.

| World | Bonus door in | Warp door in | Leads to world |
| --- | --- | --- | --- |
| 1 | Level 2 | Level 4 | 2 or 3 |
| 2 | Level 3 | Level 2 | 3 or 4 |
| 3 | Level 1 | Level 4 | 4 or 5 |
| 4 | Level 2 | Level 3 | 5 or 1 |
| 5 | Level 3 | Level 1 | 1 or 3 |

## Bosses

Each attack starts with a visible and audible warning. Health and attacks are in `js/bosses.js`.

| Boss | Health | Phases | Attacks |
| --- | --- | --- | --- |
| Trojan Horse | 80 | 3 | Charges, leaps, spits bugs, drops suspicious gifts |
| Email Scam | 115 | 3 | Envelopes, falling notices, phishing hooks, junk mail |
| Binary Code | 150 | 3 | Columns of digits, walls with gaps, splitting shots, spirals |
| H.I.V. - Hacker-Infected Virus | 200 | 4 | Laser lanes, corrupted floor, dashes, summoned bugs, new platforms |
| The Master Virus | 330 | 4 | Borrows from every boss, plus a screen wipe |

## Enemies

34 kinds in five groups:

- **Bugs (9):** crawler, flying, armored, jumping, exploding, glitch, electric, giant, swarm
- **Viruses (8):** basic, speed, encrypted, splitting, flying, data, shield, heavy
- **Junk mail (5):** flying envelope, spam bot, notification, mail bomb, attachment
- **Glitches (4):** dead pixel, lag ghost, null pointer, screen tear
- **Bad software (8):** pop-up window, corrupted file, malware drone, broken USB device, rogue application, firewall breaker, error message, zombie process

Jumping on an enemy works unless it's spiky.

### Attacks

Every enemy can hurt from a distance or with a move of its own. Most shooters stop, charge a glow for about half a second and then fire; the rest follow their own rhythm. Rules that keep it fair:

- Those that charge take turns, at least 24 frames apart, and need to see the player.
- Nobody shoots from off the screen, also on a narrow phone.
- Hitting a small enemy while it charges cancels its shot.
- Bombs, mines and spores can be shot down.
- They shoot more often, and shots fly faster, in later worlds. Boss helpers shoot half as often.
- Shots give no points, so the highest possible score stays the same.

| Enemy | Attack | Enemy | Attack |
| --- | --- | --- | --- |
| Crawler | Lobbed acid | Shield virus | Throws its shield, which comes back. No shield until then |
| Flying bug | Stinger | Heavy virus | Fan of five, then two spores |
| Armored bug | Three rivets, or a charge up close | Attachment | Paper clip that bounces off walls |
| Jumping bug | Spits at the top of its jump | Dead pixel | Burst of four pixels |
| Exploding bug | Throws a bomb | Lag ghost | Three shots that hang, then fly |
| Glitch bug | Two weaving shards | Null pointer | Fan of cursors after its dash |
| Electric bug | Shock ring and sparks along the floor | Screen tear | Two tall strips. Jump over them |
| Giant bug | Three globs, and shockwaves | Pop-up window | Three close buttons |
| Bug swarm | Darts, one bug at a time | Broken USB | Two sparks, or a rush |
| Basic virus | Spore that follows slowly | Firewall breaker | Two fireballs, or a flame up close |
| Speed virus | Leaves mines on its dash | Zombie process | Throws a bone |
| Encrypted virus | Three keys | Splitting virus | Two aimed drops |
| Flying virus | Three feathers, and a dive | Data virus | Three data blocks |

The exploding bug and the mail bomb light their fuse close to the player. After the explosion a smoking heap is left, and about two and a half seconds later they have rebuilt themselves. The heap is harmless and can't be shot. Shooting them, or catching them in another explosion, removes them for good, with one last bang. In boss fights they don't come back.

The flying envelope, spam bot, notification, mail bomb, corrupted file, drone, rogue application and error message keep the attacks they had.

## Armor

Nobody starts a level with armor, whatever they own. It has to be found:

- **Firewall patch:** one segment. Also dropped by a few enemies and by some bosses.
- **Firewall armor:** fills every segment. One in each level, a little off the shortest way, and one in each boss arena.
- Checkpoints give a heart and energy, not armor. After a restored checkpoint armor is back to zero, and the pickups are back in their places.
- The Thicker Firewall upgrade and armor pieces raise how many hits armor blocks. Auto-Patch and Self-Repair only work while at least one segment is left.

## Weapons

| Weapon | Found in | Energy per shot | Use |
| --- | --- | --- | --- |
| AV Blaster | Start | None | Works everywhere |
| Firewall Burst | Level 3 | 7 | Close range, wide |
| Data Beam | Level 8 | 9 | Goes through a whole line of enemies |
| Malware Buster | Level 13 | 5 | Hold to charge a huge blast |
| Binary Cannon | Level 18 | 2.4 | Fast shots that home in |

Energy refills by itself, so a special weapon is never lost for good. Finishing a weapon's level unlocks it even when the player missed it.

## Upgrades

15 upgrades with 35 steps in four groups: Health, Firewall, AV Gun and Movement. The first steps cost only Byte Points. Strong ones also need silicon chips. The levels and bonus rooms hold 21 chips, first boss wins give 10 more, and each rematch gives 2. All steps together cost about 59,000 Byte Points. Collecting everything once earns about 4,000 in World 1, 13,500 by the end of World 3 and 25,000 in the whole game, so players have to choose.

## Points

| For | Points |
| --- | --- |
| Small, medium, large, special enemy | 100, 250, 500, 750 |
| Byte, gem | 25, 250 |
| Level cleared | 1,000 |
| Time bonus | up to 1,500 |
| No damage | 2,000 |
| Boss | 5,000 |
| Once only: disk, all three disks, secret | 1,000, 1,500, 500 |
| Once only: bonus room, warp, world restored | 2,500, 1,500, 10,000 |

The total is the best run of every level plus the one-time rewards. The most anyone can reach is 544,025.

## Fairness

- A jump still works a moment after leaving a ledge or slightly before landing.
- After a hit there are 1.5 seconds without damage.
- Falling into a hole costs one heart and puts the player back on safe ground.
- Disks, chips, upgrades and weapons are kept even when a level isn't finished.
- The game adds hints for new controls. They can be turned off, like shake and flashes.
