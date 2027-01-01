import { PEARL_LIGHT_GLSL } from "../../projects/lumen-well/js/pearl-light.js?v=1";

const WORLD_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vUv = uv;
  vObj = position;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Chord distance between unit normals follows the sphere, including the
// foreshortening at the horizon. Only surface fragments receive the pulse.
const SURFACE_WAVE = /* glsl */ `
uniform vec3 uImpact;
uniform float uWave;
float surfaceWave(vec3 n) {
  if (uWave < 0.0 || uWave > 1.0) return 0.0;
  float d = length(n - uImpact) - 1.75 * uWave;
  float front = exp(-abs(d) * 115.0) + 0.32 * exp(-abs(d) * 19.0);
  float echo = exp(-abs(d + 0.26) * 82.0);
  float wash = smoothstep(0.0, 0.13, -d) * exp(-abs(d) * 3.5);
  return (front + 0.48 * echo + 0.36 * wash) * (1.0 - smoothstep(0.72, 1.0, uWave));
}
`;

const GLOBE_FRAG = /* glsl */ `
${SURFACE_WAVE}
uniform sampler2D uNight;
uniform sampler2D uWater;
uniform float uWaterBright;
uniform float uGlow;
uniform float uReveal;
uniform vec3 uSun;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float m = texture2D(uWater, vUv).r;
  float water = smoothstep(0.3, 0.7, mix(1.0 - m, m, uWaterBright));
  float ndl = dot(n, uSun);
  float day = smoothstep(-0.2, 0.6, ndl);

  vec3 land = vec3(0.085, 0.112, 0.104);
  vec3 ocean = vec3(0.01, 0.028, 0.042);
  vec3 col = mix(land, ocean, water) * (0.4 + 1.7 * day);

  vec2 g = abs(fract(vUv * vec2(36.0, 18.0)) - 0.5);
  vec2 fw = fwidth(vUv * vec2(36.0, 18.0));
  float grid = 1.0 - min(min(g.x / fw.x, g.y / fw.y) * 0.9, 1.0);
  col += vec3(0.5, 0.8, 0.75) * grid * 0.035 * (1.0 - day * 0.5);

  float lum = texture2D(uNight, vUv).r;
  float city = smoothstep(0.24, 0.75, lum);
  col += vec3(1.0, 0.7, 0.38) * city * (1.0 - day) * 1.9;
  col += vec3(0.5, 0.62, 0.6) * smoothstep(0.12, 0.3, lum) * 0.035 * (1.0 - water);

  float term = exp(-pow(ndl * 6.0, 2.0));
  col += vec3(0.9, 0.55, 0.3) * term * 0.05 * (1.0 - water);

  vec3 h = normalize(uSun + v);
  col += vec3(0.6, 0.8, 0.82) * pow(max(dot(n, h), 0.0), 60.0) * water * day * 0.8;

  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  col += vec3(0.32, 0.8, 1.0) * fres * (0.12 + 0.55 * day) * uGlow;
  vec3 wave = vec3(0.32, 0.79, 1.0) * surfaceWave(n) * (0.76 + 0.24 * water);
  gl_FragColor = vec4(col * uReveal + wave, 1.0);
}`;

const ATMOS_FRAG = /* glsl */ `
uniform vec3 uCenter;
uniform float uR;
uniform float uRs;
uniform vec3 uSun;
uniform float uGlow;
varying vec3 vPosW;
void main() {
  vec3 rd = normalize(vPosW - cameraPosition);
  vec3 oc = uCenter - cameraPosition;
  float along = dot(oc, rd);
  vec3 cp = cameraPosition + rd * along;
  float b = length(cp - uCenter);
  float t = clamp((uRs - b) / (uRs - uR), 0.0, 1.0);
  float glow = pow(t, 2.6);
  float sun = dot(normalize(cp - uCenter), uSun) * 0.5 + 0.5;
  vec3 col = mix(vec3(0.06, 0.26, 0.5), vec3(0.5, 0.9, 1.0), sun) * glow * (0.22 + sun * 0.7) * uGlow;
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

const QUAKE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float ph = fract(uTime * 0.4 + uSeed);
  float ring = smoothstep(0.09, 0.0, abs(d - ph)) * (1.0 - ph);
  float core = smoothstep(0.24, 0.0, d);
  vec3 c = vec3(1.0, 0.62, 0.32);
  vec3 o = c * (ring * 0.8 + core * 1.5);
  gl_FragColor = vec4(o, clamp(max(o.r, max(o.g, o.b)), 0.0, 1.0));
}`;

