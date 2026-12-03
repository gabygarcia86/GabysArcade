ADDING YOUR OWN MUSIC AND SOUND EFFECTS
=======================================

Spidey : Web Warriors ships with no audio files. All music and sound effects are
generated live with the Web Audio API, so the game works with this folder empty.
You can replace any track or effect, one at a time. Anything you don't replace
keeps its built-in sound.

Only use audio you made yourself or have permission to use.


QUICK START
-----------
1. Put your file in this folder, for example:
     audio/music/menu.mp3
     audio/sfx/thwip.wav

2. Open js/audio.js. Near the top is SW.AUDIO_FILES. Add a line for each file:

     SW.AUDIO_FILES = {
       music: {
         menu: "audio/music/menu.mp3",
         boss: "audio/music/boss.ogg",
       },
       sfx: {
         thwip: "audio/sfx/thwip.wav",
       },
     };

3. Reload the game. If a file is missing or can't be played, the game logs a note
   in the browser console and uses the built-in sound instead.


SUPPORTED FORMATS
-----------------
  MP3  Music and effects. Plays in every modern browser. The safest choice.
  OGG  Looping music. Loops cleanly, but older Safari/iOS versions can't play it.
  WAV  Short effects. Starts instantly, but too large for music.

Use lowercase file names with hyphens and no spaces. GitHub Pages treats capital
letters as different, so the path you type must match the file name exactly.


MUSIC TRACK NAMES
-----------------
  menu        Main menu and other menu screens
  story       Story scenes before and after levels
  city        Levels 1, 3 and 12 (Manhattan, skyscrapers, Brooklyn)
  industrial  Levels 2, 6 and 15 (docks, sand and military facility)
  subway      Level 4 (subway tunnels)
  lab         Level 5 (Oscorp research complex)
  museum      Levels 7, 14 and 19 (museum, bank vaults, Hell's Kitchen)
  theater     Level 8 (theater district)
  dimension   Levels 9 and 17 (dimensional labs)
  carnival    Level 10 (amusement park)
  park        Level 11 (Central Park)
  power       Level 13 (power station)
  symbiote    Level 16 (symbiote lab)
  finale      Levels 18 and 20 (Oscorp Tower, Doctor Octopus's headquarters)
  boss        Sub-boss and boss fights
  finalboss   Boss fights in levels 19 and 20
  victory     Level complete (plays once)
  defeat      Losing a life or game over (plays once)
  credits     Finale, campaign complete and credits

Music loops automatically, except "victory" and "defeat", which play once.


SOUND EFFECT NAMES
------------------
  Web:        thwip, swing, zip, webhit, webbed
  Movement:   jump, djump, land, step, dodge, perfect
  Combat:     punch, kick, whiff, hit, hitHeavy, finisher, special, teamup,
              powerReady
  Spidey:     hurt
  Enemies:    enemyHurt, enemyDie, shoot, laser, zap, fire, boom, splash, sand,
              roar, laugh, portal, alarm, train, bossDie
  Pickups:    token, symbol, pickup, heal, break, secret, checkpoint
  Progress:   levelup, unlock, achievement
  Menus:      ui, uiBack, confirm, denied, type, talk


VOLUME
------
Players control Master, Music and Sound Effects volume separately in Options.
Aim for normalized files (around -14 LUFS for music) so they sit well with the
built-in effects.


TESTING
-------
Browsers block loading audio files from file:// pages, so custom audio only loads
when the game is served over http(s). From the repository root run:

    python -m http.server 8000

then open http://localhost:8000/games/spidey_web_warriors/
