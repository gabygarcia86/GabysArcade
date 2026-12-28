/*
 * Where the armor lies. Players start every level without any, so each level has a full suit
 * ("armor", fills the firewall) near the middle and a firewall patch ("shield", one segment) later
 * on, unless it already had one. Most are a small step off the shortest way.
 *
 * build-maps.mjs adds these at the END of each level's objects, and new ones must stay at the end:
 * saved games remember chips, hearts and secrets by their place in that list.
 *   "level id": [[kind, column, row], ...]   or   ["sign", column, floor row, text]
 */
export const ARMOR = {
  "01": [["sign", 19, 22, "You start every level without ARMOR. Pick up firewall bricks: each one stops a hit!"], ["shield", 23, 21], ["armor", 78, 23], ["shield", 135, 17]],
  "02": [["armor", 110, 17], ["shield", 145, 27]],
  "03": [["armor", 49, 33], ["shield", 129, 23]],
  "04": [["armor", 115, 22], ["shield", 158, 15]],
  "05": [["armor", 85, 22], ["shield", 138, 19]],
  "06": [["armor", 81, 21], ["shield", 163, 8]],
  "07": [["armor", 100, 23], ["shield", 136, 41]],
  "08": [["armor", 154, 21]],
  "09": [["armor", 83, 19], ["shield", 172, 17]],
  "10": [["armor", 28, 71], ["shield", 11, 27]],
  "11": [["armor", 84, 25], ["shield", 156, 21]],
  "12": [["armor", 78, 27], ["shield", 143, 25]],
  "13": [["armor", 64, 9], ["shield", 168, 21]],
  "14": [["armor", 78, 40], ["shield", 130, 33]],
  "15": [["armor", 105, 24], ["shield", 146, 21]],
  "16": [["armor", 88, 21]],
  "17": [["armor", 90, 15], ["shield", 186, 14]],
  "18": [["armor", 55, 27], ["shield", 108, 47]],
  "19": [["armor", 84, 22], ["shield", 203, 14]],
  "20": [["armor", 56, 59], ["shield", 18, 36]],
  "21": [["armor", 64, 14], ["shield", 154, 20]],
  "22": [["armor", 60, 33], ["shield", 117, 55]],
  "23": [["armor", 113, 17]],
  "24": [["armor", 107, 29], ["shield", 162, 11]],
  "25": [["armor", 119, 8], ["shield", 205, 16]],
  // On the platforms: worth the climb, risky to fetch in the middle of a fight
  boss_1: [["armor", 17, 7]],
  boss_2: [["armor", 13, 7]],
  boss_3: [["armor", 17, 10]],
  boss_4: [["armor", 12, 6]],
  boss_5: [["armor", 12, 7]],
};
