/* Full screen helpers. Browsers only allow entering full screen from a tap, click or key press. */
export const canFullscreen = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export async function enterFullscreen() {
  if (isFullscreen()) return true;
  const root = document.documentElement, ask = root.requestFullscreen || root.webkitRequestFullscreen;
  // iPhone Safari has no full screen for pages. The game already fills the window there, so no message is needed
  if (!ask) return false;
  try { await ask.call(root, { navigationUI: "hide" }); return true; } catch { return false; }
}
export async function exitFullscreen() {
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  if (leave && isFullscreen()) try { await leave.call(document); } catch { /* already left */ }
}
export const toggleFullscreen = () => (isFullscreen() ? exitFullscreen() : enterFullscreen());
