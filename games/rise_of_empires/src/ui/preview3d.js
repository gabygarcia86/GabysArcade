/*
 * Rotatable 3D miniature previews drawn on the renderer's overlay canvas, exactly
 * over a placeholder element. Drag (mouse or finger) to turn the model; it slowly
 * spins on its own when left alone.
 */
import * as THREE from "three";
import { el } from "../utilities/dom.js";
import { app } from "../app.js";
import { makePreviewModel } from "../units/models.js";

export function unitPreview(unitId, factionId, { height = 260, hint = true, side = 0 } = {}) {
  const box = el("div.preview-3d", { style: { height: height + "px" } },
    el("div.spin-loading", { text: "Loading model…" }),
    hint ? el("div.hint", { text: "Drag to rotate" }) : null);
  const scene = new THREE.Scene();
  scene.environment = app.renderer.previewEnv();
  scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  const key = new THREE.DirectionalLight("#fff3dc", 2.6);
  key.position.set(2.5, 4, 3);
  const rim = new THREE.DirectionalLight("#9fc4ff", 1.4);
  rim.position.set(-3, 2.5, -3);
  scene.add(key, rim, new THREE.HemisphereLight("#fff1d6", "#3a2a18", 0.9));
  const holder = new THREE.Group();
  scene.add(holder);
  let yaw = -0.5, vel = 0, dragging = false, lastX = 0, idle = 0, piece = null, disposed = false;
  const fit = (h) => {
    const d = Math.max(1.6, h * 2.6);
    cam.position.set(0, h * 0.62, d);
    cam.lookAt(0, h * 0.45, 0);
  };
  fit(1.2);
  makePreviewModel(unitId, factionId, side).then((p) => {
    if (disposed) return;
    piece = p;
    holder.add(p.root);
    fit(p.height);
    const ld = box.querySelector(".spin-loading");
    if (ld) ld.remove();
  }).catch(() => {
    const ld = box.querySelector(".spin-loading");
    if (ld) ld.textContent = "Model unavailable";
  });
  const view = {
    el: box, scene, camera: cam,
    update(dt) {
      if (!dragging) {
        idle += dt;
        yaw += vel * dt;
        vel *= Math.pow(0.04, dt);
        if (idle > 1.5) yaw += dt * 0.5;
      }
      holder.rotation.y = yaw;
      if (piece) piece.update(dt, performance.now() / 1000);
    },
  };
  const remove = app.renderer.addView(view);
  box.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    idle = 0;
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    yaw += dx * 0.012;
    vel = dx * 0.6;
  });
  const up = () => { dragging = false; idle = 0; };
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.dispose = () => {
    disposed = true;
    remove();
  };
  return box;
}
