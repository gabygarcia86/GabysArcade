// Loading-screen humour used around the menus, pauses and results.
export const QUIPS = [
  "Please wait... we have no idea what's happening.",
  "Downloading more RAM...",
  "Your patience is being tested.",
  "Almost there! Probably.",
  "Installing unnecessary updates...",
  "Why is this taking so long?",
  "99%... AGAIN?",
  "Please do not turn off your potato.",
  "Calculating the meaning of life...",
  "Loading loading screen...",
  "Reticulating splines...",
  "Convincing the hamsters to run faster...",
  "Optimizing your toaster...",
  "Updating your mouse drivers...",
  "Buffering the buffer...",
  "Counting backwards from infinity...",
  "Asking the server nicely...",
  "Defragmenting your feelings...",
  "Warming up the progress bar...",
  "Teaching the spinner a new trick...",
  "Generating witty loading message...",
  "Hold on, the internet is thinking.",
  "Please remain calm. And loaded.",
  "Estimated time remaining: yes.",
];

export const PAUSE_QUIPS = [
  "Paused. The progress bar is also taking a break.",
  "Even loading screens need a coffee.",
  "Paused at 47%. Classic.",
  "Your download will wait. Probably.",
  "Take your time. We're used to waiting.",
];

export const BOOT_STEPS = [
  "Loading loading screen...",
  "Downloading more RAM...",
  "Reticulating splines...",
  "Warming up the progress bar...",
  "Untangling the internet cables...",
  "Almost there! Probably.",
  "99%...",
];

export const GAME_OVER_LINES = [
  "Connection to fun has been lost.",
  "Your session has expired. Please wait to wait again.",
  "Fatal error: player out of lives.",
  "The loading bar wins this time.",
];

export const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
