// "Captured light" pearl interior, shared by the game pearls and the portfolio hero marble.
// pearlLight() marches through a unit sphere in object space and returns the emitted
// light: a twisting gold-to-cyan ribbon, a warm core, and drifting motes.
// objPos is the surface point and camObj the camera, both in the sphere's object space.
export const PEARL_LIGHT_GLSL = /* glsl */ `
float plHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float plNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(plHash(i), plHash(i + vec3(1, 0, 0)), f.x), mix(plHash(i + vec3(0, 1, 0)), plHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(plHash(i + vec3(0, 0, 1)), plHash(i + vec3(1, 0, 1)), f.x), mix(plHash(i + vec3(0, 1, 1)), plHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float plFbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * plNoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
vec3 pearlLight(vec3 objPos, vec3 camObj, float time, float boost) {
  float rad = length(objPos);
  vec3 ro = objPos / rad;
  vec3 rd = normalize(ro - camObj / rad);
  vec3 rr = refract(rd, ro, 1.0 / 1.5);
  float tExit = -2.0 * dot(ro, rr);
  float dt = tExit / 36.0;
  vec3 acc = vec3(0.0);
  float trans = 1.0;
  for (int i = 0; i < 36; i++) {
    vec3 q = ro + rr * (float(i) + 0.5) * dt;
    float a = q.y * 2.6 + time * (0.4 + boost * 0.6);
    float c = cos(a), s = sin(a);
    vec3 r = vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z);
    float fade = smoothstep(0.9, 0.3, length(q.xz)) * smoothstep(0.98, 0.45, abs(q.y));
    float g = plFbm(q * 4.5 + vec3(0.0, time * 0.15, 0.0));
    float sheet = exp(-pow(r.z * (13.0 + g * 9.0), 2.0)) * fade;
    float core = exp(-dot(q, q) * 15.0);
    vec3 rc = mix(vec3(1.0, 0.64, 0.28), vec3(0.48, 0.97, 0.92), smoothstep(-0.6, 0.6, r.x));
    vec3 e = rc * sheet * (0.5 + g) * 4.4 + vec3(1.0, 0.87, 0.64) * core * (3.0 + boost * 3.0);
    e += vec3(1.0, 0.9, 0.75) * smoothstep(0.88, 0.95, plNoise(q * 24.0 + time * 0.25)) * 1.6 * fade;
    acc += e * trans * dt;
    trans *= exp(-(sheet * 1.4 + 0.18) * dt);
  }
  return acc;
}
`;
