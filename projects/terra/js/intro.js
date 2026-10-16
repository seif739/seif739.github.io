import * as THREE from "three";

const NEBULA_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// uOctaves drives the fbm loop so the expensive version only runs during the
// intro; the ambient backdrop afterwards costs a fraction of it.
const NEBULA_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform float uTime;
uniform float uIntensity;
uniform float uOctaves;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    if (float(i) >= uOctaves) break;
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float n = fbm(d * 2.3 + vec3(0.0, uTime * 0.015, uTime * 0.009));
  float m = fbm(d * 5.1 - vec3(uTime * 0.011, 0.0, uTime * 0.006));

  vec3 col = vec3(0.010, 0.024, 0.055);
  col = mix(col, vec3(0.028, 0.150, 0.330), smoothstep(0.30, 0.72, n));
  col = mix(col, vec3(0.230, 0.070, 0.380), smoothstep(0.55, 0.95, m) * 0.55);
  col += vec3(0.0, 0.30, 0.46) * pow(max(n - 0.62, 0.0), 2.0) * 2.4;

  gl_FragColor = vec4(col * uIntensity, 1.0);
}
`;

const WARP_VERT = /* glsl */ `
attribute float aTail;
attribute float aSeed;
varying float vAlpha;
uniform float uStretch;
uniform float uIntensity;
void main() {
  // Streaks elongate radially, which reads as speed when the camera flies in.
  float len = aTail * uStretch * (0.10 + aSeed * 0.24);
  vec3 p = position * (1.0 + len);
  vAlpha = uIntensity * (1.0 - aTail * 0.85) * (0.30 + aSeed * 0.70);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const WARP_FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  gl_FragColor = vec4(0.60, 0.84, 1.0, vAlpha);
}
`;

const DRIFT_END = 1.0;
const WARP_END = 1.9;
const FORM_END = 3.2;
const INSERT_END = 4.3;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;

/** Normalised progress of `t` through the segment `[a, b]`. */
function seg(t, a, b) {
  return THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
}

/**
 * A single continuous shot: the camera falls in from deep space while the land
 * layer collapses out of a dust cloud into the planet. It runs inside the live
 * globe scene, so there is no cut between the loader and the finished view.
 */
export class CinematicIntro {
  constructor(globe) {
    this.globe = globe;
    this.time = 0;
    this.holdTime = 0;
    this.gateOpen = false;
    this.finished = false;

    this.fit = globe.fitDistance(38);

    globe.introActive = true;
    globe.controls.enabled = false;
    globe.controls.autoRotate = false;
    globe.setSurface(0);
    globe.setDataReveal(0);
    globe.setAssemble(0);

    this.nebula = new THREE.Mesh(
      new THREE.SphereGeometry(150, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: NEBULA_VERT,
        fragmentShader: NEBULA_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1 },
          uOctaves: { value: 5 },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.nebula.renderOrder = -10;
    globe.scene.add(this.nebula);

    this.warp = this.#buildWarpField();
    this.warp.scale.setScalar(this.fit);
    globe.scene.add(this.warp);

    this.onResize = () => {
      this.fit = globe.fitDistance(38);
      this.warp.scale.setScalar(this.fit);
    };
    window.addEventListener("resize", this.onResize);
  }

  #buildWarpField(count = 1100) {
    const pos = new Float32Array(count * 6);
    const tail = new Float32Array(count * 2);
    const seed = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const radius = 0.55 + Math.pow(Math.random(), 0.6) * 8.5;
      const dir = [Math.cos(a) * r, u, Math.sin(a) * r];
      const s = Math.random();

      pos.set([dir[0] * radius, dir[1] * radius, dir[2] * radius], i * 6);
      pos.set([dir[0] * radius, dir[1] * radius, dir[2] * radius], i * 6 + 3);
      tail[i * 2] = 0;
      tail[i * 2 + 1] = 1;
      seed[i * 2] = s;
      seed[i * 2 + 1] = s;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aTail", new THREE.BufferAttribute(tail, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

    return new THREE.LineSegments(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: WARP_VERT,
        fragmentShader: WARP_FRAG,
        uniforms: { uStretch: { value: 0 }, uIntensity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
  }

  /** Lets the sequence past its hold once live data has arrived. */
  release() {
    this.gateOpen = true;
  }

  skip() {
    this.gateOpen = true;
    this.time = INSERT_END;
  }

  update(dt) {
    if (this.finished) return;

    if (!this.gateOpen && this.time >= WARP_END) {
      // Cruise in a slow orbit rather than freezing while the feed loads.
      this.holdTime += dt;
      this.time = WARP_END;
    } else {
      this.time = Math.min(INSERT_END, this.time + dt);
    }

    const t = this.time;
    const fit = this.fit;
    const camera = this.globe.camera;

    const start = Math.min(fit * 5.6, 60);
    let distance;
    let theta;
    let phi;
    let fov;

    if (t < DRIFT_END) {
      const p = easeInOut(seg(t, 0, DRIFT_END));
      distance = THREE.MathUtils.lerp(start, fit * 3.4, p);
      theta = THREE.MathUtils.lerp(-2.05, -1.5, p);
      phi = THREE.MathUtils.lerp(1.02, 1.1, p);
      fov = THREE.MathUtils.lerp(46, 56, p);
    } else if (t < WARP_END) {
      const p = easeIn(seg(t, DRIFT_END, WARP_END));
      distance = THREE.MathUtils.lerp(fit * 3.4, fit * 2.15, p);
      theta = THREE.MathUtils.lerp(-1.5, -1.05, p);
      phi = THREE.MathUtils.lerp(1.1, 1.16, p);
      fov = THREE.MathUtils.lerp(56, 78, p);
    } else if (t < FORM_END) {
      const p = easeOut(seg(t, WARP_END, FORM_END));
      distance = THREE.MathUtils.lerp(fit * 2.15, fit * 1.3, p);
      theta = THREE.MathUtils.lerp(-1.05, -0.62, p);
      phi = THREE.MathUtils.lerp(1.16, 1.26, p);
      fov = THREE.MathUtils.lerp(78, 58, p);
    } else {
      const p = easeInOut(seg(t, FORM_END, INSERT_END));
      distance = THREE.MathUtils.lerp(fit * 1.3, fit, p);
      theta = THREE.MathUtils.lerp(-0.62, -0.3, p);
      phi = THREE.MathUtils.lerp(1.26, 1.32, p);
      fov = THREE.MathUtils.lerp(58, 38, p);
    }

    // Held frames keep drifting so the shot never looks stalled.
    theta += this.holdTime * 0.14;
    distance *= 1 + Math.sin(this.holdTime * 0.9) * 0.012;

    camera.position.setFromSpherical(new THREE.Spherical(distance, phi, theta));

    // A little roll on the way in, levelling out exactly as the camera settles.
    const roll = 0.22 * (1 - easeInOut(seg(t, WARP_END, INSERT_END)));
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(0, 0, 0);
    camera.fov = fov;
    camera.updateProjectionMatrix();

    const warpAmount =
      t < DRIFT_END ? THREE.MathUtils.lerp(0.12, 0.5, seg(t, 0, DRIFT_END))
      : t < WARP_END ? THREE.MathUtils.lerp(0.5, 1, easeIn(seg(t, DRIFT_END, WARP_END)))
      : t < FORM_END ? THREE.MathUtils.lerp(1, 0.06, easeOut(seg(t, WARP_END, FORM_END)))
      : THREE.MathUtils.lerp(0.06, 0, seg(t, FORM_END, INSERT_END));

    this.warp.material.uniforms.uStretch.value = warpAmount * 9;
    this.warp.material.uniforms.uIntensity.value = warpAmount * 0.85;
    this.warp.rotation.y += dt * 0.05;

    const assemble = easeOut(seg(t, WARP_END, FORM_END));
    this.globe.setAssemble(assemble);
    this.globe.setSurface(THREE.MathUtils.smoothstep(assemble, 0.25, 0.95));
    this.globe.setDataReveal(seg(t, FORM_END - 0.5, INSERT_END));

    const nebula = this.nebula.material.uniforms;
    nebula.uTime.value += dt;
    nebula.uIntensity.value = THREE.MathUtils.lerp(1, 0.45, seg(t, FORM_END, INSERT_END));

    if (t >= INSERT_END) this.#finish();
  }

  #finish() {
    this.finished = true;
    window.removeEventListener("resize", this.onResize);

    this.globe.scene.remove(this.warp);
    this.warp.geometry.dispose();
    this.warp.material.dispose();

    // Keep the nebula as a cheap ambient backdrop once the flight is over.
    this.nebula.material.uniforms.uOctaves.value = 3;
    this.nebula.material.uniforms.uIntensity.value = 0.45;

    this.globe.setAssemble(1);
    this.globe.setSurface(1);
    this.globe.setDataReveal(1);

    const camera = this.globe.camera;
    camera.up.set(0, 1, 0);
    camera.fov = 38;
    camera.position.setLength(this.globe.fitDistance(38));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    this.globe.introActive = false;
    this.globe.controls.enabled = true;
    this.globe.controls.autoRotate = true;
    this.globe.controls.update();
  }
}
