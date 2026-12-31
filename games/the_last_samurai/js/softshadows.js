// Percentage-closer soft shadows: sharp where an object touches the ground, softer with distance.
// three.js has no setting for this, so it replaces the lookup of the plain shadow map type, which
// is the one that keeps raw depths. The sizes match the sun's shadow camera in game.js.
import * as THREE from 'three';

export const SHADOW_BOX = { half: 34, near: 1, far: 160 };
const SOFTNESS = 0.05; // how fast an edge blurs per metre between the object and its shadow

const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
const from = chunk.lastIndexOf('float depth = texture2D( shadowMap, shadowCoord.xy ).r;');
const to = chunk.indexOf('#endif', from) + '#endif'.length;
if (from > 0) {
  const K = ((SHADOW_BOX.far - SHADOW_BOX.near) * SOFTNESS / (SHADOW_BOX.half * 2)).toFixed(5);
  const soft = `
    float texel = 1.0 / shadowMapSize.x;
    float phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
    float sum = 0.0, cnt = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      float a = float( i ) * 2.39996 + phi;
      float d = texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 8.0 ) * 0.0075 ).r;
      if ( d < shadowCoord.z ) { sum += d; cnt += 1.0; }
    }
    if ( cnt > 0.0 ) {
      float rad = clamp( ( shadowCoord.z - sum / cnt ) * ${K}, texel * 1.3, 0.0085 ), lit = 0.0;
      for ( int i = 0; i < 14; i ++ ) {
        float a = float( i ) * 2.39996 + phi, r = sqrt( ( float( i ) + 0.5 ) / 14.0 ) * rad;
        lit += step( shadowCoord.z - r * 0.09, texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r ).r );
      }
      shadow = lit / 14.0;
    }`;
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, from) + soft + chunk.slice(to);
}