// Matches the Lumen Well "captured light" pearl: smoky teal glass holding the shared
// ribbon-and-core interior, a warm key from the upper left, and a warm edge glow.
// uForm drives the opening: at 0 only the captured light is visible, then the glass
// condenses around it from the rim inward. Output is premultiplied, opaque once formed.
const MARBLE_FRAG = /* glsl */ `
${SURFACE_WAVE}
uniform float uHover;
uniform float uTime;
uniform float uForm;
uniform vec3 uCamObj;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${PEARL_LIGHT_GLSL}
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  vec3 key = normalize(vec3(-0.72, 0.52, 0.46));
  vec3 rimDir = normalize(vec3(0.75, 0.12, -0.65));

  float wrap = clamp((dot(n, key) + 0.25) / 1.25, 0.0, 1.0);
  vec3 body = vec3(0.07, 0.11, 0.125) * (0.45 + 0.75 * wrap);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 rf = reflect(-v, n);
  vec3 env = mix(vec3(0.05, 0.08, 0.1), vec3(0.75, 0.86, 0.9), smoothstep(-0.2, 0.9, rf.y));
  env += vec3(1.0, 0.95, 0.85) * smoothstep(0.86, 0.97, dot(rf, key)) * 2.2;

  vec3 inner = pearlLight(vObj, uCamObj, uTime, uHover);
  vec3 col = body * (1.0 - fres) + env * fres;
  col += inner * (1.0 - fres * 0.6) * 1.3;
  col += vec3(1.0, 0.8, 0.52) * pow(1.0 - ndv, 2.4) * (0.32 + uHover * 0.2);
  col += vec3(0.35, 0.8, 1.0) * pow(1.0 - ndv, 3.0) * smoothstep(-0.4, 0.6, dot(n, rimDir)) * 0.45;

  vec3 h = normalize(key + v);
  col += vec3(1.0) * pow(max(dot(n, h), 0.0), 700.0) * 3.0;
  col = col / (1.0 + col * 0.22);

  float edge = pow(1.0 - ndv, 0.7);
  float shell = smoothstep(0.0, 0.35, uForm * 1.5 - (1.0 - edge) * 0.5);
  vec3 glow = inner * (1.3 + (1.0 - uForm) * 2.4);
  glow = glow / (1.0 + glow * 0.22);
  float glowA = clamp(dot(glow, vec3(0.3, 0.5, 0.2)) * 1.6, 0.0, 1.0);
  vec3 wave = vec3(1.0, 0.62, 0.24) * surfaceWave(n);
  gl_FragColor = vec4(mix(glow, col, shell) + wave, max(shell, glowA));
}`;

const QUAKES = [
  [36, 140], [-33, -71], [61, -150], [38, 37], [-2, 120], [36, -120], [64, -19], [19, -99],
];

// Both the hero and the gallery use the same geometry, textures and light model.
export function createWorlds(THREE, scene, { night, water, sun, time, reduced }) {
  function latLonToVec(lat, lon) {
    const phi = ((lon + 180) / 360) * Math.PI * 2;
    const theta = ((90 - lat) / 180) * Math.PI;
    return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
  }

  function brightIsWater(img) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 32;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, 64, 32);
    const d = ctx.getImageData(0, 0, 64, 32).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 127) bright++;
    return bright > d.length / 8;
  }

  // Terra
  const globeAnchor = new THREE.Group();
  const globeTilt = new THREE.Group();
  globeTilt.rotation.set(-0.38, 0, -0.16);
  const globeSpin = new THREE.Group();
  globeSpin.rotation.y = -0.9;
  globeAnchor.add(globeTilt);
  globeTilt.add(globeSpin);
  scene.add(globeAnchor);

  // Gallery worlds stay at rest unless the hero drives their progress.
  const waveUniforms = () => ({
    uImpact: { value: new THREE.Vector3() },
    uWave: { value: -1 },
  });
  const globeMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: GLOBE_FRAG,
    uniforms: {
      ...waveUniforms(),
      uNight: { value: night },
      uWater: { value: water },
      uWaterBright: { value: brightIsWater(water.image) ? 1 : 0 },
      uGlow: { value: 1 },
      uReveal: { value: reduced ? 1 : 0.15 },
      uSun: { value: sun },
    },
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), globeMat);
  globe.userData.world = "terra";
  globeSpin.add(globe);

  const atmosMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: ATMOS_FRAG,
    uniforms: {
      uCenter: { value: new THREE.Vector3() },
      uR: { value: 1 },
      uRs: { value: 1.14 },
      uSun: { value: sun },
      uGlow: { value: 1 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
  });
  const atmos = new THREE.Mesh(new THREE.SphereGeometry(1.14, 96, 64), atmosMat);
  globeAnchor.add(atmos);

  const quakeGeo = new THREE.PlaneGeometry(0.06, 0.06);
  const zAxis = new THREE.Vector3(0, 0, 1);
  QUAKES.forEach(([lat, lon], i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: WORLD_VERT,
      fragmentShader: QUAKE_FRAG,
      uniforms: { uTime: time, uSeed: { value: i * 0.37 } },
      blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    const q = new THREE.Mesh(quakeGeo, mat);
    const nrm = latLonToVec(lat, lon);
    q.position.copy(nrm).multiplyScalar(1.004);
    q.quaternion.setFromUnitVectors(zAxis, nrm);
    globeSpin.add(q);
  });

  // Lumen
  const marbleAnchor = new THREE.Group();
  const marbleTilt = new THREE.Group();
  marbleAnchor.add(marbleTilt);
  scene.add(marbleAnchor);

  const marbleMat = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERT,
    fragmentShader: MARBLE_FRAG,
    uniforms: { ...waveUniforms(), uHover: { value: 0 }, uTime: time, uForm: { value: reduced ? 1 : 0 }, uCamObj: { value: new THREE.Vector3() } },
    transparent: true,
    premultipliedAlpha: true,
  });
  const marble = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), marbleMat);
  marble.userData.world = "lumen";
  marble.rotation.set(0.4, 0.8, 0);
  marble.renderOrder = 1;
  marbleTilt.add(marble);

  return { globeAnchor, globeTilt, globeSpin, globe, globeMat, atmosMat, marbleAnchor, marbleTilt, marble, marbleMat };
}
