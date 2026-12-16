import test from 'node:test';
import assert from 'node:assert/strict';
import { patchMaliShaderSource, installMaliShaderFix } from './webgl_mali_fix.js';

const SAMPLE_NAGA_SHADER = `#version 300 es
precision highp float;

float km_ks_to_r(float ks) {
    return clamp(1.0 + ks - sqrt(ks * ks + 2.0 * ks), 0.0, 1.0);
}

float[6] km_lift(vec3 c_3) {
    return float[6](c_3.z, c_3.y, c_3.x, c_3.x, c_3.y, c_3.z);
}

vec3 km_integrate(float s[6]) {
    return vec3(s[0], s[1], s[2]);
}

vec3 kubelka_munk_mix(vec3 a, vec3 b, float t_2) {
    float _e3[6] = km_lift(a);
    while (true) {
        if (true) { break; }
    }
    return km_integrate(_e3);
}

void main() {
    vec3 c = kubelka_munk_mix(vec3(1.0), vec3(0.0), 0.5);
}
`;

test('patchMaliShaderSource replaces float[6] km_lift and kubelka_munk_mix with vec3 version', () => {
  const patched = patchMaliShaderSource(SAMPLE_NAGA_SHADER);
  assert.ok(!patched.includes('float[6]'), 'should remove float[6] declarations');
  assert.ok(!patched.includes('km_lift('), 'should remove km_lift');
  assert.ok(patched.includes('vec3 kubelka_munk_mix(vec3 a, vec3 b, float t)'), 'should keep kubelka_munk_mix');
  assert.ok(patched.includes('void main()'), 'should preserve trailing shader code');
  assert.ok(patched.includes('float km_ks_to_r('), 'should preserve leading shader code');
});

test('patchMaliShaderSource leaves unrelated shaders unchanged', () => {
  const plain = '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }\n';
  assert.equal(patchMaliShaderSource(plain), plain);
});

test('installMaliShaderFix wraps shaderSource once and patches incoming sources', () => {
  const seen = [];
  const fakeProto = {
    shaderSource(shader, src) {
      seen.push({ shader, src });
    },
  };
  installMaliShaderFix(fakeProto);
  installMaliShaderFix(fakeProto);

  fakeProto.shaderSource('frag', SAMPLE_NAGA_SHADER);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].shader, 'frag');
  assert.ok(!seen[0].src.includes('float[6]'));
});
