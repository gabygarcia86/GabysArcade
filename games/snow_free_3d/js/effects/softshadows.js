// Percentage-closer soft shadows: sharp where an object touches the snow, softer with distance.
// three.js has no setting for this, so it replaces the lookup of the plain shadow map type, which is
// the one that keeps raw depths. SHADOW_BOX is the size of the sun's shadow camera with soft shadows.
import * as THREE from 'three';

export const SHADOW_BOX = { half: 46, near: 1, far: 220 };
const SOFTNESS = 0.045; // how fast an edge blurs per metre between the object and its shadow

const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
const from = chunk.lastIndexOf('float depth = texture2D( shadowMap, shadowCoord.xy ).r;'), to = chunk.indexOf('#endif', from) + '#endif'.length;
if (from > 0) {
  const K = ((SHADOW_BOX.far - SHADOW_BOX.near) * SOFTNESS / (SHADOW_BOX.half * 2)).toFixed(5);
  THREE.ShaderChunk.shadowmap_pars_fragment = `${chunk.slice(0, from)}
    float texel = 1.0 / shadowMapSize.x, phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, sum = 0.0, cnt = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      float a = float( i ) * 2.39996 + phi, d = texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 8.0 ) * 0.0062 ).r;
      if ( d < shadowCoord.z ) { sum += d; cnt += 1.0; }
    }
    if ( cnt > 0.0 ) {
      float rad = clamp( ( shadowCoord.z - sum / cnt ) * ${K}, texel * 1.3, 0.0075 ), lit = 0.0;
      for ( int i = 0; i < 14; i ++ ) {
        float a = float( i ) * 2.39996 + phi, r = sqrt( ( float( i ) + 0.5 ) / 14.0 ) * rad;
        lit += step( shadowCoord.z - r * 0.1, texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r ).r );
      }
      shadow = lit / 14.0;
    }${chunk.slice(to)}`;
} else console.warn('Soft shadows: the shadow lookup of three.js has changed, so shadows keep hard edges.');
