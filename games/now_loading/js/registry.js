/*
 * The list of all 50 mini-games. This is only data: the code for each game lives in
 * js/minigames/<mod>.js and is loaded the first time someone plays it.
 *
 *   id       unique key (saves, custom music)      n      number 1-50 (51 is the secret game, below)
 *   cat      category id (see CATEGORIES)          diff   difficulty 1-5
 *   mod/cls  module file and class name            desc   card text
 *   intro    the funny intro line                  goal   the objective
 *   ctl      control guide per device: mouse, keys, touch
 *   pad      on-screen touch controls: none | lr | ud | dpad | stick
 *   buttons  on-screen touch buttons [{ label, code }]
 *   land     true if it plays best in landscape (phones show a rotate hint)
 *   trans    transition: pixel | glitch | wipe | spinner | fade | burst
 *   music    { style, bpm }   colors  card gradient
 */
export const CATEGORIES = {
  progress: { name: "Progress Bars", short: "Progress", color: "#4df0a0" },
  spinner: { name: "Spinners", short: "Spinners", color: "#5ab4ff" },
  dots: { name: "Loading Dots", short: "Dots", color: "#ff7ad9" },
  download: { name: "Downloads & Installs", short: "Downloads", color: "#ffb347" },
  glitch: { name: "Glitch & Buffering", short: "Glitch", color: "#00f0ff" },
  network: { name: "Internet & Network", short: "Network", color: "#9d7bff" },
  silly: { name: "Ridiculous Challenges", short: "Ridiculous", color: "#ffe14d" },
  reaction: { name: "Timing & Reflex", short: "Timing", color: "#ff6b6b" },
  puzzle: { name: "Puzzle & Strategy", short: "Puzzle", color: "#7cff8a" },
  boss: { name: "Boss Challenges", short: "Boss", color: "#ff3b6b" },
};

const SPACE = { label: "GO", code: "Space" };

