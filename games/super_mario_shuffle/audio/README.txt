SUPER MARIO SHUFFLE - AUDIO FOLDER
==================================

This folder is empty on purpose. The game runs fine without any audio files:
sound effects fall back to short built-in beeps made by the browser, and there
is no music until you add some.

Only add audio you made yourself or have the rights to use. Don't add
copyrighted game music.


SUPPORTED FORMATS
-----------------
  .mp3   works in every modern browser (recommended)
  .m4a   (AAC) works in every modern browser
  .ogg   works in Chrome, Edge and Firefox; recent Safari only
  .wav   works everywhere, but files are large

Keep music under about 3 MB per track and sound effects under 100 KB so the
game loads quickly on phones.


HOW IT WORKS
------------
The file manifest.json in this folder lists every sound the game can play.
Each name has an empty value ("") until you give it a file name. The game only
loads the files you list, so a missing file never causes an error.


ADD BACKGROUND MUSIC
--------------------
1. Copy your music file into this folder, for example:  menu-theme.mp3
2. Open manifest.json and type the file name next to the track:

     "music": {
       "menu": "menu-theme.mp3",
       "game": "battle-theme.mp3",
       "victory": "victory-jingle.mp3"
     }

   menu     plays on the title screen and menus (loops)
   game     plays during a match (loops)
   victory  plays on the results screen (loops)

3. Save, then reload the game. Music starts after your first tap, because
   browsers don't allow sound before you interact with the page.


ADD SOUND EFFECTS
-----------------
Same idea, in the "sfx" section of manifest.json. Recommended file names:

   button     sfx-button.mp3     menu buttons
   place      sfx-place.mp3      a card is placed face down
   draw       sfx-draw.mp3       cards are drawn
   shuffle    sfx-shuffle.mp3    decks are shuffled at the start of a match
   reveal     sfx-reveal.mp3     a card flips face up
   coin       sfx-coin.mp3       coin cards are stacked
   powerup    sfx-powerup.mp3    a power-up is revealed or played
   steal      sfx-steal.mp3      a card is stolen or pulled
   discard    sfx-discard.mp3    a card is discarded (BOOM!, WHAM! ...)
   attack     sfx-attack.mp3     a shell or negative power-up hits
   combo      sfx-combo.mp3      a special combo activates
   showdown   sfx-showdown.mp3   SUPER STAR SHOWDOWN
   turn       sfx-turn.mp3       it's your turn to reveal
   error      sfx-error.mp3      an action isn't allowed
   victory    sfx-victory.mp3    you win
   defeat     sfx-defeat.mp3     you lose

Example:

     "sfx": {
       "coin": "sfx-coin.mp3",
       "reveal": "sfx-reveal.mp3",
       ...
     }

Any effect you leave empty keeps using its built-in beep.


TURN AUDIO ON OR OFF
--------------------
In the game:
  * The speaker button (top right of the menus, or in the pause menu during a
    match) mutes and unmutes everything.
  * Settings has separate Music volume and Sound effects volume sliders, a
    Mute toggle, and a "Built-in sound effects" switch that turns off the
    fallback beeps.

Settings are saved in the browser, so they stay the same next time.

To remove a sound for everyone, delete its file name from manifest.json
(set it back to "").
