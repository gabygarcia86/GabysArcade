/*
 * Small pictures of the real 3D models (ice types, penguin skins) for the menus,
 * rendered once at load with the game's own renderer.
 */
import * as THREE from "three";

export function renderThumbnail(renderer, environment, object, { size = 160, view = [0.0, 0.75, 1.0], fill = 1.15, yOffset = 0 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.add(new THREE.HemisphereLight("#eaf6ff", "#3a6f96", 1.4));
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  scene.add(object);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const dir = new THREE.Vector3(...view).normalize();
  const dist = (sphere.radius * fill) / Math.sin((30 / 2) * (Math.PI / 180));
  const center = sphere.center.clone();
  center.y += yOffset;
  cam.position.copy(center).addScaledVector(dir, dist);
  cam.lookAt(center);

  // rendered without MSAA (readPixels needs a plain target) and shown smaller, which smooths it
  const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
  const prevTarget = renderer.getRenderTarget();
  const prevClear = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  const pixels = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);
  renderer.setRenderTarget(prevTarget);
  renderer.setClearAlpha(prevClear);
  renderer.shadowMap.enabled = prevShadow;
  rt.dispose();
  scene.remove(object);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  // flip vertically: WebGL rows start at the bottom
  for (let y = 0; y < size; y++) {
    const src = (size - 1 - y) * size * 4;
    img.data.set(pixels.subarray(src, src + size * 4), y * size * 4);
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