export const GAMES = [
  // ------------------------------------------------------------------ A. progress bars
  {
    id: "99-forever", n: 1, name: "99% FOREVER", cat: "progress", diff: 2, mod: "progressGames", cls: "NinetyNineForever",
    desc: "Mash the bar past the most stubborn 1% in computing history.",
    intro: "It has said 99% since 1998. Today, it ends.",
    goal: "Click the progress bar as fast as you can to push it to 100%. Close the pop-ups that freeze it.",
    ctl: { mouse: "Click the bar rapidly. Click ✕ on pop-ups.", keys: "Mash SPACE. Press X to close pop-ups.", touch: "Tap the bar rapidly. Tap ✕ on pop-ups." },
    pad: "none", trans: "pixel", music: { style: "os", bpm: 120 }, colors: ["#0a2a8f", "#3a6ee8"],
  },
  {
    id: "bar-balancer", n: 2, name: "BAR BALANCER", cat: "progress", diff: 2, mod: "progressGames", cls: "BarBalancer",
    desc: "Keep the wobbly indicator inside a safe zone that refuses to sit still.",
    intro: "The progress bar only loads while you hold it steady. It is very windy in here.",
    goal: "Keep the indicator inside the green zone to fill the bar. Outside the zone it pauses.",
    ctl: { mouse: "Move the mouse left and right to pull the indicator.", keys: "Hold ← → or A D to push it.", touch: "Drag left and right to pull the indicator." },
    pad: "none", trans: "fade", music: { style: "lofi" }, colors: ["#f4f1ea", "#c9c2b3"],
  },
  {
    id: "progress-panic", n: 3, name: "PROGRESS PANIC", cat: "progress", diff: 3, mod: "progressGames", cls: "ProgressPanic",
    desc: "Too many downloads, one pair of hands. Save the bar that's flashing!",
    intro: "Six downloads. One of you. Zero patience.",
    goal: "When a bar flashes red, click it before it loses progress. Load every bar to 100%.",
    ctl: { mouse: "Click a bar when it flashes.", keys: "Press its number key (1 to 6).", touch: "Tap a bar when it flashes." },
    pad: "none", trans: "wipe", music: { style: "funk" }, colors: ["#ff6b35", "#f7c548"],
  },
  {
    id: "bar-jumper", n: 4, name: "LOADING BAR JUMPER", cat: "progress", diff: 3, mod: "progressGames", cls: "BarJumper",
    desc: "Run across a giant progress bar. Jump the gaps, broken pixels and spinning icons.",
    intro: "The progress bar is the level. The level is also on fire. Well, it's buffering.",
    goal: "Run to 100% without losing all three hearts. Hold jump to jump higher.",
    ctl: { mouse: "Click (hold for higher) to jump.", keys: "SPACE, ↑ or W to jump. Hold for higher.", touch: "Tap anywhere or JUMP. Hold for higher." },
    pad: "none", buttons: [{ label: "JUMP", code: "Space" }], land: true, trans: "pixel", music: { style: "chip", bpm: 150 }, colors: ["#1b1b3a", "#693668"],
  },
  {
    id: "fake-progress", n: 5, name: "FAKE PROGRESS", cat: "progress", diff: 3, mod: "progressGames", cls: "FakeProgress",
    desc: "A lying loading bar. Stop it on the target percentage anyway.",
    intro: "This bar has trust issues. And by that we mean it lies.",
    goal: "Press STOP when the bar is on the target percentage (within 2%). Five targets, three misses allowed.",
    ctl: { mouse: "Click STOP.", keys: "SPACE or ENTER to stop.", touch: "Tap STOP." },
    pad: "none", trans: "glitch", music: { style: "glitch" }, colors: ["#2b0f3a", "#ff2bd6"],
  },
  // ------------------------------------------------------------------ B. spinners
  {
    id: "spinner-survivor", n: 6, name: "SPINNER SURVIVOR", cat: "spinner", diff: 3, mod: "spinnerGames", cls: "SpinnerSurvivor",
    desc: "Steer a spinning loader through a neon maze, grab the %s and find the exit.",
    intro: "A loading spinner got lost in the motherboard. Bring it home.",
    goal: "Collect every % symbol to unlock the exit, then reach it. Walls and lasers cost a life.",
    ctl: { mouse: "Hold the mouse button to roll toward the pointer.", keys: "WASD or arrow keys to roll.", touch: "Use the joystick to roll." },
    pad: "stick", trans: "spinner", music: { style: "synth" }, colors: ["#090025", "#00e5ff"],
  },
  {
    id: "spin-cycle", n: 7, name: "SPIN CYCLE", cat: "spinner", diff: 2, mod: "spinnerGames", cls: "SpinCycle",
    desc: "Tap in rhythm to keep the loading wheel at just the right speed.",
    intro: "Too slow and it stalls. Too fast and it melts. Goldilocks, but with RPM.",
    goal: "Tap to keep the speed needle in the green zone. Fill the meter before it stalls or overheats.",
    ctl: { mouse: "Click to spin it faster.", keys: "Tap SPACE to spin it faster.", touch: "Tap to spin it faster." },
    pad: "none", trans: "spinner", music: { style: "funk", bpm: 100 }, colors: ["#ffcf56", "#e86a33"],
  },
  {
    id: "spinner-smash", n: 8, name: "SPINNER SMASH", cat: "spinner", diff: 3, mod: "spinnerGames", cls: "SpinnerSmash",
    desc: "A giant spinner wants to swat you. Survive its arms for 45 seconds.",
    intro: "KA-WHOOSH! The loading wheel has become self-aware and it's grumpy.",
    goal: "Dodge the spinning arms and shockwaves for 45 seconds. Three hits and you're out.",
    ctl: { mouse: "Move the mouse to move.", keys: "WASD or arrow keys to move.", touch: "Drag anywhere to move (your finger won't cover you)." },
    pad: "none", trans: "burst", music: { style: "boss", bpm: 150 }, colors: ["#ffe14d", "#ff3b3b"],
  },
  {
    id: "spinning-circus", n: 9, name: "SPINNING CIRCUS", cat: "spinner", diff: 3, mod: "spinnerGames", cls: "SpinningCircus",
    desc: "Keep a whole circus of spinning plates in their happy zone.",
    intro: "Ladies and gentlemen! The Great Loadini will now spin FIVE things at once!",
    goal: "Keep every plate's speed inside its green zone. A plate that falls off its pole ends the show.",
    ctl: { mouse: "Click a plate to give it a spin.", keys: "Number keys 1-5 spin plates.", touch: "Tap a plate to give it a spin." },
    pad: "none", trans: "burst", music: { style: "circus" }, colors: ["#c1121f", "#fdf0d5"],
  },
  {
    id: "spin-download", n: 10, name: "SPIN THE DOWNLOAD", cat: "spinner", diff: 2, mod: "spinnerGames", cls: "SpinTheDownload",
    desc: "Stop the holographic wheel on the file piece you need. Avoid corruption.",
    intro: "Your download has been split into pieces and put on a game show wheel. Naturally.",
    goal: "Stop the wheel with the requested piece under the pointer. Collect 5 pieces; corrupted slices cost a life.",
    ctl: { mouse: "Click to stop the wheel.", keys: "SPACE to stop the wheel.", touch: "Tap to stop the wheel." },
    pad: "none", trans: "spinner", music: { style: "space" }, colors: ["#001a33", "#00ffd5"],
  },
  // ------------------------------------------------------------------ C. dots
  {
    id: "dot-catcher", n: 11, name: "DOT CATCHER", cat: "dots", diff: 2, mod: "dotGames", cls: "DotCatcher",
    desc: "Catch the numbered loading dots in order before they fade away.",
    intro: "The loading dots escaped their ellipsis. Round them up, in order.",
    goal: "Click the dots in number order before each one vanishes. Clear 6 waves.",
    ctl: { mouse: "Click the dots in order: 1, 2, 3...", keys: "Mouse needed for this one.", touch: "Tap the dots in order: 1, 2, 3..." },
    pad: "none", trans: "burst", music: { style: "menu", bpm: 120 }, colors: ["#ff9a8b", "#a18cd1"],
  },
  {
    id: "dot-domino", n: 12, name: "DOT DOMINO", cat: "dots", diff: 3, mod: "dotGames", cls: "DotDomino",
    desc: "Link every dot into one chain. Each link must share a color or a shape.",
    intro: "Domino rules, but for dots. Your teacher would be so proud.",
    goal: "Connect all the dots into one chain. Each next dot must match the last one's color or shape.",
    ctl: { mouse: "Click or drag from dot to dot.", keys: "Mouse needed for this one.", touch: "Tap or drag from dot to dot." },
    pad: "none", trans: "fade", music: { style: "lofi", bpm: 90 }, colors: ["#fafafa", "#dcdcdc"],
  },
  {
    id: "dot-escape", n: 13, name: "DOT ESCAPE", cat: "dots", diff: 4, mod: "dotGames", cls: "DotEscape",
    desc: "Loading dots are escaping the monitor. Flip bridges so they reach the exit.",
    intro: "Three little dots... and then more... and they're making a run for it.",
    goal: "Click the switch blocks to flip bridges and bumpers. Get enough dots into the exit door.",
    ctl: { mouse: "Click glowing switch blocks.", keys: "Number keys toggle switches.", touch: "Tap glowing switch blocks." },
    pad: "none", land: true, trans: "pixel", music: { style: "chip", bpm: 132 }, colors: ["#3a86ff", "#8338ec"],
  },
  {
    id: "dot-detective", n: 14, name: "DOT DETECTIVE", cat: "dots", diff: 2, mod: "dotGames", cls: "DotDetective",
    desc: "Memorize the blinking clues and repeat the pattern. Case closed.",
    intro: "It was a dark and buffering night. The dots were blinking. Something was off.",
    goal: "Watch the dots blink, then repeat the sequence. Solve 7 cases.",
    ctl: { mouse: "Click the dots in the same order.", keys: "Arrow keys ↑ → ↓ ← match the dots.", touch: "Tap the dots in the same order." },
    pad: "none", trans: "fade", music: { style: "lofi", bpm: 76 }, colors: ["#1d1a16", "#a67c52"],
  },
  {
    id: "dot-storm", n: 15, name: "DOT STORM", cat: "dots", diff: 3, mod: "dotGames", cls: "DotStorm",
    desc: "It's raining dots! Catch the right color, dodge the red corrupted ones.",
    intro: "Forecast: 100% chance of dots, with scattered corruption.",
    goal: "Catch dots that match the target color and shape. Avoid red spiky dots. Fill the bar.",
    ctl: { mouse: "Move the mouse to move the catcher.", keys: "← → or A D to move.", touch: "Drag to move the catcher." },
    pad: "none", trans: "burst", music: { style: "synth", bpm: 128 }, colors: ["#120024", "#ff00aa"],
  },
  // ------------------------------------------------------------------ D. downloads
  {
    id: "download-dash", n: 16, name: "DOWNLOAD DASH", cat: "download", diff: 3, mod: "downloadGames", cls: "DownloadDash", webgl: true,
    desc: "Race a download through a 3D internet cable. Dodge sparks and broken data.",
    intro: "Your file is late. Strap it to a rocket and send it down the cable.",
    goal: "Steer around the cable to dodge obstacles and grab data. Reach 100% with lives left.",
    ctl: { mouse: "Move the mouse left and right to steer.", keys: "← → or A D to steer around the cable.", touch: "Drag left and right, or use ◀ ▶." },
    pad: "lr", land: true, trans: "burst", music: { style: "synth", bpm: 140 }, colors: ["#00111f", "#00b4d8"],
  },
  {
    id: "install-disaster", n: 17, name: "INSTALLATION DISASTER", cat: "download", diff: 3, mod: "downloadGames", cls: "InstallDisaster",
    desc: "Untick the toolbars, dodge the pop-ups and install only what you wanted.",
    intro: "Installing: 1 program. Also installing: 47 toolbars you never asked for.",
    goal: "Untick every unwanted extra, keep the real program ticked and press Next. Close pop-ups with ✕, not OK.",
    ctl: { mouse: "Click checkboxes, ✕ and Next.", keys: "Mouse needed for this one.", touch: "Tap checkboxes, ✕ and Next." },
    pad: "none", trans: "pixel", music: { style: "os", bpm: 110 }, colors: ["#008080", "#c0c0c0"],
  },
  {
    id: "disk-panic", n: 18, name: "DISK SPACE PANIC", cat: "download", diff: 3, mod: "downloadGames", cls: "DiskPanic",
    desc: "The drive is 99% full. Sort the files before it bursts. Don't trash the tax return.",
    intro: "C: drive is full. Just like your dishwasher. And your inbox.",
    goal: "Drag each file to its matching folder. Junk goes in the bin, but never bin a ★ important file.",
    ctl: { mouse: "Drag files onto folders.", keys: "1-4 send the oldest file to folder 1-4.", touch: "Drag files onto folders." },
    pad: "none", trans: "pixel", music: { style: "chip", bpm: 126 }, colors: ["#3d348b", "#7678ed"],
  },
  {
    id: "download-defender", n: 19, name: "DOWNLOAD DEFENDER", cat: "download", diff: 3, mod: "downloadGames", cls: "DownloadDefender",
    desc: "Blast the viruses diving at your precious download bar.",
    intro: "Your download is under attack! Defend it with... a cursor that shoots. Sure.",
    goal: "Shoot viruses before they hit the download bar. Keep the download alive until it reaches 100%.",
    ctl: { mouse: "Move to aim. Hold the button to fire.", keys: "← → move, SPACE fires.", touch: "Drag to move. Fires automatically while touching." },
    pad: "none", trans: "burst", music: { style: "chip", bpm: 160 }, colors: ["#10002b", "#e0aaff"],
  },
  {
    id: "update-or-else", n: 20, name: "UPDATE OR ELSE", cat: "download", diff: 3, mod: "downloadGames", cls: "UpdateOrElse",
    desc: "Survive a system update made of rapid-fire micro challenges.",
    intro: "Your computer needs to update. Right now. During your game. As usual.",
    goal: "Complete each tiny task before its timer ends. Finish 8 tasks, and you can fail 2.",
    ctl: { mouse: "Each task tells you what to click or drag.", keys: "Some tasks use SPACE or letter keys.", touch: "Each task tells you what to tap or drag." },
    pad: "none", trans: "wipe", music: { style: "os", bpm: 132 }, colors: ["#0078d7", "#003a6b"],
  },
  // ------------------------------------------------------------------ E. glitch
  {
    id: "buffering-bounce", n: 21, name: "BUFFERING BOUNCE", cat: "glitch", diff: 3, mod: "glitchGames", cls: "BufferingBounce",
    desc: "Bounce a buffering ring up a tower of platforms to the top.",
    intro: "Buffering... buffering... BOING! Buffering...",
    goal: "Bounce up the platforms to reach the top. Don't fall off the bottom.",
    ctl: { mouse: "Move the mouse left and right.", keys: "← → or A D to steer.", touch: "Hold ◀ ▶ or drag left and right." },
    pad: "lr", trans: "burst", music: { style: "menu", bpm: 130 }, colors: ["#ffafcc", "#a2d2ff"],
  },
  {
    id: "glitch-hunter", n: 22, name: "GLITCH HUNTER", cat: "glitch", diff: 3, mod: "glitchGames", cls: "GlitchHunter",
    desc: "Corrupted pixels are spreading. Click them before they take over.",
    intro: "A pixel went rogue. It told its friends. Now they're everywhere.",
    goal: "Click corrupted pixels to fix them and their neighbours. Keep corruption under 35% until time runs out.",
    ctl: { mouse: "Click corrupted pixels.", keys: "Mouse needed for this one.", touch: "Tap corrupted pixels." },
    pad: "none", trans: "glitch", music: { style: "glitch", bpm: 136 }, colors: ["#000000", "#00ff9c"],
  },
  {
    id: "pixel-repair", n: 23, name: "PIXEL REPAIR", cat: "glitch", diff: 3, mod: "glitchGames", cls: "PixelRepair",
    desc: "A pixel picture lost some pixels. Drag the right colors back into the holes.",
    intro: "The JPEG is missing bits. Grab your tiny pixel tweezers.",
    goal: "Drag pixels from the tray into the holes. The color has to match the picture. Repair 3 pictures.",
    ctl: { mouse: "Drag a pixel into a hole (or click one, then a hole).", keys: "Mouse needed for this one.", touch: "Drag a pixel into a hole (or tap one, then a hole)." },
    pad: "none", trans: "pixel", music: { style: "chip", bpm: 116 }, colors: ["#264653", "#e9c46a"],
  },
  {
    id: "connection-lost", n: 24, name: "CONNECTION LOST", cat: "glitch", diff: 3, mod: "glitchGames", cls: "ConnectionLost",
    desc: "Rotate the network pieces to reconnect the signal to the router.",
    intro: "Connection lost. Have you tried turning the cables around?",
    goal: "Rotate tiles until one path joins the signal to the router. Solve 3 networks.",
    ctl: { mouse: "Click a tile to rotate it (right-click turns it back).", keys: "Mouse needed for this one.", touch: "Tap a tile to rotate it." },
    pad: "none", trans: "fade", music: { style: "space", bpm: 96 }, colors: ["#0d1b2a", "#1b98e0"],
  },
  {
    id: "glitch-world", n: 25, name: "GLITCH WORLD", cat: "glitch", diff: 4, mod: "glitchGames", cls: "GlitchWorld",
    desc: "A platformer whose world keeps glitching: vanishing floors, flipped gravity, reversed controls.",
    intro: "This level was compiled on a Friday afternoon.",
    goal: "Reach the finish flag. Watch for warnings: floors vanish, gravity flips and controls reverse.",
    ctl: { mouse: "Keyboard or touch needed for this one.", keys: "← → or A D to run, SPACE / ↑ / W to jump.", touch: "◀ ▶ to run, JUMP to jump." },
    pad: "lr", buttons: [{ label: "JUMP", code: "Space" }], land: true, trans: "glitch", music: { style: "glitch", bpm: 140 }, colors: ["#1a1a2e", "#e94560"],
  },
  // ------------------------------------------------------------------ F. network
  {
    id: "wifi-warrior", n: 26, name: "WIFI WARRIOR", cat: "network", diff: 3, mod: "networkGames", cls: "WifiWarrior",
    desc: "Guide a fading Wi-Fi signal past walls and microwaves to the router.",
    intro: "One bar. ONE BAR. Get it to the router before it fades away.",
    goal: "Reach the router before your signal runs out. Grab repeaters to boost it. Avoid interference.",
    ctl: { mouse: "Hold the mouse button to move toward the pointer.", keys: "WASD or arrow keys to move.", touch: "Use the joystick to move." },
    pad: "stick", trans: "spinner", music: { style: "synth", bpm: 112 }, colors: ["#03045e", "#48cae4"],
  },
  {
    id: "ping-pong", n: 27, name: "PING PONG", cat: "network", diff: 2, mod: "networkGames", cls: "PingPong",
    desc: "Bounce ping packets back at the server. First to 7 wins.",
    intro: "Ping: 9999ms. Time to return some packets. Aggressively.",
    goal: "Return every ping with your paddle. Score 7 points before the server does.",
    ctl: { mouse: "Move the mouse to move your paddle.", keys: "Arrow keys or WASD move the paddle.", touch: "Drag to move your paddle." },
    pad: "none", trans: "pixel", music: { style: "chip", bpm: 138 }, colors: ["#001100", "#33ff33"],
  },
  {
    id: "server-overload", n: 28, name: "SERVER OVERLOAD", cat: "network", diff: 3, mod: "networkGames", cls: "ServerOverload",
    desc: "Route a flood of requests to the right servers before the queues overflow.",
    intro: "Everyone on Earth just hit refresh at the same time.",
    goal: "Send each incoming request to the server with the same symbol. Don't let any queue overflow.",
    ctl: { mouse: "Click the matching server.", keys: "Press 1-4 for the matching server.", touch: "Tap the matching server." },
    pad: "none", trans: "wipe", music: { style: "funk", bpm: 120 }, colors: ["#264653", "#2a9d8f"],
  },
  {
    id: "packet-racer", n: 29, name: "PACKET RACER", cat: "network", diff: 3, mod: "networkGames", cls: "PacketRacer",
    desc: "A synthwave race down the data highway. Collect fragments, dodge firewalls.",
    intro: "Your data packet just entered the information superhighway. Floor it.",
    goal: "Collect data fragments and dodge firewalls and lag spikes. Reach the finish before the timer runs out.",
    ctl: { mouse: "Move the mouse left and right to steer.", keys: "← → or A D to steer.", touch: "Hold ◀ ▶ or drag to steer." },
    pad: "lr", land: true, trans: "burst", music: { style: "synth", bpm: 124 }, colors: ["#2b1055", "#ff6ec7"],
  },
  {
    id: "router-reset", n: 30, name: "ROUTER RESET", cat: "network", diff: 3, mod: "networkGames", cls: "RouterReset",
    desc: "The router is overheating. Enter the combos and hit the timing to cool it.",
    intro: "Have you tried turning it off and on again? With feeling?",
    goal: "Enter the arrow combos and press PUSH when the ring lines up. Cool the router before it melts.",
    ctl: { mouse: "Click the arrow buttons and PUSH.", keys: "Arrow keys for combos, SPACE to PUSH.", touch: "Tap the arrow buttons and PUSH." },
    pad: "none", trans: "burst", music: { style: "funk", bpm: 128 }, colors: ["#ffbe0b", "#fb5607"],
  },
  // ------------------------------------------------------------------ G. ridiculous
  {
    id: "please-wait", n: 31, name: "PLEASE WAIT", cat: "silly", diff: 2, mod: "sillyGames", cls: "PleaseWait",
    desc: "A giant button begs you to press it. Don't. Just... wait.",
    intro: "The hardest game ever made: doing nothing.",
    goal: "Don't press the PLEASE WAIT button for 40 seconds. Some pop-ups need a click, but the button may move under you.",
    ctl: { mouse: "Do what the pop-ups ask. Never click the big button.", keys: "Don't press SPACE or ENTER.", touch: "Do what the pop-ups ask. Never tap the big button." },
    pad: "none", trans: "fade", music: { style: "os", bpm: 88 }, colors: ["#f2e9e4", "#c9ada7"],
  },
  {
    id: "loading-forever", n: 32, name: "LOADING FOREVER", cat: "silly", diff: 3, mod: "sillyGames", cls: "LoadingForever",
    desc: "Survive five increasingly ridiculous loading screens in a row.",
    intro: "Loading the loading screen for the loading screen...",
    goal: "Steer your cursor through five loading screens, each with a new challenge. Keep at least one life.",
    ctl: { mouse: "Move the mouse to move your cursor.", keys: "WASD or arrow keys to move.", touch: "Drag anywhere to move your cursor." },
    pad: "none", trans: "wipe", music: { style: "tense" }, colors: ["#22223b", "#9a8c98"],
  },
  {
    id: "spinning-potato", n: 33, name: "SPINNING POTATO", cat: "silly", diff: 3, mod: "sillyGames", cls: "SpinningPotato", webgl: true,
    desc: "A 3D potato spins like a loading icon. Keep it balanced as it speeds up.",
    intro: "Please do not turn off your potato.",
    goal: "Tilt the plate to keep the spinning potato balanced for 40 seconds. It wobbles more as it speeds up.",
    ctl: { mouse: "Move the mouse left and right to tilt.", keys: "← → or A D to tilt.", touch: "Drag left and right, or hold ◀ ▶." },
    pad: "lr", trans: "spinner", music: { style: "circus", bpm: 150 }, colors: ["#6b4226", "#d9a066"],
  },
  {
    id: "download-bear", n: 34, name: "DOWNLOAD A BEAR", cat: "silly", diff: 3, mod: "sillyGames", cls: "DownloadBear",
    desc: "Catch the falling pieces of a giant bear, then put the bear back together.",
    intro: "File size: 1 bear. Download speed: bear-ly any.",
    goal: "Catch all the bear pieces with the computer (avoid the junk), then drag each piece onto the bear outline.",
    ctl: { mouse: "Move to catch. Then drag pieces into place.", keys: "← → to catch. Then use the mouse.", touch: "Drag to catch. Then drag pieces into place." },
    pad: "none", trans: "burst", music: { style: "circus", bpm: 132 }, colors: ["#8d5524", "#ffdbac"],
  },
  {
    id: "screen-escaped", n: 35, name: "THE LOADING SCREEN ESCAPED", cat: "silly", diff: 4, mod: "sillyGames", cls: "ScreenEscaped",
    desc: "The loading bar is alive and running for the edge. Wall it in.",
    intro: "BREAKING: Loading bar spotted fleeing the monitor. Approach with caution.",
    goal: "Click squares to build firewalls. Each time you build, it moves one step. Trap it before it reaches the edge.",
    ctl: { mouse: "Click an empty square to build a firewall.", keys: "Mouse needed for this one.", touch: "Tap an empty square to build a firewall." },
    pad: "none", trans: "burst", music: { style: "funk", bpm: 108 }, colors: ["#ffd60a", "#003566"],
  },
  // ------------------------------------------------------------------ H. timing
  {
    id: "perfect-timing", n: 36, name: "PERFECT TIMING", cat: "reaction", diff: 3, mod: "reactionGames", cls: "PerfectTiming",
    desc: "Stop the bar at exactly 100%. Not 99. Not 101. And sometimes it goes dark.",
    intro: "Patience is a virtue. Precision is a score multiplier.",
    goal: "Press when the bar hits 100%. Going over 100% is a miss. Score 6 good stops.",
    ctl: { mouse: "Click to stop.", keys: "SPACE to stop.", touch: "Tap to stop." },
    pad: "none", trans: "fade", music: { style: "lofi", bpm: 84 }, colors: ["#e0e1dd", "#778da9"],
  },
  {
    id: "loading-rhythm", n: 37, name: "LOADING RHYTHM", cat: "reaction", diff: 3, mod: "reactionGames", cls: "LoadingRhythm",
    desc: "Hit the loading icons on the beat of a freshly generated electro track.",
    intro: "Drop the beat. Then drop the loading time.",
    goal: "Press each lane as its icon reaches the line. Finish the song with 60% accuracy or better.",
    ctl: { mouse: "Click a lane as the icon reaches the line.", keys: "D F J K (or ← ↓ ↑ →) for the four lanes.", touch: "Tap a lane as the icon reaches the line." },
    pad: "none", trans: "burst", music: { style: "rhythm" }, colors: ["#3c096c", "#ff9e00"],
  },
  {
    id: "click-spinner", n: 38, name: "CLICK THE SPINNER", cat: "reaction", diff: 2, mod: "reactionGames", cls: "ClickTheSpinner",
    desc: "Strike when the glowing slice passes the target. It gets faster. And sneakier.",
    intro: "Round and round it goes. When it stops being round, nobody knows.",
    goal: "Press when the highlighted slice overlaps the target. 12 hits wins; 3 misses loses.",
    ctl: { mouse: "Click to strike.", keys: "SPACE to strike.", touch: "Tap to strike." },
    pad: "none", trans: "spinner", music: { style: "menu", bpm: 128 }, colors: ["#06d6a0", "#118ab2"],
  },
  {
    id: "buffer-blitz", n: 39, name: "BUFFER BLITZ", cat: "reaction", diff: 3, mod: "reactionGames", cls: "BufferBlitz",
    desc: "A loading symbol flashes up. Hit its button. Faster. FASTER.",
    intro: "Reaction time test. Your computer is also judging you.",
    goal: "Press the button that matches each symbol before time runs out. Match 25.",
    ctl: { mouse: "Click the matching button.", keys: "Press the key shown on each button.", touch: "Tap the matching button." },
    pad: "none", trans: "burst", music: { style: "funk", bpm: 140 }, colors: ["#ff006e", "#ffbe0b"],
  },
  {
    id: "quick-connect", n: 40, name: "QUICK CONNECT", cat: "reaction", diff: 3, mod: "reactionGames", cls: "QuickConnect",
    desc: "Drag lines between matching network nodes. Lines can't cross.",
    intro: "Plug it in. No, the other one. NO, THE OTHER ONE.",
    goal: "Drag from each node to its match. Lines can't cross, and unlinked nodes drift. Connect 3 networks in time.",
    ctl: { mouse: "Drag from a node to its matching node.", keys: "Mouse needed for this one.", touch: "Drag from a node to its matching node." },
    pad: "none", trans: "glitch", music: { style: "space", bpm: 110 }, colors: ["#001219", "#94d2bd"],
  },
  // ------------------------------------------------------------------ I. puzzle
  {
    id: "loading-logic", n: 41, name: "LOADING LOGIC", cat: "puzzle", diff: 3, mod: "puzzleGames", cls: "LoadingLogic",
    desc: "Sort the progress bars. Every level has a new, weirder rule.",
    intro: "Rule 1: sort the bars. Rule 2: the rules will change.",
    goal: "Swap bars until they follow the rule shown at the top. Solve 4 rules.",
    ctl: { mouse: "Click two bars to swap them.", keys: "← → choose, SPACE picks and swaps.", touch: "Tap two bars to swap them." },
    pad: "none", trans: "fade", music: { style: "lofi", bpm: 92 }, colors: ["#edf2f4", "#8d99ae"],
  },
  {
    id: "data-sorter", n: 42, name: "DATA SORTER", cat: "puzzle", diff: 3, mod: "puzzleGames", cls: "DataSorter",
    desc: "Flip the conveyor gates so every data block reaches its matching bin.",
    intro: "Welcome to the data factory. Please mind the conveyor belts.",
    goal: "Flip gates to route each block into the bin with its color and shape. Sort 24 blocks, 4 mistakes max.",
    ctl: { mouse: "Click a gate to flip it.", keys: "1, 2, 3 flip the gates.", touch: "Tap a gate to flip it." },
    pad: "none", trans: "pixel", music: { style: "chip", bpm: 120 }, colors: ["#3d405b", "#f2cc8f"],
  },
  {
    id: "memory-buffer", n: 43, name: "MEMORY BUFFER", cat: "puzzle", diff: 3, mod: "puzzleGames", cls: "MemoryBuffer",
    desc: "Memorize the symbol string, then type it back. Sometimes backwards.",
    intro: "Your RAM is full. Time to use the wetware.",
    goal: "Memorize the symbols, then enter them in order (or reversed when it says so). Pass 6 rounds.",
    ctl: { mouse: "Click the symbol buttons.", keys: "Number keys 1-6 enter symbols, BACKSPACE undoes.", touch: "Tap the symbol buttons." },
    pad: "none", trans: "glitch", music: { style: "space", bpm: 100 }, colors: ["#1a0f00", "#ffb000"],
  },
  {
    id: "file-transfer", n: 44, name: "FILE TRANSFER", cat: "puzzle", diff: 3, mod: "puzzleGames", cls: "FileTransfer",
    desc: "Draw the shortest safe route for a file across a grid of corrupted tiles.",
    intro: "The shortest path between two points is a straight line. Unless there are viruses.",
    goal: "Draw a path from the file to the folder, avoiding blocked and corrupted tiles. Shorter is better. 5 transfers.",
    ctl: { mouse: "Drag a path from the file to the folder.", keys: "Arrow keys draw, BACKSPACE undoes.", touch: "Drag a path from the file to the folder." },
    pad: "none", trans: "wipe", music: { style: "menu", bpm: 110 }, colors: ["#f8f9fa", "#4361ee"],
  },
  {
    id: "repair-bar", n: 45, name: "REPAIR THE BAR", cat: "puzzle", diff: 3, mod: "puzzleGames", cls: "RepairTheBar",
    desc: "A progress bar shattered. Rotate and slot the pieces back together.",
    intro: "Somebody dropped the progress bar. It's in pieces. Classic Monday.",
    goal: "Drag each piece into the frame, rotated the right way up. Fix 3 bars.",
    ctl: { mouse: "Drag pieces. Click or right-click to rotate.", keys: "Mouse needed for this one.", touch: "Drag pieces. Tap to rotate." },
    pad: "none", trans: "wipe", music: { style: "os", bpm: 104 }, colors: ["#56cfe1", "#e0fbfc"],
  },
  // ------------------------------------------------------------------ J. boss
  {
    id: "boss-100", n: 46, name: "THE 100% BOSS", cat: "boss", diff: 4, mod: "bossGames", cls: "Boss100",
    desc: "A colossal progress bar with an attitude. Dodge its % bullets, hit its weak spots.",
    intro: "It's 100% evil. And 100% a progress bar.",
    goal: "Dodge the attacks and shoot the glowing weak points until the boss is at 0%.",
    ctl: { mouse: "Move the mouse to fly. You fire automatically.", keys: "WASD or arrows to fly. You fire automatically.", touch: "Drag anywhere to fly. You fire automatically." },
    pad: "none", trans: "glitch", music: { style: "boss", bpm: 160 }, colors: ["#370617", "#f48c06"],
  },
  {
    id: "spinner-king", n: 47, name: "THE SPINNER KING", cat: "boss", diff: 4, mod: "bossGames", cls: "SpinnerKing",
    desc: "Dodge the Spinner King's whirling attacks, then strike when it gets dizzy.",
    intro: "All hail the Spinner King, ruler of waiting rooms everywhere.",
    goal: "Survive its spins. When it stops and gets dizzy, dash in and strike its core. 5 strikes wins.",
    ctl: { mouse: "Hold left button to move toward the pointer. Right-click to strike.", keys: "WASD or arrows to move, SPACE to strike.", touch: "Joystick to move, STRIKE to strike." },
    pad: "stick", buttons: [{ label: "STRIKE", code: "Space" }], trans: "spinner", music: { style: "boss", bpm: 144 }, colors: ["#240046", "#ffd60a"],
  },
  {
    id: "final-download", n: 48, name: "FINAL DOWNLOAD", cat: "boss", diff: 5, mod: "bossGames", cls: "FinalDownload",
    desc: "Four stages, four different games. Each one loads another 25%.",
    intro: "This is it. The final download. The big one. The 4K patch.",
    goal: "Clear four stages in a row: platforming, dodging, a puzzle and a reaction test.",
    ctl: { mouse: "Each stage shows its own controls.", keys: "← → move, SPACE jumps or acts.", touch: "◀ ▶ move, GO jumps or acts, tap the puzzle." },
    pad: "lr", buttons: [SPACE], land: true, trans: "wipe", music: { style: "boss", bpm: 150 }, colors: ["#03071e", "#dc2f02"],
  },
  {
    id: "loading-sim", n: 49, name: "LOADING SCREEN SIMULATOR", cat: "boss", diff: 4, mod: "bossGames", cls: "LoadingSimulator",
    desc: "Manage four loading windows at once. Retry, allow, defer and defragment.",
    intro: "Congratulations on your promotion to Senior Loading Screen Manager.",
    goal: "Keep every window healthy by answering its problem. Finish all the loads before too many crash.",
    ctl: { mouse: "Click the right button in each window.", keys: "Mouse needed for this one.", touch: "Tap the right button in each window." },
    pad: "none", trans: "pixel", music: { style: "os", bpm: 124 }, colors: ["#5a189a", "#c77dff"],
  },
  {
    id: "endless-loading", n: 50, name: "THE ENDLESS LOADING SCREEN", cat: "boss", diff: 5, mod: "bossGames", cls: "EndlessLoading",
    desc: "An endless storm of loading-related obstacles. How long can you last?",
    intro: "Estimated time remaining: ∞",
    goal: "Survive as long as you can. Last 30 seconds to count it as a completion. Beat your best time.",
    ctl: { mouse: "Move the mouse to move.", keys: "WASD or arrows to move.", touch: "Drag anywhere to move." },
    pad: "none", trans: "glitch", music: { style: "tense", bpm: 150 }, colors: ["#000000", "#7209b7"],
  },
];

// The secret game 51. It is not in GAMES, so Play All, Random, Challenge, Endless and the
// leaderboards never pick it. It shows up at the end of the Mini-Games grid once all 50
// games in GAMES are completed (see UIManager.renderGrid).
export const SECRET_CATEGORY = { name: "Secret", short: "Secret", color: "#aeb4bc" };

export const SECRET_GAME = {
  id: "just-loading", n: 51, name: "LOADING", cat: "secret", secret: true, diff: 1, mod: "secretGames", cls: "JustLoading",
  desc: "Loading...",
  intro: "Please wait.",
  goal: "Wait for it to load. That's it. It takes 5 minutes.",
  ctl: { mouse: "None. Just wait.", keys: "None. Just wait.", touch: "None. Just wait." },
  pad: "none", trans: "fade", music: { style: "os", bpm: 72 }, colors: ["#2a2e35", "#50565f"],
};

/** The category of any game, including the secret one. */
export const catOf = (g) => CATEGORIES[g.cat] || SECRET_CATEGORY;

export const byId = Object.fromEntries([...GAMES, SECRET_GAME].map((g) => [g.id, g]));
export const byNum = (n) => GAMES[n - 1];
