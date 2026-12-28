# Byte Size Ver. 1.0: game design

## Idea

Something has got into the computer, and the only file small enough to be overlooked is Byte. The game is a run-and-gun platformer with a world map. It should feel quick, fair and a bit silly: every joke is a computer joke, and every danger shows itself before it hurts.

## Progress

Play a level, take bytes and chips back to the upgrade shop, beat the boss, evolve, move to the next world. Disks, secrets, bonus rooms and warps are for players who look around.

| After boss | Form | New ability |
| --- | --- | --- |
| Start | Byte | Runs, jumps and shoots |
| 1 | Kilobyte | **Data Slam:** press down in the air to pound the ground and smash blocks |
| 2 | Megabyte | **RGB Magnet:** pickups fly towards you |
| 3 | Gigabyte | **Heat Sink:** weapon energy recharges twice as fast |
| 4 | Terabyte | **Self-Repair:** the firewall slowly patches itself |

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

15 upgrades with 35 steps in four groups: Health, Firewall, AV Gun and Movement. The first steps cost only Byte Points. Strong ones also need silicon chips. The levels and bonus rooms hold 21 chips, first boss wins give 10 more, and each rematch gives 2.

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
