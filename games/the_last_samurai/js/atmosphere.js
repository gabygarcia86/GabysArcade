// Sky, distant mountains and fog. The fog is part of every material: it's thicker near the ground and
// takes the sun's color when you look toward the light, which gives the world its depth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Shared } from './shared.js';
import { xf } from './models.js';
import { rng, noise2, clamp, smoothstep } from './utils.js';

// ------------------------------------------------------------------ fog
// [sun direction, strength] [sun color, height falloff] [base height, height density, 0, 0]
export const FogParams = new Float32Array(12);
FogParams.set([0, 1, 0, 0, 1, 1, 1, 0.1, 0, 0, 0, 0]);
{
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `
#ifdef USE_FOG
  varying vec3 vFogRel;
#endif`;
  C.fog_vertex = `
#ifdef USE_FOG
  vFogRel = mvPosition.xyz * mat3( viewMatrix );
#endif`;
  C.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogRel;
  uniform vec4 tlsFog[3];
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  vec4 tlsFogAt( vec3 rel ) {
    float d = length( rel );
    vec3 rd = rel / max( d, 0.001 );
    #ifdef FOG_EXP2
      float od = d * fogDensity;
      // Extra haze that pools in low ground, integrated along the view ray.
      float fall = tlsFog[1].w, h0 = cameraPosition.y - tlsFog[2].x;
      float dy = rel.y * fall;
      float k = abs( dy ) > 0.001 ? ( 1.0 - exp( -clamp( dy, -30.0, 30.0 ) ) ) / dy : 1.0;
      float pool = tlsFog[2].y * d * exp( -clamp( h0 * fall, -2.0, 30.0 ) ) * clamp( k, 0.0, 20.0 );
      float f = 1.0 - exp( -od * od - min( pool, 6.0 ) );
    #else
      float f = smoothstep( fogNear, fogFar, d );
    #endif
    float s = max( dot( rd, tlsFog[0].xyz ), 0.0 );
    vec3 c = fogColor + tlsFog[1].rgb * ( pow( s, 6.0 ) * 0.55 + pow( s, 40.0 ) * 0.6 ) * tlsFog[0].w;
    return vec4( c, f );
  }
#endif`;
  C.fog_fragment = `
#ifdef USE_FOG
  { vec4 fg = tlsFogAt( vFogRel ); gl_FragColor.rgb = mix( gl_FragColor.rgb, fg.rgb, fg.a ); }
#endif`;
  THREE.UniformsLib.fog.tlsFog = { value: FogParams };
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms && s.uniforms.fogColor) s.uniforms.tlsFog = { value: FogParams };
}

export function setFog(A, baseY = 0) {
  const d = new THREE.Vector3(...A.sky.sunDir).normalize(), c = new THREE.Color(A.sky.sunColor || 0xffffff), h = A.haze || {};
  const k = h.sun ?? 0.35;
  FogParams.set([d.x, d.y, d.z, 1, c.r * k, c.g * k, c.b * k, h.falloff ?? 0.22, baseY, h.density ?? 0.004, 0, 0]);
}

