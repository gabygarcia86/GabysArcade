/*
 * Custom music for Man VS Machines. See audio/README.txt.
 *
 * Leave a track as "" to use the game's built-in procedural music for it.
 * Put a path (relative to the game's index.html) to play your own file instead, e.g.
 *   stage1: "audio/music/fallen-city.mp3",
 * If a file is missing or can't play, the game falls back to the built-in track.
 */
window.MVM_MUSIC = {
  menu: "",
  stage1: "",   // The Fallen City
  stage2: "",   // The Industrial Complex
  stage3: "",   // The Desert Wasteland
  stage4: "",   // The Frozen Frontier
  stage5: "",   // The Underground Laboratory
  stage6: "",   // The Cyberpunk District
  stage7: "",   // The Machine Graveyard
  stage8: "",   // The Military Fortress
  stage9: "",   // The AI Core
  stage10: "",  // The Final Frontier
  boss: "",     // every boss fight
  endless: "",  // Endless mode (alternates with the stage tracks every 10 levels)
  victory: "",  // campaign victory screen
};
