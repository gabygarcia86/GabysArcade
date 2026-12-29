/* Shader code shared by the materials, the sky, the sea and the screen effects. */
export const NOISE = /* glsl */ `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;

// Soft shadows that are sharp where things touch and blur with distance (PCSS). Replaces three.js's
// plain shadow lookup, which only High and Ultra use (they switch the shadow map to raw depth)
export const PCSS = /* glsl */ `
#ifndef PCSS_SEARCH
#define PCSS_SEARCH 9
#define PCSS_FILTER 14
#endif
float pcssNoise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 pcssDisk(int i, float n, float phi){ float r = sqrt((float(i) + .5) / n), t = float(i) * 2.399963 + phi; return vec2(cos(t), sin(t)) * r; }
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias;
  if (shadowCoord.x < 0. || shadowCoord.x > 1. || shadowCoord.y < 0. || shadowCoord.y > 1. || shadowCoord.z > 1.) return 1.;
  float phi = pcssNoise(gl_FragCoord.xy) * 6.2831853, block = 0., n = 0., search = 14. / shadowMapSize.x * (shadowMapSize.x / 2048.);
  for (int i = 0; i < PCSS_SEARCH; i++) { float d = texture2D(shadowMap, shadowCoord.xy + pcssDisk(i, float(PCSS_SEARCH), phi) * search).r; if (d < shadowCoord.z) { block += d; n += 1.; } }
  if (n < .5) return 1.;
  float soft = clamp((shadowCoord.z - block / n) * shadowRadius, 1.1 / shadowMapSize.x, .011), lit = 0.;
  for (int i = 0; i < PCSS_FILTER; i++) lit += step(shadowCoord.z - soft * .06, texture2D(shadowMap, shadowCoord.xy + pcssDisk(i, float(PCSS_FILTER), phi) * soft).r);
  vec2 edge = smoothstep(vec2(0.), vec2(.06), shadowCoord.xy) * smoothstep(vec2(0.), vec2(.06), 1. - shadowCoord.xy);
  return mix(1., lit / float(PCSS_FILTER), shadowIntensity * edge.x * edge.y);
}`;

export const SKY = {
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */ `varying vec3 vDir; uniform vec3 uTop, uMid, uLow, uSun, uSunDir; uniform float uStars, uCode, uTime, uLinear; ${NOISE}
  void main(){
    vec3 d = normalize(vDir); float h = d.y;
    vec3 c = mix(uLow, uMid, smoothstep(-.06, .22, h)); c = mix(c, uTop, smoothstep(.16, .85, h)); c = mix(c, uLow * .6, smoothstep(0., -.5, h) * .7);
    float s = max(0., dot(d, uSunDir)); c += uSun * (pow(s, 900.) * 6. + pow(s, 40.) * .32 + pow(s, 6.) * .13) * (1. - uCode);
    vec2 q = vec2(atan(d.x, d.z) * 3., h * 6.); c += uLow * .16 * smoothstep(.5, .85, fbm(q * vec2(.8, 2.2) + uTime * .012)) * smoothstep(-.1, .1, h) * smoothstep(.7, .2, h);
    if (uStars > 0.) { vec3 g = d * 90.; vec3 i = floor(g); float r = h13(i); if (r > .988) { float k = length(fract(g) - .5); c += vec3(.8, .95, 1.2) * smoothstep(.22, .0, k) * uStars * (.6 + .6 * sin(uTime * 2. + r * 900.)) * smoothstep(0., .25, h); } }
    if (uCode > 0.) { float col = floor(atan(d.x, d.z) * 38.), sp = .5 + h12(vec2(col, 3.)) * 1.4, y = (h * 26.) + uTime * sp + h12(vec2(col, 9.)) * 40.; float row = floor(y), run = fract(row / 14. + h12(vec2(col, 1.))); vec2 f = vec2(fract(atan(d.x, d.z) * 38.), fract(y)); vec2 cell = floor(f * vec2(4., 5.)); float on = step(.45, h12(cell + vec2(col * 7., row + floor(uTime * 3. + col)))); c += vec3(.25, 1.1, .45) * on * pow(run, 3.) * .55 * smoothstep(-.35, .1, h) * smoothstep(1., .5, h) * step(.12, f.x) * step(.12, f.y); }
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
// What lies below everything: a circuit board, a neon stream, clouds, lava, a disk, code or a grid
export const SEA = {
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `varying vec3 vW; uniform vec3 uA, uB, uFog, uLow, uDeep; uniform float uTime, uFar; uniform int uKind; ${NOISE}
  float line(float x, float w){ float f = abs(fract(x) - .5), a = fwidth(x); return smoothstep(w + a, w, f) * smoothstep(1.2, .2, a); }
  void main(){
    vec2 p = vW.xz; float d = distance(p, cameraPosition.xz); vec3 c = uDeep;
    if (uKind == 0) { vec2 g = p * .125, i = floor(g), f = fract(g); float r = h12(i); vec2 t = r > .5 ? f : vec2(1. - f.x, f.y); float a = min(abs(length(t) - .5), abs(length(t - 1.) - .5)), w = fwidth(g.x) * 1.2; float tr = smoothstep(.05 + w, .05, a), big = smoothstep(.62, .7, vn(p * .03)); c = mix(uDeep, uDeep * 1.5, vn(p * .4)); c = mix(c, uA * .55, tr * (1. - big)); float run = fract((f.x + f.y) * .5 + h12(i + 4.) - uTime * .25); c += uA * tr * smoothstep(.9, 1., run) * 1.4 * step(.6, h12(i + 9.)); { vec2 pf = fract(p * .5) - .5; float pad = smoothstep(.3, .24, length(pf)) * step(.55, h12(floor(p * .5))); c = mix(c, uDeep * .55, big); c = mix(c, uB * .55, big * pad); } }
    else if (uKind == 1) { vec2 q = p * .06; vec2 flow = vec2(vn(q * .7) - .5, 1.); float a = fract(uTime * .12), b = fract(a + .5); float n1 = fbm(q - flow * a * 2.), n2 = fbm(q + 7. - flow * b * 2.); float n = mix(n1, n2, abs(1. - 2. * a)); c = mix(uDeep, uA * .5, smoothstep(.35, .75, n)); c += uB * smoothstep(.62, .66, n) * smoothstep(.72, .66, n) * 1.3; }
    else if (uKind == 2) { float n = fbm(p * .02 + uTime * .02), m = fbm(p * .05 - uTime * .03 + n * 2.); c = mix(uDeep, uLow, smoothstep(.25, .75, n * .6 + m * .5)); }
    else if (uKind == 3) { float n = fbm(p * .035 + vec2(uTime * .03, 0.)), m = abs(fbm(p * .07 + n * 2.4 - uTime * .02) - .47); c = mix(vec3(1.9, .55, .12), uDeep, smoothstep(.0, .11, m)); c += uB * 0.; }
    else if (uKind == 4) { float r = length(p), a = atan(p.x, p.y); c = uDeep * (1. + .25 * sin(r * 2.2)) * (.8 + .2 * vn(vec2(r * .8, 1.))); c += uA * pow(max(0., cos(a * 2. - uTime * .3)), 26.) * .4 + uA * line(r * .05, .012) * .5; }
    else if (uKind == 5) { vec2 g = p * .35, i = floor(g), f = fract(g); float y = i.y + floor(uTime * (2. + 5. * h12(vec2(i.x, 1.)))); float on = step(.5, h12(floor(f * 4.) + vec2(i.x * 5., y))); c = uDeep + uA * on * pow(h12(vec2(i.x, floor(y / 7.))), 5.) * .9 * smoothstep(90., 20., d); }
    else { float g = max(line(p.x * .1, .015), line(p.y * .1, .015)); c = uDeep + uA * g * .8; vec2 i = floor(p * .1 + .5); float pulse = smoothstep(.06, .0, abs(fract(length(i) * .06 - uTime * .12) - .5)); c += uA * g * pulse * 1.6 + uB * .16 * vn(p * .03); }
    float f = smoothstep(uFar * .25, uFar * .92, d); gl_FragColor = vec4(mix(c, uFog, f), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
// Data streams and speed roads: two phases of the same pattern along a flow direction that bends around
// the banks, blended so that it never jumps
export const STREAM = {
  vertexShader: `varying vec2 vUv; varying vec3 vW; attribute vec2 size; varying vec2 vS; void main(){ vUv = uv; vS = size; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec2 vS; uniform vec3 uA, uB, uFog; uniform float uTime, uSpeed, uRoad, uNear, uFar; ${NOISE}
  void main(){
    vec2 p = vec2((vUv.x - .5) * vS.x, vUv.y * vS.y); float bank = smoothstep(0., .9, min(vUv.x, 1. - vUv.x) * vS.x), k = uSpeed; vec3 c; float a = .9;
    if (uRoad > .5) { float y = p.y * .5 - uTime * k * .5, v = abs(vUv.x - .5) * 2.; float ch = fract(y + v * 1.1); float arrow = smoothstep(.0, .08, ch) * smoothstep(.34, .26, ch); c = mix(vec3(.03, .03, .07), uA * 1.7, arrow * smoothstep(.95, .8, v)); c += uB * smoothstep(.86, .9, v) * smoothstep(1., .95, v) * 1.8; a = .95; }
    else { vec2 flow = vec2((vn(p * .5) - .5) * bank * 1.2, 1.) * k; float t = uTime * .5, f1 = fract(t), f2 = fract(t + .5); float n1 = fbm(p * vec2(1.3, .55) - flow * f1 * .9), n2 = fbm(p * vec2(1.3, .55) + 11.3 - flow * f2 * .9), n = mix(n1, n2, abs(1. - 2. * f1)); c = mix(uA * .22, uA * .8, smoothstep(.3, .75, n)); c += uB * smoothstep(.56, .6, n) * smoothstep(.68, .6, n) * 1.5; float foam = (1. - bank) * smoothstep(.35, .6, n1 + .1); c = mix(c, vec3(1.2), foam * .8); c += vec3(1.) * smoothstep(.72, .8, n) * .7; }
    float d = distance(vW, cameraPosition); gl_FragColor = vec4(mix(c, uFog, smoothstep(uNear, uFar, d) * .95), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
// Light seen in the air: lamp cones, portal and checkpoint beams
export const BEAM = {
  vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uColor; uniform float uPower, uTime; void main(){ float e = pow(abs(dot(vN, vV)), 1.6), y = vUv.y; float a = e * smoothstep(0., .25, y) * mix(.25, 1., y) * (.9 + .1 * sin(uTime * 3. + y * 9.)); gl_FragColor = vec4(uColor * a * uPower, 1.); 
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
const QUAD = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
// Soft darkening where surfaces meet, worked out from the depth picture at half size
export const AO = { vertexShader: QUAD, fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uProj, uInv; uniform vec2 uPx; uniform float uRadius;
  vec3 pos(vec2 u){ vec4 p = uInv * vec4(vec3(u, texture2D(tDepth, u).r) * 2. - 1., 1.); return p.xyz / p.w; }
  void main(){ float raw = texture2D(tDepth, vUv).r; if (raw >= .9999) { gl_FragColor = vec4(1.); return; } vec3 p = pos(vUv);
    vec3 r = pos(vUv + vec2(uPx.x, 0.)) - p, l = p - pos(vUv - vec2(uPx.x, 0.)), u = pos(vUv + vec2(0., uPx.y)) - p, d = p - pos(vUv - vec2(0., uPx.y)); vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float phi = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, occ = 0., size = uRadius * uProj[1][1] / -p.z * .5;
    for (int i = 0; i < AO_TAPS; i++) { float k = (float(i) + .5) / float(AO_TAPS), t = float(i) * 2.4 + phi; vec2 o = vec2(cos(t), sin(t)) * k * size; o.x *= uPx.x / uPx.y; vec3 v = pos(vUv + o) - p; float len = length(v); occ += max(0., dot(n, v / (len + .0001)) - .16) * smoothstep(uRadius * 1.6, uRadius * .2, len); }
    gl_FragColor = vec4(vec3(clamp(1. - occ / float(AO_TAPS) * 1.7, 0., 1.)), 1.); }` };
// Sun shafts: smears the bright sky around the sun outwards, at a quarter of the size
export const SHAFTS = { vertexShader: QUAD, fragmentShader: `varying vec2 vUv; uniform sampler2D tDepth, tColor; uniform vec2 uSun; void main(){ vec2 d = (uSun - vUv) * .045, u = vUv + d * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec3 s = vec3(0.); float w = 1.; for (int i = 0; i < 20; i++) { float sky = step(.9999, texture2D(tDepth, u).r); s += min(texture2D(tColor, u).rgb, vec3(3.)) * sky * w * smoothstep(.75, .0, distance(u, uSun)); w *= .93; u += d; } gl_FragColor = vec4(s / 20., 1.); }` };
// The last step: contact shading, bloom, shafts, focus blur, tone mapping, color grading, glitches
export const FINAL = { vertexShader: QUAD, fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tAO, tShafts, tDepth; uniform vec2 uPx; uniform vec3 uTint, uFlash; uniform float uTime, uGlitch, uVig, uSat, uHurt, uAO, uShaft, uFocus, uBlur, uNear, uFar, uScan, uFade, uChroma; ${NOISE}
  float dist(vec2 u){ float z = texture2D(tDepth, u).r * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, np = 1. - d * d / (p + d - .76); c *= np / p; float g = 1. - 1. / (.15 * (p - np) + 1.); return mix(c, vec3(np), g); }
  vec3 look(vec2 u){ vec3 c = texture2D(tColor, u).rgb;
    #ifdef HAS_AO
    vec2 q = uPx * 1.5; float a = texture2D(tAO, u + q).r + texture2D(tAO, u - q).r + texture2D(tAO, u + vec2(q.x, -q.y)).r + texture2D(tAO, u + vec2(-q.x, q.y)).r; c *= mix(1., a * .25, uAO);
    #endif
    return c; }
  void main(){ vec2 u = vUv;
    if (uGlitch > .001) { float b = floor(u.y * 24.), t = floor(uTime * 18.); if (h12(vec2(b, t)) < uGlitch * .7) u.x += (h12(vec2(t, b)) - .5) * uGlitch * .22; vec2 bl = floor(u * vec2(16., 9.)); if (h12(bl + t) < uGlitch * .16) u += (vec2(h12(bl), h12(bl + 3.)) - .5) * .12 * uGlitch; }
    vec3 c; float ch = uChroma + uGlitch * .012;
    if (ch > .0004) { vec2 o = (u - .5) * ch; c = vec3(look(u + o).r, look(u).g, look(u - o).b); } else c = look(u);
    #ifdef HAS_DOF
    if (uBlur > .001) { float z = dist(u), co = clamp(abs(z - uFocus) / max(uFocus * .7, 1.5) - .18, 0., 1.) * uBlur; if (co > .01) { vec3 s = c; float n = 1.; for (int i = 0; i < 22; i++) { float r = sqrt((float(i) + .5) / 22.), t = float(i) * 2.4; vec2 o = vec2(cos(t), sin(t)) * r * co * uPx * 13.; float zz = dist(u + o); float w = zz > z - .5 ? 1. : clamp(abs(zz - uFocus) / max(uFocus * .7, 1.5) - .18, 0., 1.); s += min(texture2D(tColor, u + o).rgb, vec3(6.)) * w; n += w; } c = s / n; } }
    #endif
    #ifdef HAS_SHAFTS
    c += texture2D(tShafts, u).rgb * uShaft;
    #endif
    c = neutral(c * 1.06); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uSat); c *= uTint; c = mix(c, c * c * (3. - 2. * c), .22);
    vec2 v = vUv - .5; float vg = dot(v, v); c *= 1. - vg * uVig; c = mix(c, vec3(.9, .08, .16), uHurt * smoothstep(.08, .5, vg)); c += uFlash;
    if (uScan > 0.) c *= 1. - uScan * (.5 + .5 * sin(vUv.y / uPx.y * 1.6));
    c *= uFade; c = pow(max(c, 0.), vec3(1. / 2.2)); gl_FragColor = vec4(c + (h12(gl_FragCoord.xy + fract(uTime)) - .5) / 255., 1.); }` };
// The polished floor of the overworld: a real reflection, clearest at a flat angle and broken up by worn tiles
export const MIRROR = {
  name: "Mirror", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying vec2 vP; void main(){ vUv = textureMatrix * vec4(position, 1.); vP = position.xy; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW; varying vec2 vP; ${NOISE}
  void main(){
    vec3 V = normalize(cameraPosition - vW); float worn = vn3(vW * .9) * .6 + vn3(vW * 4.3) * .4; vec2 g = abs(fract(vP / 2.4) - .5); float seam = smoothstep(.485, .47, max(g.x, g.y));
    vec4 uv = vUv; uv.xy += (vec2(vn3(vW * 2.1), vn3(vW * 2.1 + 9.)) - .5) * .022 * uv.w;
    vec3 c = vec3(0.); for (int i = 0; i < 5; i++) c += min(texture2DProj(tDiffuse, uv + vec4(0., float(i - 2) * .0035 * uv.w, 0., 0.)).rgb, vec3(3.)); c /= 5.;
    float r = length(vP), edge = smoothstep(19.2, 18.2, r) * smoothstep(5.6, 6.6, r), f = mix(.13, .8, pow(1. - clamp(V.y, 0., 1.), 2.6)) * smoothstep(.85, .3, worn) * (.35 + .65 * seam) * edge;
    gl_FragColor = vec4(c * color, f);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