// ------------------------------------------------------------------ sky
export function buildSky(a, octaves = 5) {
  const geo = new THREE.SphereGeometry(900, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: { OCT: octaves },
    uniforms: {
      uTop: { value: new THREE.Color(a.top) }, uHorizon: { value: new THREE.Color(a.horizon) }, uBottom: { value: new THREE.Color(a.bottom || a.horizon) },
      uSunDir: { value: new THREE.Vector3(...a.sunDir).normalize() }, uSunColor: { value: new THREE.Color(a.sunColor || 0xffffff) },
      uSunSize: { value: a.sunSize ?? 0.02 }, uStars: { value: a.stars || 0 }, uClouds: { value: a.clouds ?? 0.4 },
      uCloudColor: { value: new THREE.Color(a.cloudColor || 0xffffff) }, uTime: Shared.time, uFlash: { value: 0 },
      uMoon: { value: a.moon ? 1 : 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor;
      uniform float uSunSize, uStars, uClouds, uTime, uFlash, uMoon;
      varying vec3 vDir;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.0-15.0)+10.0);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      const mat2 R = mat2(0.80, 0.60, -0.60, 0.80);
      float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<OCT;i++){ s+=n2(p)*a; p=R*p*2.03+7.1; a*=0.5; } return s; }
      float cover(vec2 p){ vec2 q = p + (vec2(n2(p * 1.3 + 3.1), n2(p * 1.3 + 9.2)) - 0.5) * 0.9; return fbm(q); }
      void main(){
        vec3 d = normalize(vDir), L = normalize(uSunDir);
        float h = d.y;
        float up = clamp(h, 0.0, 1.0);
        vec3 col = h > 0.0 ? mix(uHorizon, uTop, 1.0 - pow(1.0 - pow(up, 0.62), 2.2)) : mix(uHorizon, uBottom, clamp(-h*4.0,0.0,1.0));
        float sd = max(dot(d, L), 0.0);
        // Warm band around the horizon on the sun's side.
        float side = pow(clamp(dot(normalize(vec3(d.x, 0.001, d.z)), normalize(vec3(L.x, 0.001, L.z))) * 0.5 + 0.5, 0.0, 1.0), 3.0);
        col += uSunColor * side * exp(-up * 7.0) * 0.16;
        col += uSunColor * (pow(sd, 6.0) * 0.16 + pow(sd, 48.0) * 0.35 + pow(sd, 400.0) * 0.8);
        if (uStars > 0.0 && h > 0.0) {
          vec2 sp = d.xz / (h + 0.35) * 150.0; vec2 id = floor(sp); float r = h21(id);
          float s = step(0.993, r) * smoothstep(0.5, 0.05, length(fract(sp) - 0.5)) * (0.55 + 0.45 * sin(uTime * 2.0 + r * 900.0));
          col += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), fract(r * 91.0)) * s * 1.6 * uStars * smoothstep(0.02, 0.3, h);
        }
        // Sun, or a moon with dark seas.
        float disc = smoothstep(1.0 - uSunSize * 0.40, 1.0 - uSunSize * 0.36, sd);
        if (uMoon > 0.5) {
          vec3 tx = normalize(cross(L, vec3(0.0, 1.0, 0.01))), ty = cross(tx, L);
          vec2 mp = vec2(dot(d, tx), dot(d, ty)) / sqrt(uSunSize * 0.8);
          float seas = smoothstep(0.35, 0.7, fbm(mp * 1.7 + 4.0));
          float limb = sqrt(clamp(1.0 - dot(mp, mp), 0.0, 1.0));
          col = mix(col, uSunColor * (0.75 + 0.55 * limb) * (1.0 - 0.42 * seas) * 1.5, disc);
        } else col += uSunColor * disc * 5.0;
        if (uClouds > 0.0 && h > -0.05) {
          vec2 cp = d.xz / (h + 0.16) * 1.15 + vec2(uTime * 0.006, uTime * 0.0025);
          float base = cover(cp);
          float lo = mix(0.60, 0.33, uClouds);
          float c = smoothstep(lo, lo + 0.30, base);
          // Light: how much cloud lies between here and the sun.
          vec2 toSun = normalize(L.xz - d.xz * 0.2 + 1e-4) * 0.11;
          float shade = clamp((cover(cp + toSun) - base) * 3.2 + 0.5, 0.0, 1.0);
          float thick = smoothstep(lo + 0.05, lo + 0.5, base);
          vec3 lit = uCloudColor * (0.92 + 0.28 * (1.0 - shade)) + uSunColor * (pow(sd, 5.0) * 0.55 + 0.06) * (1.0 - thick * 0.75);
          vec3 dark = mix(uCloudColor * 0.42, uTop, 0.35);
          vec3 cc = mix(lit, dark, clamp(shade * 0.55 + thick * 0.45, 0.0, 1.0));
          cc += uSunColor * pow(sd, 14.0) * (1.0 - thick) * 0.9; // silver lining
          cc = mix(uHorizon, cc, smoothstep(-0.02, 0.22, h));
          float a = c * smoothstep(-0.02, 0.16, h) * clamp(0.45 + uClouds * 0.7, 0.0, 1.0);
          col = mix(col, cc, a);
          // High, thin cirrus.
          float ci = smoothstep(0.52, 0.9, fbm(vec2(cp.x * 0.35 + cp.y * 0.2, cp.y * 1.9) + 20.0)) * 0.22 * smoothstep(0.1, 0.5, h);
          col = mix(col, uCloudColor + uSunColor * 0.12, ci * (1.0 - a));
        }
        col += vec3(0.75, 0.8, 1.0) * uFlash * (0.6 + 0.8 * n2(d.xz * 3.0 + uTime));
        gl_FragColor = vec4(max(col, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.name = 'sky';
  return mesh;
}

// ------------------------------------------------------------------ mountains
// Eroded ridges in rings around the level. Each range is lit by the level's sun, carries snow and
// forest, and sinks into the haze at its foot, so the world seems to go on past the playable area.
export function buildMountains(center, a, sky, fogColor, fine = 1) {
  const group = new THREE.Group();
  const layers = a.layers || [{ r: 420, h: [60, 140], color: a.color || 0x4a5560, mix: 0.55 }, { r: 600, h: [90, 220], color: a.color || 0x4a5560, mix: 0.75 }];
  const sun = new THREE.Vector3(...sky.sunDir).normalize();
  const sunC = new THREE.Color(sky.sunColor || 0xffffff);
  const haze = new THREE.Color(a.tint ?? sky.horizon).lerp(new THREE.Color(fogColor), 0.5);
  const horizon = new THREE.Color(sky.horizon);
  const seed = (a.seed || 7) * 3.7;
  const ridged = (x, z, oct) => {
    let s = 0, amp = 0.5, f = 1, prev = 1;
    for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise2(x * f + seed + i * 17, z * f - seed)); n *= n; s += n * amp * prev; prev = clamp(n * 1.6, 0, 1); amp *= 0.5; f *= 2.05; }
    return s;
  };
  layers.forEach((L, li) => {
    const na = Math.round(420 * fine), nr = Math.round(20 * fine);
    const depth = L.r * 0.42;
    const H = new Float32Array((na + 1) * (nr + 1));
    const hAt = (i, j) => H[Math.max(0, Math.min(nr, j)) * (na + 1) + ((i % na) + na) % na];
    const place = (i, j) => { const ang = (i / na) * Math.PI * 2, rr = L.r - depth * 0.45 + (j / nr) * depth; return [Math.cos(ang) * rr, Math.sin(ang) * rr]; };
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const [x, z] = place(i % na, j);
      const t = j / nr;
      const env = Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.04, 0, 1)), 0.85);
      const big = 0.5 + 0.5 * noise2(x * 0.0042 + li * 31 + seed, z * 0.0042);
      const h = L.h[0] * 0.35 + (L.h[1] - L.h[0] * 0.35) * clamp(0.25 + 0.95 * big, 0, 1.15) * (0.35 + 1.05 * ridged(x * 0.0085, z * 0.0085, 6));
      H[j * (na + 1) + i] = h * env - 24 + (L.y || 0);
    }
    const n = (na + 1) * (nr + 1);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const base = new THREE.Color(L.color), snow = L.snow ? new THREE.Color(L.snow) : null, c = new THREE.Color(), N = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const k = j * (na + 1) + i, [x, z] = place(i % na, j), y = H[k];
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const [xa, za] = place(i + 1, j), [xb, zb] = place(i - 1, j), [xc, zc] = place(i % na, Math.min(nr, j + 1)), [xd, zd] = place(i % na, Math.max(0, j - 1));
      e1.set(xa - xb, hAt(i + 1, j) - hAt(i - 1, j), za - zb); e2.set(xc - xd, hAt(i, j + 1) - hAt(i, j - 1), zc - zd);
      N.crossVectors(e2, e1).normalize(); if (N.y < 0) N.negate();
      const t = clamp((y + 24) / L.h[1], 0, 1);
      const rough = noise2(x * 0.06, z * 0.06 + y * 0.05);
      c.copy(base).multiplyScalar(0.72 + 0.35 * t + rough * 0.12);
      if (snow) {
        const s = smoothstep(0.34, 0.56, t + rough * 0.12) * smoothstep(0.35, 0.72, N.y + 0.12 + rough * 0.1);
        c.lerp(snow, s);
      }
      const lit = clamp(N.dot(sun), 0, 1);
      c.multiplyScalar(0.55 + 0.25 * N.y);
      c.r += sunC.r * lit * 0.34 * (0.35 + c.r * 1.4); c.g += sunC.g * lit * 0.34 * (0.35 + c.g * 1.4); c.b += sunC.b * lit * 0.34 * (0.35 + c.b * 1.4);
      c.lerp(horizon, L.mix * 0.72);
      c.lerp(haze, smoothstep(0.34, 0.0, t) * 0.92);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    const idx = new Uint32Array(na * nr * 6);
    let q = 0;
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const o = j * (na + 1) + i; idx.set([o, o + na + 1, o + 1, o + 1, o + na + 1, o + na + 2], q); q += 6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    mesh.position.set(center.x, 0, center.z);
    mesh.renderOrder = -5 - li * 0.1;
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  group.name = 'mountains';
  return group;
}

