// Uniforms shared by every animated material, plus the wind that moves plants and cloth.
import * as THREE from 'three';

export const Shared = {
  time: { value: 0 },
  wind: { value: new THREE.Vector2(0.6, 0.2) },
  player: { value: new THREE.Vector3() },
  sunDir: { value: new THREE.Vector3(0, 1, 0) },
  sunColor: { value: new THREE.Color(1, 1, 1) },
};

export const SWAY_PARS = 'uniform float uTime; uniform vec2 uWind; uniform vec3 uPlayer;';
export const swayUniforms = { uTime: Shared.time, uWind: Shared.wind, uPlayer: Shared.player };
// Replaces <project_vertex>. weight: GLSL expression for how far this vertex moves, in metres.
export const swayProject = (weight, world = 'vWPos = wPos.xyz;') => `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  vec4 wPos = modelMatrix * mvPosition;
  {
    float swW = ${weight};
    float ph = wPos.x * 0.21 + wPos.z * 0.17;
    float wl = length(uWind);
    vec2 sway = uWind * (0.55 + 0.45 * sin(uTime * 1.3 + ph)) + vec2(sin(uTime * 2.3 + ph * 1.7), cos(uTime * 1.9 + ph * 1.3)) * 0.14 * (0.3 + wl);
    sway += vec2(sin(uTime * 6.1 + wPos.y * 4.0 + ph * 9.0), cos(uTime * 5.3 + wPos.x * 3.0)) * 0.05 * wl;
    vec2 away = wPos.xz - uPlayer.xz;
    float pd = length(away);
    sway += (pd > 0.001 ? away / pd : vec2(0.0)) * smoothstep(1.4, 0.2, pd) * 0.7 * step(abs(wPos.y - uPlayer.y), 2.5);
    wPos.xz += sway * swW;
    wPos.y -= dot(sway, sway) * swW * 0.12;
  }
  ${world}
  mvPosition = viewMatrix * wPos;
  gl_Position = projectionMatrix * mvPosition;`;
