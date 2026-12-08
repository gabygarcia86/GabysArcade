/* Full screen helpers. Browsers only allow entering full screen from a tap or click. */

export function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function enterFullscreen() {
  if (isFullscreen()) return true;
  const root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!req) return false;
  try {
    await req.call(root, { navigationUI: "hide" });
    try {
      if (screen.orientation && screen.orientation.lock && matchMedia("(pointer: coarse)").matches) {
        await screen.orientation.lock("landscape").catch(() => {});
      }
    } catch (e) {
      /* orientation lock is optional */
    }
    return true;
  } catch (e) {
    return false;
  }
}

export async function exitFullscreen() {
  const ex = document.exitFullscreen || document.webkitExitFullscreen;
  if (ex && isFullscreen()) {
    try {
      await ex.call(document);
    } catch (e) {
      /* ignore */
    }
  }
}

export function toggleFullscreen() {
  return isFullscreen() ? exitFullscreen() : enterFullscreen();
}
