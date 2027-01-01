// Percentage-closer soft shadows: sharp where an object touches the ground, softer with distance.
// three.js has no setting for this, so it replaces the lookup of the plain shadow map type, which is
// the one that keeps raw depths. The grass reads the same map (see SHADE in shading.js).
import * as THREE from 'three';

export const SHADOW_DEPTH = { near: 1, far: 150, back: 75 }; // of the sun's shadow camera, metres
const SOFTNESS = 0.05; // how fast an edge blurs per metre between the object and its shadow

const original = THREE.ShaderChunk.shadowmap_pars_fragment;
const from = original.lastIndexOf('float depth = texture2D( shadowMap, shadowCoord.xy ).r;'), to = original.indexOf('#endif', from) + '#endif'.length;
if (from < 0) console.warn('Soft shadows: the shadow lookup of three.js has changed, so shadows keep hard edges.');

export let shadowKey = '';
// Call before the materials are built. half: half the width of the lit square in metres
export function setShadows(soft, half) {
  const key = `${soft ? 'soft' : 'plain'}${half}`;
  if (from < 0 || key === shadowKey) return;
  shadowKey = key;
  const K = (((SHADOW_DEPTH.far - SHADOW_DEPTH.near) * SOFTNESS) / (half * 2)).toFixed(5), reach = (0.55 / (half * 2)).toFixed(5), most = (0.62 / (half * 2)).toFixed(5);
  const phi = 'float texel = 1.0 / shadowMapSize.x, phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;';
  const body = soft ? `${phi} float sum = 0.0, cnt = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      float a = float( i ) * 2.39996 + phi, d = texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 8.0 ) * ${reach} ).r;
      if ( d < shadowCoord.z ) { sum += d; cnt += 1.0; }
    }
    if ( cnt > 0.0 ) {
      float rad = clamp( ( shadowCoord.z - sum / cnt ) * ${K}, texel * 1.3, ${most} ), lit = 0.0;
      for ( int i = 0; i < 14; i ++ ) {
        float a = float( i ) * 2.39996 + phi, r = sqrt( ( float( i ) + 0.5 ) / 14.0 ) * rad;
        lit += step( shadowCoord.z - r * 0.12, texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r ).r );
      }
      shadow = lit / 14.0;
    }` : `${phi} shadow = 0.0;
    for ( int i = 0; i < 5; i ++ ) { float a = float( i ) * 2.39996 + phi, r = sqrt( ( float( i ) + 0.5 ) / 5.0 ) * texel * 1.9; shadow += step( shadowCoord.z - r * 0.12, texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r ).r ) * 0.2; }`;
  THREE.ShaderChunk.shadowmap_pars_fragment = `${original.slice(0, from)}\n    ${body}${original.slice(to)}`;
}
