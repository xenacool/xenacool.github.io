// Workaround for ARM Mali GLSL ES 3.00 compiler error
// `S0032: no default precision defined for variable 'float[6]'`
// triggered by naga's translation of `bevy_gradmesh`'s `km_lift` -> `array<f32, 6>`.
// Replaces `km_lift` + `km_integrate` + `kubelka_munk_mix` with an equivalent
// `vec3`-only implementation (zero `float[6]` arrays).

const KM_VEC3_GLSL = `vec3 km_r_to_ks3(vec3 r) {
    vec3 rc = clamp(r, vec3(0.01), vec3(0.999));
    vec3 d = vec3(1.0) - rc;
    return (d * d) / (2.0 * rc);
}

vec3 km_ks_to_r3(vec3 ks) {
    return clamp(vec3(1.0) + ks - sqrt(ks * ks + 2.0 * ks), vec3(0.0), vec3(1.0));
}

vec3 kubelka_munk_mix(vec3 a, vec3 b, float t) {
    vec3 ca = clamp(a, vec3(0.0), vec3(1.0));
    vec3 cb = clamp(b, vec3(0.0), vec3(1.0));
    vec3 sa_lo = vec3(ca.z, 0.45 * ca.y + 0.55 * ca.z, 0.05 * ca.x + 0.80 * ca.y + 0.15 * ca.z);
    vec3 sa_hi = vec3(0.50 * ca.x + 0.50 * ca.y, 0.85 * ca.x + 0.15 * ca.y, ca.x);
    vec3 sb_lo = vec3(cb.z, 0.45 * cb.y + 0.55 * cb.z, 0.05 * cb.x + 0.80 * cb.y + 0.15 * cb.z);
    vec3 sb_hi = vec3(0.50 * cb.x + 0.50 * cb.y, 0.85 * cb.x + 0.15 * cb.y, cb.x);
    vec3 sm_lo = km_ks_to_r3(mix(km_r_to_ks3(sa_lo), km_r_to_ks3(sb_lo), t));
    vec3 sm_hi = km_ks_to_r3(mix(km_r_to_ks3(sa_hi), km_r_to_ks3(sb_hi), t));
    vec3 km = vec3(
        0.20 * sm_hi.x + 0.35 * sm_hi.y + 0.45 * sm_hi.z,
        0.30 * sm_lo.y + 0.45 * sm_lo.z + 0.25 * sm_hi.x,
        0.65 * sm_lo.x + 0.30 * sm_lo.y + 0.05 * sm_lo.z
    );
    vec3 ia = vec3(
        0.20 * sa_hi.x + 0.35 * sa_hi.y + 0.45 * sa_hi.z,
        0.30 * sa_lo.y + 0.45 * sa_lo.z + 0.25 * sa_hi.x,
        0.65 * sa_lo.x + 0.30 * sa_lo.y + 0.05 * sa_lo.z
    );
    vec3 ib = vec3(
        0.20 * sb_hi.x + 0.35 * sb_hi.y + 0.45 * sb_hi.z,
        0.30 * sb_lo.y + 0.45 * sb_lo.z + 0.25 * sb_hi.x,
        0.65 * sb_lo.x + 0.30 * sb_lo.y + 0.05 * sb_lo.z
    );
    return clamp(km + mix(a - ia, b - ib, t), vec3(0.0), vec3(1.0));
}`;

export function patchMaliShaderSource(src) {
  if (typeof src !== 'string') {
    return src;
  }
  const start = src.indexOf('float[6] km_lift(');
  if (start === -1) {
    return src;
  }
  const mixStart = src.indexOf('vec3 kubelka_munk_mix(', start);
  if (mixStart === -1) {
    return src;
  }
  const bodyStart = src.indexOf('{', mixStart);
  if (bodyStart === -1) {
    return src;
  }
  let depth = 0;
  let end = -1;
  for (let i = bodyStart; i < src.length; i++) {
    if (src[i] === '{') {
      depth++;
    } else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end === -1) {
    return src;
  }
  return src.slice(0, start) + KM_VEC3_GLSL + src.slice(end);
}

const INSTALLED = Symbol('webgl_mali_fix_installed');

export function installMaliShaderFix(proto = typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext.prototype : null) {
  if (!proto || proto[INSTALLED] || typeof proto.shaderSource !== 'function') {
    return;
  }
  const origShaderSource = proto.shaderSource;
  proto.shaderSource = function shaderSourcePatched(shader, src) {
    return origShaderSource.call(this, shader, patchMaliShaderSource(src));
  };
  proto[INSTALLED] = true;
}