// ------------------------------------------------------------------ light shafts
export function lightShafts(spots, color = 0xfff2c0) {
  const geos = [];
  const r = rng(5);
  for (const s of spots) {
    for (let k = 0; k < 3; k++) {
      const w = (s.r1 || 2.2) * r.range(0.25, 0.7), h = s.h || 16;
      const g = new THREE.CylinderGeometry((s.r0 || 0.6) * r.range(0.25, 0.7), w, h, 12, 1, true);
      const a = r.range(0, 6.28), d = (s.r1 || 2.2) * 0.6;
      const n = g.attributes.position.count, seed = new Float32Array(n).fill(r());
      g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      xf(g, [s.x + Math.cos(a) * d, s.y + h / 2, s.z + Math.sin(a) * d], [s.tilt || 18, s.yaw || 30, 0]);
      geos.push(g);
    }
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: Shared.time },
    vertexShader: `attribute float aSeed; varying float vY; varying float vS; varying vec3 vN; varying vec3 vV; varying float vA;
      void main(){ vY = uv.y; vS = aSeed; vA = uv.x; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying float vY; varying float vS; varying vec3 vN; varying vec3 vV; varying float vA;
      void main(){ float dist = length(vV); float edge = pow(abs(dot(normalize(vN), vV / dist)), 2.2);
      float drift = 0.65 + 0.35 * sin(uTime * (0.25 + vS * 0.3) + vS * 30.0 + vA * 6.28);
      float a = edge * smoothstep(0.0, 0.45, vY) * smoothstep(1.0, 0.7, vY) * 0.10 * drift * smoothstep(1.0, 5.0, dist);
      gl_FragColor = vec4(uColor * a, a); }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
  mesh.renderOrder = 7;
  mesh.name = 'shafts';
  return mesh;
}
