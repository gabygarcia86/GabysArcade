ADDING YOUR OWN MUSIC
=====================

Man VS Machines ships with no audio files. Every sound effect is synthesized live
with the Web Audio API, and every stage has its own built-in procedural soundtrack,
so the game works with this folder empty.

You can replace any music track with your own file, one track at a time. Tracks
you don't replace keep their built-in music. You never need to touch the game's
code: you only edit one small settings file.

Only use music you made yourself or have permission to use.


QUICK START
-----------
1. Put your file in this folder, for example:
     audio/music/fallen-city.mp3

2. Open audio/music-config.js and put the file's path next to the track name:

     window.MVM_MUSIC = {
       menu: "",
       stage1: "audio/music/fallen-city.mp3",
       ...
     };

   Paths are relative to the game's index.html, so they start with "audio/".

3. Reload the game. If a file is missing or can't be played, the game writes a
   note in the browser console and plays the built-in track instead.


TRACK NAMES
-----------
  menu       Main menu, settings and other menu screens
  stage1     The Fallen City            (levels 1-9)
  stage2     The Industrial Complex     (levels 11-19)
  stage3     The Desert Wasteland       (levels 21-29)
  stage4     The Frozen Frontier        (levels 31-39)
  stage5     The Underground Laboratory (levels 41-49)
  stage6     The Cyberpunk District     (levels 51-59)
  stage7     The Machine Graveyard      (levels 61-69)
  stage8     The Military Fortress      (levels 71-79)
  stage9     The AI Core                (levels 81-89)
  stage10    The Final Frontier         (levels 91-99)
  boss       Every boss fight (levels 10, 20, 30 ... 100, and endless bosses)
  endless    Endless mode. Endless alternates between this track and the stage
             tracks every 10 levels, so the music changes as the run goes on.
  victory    The campaign victory screen

Tracks loop, so pick music that loops cleanly.


SUPPORTED FORMATS
-----------------
  MP3   Plays in every modern browser. The safest choice.
  OGG   Loops cleanly, but older Safari/iOS versions can't play it.
  M4A   Good quality on Apple devices and most modern browsers.

Use lowercase file names with hyphens and no spaces. GitHub Pages treats capital
letters as different, so the path you type must match the file name exactly.


VOLUME
------
Music and effects have separate volume sliders in Settings. Press M during play
to mute or unmute everything.


SOUND EFFECTS
-------------
Sound effects are generated in js/audio.js (the SFX list near the bottom). They
aren't loaded from files.
