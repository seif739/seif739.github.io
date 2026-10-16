import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { LumenAudio } from "./audio.js?v=8";
import { createLab, readVariants } from "./lab.js?v=3";
import { BOARD, LEVELS } from "./levels.js?v=10";
import {
  abyssFragment,
  dustFragment, dustVertex,
  floorFragment, floorVertex, postFragment, postVertex,
  gateFragment, skyFragment, skyVertex, wellFragment, wellVertex,
} from "./shaders.js?v=26";
import { PEARL_LIGHT_GLSL } from "./pearl-light.js?v=1";

const $ = (id) => document.getElementById(id);
const canvas = $("gameCanvas");
const screens = {
  title: $("titleScreen"),
  paused: $("pauseScreen"),
  complete: $("completeScreen"),
  gameover: $("gameOverScreen"),
};
const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
const audio = new LumenAudio();
const constrainedDevice = Boolean(navigator.connection?.saveData)
  || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const settings = {
  quality: constrainedDevice || matchMedia("(pointer: coarse)").matches || innerWidth < 720 ? "low" : "high",
  reducedMotion: reduceQuery.matches,
  audio: true,
};

// Opening variants under evaluation. Off on the shipping path; the lab panel at
// ?lab=1 turns them on so the reveal can be compared by eye.
const labMode = new URLSearchParams(location.search).has("lab");
const variant = readVariants();

// Both pearls (title relic and playing ball) share one clock and one speed boost.
const pearlUniforms = { uPearlTime: { value: 0 }, uPearlBoost: { value: 0 } };

// Adds the captured-light interior to a physical pearl material as emission, so the
// pearl keeps the scene's reflections, clearcoat, and shadows on its glass shell.
function withPearlLight(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pearlUniforms);
    shader.vertexShader = `varying vec3 vPearlObj;\nvarying vec3 vPearlCam;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vPearlObj = position;
      vPearlCam = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;`,
    )}`;
    shader.fragmentShader = `uniform float uPearlTime;\nuniform float uPearlBoost;\nvarying vec3 vPearlObj;\nvarying vec3 vPearlCam;\n${PEARL_LIGHT_GLSL}\n${shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      float pearlNdv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      totalEmissiveRadiance += pearlLight(vPearlObj, vPearlCam, uPearlTime, uPearlBoost)
        * (1.0 - pow(1.0 - pearlNdv, 5.0) * 0.6) * 1.3;
      totalEmissiveRadiance += vec3(1.0, 0.8, 0.52) * pow(1.0 - pearlNdv, 2.4) * (0.32 + uPearlBoost * 0.2);`,
    )}`;
  };
  material.customProgramCacheKey = () => "lumen-pearl-light";
  return material;
}

let phase = "boot";
let renderer, scene, camera, composer, bloomPass, postPass, world;
let raf = 0;
let previousTime = performance.now();
let visualTime = 0;
let totalTime = 0;
let levelTime = 0;
let levelIndex = 0;
let levelIntroTime = 0;
let introFromOpening = false;
let openingSequence = [];
let orbitOpening = false;
let openingTime = 0;
let titleTime = 0;
let titleDeparture = 0;
let titleImpactPlayed = false;
const departureFrom = { position: new THREE.Vector3(), target: new THREE.Vector3() };
const departureTo = new THREE.Vector3();
let passageTime = 0;
let passageStartedAt = 0;
const passageCamera = {
  position: new THREE.Vector3(),
  target: new THREE.Vector3(),
};
const passageFrom = new THREE.Vector2();
const passageTo = new THREE.Vector2();
let adaptiveDpr = 1;
let performanceScale = 1;
let slowFrames = 0;
let frameIndex = 0;
let lastHaptic = 0;
let lives = 3;
let pearlHeight = 0;
let fallVelocityY = 0;
let lifeSequenceTime = 0;
let hazardReason = "";
let solvedGoal = null;
let pointerActive = false;
const pointerTilt = new THREE.Vector2();
const keyboardTilt = new THREE.Vector2();
const tilt = new THREE.Vector2();
const ballPosition = new THREE.Vector2();
const ballVelocity = new THREE.Vector2();
const cameraTarget = new THREE.Vector3();
const keys = new Set();
const clock = { accumulator: 0, hud: 0 };
const BALL_RADIUS = 0.43;
const FIXED_STEP = 1 / 120;
const PAUSED_FRAME_MS = 1000 / 24;
const INTRO_DURATION = 2.9;
// The pearl keeps falling long past the board so the drop reads as depth: it
// shrinks with perspective, then dissolves into the dark between these depths.
const FALL_DURATION = 1.9;
const FALL_GRAVITY = 16;
const FALL_FADE_START = -12;
const FALL_FADE_END = -24;
const RESPAWN_DURATION = 1.45;
const DISINTEGRATE_DURATION = 0.78;
const PASSAGE_LIFT_DURATION = 1.08;
const PASSAGE_DROP_DURATION = 0.92;
const PASSAGE_HEIGHT = 7.2;
pearlHeight = BALL_RADIUS + 0.02;

const goalsForLevel = (level) => level.goals || [{ ...level.goal, type: "true" }];
const playableGoal = (level) => goalsForLevel(level).find((goal) => goal.type !== "decoy")
  || goalsForLevel(level)[0];

function haptic(pattern) {
  const now = performance.now();
  if (now - lastHaptic < 90 || !matchMedia("(pointer: coarse)").matches) return;
  lastHaptic = now;
  navigator.vibrate?.(pattern);
}

function setScreen(name) {
  Object.entries(screens).forEach(([key, element]) => element.classList.toggle("is-active", key === name));
}

function setPhase(next) {
  phase = next;
  const screen = next === "opening" || next === "boot" ? "title" : next;
  setScreen(["title", "paused", "complete", "gameover"].includes(screen) ? screen : "");
  $("hud").hidden = !["intro", "playing", "falling", "disintegrating", "respawning", "ascending", "descending"].includes(next);
  $("levelIntro").hidden = next !== "intro";
  $("pauseButton").hidden = next !== "playing";
  $("resetButton").hidden = next !== "playing";
}

function supportsWebGL2() {
  return Boolean(document.createElement("canvas").getContext("webgl2"));
}

// Glass costs an extra scene render into the transmission target every frame, at
// full resolution by default. It is refractive and already soft, so rendering it
// at a fraction of the viewport is nearly free visually and buys back whole
// milliseconds on integrated GPUs.
function qualityValues() {
  if (settings.quality === "high") return {
    dpr: 1.8, maxPixels: 4_200_000, bloom: 0.5, shadows: 2048, particles: 720, transmission: 0.6,
  };
  if (settings.quality === "medium") return {
    dpr: 1.35, maxPixels: 2_800_000, bloom: 0.38, shadows: 1024, particles: 460, transmission: 0.4,
  };
  return {
    dpr: 1, maxPixels: 1_700_000, bloom: 0.24, shadows: 512, particles: 240, transmission: 0.25,
  };
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function initialize() {
  await nextFrame();
  renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== "low", powerPreference: "high-performance" });
  // Reading a program's info log blocks the main thread until the driver has
  // finished linking, and three does it for every program it builds. Profiling
  // the opening put two full seconds inside that one call. Checking stays on in
  // the lab, where a shader that fails to compile should say so.
  renderer.debug.checkShaderErrors = labMode;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = settings.quality !== "low";
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070706);
  scene.fog = new THREE.FogExp2(0x070706, 0.027);
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 14.5, 15.6);

  await nextFrame();
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, 0.04).texture;
  environment.dispose();
  pmrem.dispose();

  await nextFrame();
  world = createWorld(720);
  scene.add(world.root);

  await nextFrame();
  bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), qualityValues().bloom, 0.72, 0.78);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloomPass);
  postPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uMotion: { value: settings.reducedMotion ? 0 : 1 },
      uAccent: { value: new THREE.Color(LEVELS[0].accent) },
    },
    vertexShader: postVertex,
    fragmentShader: postFragment,
  });
  composer.addPass(postPass);

  applyQuality();
  resize();
  await nextFrame();
  levelIndex = 0;
  const level = LEVELS[levelIndex];
  world.buildLevel(level);
  world.resetMechanics();
  document.documentElement.style.setProperty("--level-accent", `#${level.accent.toString(16).padStart(6, "0")}`);
  ballPosition.set(level.start.x, level.start.z);
  world.update(level, 0, 0, ballPosition, ballVelocity, false);
  await warmPrograms();
  renderer.shadowMap.needsUpdate = true;
  composer.render();
  audio.prepare();
  // The title card is complete from the first paint; this dissolves the live
  // chamber in behind it, so the wait for the renderer never reads as loading.
  $("app").classList.add("is-rendered");
}

// Shader compilation stutter is the one hitch a smooth opening cannot hide: a
// program is built per light configuration, and the first frame that needs a new
// one blocks until the driver has finished. The opening crosses three such
// configurations — the chamber rig, the title's single lamp, and the handoff
// where both are lit — so all three are compiled up front behind the title card,
// where KHR_parallel_shader_compile can do the work off the main thread.
async function warmPrograms() {
  const start = LEVELS[0].start;
  departureTo.set(start.x, BALL_RADIUS + 0.02, start.z);
  const title = { sanctum: variant.chamber, word: variant.wordmark };
  world.setTitleStage({});
  await renderer.compileAsync(scene, camera);
  if (variant.chamber) {
    world.updateDeparture(0.5, departureTo);
    await renderer.compileAsync(scene, camera);
    world.updateDeparture(1, departureTo);
  }
  world.setTitleStage(title);
  await renderer.compileAsync(scene, camera);
}

function createWorld(particleCount) {
  const root = new THREE.Group();
  const chamber = new THREE.Group();
  root.add(chamber);

  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color(0xd8ab62) },
      uHorizon: { value: new THREE.Color(0x6db9b2) },
      uDim: { value: 1 },
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(48, 64, 32), skyMaterial);
  sky.frustumCulled = false;
  root.add(sky);

  const majesty = new THREE.Group();
  const celestialMaterial = new THREE.MeshBasicMaterial({
    color: 0xd8ab62, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const eclipse = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 72),
    new THREE.MeshBasicMaterial({ color: 0x101525, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  eclipse.position.set(0, 4.6, -19.2);
  majesty.add(eclipse);
  [-13, -8.8, 8.8, 13].forEach((x, index) => {
    const pillar = new THREE.Mesh(
      new RoundedBoxGeometry(index === 0 || index === 3 ? 0.75 : 0.48, 9 + (index % 2) * 2.5, 0.7, 5, 0.12),
      new THREE.MeshPhysicalMaterial({
        color: 0x171b27, emissive: 0x090b12, emissiveIntensity: 0.5, metalness: 0.86, roughness: 0.24,
        clearcoat: 0.8, clearcoatRoughness: 0.12,
      }),
    );
    pillar.position.set(x, 3.1, -14 - Math.abs(x) * 0.18);
    majesty.add(pillar);
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(index === 0 || index === 3 ? 1.1 : 0.76, 0.035, 0.75),
      celestialMaterial.clone(),
    );
    crown.position.set(x, pillar.position.y + (9 + (index % 2) * 2.5) / 2, pillar.position.z);
    majesty.add(crown);
  });
  root.add(majesty);

  // The title holds one subject and one light. No floor, no architecture: the
  // pearl is lit hard from a single high angle so the camera's orbit is read
  // entirely through the specular arc travelling across its surface.
  const TITLE_PEARL_HOME = new THREE.Vector3(0, TITLE_PEARL_Y, 0);
  const titleSanctum = new THREE.Group();
  titleSanctum.visible = false;
  const relic = new THREE.Mesh(
    new THREE.SphereGeometry(TITLE_PEARL_RADIUS, 128, 96),
    withPearlLight(new THREE.MeshPhysicalMaterial({
      color: 0x30444b, emissive: 0x554838, emissiveIntensity: 0.055,
      roughness: 0.07, metalness: 0.01,
      transmission: 0, thickness: 1.1, ior: 1.49,
      transparent: true, opacity: 0.985, depthWrite: false,
      attenuationColor: new THREE.Color(0xffe7c8), attenuationDistance: 0.82,
      iridescence: 0.14, iridescenceIOR: 1.32, clearcoat: 1, clearcoatRoughness: 0.055,
      sheen: 0.08, sheenColor: new THREE.Color(0xc5dce0), envMapIntensity: 1.15,
    })),
  );
  relic.renderOrder = 1;
  relic.position.copy(TITLE_PEARL_HOME);
  titleSanctum.add(relic);
  // One three-quarter key carves the crescent, a cold rim separates the far edge
  // from the sky. Directional rather than spot: a cone's penumbra and its
  // inverse-square falloff both vary across a sphere this close, and the shot
  // needs one even terminator. The key sits about 78 degrees off the settled
  // camera, so the terminator crosses the middle and the form reads as a form.
  const RELIC_KEY_INTENSITY = 10.5;
  const RELIC_RIM_INTENSITY = 2.1;
  const relicKey = new THREE.DirectionalLight(0xfff1d2, RELIC_KEY_INTENSITY);
  relicKey.position.set(-7, 4.6, 1.5);
  relicKey.target.position.copy(TITLE_PEARL_HOME);
  const relicRim = new THREE.DirectionalLight(0xa9c2e0, RELIC_RIM_INTENSITY);
  relicRim.position.set(3.2, 0.9, -5.8);
  relicRim.target.position.copy(TITLE_PEARL_HOME);
  // On root rather than in the group: the group is hidden when the title ends,
  // and taking two lights out of the scene there would relink every material in
  // the chamber on the frame the camera arrives in it.
  root.add(relicKey, relicKey.target, relicRim, relicRim.target);
  root.add(titleSanctum);
  const titleRig = [
    { light: relicKey, base: RELIC_KEY_INTENSITY },
    { light: relicRim, base: RELIC_RIM_INTENSITY },
  ];

  // Both rigs are always lit; these say how much. The chamber's level is kept
  // because its fill is re-derived from the pearl's speed every frame, and would
  // otherwise light the title back up one frame after being faded out.
  let chamberLevel = 1;
  function setRigLevels(level, titleLevel) {
    chamberLevel = level;
    chamberRig.forEach(({ light, base }) => { light.intensity = base * level; });
    titleRig.forEach(({ light, base }) => { light.intensity = base * titleLevel; });
  }
  // Composition probe for the opening lab: the title has to hold the pearl clear
  // of the card at every viewport, and that is measured, not eyeballed.
  if (labMode) {
    window.__lw = {
      frame: () => {
        const point = relic.position.clone().project(camera);
        const edge = relic.position.clone().add(
          camera.up.clone().multiplyScalar(TITLE_PEARL_RADIUS),
        ).project(camera);
        return {
          x: (point.x * 0.5 + 0.5) * innerWidth,
          y: (0.5 - point.y * 0.5) * innerHeight,
          radius: Math.abs(edge.y - point.y) * 0.5 * innerHeight,
        };
      },
      relic: () => ({
        position: relic.position.toArray(),
        scale: relic.scale.toArray(),
        visible: titleSanctum.visible,
      }),
      camera: () => ({
        position: camera.position.toArray(),
        target: cameraTarget.toArray(),
      }),
      jump: (index) => {
        loadLevel(THREE.MathUtils.clamp(index, 0, LEVELS.length - 1), false);
        levelIntroTime = 0;
        setPhase("playing");
      },
      setBall: (x, z, vx = 0, vz = 0) => {
        ballPosition.set(x, z);
        ballVelocity.set(vx, vz);
        pearlHeight = BALL_RADIUS + 0.02 + sampleSurface(ballPosition).height;
      },
      setLevelTime: (time) => { levelTime = Math.max(0, time); },
      state: () => ({
        phase,
        lives,
        levelIndex,
        pearlHeight,
        position: ballPosition.toArray(),
        velocity: ballVelocity.toArray(),
      }),
      renderInfo: () => ({
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        programs: renderer.info.programs?.length || 0,
        drawingBuffer: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray(),
      }),
      mechanics: () => ({
        gates: currentGates.map(({ open, threshold, lethal }) => ({ open, threshold, lethal })),
        walls: currentWalls.map(({ currentX, currentZ, bounce, motion }) => ({ currentX, currentZ, bounce, motion })),
        tiles: currentTiles.map(({ state, timer, slab }) => ({ state, timer, fallY: slab.position.y })),
        lasers: currentLasers.map(({ state }) => state),
        wells: currentWells.map(({ type, available }) => ({ type, available })),
        prisms: currentPrisms.map(({ angle, targetAngle, linkId }) => ({ angle, targetAngle, linkId })),
        switches: currentSwitches.map(({ order, active }) => ({ order, active })),
        slopes: currentSlopes.length,
        fields: currentFields.map(({ nx, nz, strength, boost }) => ({ nx, nz, strength, boost })),
      }),
    };
  }

  // The wordmark is drawn once into a canvas and hung in the chamber as light,
  // with a flattened copy on the floor standing in for a reflection.
  const wordmark = new THREE.Group();
  wordmark.visible = false;
  const wordCanvas = document.createElement("canvas");
  wordCanvas.width = 1536;
  wordCanvas.height = 384;
  const wordTexture = new THREE.CanvasTexture(wordCanvas);
  wordTexture.colorSpace = THREE.SRGBColorSpace;
  const paintWordmark = () => {
    const context = wordCanvas.getContext("2d");
    context.clearRect(0, 0, wordCanvas.width, wordCanvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fffaf0";
    context.font = "560 210px Sora, system-ui, sans-serif";
    const lumen = context.measureText("Lumen ").width;
    context.font = "250 210px Sora, system-ui, sans-serif";
    const well = context.measureText("Well").width;
    const left = wordCanvas.width / 2 - (lumen + well) / 2;
    context.font = "560 210px Sora, system-ui, sans-serif";
    context.fillText("Lumen ", left + lumen / 2, wordCanvas.height / 2);
    context.font = "250 210px Sora, system-ui, sans-serif";
    context.fillStyle = "rgba(242,238,227,.78)";
    context.fillText("Well", left + lumen + well / 2, wordCanvas.height / 2);
    wordTexture.needsUpdate = true;
  };
  paintWordmark();
  document.fonts?.ready.then(paintWordmark);
  const wordMaterial = new THREE.MeshBasicMaterial({
    map: wordTexture, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const wordPlane = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 3.4), wordMaterial);
  wordPlane.position.set(0, 4.3, -4.6);
  wordmark.add(wordPlane);
  const wordSpill = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 6.8), wordMaterial.clone());
  wordSpill.material.opacity = 0;
  wordSpill.rotation.x = -Math.PI / 2;
  wordSpill.position.set(0, -1.18, -1.1);
  wordmark.add(wordSpill);
  root.add(wordmark);

  // Nothing closes the bottom of the well. These faint rings sit at increasing
  // depths so a falling pearl has something to rush past on the way down.
  const abyss = new THREE.Group();
  [[-4.6, 7.2], [-10.2, 9.4], [-17.5, 12.8], [-26, 17.6]].forEach(([depth, radius], index) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 0.16 + index * 0.12, 96),
      new THREE.MeshBasicMaterial({
        color: 0xffd17b, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = depth;
    abyss.add(ring);
  });
  abyss.visible = false;
  root.add(abyss);
  let abyssLevel = 0;


  const pedestal = new THREE.Group();
  const pedestalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0e0d0b, roughness: 0.22, metalness: 0.82,
    clearcoat: 0.65, clearcoatRoughness: 0.18,
  });
  [
    [11.28, 0.72, 0.32, 0, -7.54],
    [11.28, 0.72, 0.32, 0, 7.54],
    [0.32, 0.72, 14.76, -5.64, 0],
    [0.32, 0.72, 14.76, 5.64, 0],
  ].forEach(([w, h, d, x, z]) => {
    const edge = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.14), pedestalMaterial);
    edge.position.set(x, -0.45, z);
    edge.receiveShadow = true;
    edge.castShadow = true;
    pedestal.add(edge);
  });
  chamber.add(pedestal);

  const floorMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color(0xd8ab62) },
      uFloorA: { value: new THREE.Color(0x11100d) },
      uFloorB: { value: new THREE.Color(0x302617) },
      uSolved: { value: 0 },
      uStyle: { value: 0 },
      uPearl: { value: new THREE.Vector2() },
      uPearlGlow: { value: 0.6 },
      uBoard: { value: new THREE.Vector2(11, 14.8) },
      // The floor is hand-shaded rather than a lit material, so every source in
      // the chamber has to be handed to it explicitly.
      uPearlWorld: { value: new THREE.Vector3(0, 0.45, 0) },
      uPearlTint: { value: new THREE.Color(0xffd17b) },
      uWells: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uWellTint: { value: new THREE.Color(0xd8ab62) },
      uKeyPos: { value: new THREE.Vector3(-8, 18, 10) },
      uKeyAim: { value: new THREE.Vector3() },
      // cos of the spot's outer and inner angles, from its angle and penumbra.
      uKeyCone: { value: new THREE.Vector2(Math.cos(Math.PI * 0.19), Math.cos(Math.PI * 0.19 * 0.45)) },
      uKeyTint: { value: new THREE.Color(0xffd89a) },
      uFillPos: { value: new THREE.Vector3(9, 8, -9) },
      uFillTint: { value: new THREE.Color(0xb9eee8) },
      uFogColor: { value: new THREE.Color(0x070706) },
      uFogDensity: { value: 0.027 },
      uHoles: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uHoleOpen: { value: [0, 0, 0] },
    },
    vertexShader: floorVertex,
    fragmentShader: floorFragment,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 14.8, 64, 80), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.025;
  floor.receiveShadow = true;
  chamber.add(floor);

  const ballMaterial = withPearlLight(new THREE.MeshPhysicalMaterial({
    color: 0x30444b,
    emissive: 0x594a38,
    emissiveIntensity: 0.045,
    roughness: 0.07,
    metalness: 0.01,
    transmission: 0,
    thickness: 0.95,
    ior: 1.49,
    dispersion: 0.22,
    attenuationColor: new THREE.Color(0xffe8cb),
    attenuationDistance: 0.7,
    transparent: true,
    opacity: 0.985,
    depthWrite: false,
    iridescence: 0.14,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [160, 520],
    clearcoat: 1,
    clearcoatRoughness: 0.045,
    sheen: 0.08,
    sheenRoughness: 0.24,
    sheenColor: new THREE.Color(0xaed5db),
    specularIntensity: 0.86,
    envMapIntensity: 1.15,
  }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 64, 48), ballMaterial);
  ball.position.y = BALL_RADIUS + 0.02;
  ball.castShadow = true;
  ball.renderOrder = 1;
  chamber.add(ball);

  // The light belongs at the pearl's centre: it is a child of a mesh that rolls,
  // so any offset made the glow orbit the pearl instead of coming from it. Decay
  // 2 is true inverse square, which is what keeps the pool tight and readable.
  const innerLight = new THREE.PointLight(0xffe4c3, 2.6, 4.8, 2);
  ball.add(innerLight);

  const rebirth = new THREE.Group();
  const rebirthMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd17b, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  [0, 1, 2].forEach((index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62 + index * 0.18, 0.014, 6, 64),
      rebirthMaterial.clone(),
    );
    ring.rotation.set(Math.PI / 2 + index * 0.42, index * 0.7, index * 0.36);
    rebirth.add(ring);
  });
  rebirth.visible = false;
  chamber.add(rebirth);

  // Respawn rig: a shell of quantised cubes flies in from the dark and snaps
  // onto a sphere, so the pearl looks like it is being rebuilt pixel by pixel.
  const VOXEL_COUNT = 260;
  const VOXEL_GRID = 0.072;
  const voxelMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd17b, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const voxels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.082, 0.082, 0.082), voxelMaterial, VOXEL_COUNT);
  voxels.frustumCulled = false;
  voxels.visible = false;
  chamber.add(voxels);
  const voxelTemp = new THREE.Object3D();
  const golden = Math.PI * (1 + Math.sqrt(5));
  const voxelSeeds = Array.from({ length: VOXEL_COUNT }, (_, index) => {
    const k = index + 0.5;
    const polar = Math.acos(1 - (2 * k) / VOXEL_COUNT);
    const azimuth = golden * k;
    const direction = new THREE.Vector3(
      Math.sin(polar) * Math.cos(azimuth),
      Math.cos(polar),
      Math.sin(polar) * Math.sin(azimuth),
    );
    const target = direction.clone().multiplyScalar(BALL_RADIUS * 0.94);
    target.set(
      Math.round(target.x / VOXEL_GRID) * VOXEL_GRID,
      Math.round(target.y / VOXEL_GRID) * VOXEL_GRID,
      Math.round(target.z / VOXEL_GRID) * VOXEL_GRID,
    );
    const origin = direction.clone()
      .multiplyScalar(2.6 + Math.random() * 3.4)
      .add(new THREE.Vector3(0, 1.1 + Math.random() * 2.8, 0));
    return { target, origin, delay: Math.random() * 0.4, spin: Math.random() * Math.PI };
  });

  // Fall streak: sampled points of the drop, additively lit and faded by age so
  // the pearl leaves a receding thread of light behind it.
  const FALL_TRAIL_COUNT = 16;
  const fallTrailMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const fallTrail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), fallTrailMaterial, FALL_TRAIL_COUNT);
  fallTrail.frustumCulled = false;
  fallTrail.visible = false;
  chamber.add(fallTrail);
  const fallPoints = Array.from({ length: FALL_TRAIL_COUNT }, () => new THREE.Vector3());
  const fallTint = new THREE.Color(0xffd17b);
  const fallColor = new THREE.Color();
  for (let index = 0; index < FALL_TRAIL_COUNT; index += 1) fallTrail.setColorAt(index, fallColor);

  const trailMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd17b, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), trailMaterial, 20);
  trail.frustumCulled = false;
  chamber.add(trail);
  const trailPoints = Array.from({ length: 20 }, () => new THREE.Vector2());

  const dustPositions = new Float32Array(particleCount * 3);
  const dustSeeds = new Float32Array(particleCount);
  for (let index = 0; index < particleCount; index++) {
    const radius = 9 + Math.random() * 28;
    const angle = Math.random() * Math.PI * 2;
    dustPositions[index * 3] = Math.cos(angle) * radius;
    dustPositions[index * 3 + 1] = Math.random() * 17 - 2;
    dustPositions[index * 3 + 2] = Math.sin(angle) * radius;
    dustSeeds[index] = Math.random();
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute("aSeed", new THREE.BufferAttribute(dustSeeds, 1));
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  root.add(dust);

  const key = new THREE.SpotLight(0xffd89a, 15, 45, Math.PI * 0.19, 0.55, 1.3);
  key.position.set(-8, 18, 10);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  root.add(key, key.target);
  const fill = new THREE.PointLight(0xb9eee8, 9, 35, 2);
  fill.position.set(9, 8, -9);
  root.add(fill);
  const rim = new THREE.PointLight(0x8f79ff, 6, 30, 2);
  rim.position.set(-10, 4, -10);
  root.add(rim);
  const accentSpot = new THREE.SpotLight(0xbce9e2, 10, 36, Math.PI * 0.13, 0.78, 1.5);
  accentSpot.position.set(8, 12, -7);
  accentSpot.target.position.set(0, 0, 0);
  root.add(accentSpot, accentSpot.target);
  // One well light for the whole game, moved to whichever well is the real one.
  // A light per goal would change the scene's light count between chambers, and
  // that count is compiled into every material in the room.
  const wellLight = new THREE.PointLight(0xd8ab62, 0, 9, 2);
  wellLight.position.set(0, 0.5, 0);
  root.add(wellLight);
  const passageBeam = new THREE.Group();
  const beamOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.58, 10.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xd8ab62,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.12, 10.5, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff3d8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  passageBeam.position.y = 4.8;
  passageBeam.add(beamOuter, beamCore);
  passageBeam.visible = false;
  root.add(passageBeam);
  // How many lights are switched on is baked into every material's shader, so
  // hiding a light invalidates the program of everything in the scene and the
  // whole chamber relinks on the next frame that draws. The title and the chamber
  // each have their own rig, and the opening crosses between them — so no light
  // is ever hidden. Both rigs stay in the scene from first frame to last and are
  // faded on intensity, which the shader reads as a number and nothing more.
  const chamberRig = [key, fill, rim, accentSpot].map((light) => ({ light, base: light.intensity }));

  const lightShafts = new THREE.Group();
  [-7.5, 0, 7.5].forEach((x, index) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 4.4, 21, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color: index === 1 ? 0xffdfa0 : 0xa8e8e2,
        transparent: true,
        opacity: index === 1 ? 0.018 : 0.011,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    shaft.position.set(x, 9, index === 1 ? -2 : -5.5);
    shaft.rotation.z = (index - 1) * 0.12;
    lightShafts.add(shaft);
  });
  root.add(lightShafts);

  let levelObjects = new THREE.Group();
  chamber.add(levelObjects);
  const temp = new THREE.Object3D();
  // Lighting is evaluated in world space but the board tilts, so positions are
  // carried through the chamber's matrix before they are handed to the shader.
  const lightProbe = new THREE.Vector3();
  const primaryProbe = new THREE.Vector3();
  let currentWells = [];
  let currentWalls = [];
  let currentBumpers = [];
  let currentGates = [];
  let currentPrisms = [];
  let currentSlopes = [];
  let currentFields = [];
  let currentTiles = [];
  let currentLasers = [];
  let currentSwitches = [];
  let switchProgress = 0;
  const retiredMaterials = [];
  // Which level the chamber currently holds, and whether anything in it has been
  // played yet. Together they let a build be skipped when the standing chamber is
  // already the one being asked for.
  let builtLevel = null;
  let levelPlayed = false;

  function goalsFor(level) {
    return level.goals || [{ ...level.goal, type: "true" }];
  }

  // Terrain is a broad ridge cut into the slab, not a radial mound placed on it.
  // Its centre is level across almost the full board width; only the outer ten
  // percent feathers into the base plane. Geometry and physics sample the exact
  // same profile, so momentum follows the visible grade.
  function slopeSample(slope, x, z) {
    const u = (x - (slope.x - slope.w / 2)) / slope.w;
    const v = (z - (slope.z - slope.d / 2)) / slope.d;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return null;
    const feather = 0.1;
    const leftT = Math.min(1, u / feather);
    const rightT = Math.min(1, (1 - u) / feather);
    const left = leftT * leftT * (3 - 2 * leftT);
    const right = rightT * rightT * (3 - 2 * rightT);
    const side = left * right;
    const leftDerivative = u < feather ? (6 * leftT * (1 - leftT)) / feather : 0;
    const rightDerivative = u > 1 - feather ? -(6 * rightT * (1 - rightT)) / feather : 0;
    const sideDerivative = leftDerivative * right + left * rightDerivative;
    const sv = Math.sin(Math.PI * v);
    const profile = sv * sv;
    return {
      height: slope.rise * side * profile,
      dx: slope.rise * sideDerivative * profile / slope.w,
      dz: slope.rise * side * Math.PI * Math.sin(Math.PI * 2 * v) / slope.d,
    };
  }

  function createSlopeGeometry(slope) {
    const columns = 14;
    const rows = 10;
    const positions = new Float32Array((columns + 1) * (rows + 1) * 3);
    const uvs = new Float32Array((columns + 1) * (rows + 1) * 2);
    const indices = [];
    let cursor = 0;
    let uvCursor = 0;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const x = -slope.w / 2 + slope.w * column / columns;
        const z = -slope.d / 2 + slope.d * row / rows;
        const sample = slopeSample(slope, x + slope.x, z + slope.z);
        positions[cursor++] = x;
        positions[cursor++] = (sample?.height || 0) + 0.004;
        positions[cursor++] = z;
        uvs[uvCursor++] = (x + slope.x + BOARD.halfWidth) / (BOARD.halfWidth * 2);
        uvs[uvCursor++] = (BOARD.halfDepth - (z + slope.z)) / (BOARD.halfDepth * 2);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const a = row * (columns + 1) + column;
        const b = a + 1;
        const c = a + columns + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function clearLevel() {
    chamber.remove(levelObjects);
    levelObjects.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) {
        retiredMaterials.push(...object.material.filter((material) => material !== floorMaterial));
      } else if (object.material && object.material !== floorMaterial) retiredMaterials.push(object.material);
    });
    levelObjects = new THREE.Group();
    chamber.add(levelObjects);
  }

  function flushRetiredMaterials() {
    if (!retiredMaterials.length) return;
    retiredMaterials.forEach((material) => material.dispose());
    retiredMaterials.length = 0;
  }

  function buildLevel(level) {
    // Every wall, bumper, gate and prism here is built with its own material, and
    // disposing a material releases the compiled program with it. So a rebuild is
    // not just geometry churn — it is a full chamber's worth of shader linking on
    // whichever frame draws next. The opening hands over to a chamber that was
    // built during loading and never touched, and rebuilding it there put all of
    // that linking on the frame the camera flies in. When the standing chamber is
    // already the one being asked for and nobody has played it, it is kept.
    const pristine = level === builtLevel && !levelPlayed;
    if (!pristine) {
      clearLevel();
      currentWalls = [];
      currentBumpers = [];
      currentGates = [];
      currentPrisms = [];
      currentSlopes = [];
      currentFields = [];
      currentTiles = [];
      currentLasers = [];
      currentSwitches = [];
      switchProgress = 0;
      currentWells = [];
    }
    const visual = level.visual;
    floorMaterial.uniforms.uAccent.value.setHex(level.accent);
    floorMaterial.uniforms.uFloorA.value.setHex(visual.floorA);
    floorMaterial.uniforms.uFloorB.value.setHex(visual.floorB);
    floorMaterial.uniforms.uStyle.value = visual.style;
    floorMaterial.uniforms.uSolved.value = 0;
    floorMaterial.uniforms.uPearlTint.value.setHex(0xffe9cf);
    floorMaterial.uniforms.uWellTint.value.setHex(level.accent);
    floorMaterial.uniforms.uKeyTint.value.setHex(visual.key);
    floorMaterial.uniforms.uFillTint.value.setHex(visual.fill);
    floorMaterial.uniforms.uFogColor.value.setHex(visual.fog);
    ballMaterial.emissive.setHex(0x594a38);
    innerLight.color.setHex(0xffe4c3);
    wellLight.color.setHex(level.accent);
    beamOuter.material.color.setHex(level.accent);
    beamCore.material.color.copy(new THREE.Color(level.accent).lerp(new THREE.Color(0xfff7e8), 0.72));
    trailMaterial.color.setHex(level.accent);
    key.color.setHex(visual.key);
    fill.color.setHex(visual.fill);
    rim.color.setHex(visual.rim);
    accentSpot.color.setHex(level.accent);
    scene.fog.color.setHex(visual.fog);
    scene.background.setHex(visual.fog);
    skyMaterial.uniforms.uAccent.value.setHex(level.accent);
    skyMaterial.uniforms.uHorizon.value.setHex(visual.fill);
    majesty.traverse((object) => {
      if (object.material?.blending === THREE.AdditiveBlending) object.material.color.setHex(level.accent);
    });
    abyss.children.forEach((ring) => ring.material.color.setHex(level.accent));
    rebirth.children.forEach((ring) => ring.material.color.setHex(level.accent));
    voxelMaterial.color.setHex(level.accent);
    fallTint.setHex(level.accent);
    lightShafts.children.forEach((shaft, index) => {
      shaft.material.color.setHex(index === 1 ? visual.key : visual.fill);
    });
    if (postPass) postPass.uniforms.uAccent.value.setHex(level.accent);

    // Everything above is a uniform or a colour on a material that already
    // exists, which is free. Everything below allocates.
    if (pristine) return;

    const wallMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(level.accent).multiplyScalar(0.095),
      emissive: new THREE.Color(level.accent).multiplyScalar(0.025),
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.84,
      clearcoat: 1,
      clearcoatRoughness: 0.065,
      sheen: 0.18,
      sheenColor: new THREE.Color(level.accent),
      envMapIntensity: 1.05,
    });
    const trimMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(level.accent).multiplyScalar(0.34),
      emissive: new THREE.Color(level.accent),
      emissiveIntensity: 0.012,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.72,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.05,
    });

    (level.slopes || []).forEach((definition) => {
      const surface = new THREE.Mesh(
        createSlopeGeometry(definition),
        floorMaterial,
      );
      surface.position.set(definition.x, 0, definition.z);
      surface.receiveShadow = true;
      levelObjects.add(surface);
      currentSlopes.push({ ...definition, surface });
    });

    (level.fields || []).forEach((definition) => {
      const group = new THREE.Group();
      const booster = new THREE.Mesh(
        new RoundedBoxGeometry(definition.w * 0.94, 0.055, definition.d * 0.88, 3, 0.04),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(level.accent).multiplyScalar(0.075),
          emissive: level.accent, emissiveIntensity: 0.045,
          roughness: 0.18, metalness: 0.72, clearcoat: 1, clearcoatRoughness: 0.08,
        }),
      );
      booster.position.y = 0.01;
      const arrowShape = new THREE.Shape();
      arrowShape.moveTo(-0.48, -0.32);
      arrowShape.lineTo(0.08, 0);
      arrowShape.lineTo(-0.48, 0.32);
      arrowShape.lineTo(-0.22, 0.32);
      arrowShape.lineTo(0.34, 0);
      arrowShape.lineTo(-0.22, -0.32);
      arrowShape.closePath();
      const arrowMaterial = new THREE.MeshBasicMaterial({
        color: level.accent, transparent: true, opacity: 0.52,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const streams = new THREE.InstancedMesh(
        new THREE.ShapeGeometry(arrowShape),
        arrowMaterial,
        15,
      );
      streams.rotation.x = -Math.PI / 2;
      streams.position.y = 0.07;
      const vectorLength = Math.hypot(definition.dx, definition.dz) || 1;
      const nx = definition.dx / vectorLength;
      const nz = definition.dz / vectorLength;
      const pathLength = Math.min(
        definition.w / Math.max(0.08, Math.abs(nx)),
        definition.d / Math.max(0.08, Math.abs(nz)),
      ) * 0.72;
      const laneSpacing = Math.min(definition.w, definition.d) * 0.2;
      // ShapeGeometry's local Y becomes world -Z after lying it onto the floor.
      const direction = Math.atan2(-definition.dz, definition.dx);
      for (let index = 0; index < 15; index += 1) {
        const lane = index % 3 - 1;
        const slot = Math.floor(index / 3);
        const along = (slot / 5 - 0.4) * pathLength;
        const x = nx * along - nz * lane * laneSpacing;
        const z = nz * along + nx * lane * laneSpacing;
        temp.position.set(x, -z, 0);
        temp.rotation.set(0, 0, direction);
        temp.scale.set(0.68, 0.68, 1);
        temp.updateMatrix();
        streams.setMatrixAt(index, temp.matrix);
      }
      group.add(booster, streams);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentFields.push({
        ...definition,
        nx,
        nz,
        pathLength,
        laneSpacing,
        direction,
        object: group,
        booster,
        streams,
      });
    });

    for (let index = 0; index < 3; index += 1) {
      floorMaterial.uniforms.uHoles.value[index].set(0, 0, 0, 0);
      floorMaterial.uniforms.uHoleOpen.value[index] = 0;
    }
    (level.tiles || []).forEach((definition, tileIndex) => {
      floorMaterial.uniforms.uHoles.value[tileIndex].set(
        (definition.x + BOARD.halfWidth) / (BOARD.halfWidth * 2),
        (BOARD.halfDepth - definition.z) / (BOARD.halfDepth * 2),
        definition.w * 0.47 / (BOARD.halfWidth * 2),
        definition.d * 0.47 / (BOARD.halfDepth * 2),
      );
      const group = new THREE.Group();
      const aperture = new THREE.Mesh(
        new THREE.PlaneGeometry(definition.w * 0.96, definition.d * 0.96),
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uAccent: { value: new THREE.Color(level.accent) },
          },
          vertexShader: wellVertex,
          fragmentShader: abyssFragment,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      aperture.rotation.x = -Math.PI / 2;
      aperture.position.y = -3.05;
      const slab = new THREE.Mesh(
        new RoundedBoxGeometry(definition.w * 0.92, 0.12, definition.d * 0.92, 3, 0.045),
        new THREE.MeshPhysicalMaterial({
          color: visual.floorB, emissive: level.accent, emissiveIntensity: 0.04,
          roughness: 0.16, metalness: 0.58, clearcoat: 1, clearcoatRoughness: 0.08,
        }),
      );
      slab.position.y = 0.01;
      slab.receiveShadow = true;
      const fracture = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.3, 6),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      fracture.rotation.x = -Math.PI / 2;
      fracture.position.y = 0.082;
      fracture.scale.set(definition.w, definition.d, 1);
      const frameMaterial = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(level.accent).multiplyScalar(0.18),
        emissive: level.accent, emissiveIntensity: 0.045,
        roughness: 0.16, metalness: 0.86, clearcoat: 1, clearcoatRoughness: 0.08,
      });
      const frame = new THREE.Group();
      [
        [definition.w, 0.055, 0.055, 0, -definition.d / 2],
        [definition.w, 0.055, 0.055, 0, definition.d / 2],
        [0.055, 0.055, definition.d, -definition.w / 2, 0],
        [0.055, 0.055, definition.d, definition.w / 2, 0],
      ].forEach(([w, h, d, x, z]) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMaterial);
        rail.position.set(x, 0.035, z);
        frame.add(rail);
      });
      const shaft = new THREE.Group();
      const shaftMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x02040a,
        emissive: level.accent,
        emissiveIntensity: 0.014,
        roughness: 0.32,
        metalness: 0.64,
      });
      [
        [0.045, 3, definition.d * 0.94, -definition.w * 0.47, -1.52, 0],
        [0.045, 3, definition.d * 0.94, definition.w * 0.47, -1.52, 0],
        [definition.w * 0.94, 3, 0.045, 0, -1.52, -definition.d * 0.47],
        [definition.w * 0.94, 3, 0.045, 0, -1.52, definition.d * 0.47],
      ].forEach(([w, h, d, x, y, z]) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shaftMaterial);
        wall.position.set(x, y, z);
        shaft.add(wall);
      });
      group.add(aperture, shaft, slab, fracture, frame);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentTiles.push({
        ...definition,
        timer: 0,
        state: "idle",
        fallVelocity: 0,
        spinX: (Math.random() - 0.5) * 1.2,
        spinZ: (Math.random() - 0.5) * 1.2,
        holeIndex: tileIndex,
        object: group,
        aperture,
        slab,
        fracture,
        frameMaterial,
      });
    });

    level.walls.forEach((definition) => {
      const group = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(definition.w + 0.12, 0.14, definition.d + 0.18),
        trimMaterial.clone(),
      );
      plinth.position.y = 0.07;
      const wall = new THREE.Mesh(
        new RoundedBoxGeometry(definition.w, definition.h, definition.d, 3, 0.1),
        wallMaterial.clone(),
      );
      wall.position.y = definition.h / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(definition.w - 0.08, 0.032, definition.d + 0.028),
        trimMaterial.clone(),
      );
      trim.position.y = definition.h + 0.012;
      const inset = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.16, definition.w - 0.22), definition.h * 0.46, definition.d + 0.036),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(level.accent).multiplyScalar(0.055),
          emissive: level.accent, emissiveIntensity: 0.025,
          roughness: 0.22, metalness: 0.76, clearcoat: 0.8, clearcoatRoughness: 0.12,
        }),
      );
      inset.position.y = definition.h * 0.54;
      group.add(plinth, wall, inset, trim);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentWalls.push({
        ...definition,
        baseX: definition.x,
        baseZ: definition.z,
        currentX: definition.x,
        currentZ: definition.z,
        impact: 0,
        object: group,
        wall,
        inset,
      });
    });

    level.bumpers.forEach((definition) => {
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(definition.r, definition.r * 0.88, 0.5, 32),
        new THREE.MeshPhysicalMaterial({
          color: 0x191713, roughness: 0.12, metalness: 0.82,
          clearcoat: 1, clearcoatRoughness: 0.04,
        }),
      );
      body.position.y = 0.25;
      body.castShadow = true;
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(definition.r * 0.72, 0.04, 6, 32),
        new THREE.MeshBasicMaterial({ color: level.accent }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.52;
      group.add(body, crown);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentBumpers.push({ ...definition, object: group });
    });

    (level.gates || []).forEach((definition) => {
      const group = new THREE.Group();
      const sill = new THREE.Mesh(
        new THREE.PlaneGeometry(definition.w, 0.34),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0.18,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      sill.rotation.x = -Math.PI / 2;
      sill.position.y = 0.014;
      const curtain = new THREE.Group();
      const membrane = new THREE.Mesh(
        new THREE.PlaneGeometry(definition.w, definition.h),
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uDanger: { value: 0 },
            uAccent: { value: new THREE.Color(level.accent) },
          },
          vertexShader: wellVertex,
          fragmentShader: gateFragment,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      membrane.position.y = definition.h / 2;
      const membraneRear = membrane.clone();
      membraneRear.material = membrane.material.clone();
      membraneRear.position.z = 0.075;
      curtain.add(membrane, membraneRear);
      const lamps = [];
      const emitters = [];
      [-1, 1].forEach((side) => {
        const emitter = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.27, definition.h + 0.42, 14),
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(level.accent).multiplyScalar(0.085),
            emissive: level.accent, emissiveIntensity: 0.035,
            roughness: 0.12, metalness: 0.9, clearcoat: 1, clearcoatRoughness: 0.055,
          }),
        );
        emitter.position.set(side * (definition.w / 2 - 0.22), (definition.h + 0.42) / 2, 0);
        group.add(emitter);
        emitters.push(emitter);
        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 18, 12),
          new THREE.MeshBasicMaterial({
            color: level.accent, transparent: true, opacity: 0.82,
            blending: THREE.AdditiveBlending, depthWrite: false,
          }),
        );
        lamp.position.set(side * (definition.w / 2 - 0.22), definition.h * 0.62, 0);
        group.add(lamp);
        lamps.push(lamp);
      });
      group.add(sill, curtain);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentGates.push({
        ...definition,
        currentX: definition.x,
        currentZ: definition.z,
        open: true,
        flash: 0,
        warning: 0,
        curtain,
        membrane,
        membraneRear,
        lamps,
        emitters,
        safeColor: new THREE.Color(level.accent),
        dangerColor: new THREE.Color(0xff1608),
        object: group,
      });
    });

    (level.prisms || []).forEach((definition) => {
      const thickness = definition.thickness ?? 0.14;
      const group = new THREE.Group();
      const slab = new THREE.Mesh(
        new RoundedBoxGeometry(definition.length, 0.66, thickness * 2, 3, 0.04),
        new THREE.MeshPhysicalMaterial({
          color: level.accent,
          roughness: 0.03,
          metalness: 0.04,
          transmission: 0.88,
          thickness: 0.9,
          ior: 1.58,
          dispersion: 1.4,
          transparent: true,
          opacity: 0.6,
          clearcoat: 1,
          clearcoatRoughness: 0.02,
        }),
      );
      slab.position.y = 0.33;
      slab.castShadow = true;
      const crest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, definition.length, 3),
        new THREE.MeshPhysicalMaterial({
          color: 0xfff4e2, roughness: 0.02, metalness: 0.02,
          transmission: 0.9, thickness: 0.6, ior: 1.62, dispersion: 2.2,
          transparent: true, opacity: 0.72,
        }),
      );
      crest.rotation.z = Math.PI / 2;
      crest.position.y = 0.7;
      const edgeMaterial = new THREE.MeshBasicMaterial({
        color: level.accent, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const edges = [-1, 1].map((side) => {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(definition.length, 0.012, 0.012), edgeMaterial.clone());
        edge.position.set(0, 0.66, side * thickness);
        group.add(edge);
        return edge;
      });
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(definition.length + 1.2, 1.5),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0.1,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.016;
      group.add(slab, crest, halo);
      group.position.set(definition.x, 0, definition.z);
      group.rotation.y = -definition.angle;
      levelObjects.add(group);
      currentPrisms.push({
        ...definition,
        baseAngle: definition.angle,
        targetAngle: definition.angle,
        thickness,
        flash: 0,
        linkCooldown: 0,
        edges,
        halo,
        crest,
        object: group,
      });
    });

    (level.lasers || []).forEach((definition) => {
      const dx = definition.x2 - definition.x1;
      const dz = definition.z2 - definition.z1;
      const length = Math.hypot(dx, dz);
      const group = new THREE.Group();
      const guide = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, length, 6),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0.12,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      const coreBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, length, 8),
        new THREE.MeshBasicMaterial({
          color: 0xfff4de, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      const haloBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, length, 8),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      const direction = new THREE.Vector3(dx / length, 0, dz / length);
      const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      const floorWarning = new THREE.Mesh(
        new RoundedBoxGeometry(length, 0.018, 0.28, 2, 0.01),
        new THREE.MeshBasicMaterial({
          color: level.accent, transparent: true, opacity: 0.08,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      floorWarning.position.set((definition.x1 + definition.x2) / 2, 0.018, (definition.z1 + definition.z2) / 2);
      floorWarning.rotation.y = -Math.atan2(dz, dx);
      group.add(floorWarning);
      [guide, coreBeam, haloBeam].forEach((beam) => {
        beam.position.set((definition.x1 + definition.x2) / 2, 0.22, (definition.z1 + definition.z2) / 2);
        beam.quaternion.copy(rotation);
        group.add(beam);
      });
      [0, 1].forEach((index) => {
        const side = index ? 1 : -1;
        const emitter = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.21, 0.52, 18),
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(level.accent).multiplyScalar(0.075),
            emissive: level.accent, emissiveIntensity: 0.035,
            roughness: 0.13, metalness: 0.92, clearcoat: 1, clearcoatRoughness: 0.05,
          }),
        );
        emitter.quaternion.copy(rotation);
        emitter.position.set(
          (index ? definition.x2 : definition.x1) - direction.x * side * 0.18,
          0.22,
          (index ? definition.z2 : definition.z1) - direction.z * side * 0.18,
        );
        group.add(emitter);
      });
      levelObjects.add(group);
      currentLasers.push({
        ...definition,
        dx,
        dz,
        lengthSq: dx * dx + dz * dz,
        state: "off",
        pulse: 0,
        object: group,
        guide,
        core: coreBeam,
        halo: haloBeam,
        floorWarning,
      });
    });

    (level.switches || []).forEach((definition) => {
      const group = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.78, 0.12, 32),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(level.accent).multiplyScalar(0.055),
          emissive: level.accent,
          emissiveIntensity: 0.018,
          roughness: 0.14,
          metalness: 0.9,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
        }),
      );
      base.position.y = 0.02;
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.035, 32),
        new THREE.MeshBasicMaterial({
          color: level.accent,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      core.position.y = 0.1;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.035, 8, 40),
        new THREE.MeshBasicMaterial({
          color: level.accent,
          transparent: true,
          opacity: 0.3,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      const pips = new THREE.Group();
      for (let pip = 0; pip <= definition.order; pip += 1) {
        const marker = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xfff4dc }),
        );
        marker.position.set((pip - definition.order / 2) * 0.14, 0.145, 0);
        pips.add(marker);
      }
      group.add(base, core, ring, pips);
      group.position.set(definition.x, 0, definition.z);
      levelObjects.add(group);
      currentSwitches.push({
        ...definition,
        active: false,
        latched: false,
        object: group,
        base,
        core,
        ring,
      });
    });

    const goals = goalsFor(level);
    goals.forEach((definition) => {
      const isDecoy = definition.type === "decoy";
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.94, 0.72, 0.34, 64, 1, true),
        new THREE.MeshPhysicalMaterial({
          color: isDecoy ? 0x0a0b11 : 0x090806,
          emissive: isDecoy ? visual.rim : level.accent,
          emissiveIntensity: isDecoy ? 0.012 : 0.02,
          roughness: 0.12,
          metalness: 0.96,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.1,
          side: THREE.DoubleSide,
        }),
      );
      basin.position.set(definition.x, -0.17, definition.z);
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.79, 0.035, 10, 64),
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(isDecoy ? visual.rim : level.accent).multiplyScalar(0.62),
          roughness: 0.13,
          metalness: 0.96,
          clearcoat: 1,
          clearcoatRoughness: 0.07,
          envMapIntensity: 1.15,
        }),
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(definition.x, 0.008, definition.z);
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAccent: { value: new THREE.Color(isDecoy ? visual.rim : level.accent) },
          uEnergy: { value: 0 },
          uDirection: { value: isDecoy ? -1 : 1 },
        },
        vertexShader: wellVertex,
        fragmentShader: wellFragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(definition.x, 0.018, definition.z);
      levelObjects.add(basin, collar, mesh);
      currentWells.push({
        ...definition,
        mesh,
        material,
        basin,
        available: !["timed", "locked"].includes(definition.type),
        rejectCooldown: 0,
      });
    });

    builtLevel = level;
    levelPlayed = false;
  }

  function update(
    level,
    elapsed,
    delta,
    position,
    velocity,
    levelSolved,
    pearlY = BALL_RADIUS + 0.02,
    lifePhase = "",
    lifeProgress = 1,
  ) {
    // Walls travel and gates swing once play starts, so from the first played
    // frame the standing chamber can no longer stand in for a fresh build.
    if (lifePhase === "playing") levelPlayed = true;
    skyMaterial.uniforms.uTime.value = elapsed;
    if (!settings.reducedMotion) pearlUniforms.uPearlTime.value = elapsed;
    sky.rotation.y = elapsed * 0.0025;
    majesty.rotation.z = Math.sin(elapsed * 0.045) * 0.008;
    majesty.position.y = Math.sin(elapsed * 0.11) * 0.08;
    floorMaterial.uniforms.uTime.value = elapsed;
    floorMaterial.uniforms.uSolved.value = THREE.MathUtils.damp(floorMaterial.uniforms.uSolved.value, levelSolved ? 1 : 0, 3, delta);
    floorMaterial.uniforms.uPearl.value.copy(position);
    // Two fades drive the drop: the board loses its reflection as soon as the
    // pearl clears the edge, and the pearl itself only dies far below.
    const boardGlow = 1 - THREE.MathUtils.smoothstep(-pearlY, 0.3, 2.6);
    const depthFade = THREE.MathUtils.smoothstep(pearlY, FALL_FADE_END, FALL_FADE_START);
    floorMaterial.uniforms.uPearlGlow.value = boardGlow
      * (0.62 + Math.min(velocity.length(), 8) * 0.03 + (levelSolved ? 0.7 : 0));
    chamber.updateWorldMatrix(true, false);
    dustMaterial.uniforms.uTime.value = elapsed;
    dustMaterial.uniforms.uPixelRatio.value = adaptiveDpr;
    let primaryEnergy = 0;
    currentWells.forEach((goal, index) => {
      const timed = goal.type === "timed";
      const cycle = timed ? (levelTime + (goal.phase || 0)) % goal.period : 0;
      if (timed) goal.available = cycle < goal.open;
      else if (goal.type !== "locked") goal.available = true;
      const targetEnergy = levelSolved && goal === solvedGoal
        ? 0.62
        : goal.type === "decoy"
          ? 0.045
          : goal.available ? 0.23 : 0.035;
      goal.material.uniforms.uTime.value = elapsed;
      goal.material.uniforms.uEnergy.value = THREE.MathUtils.damp(
        goal.material.uniforms.uEnergy.value,
        targetEnergy,
        6,
        delta,
      );
      goal.mesh.rotation.z += delta * (goal.type === "decoy" ? -0.2 : goal.available ? 0.42 : 0.08);
      goal.mesh.scale.setScalar(1 + Math.sin(elapsed * 2.2 + goal.x) * (goal.available ? 0.035 : 0.008));
      if (index > 2) return;
      // A decoy is cold light: it reads as a well but barely touches the room.
      const energy = goal.material.uniforms.uEnergy.value * (goal.type === "decoy" ? 0.45 : 1);
      lightProbe.set(goal.x, 0.34, goal.z).applyMatrix4(chamber.matrixWorld);
      floorMaterial.uniforms.uWells.value[index]
        .set(lightProbe.x, lightProbe.y, lightProbe.z, energy);
      if (goal.type !== "decoy" && energy > primaryEnergy) {
        primaryEnergy = energy;
        primaryProbe.copy(lightProbe);
      }
    });
    for (let index = currentWells.length; index < 3; index += 1) {
      floorMaterial.uniforms.uWells.value[index].w = 0;
    }
    wellLight.position.copy(primaryProbe);
    wellLight.intensity = primaryEnergy * (4.5 + (levelSolved ? 10 : 0)) * chamberLevel;

    currentSwitches.forEach((switchNode) => {
      const next = switchNode.order === switchProgress;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
      switchNode.core.material.opacity = switchNode.active ? 0.72 : next ? 0.24 + pulse * 0.22 : 0.07;
      switchNode.ring.material.opacity = switchNode.active ? 0.68 : next ? 0.34 + pulse * 0.2 : 0.13;
      switchNode.ring.scale.setScalar(switchNode.active ? 1.04 : next ? 1 + pulse * 0.08 : 0.94);
      switchNode.base.material.emissiveIntensity = switchNode.active ? 0.16 : next ? 0.055 + pulse * 0.05 : 0.012;
    });

    currentFields.forEach((field, index) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + index * 1.7);
      field.booster.material.emissiveIntensity = 0.025 + pulse * 0.055;
      field.streams.material.opacity = 0.42 + pulse * 0.22;
      for (let arrowIndex = 0; arrowIndex < 15; arrowIndex += 1) {
        const lane = arrowIndex % 3 - 1;
        const slot = Math.floor(arrowIndex / 3);
        const progress = (elapsed * 0.34 + slot / 5 + index * 0.17) % 1;
        const along = (progress - 0.5) * field.pathLength;
        const x = field.nx * along - field.nz * lane * field.laneSpacing;
        const z = field.nz * along + field.nx * lane * field.laneSpacing;
        temp.position.set(x, -z, 0);
        temp.rotation.set(0, 0, field.direction);
        temp.scale.setScalar(0.68);
        temp.updateMatrix();
        field.streams.setMatrixAt(arrowIndex, temp.matrix);
      }
      field.streams.instanceMatrix.needsUpdate = true;
    });

    currentTiles.forEach((tile) => {
      tile.aperture.material.uniforms.uTime.value = elapsed;
      if (tile.state === "armed") tile.timer += delta;
      if (tile.state === "armed" && tile.timer >= tile.delay) {
        tile.state = "collapsed";
        tile.fallVelocity = -0.35;
        audio.tile();
      }
      const warning = tile.state === "armed" ? Math.min(1, tile.timer / tile.delay) : 0;
      tile.fracture.material.opacity = THREE.MathUtils.damp(
        tile.fracture.material.opacity,
        tile.state === "collapsed" ? 0.08 : warning * 0.8,
        12,
        delta,
      );
      tile.fracture.rotation.z += delta * (0.25 + warning * 1.8);
      tile.frameMaterial.emissiveIntensity = 0.025 + warning * (0.18 + Math.sin(elapsed * 18) * 0.045);
      if (tile.state === "collapsed") {
        tile.fallVelocity -= 12.5 * delta;
        tile.slab.position.y += tile.fallVelocity * delta;
        tile.slab.rotation.x += tile.spinX * delta;
        tile.slab.rotation.z += tile.spinZ * delta;
      } else {
        const tremor = Math.sin(elapsed * 34) * warning * warning * 0.018;
        tile.slab.position.y = THREE.MathUtils.damp(tile.slab.position.y, -warning * 0.14 + tremor, 12, delta);
        tile.slab.rotation.x = Math.sin(elapsed * 27) * warning * 0.018;
        tile.slab.rotation.z = Math.cos(elapsed * 31) * warning * 0.015;
      }
      floorMaterial.uniforms.uHoleOpen.value[tile.holeIndex] = THREE.MathUtils.clamp(
        (-tile.slab.position.y - 0.08) / 0.3,
        0,
        1,
      );
    });

    currentLasers.forEach((laser) => {
      const active = laser.state === "active";
      const warning = laser.state === "warning";
      laser.pulse = THREE.MathUtils.damp(laser.pulse, active ? 1 : warning ? 0.32 : 0, 18, delta);
      laser.guide.material.opacity = active ? 0.06 : warning ? 0.3 : 0.11;
      laser.core.material.opacity = laser.pulse * (0.72 + Math.sin(elapsed * 24) * 0.14);
      laser.halo.material.opacity = laser.pulse * 0.17;
      laser.halo.scale.setScalar(0.8 + laser.pulse * 0.45);
      laser.floorWarning.material.opacity = active ? 0.16 : warning ? 0.32 : 0.055;
    });

    currentWalls.forEach((wall) => {
      if (wall.motion) {
        const offset = Math.sin(elapsed * wall.motion.speed + (wall.motion.phase || 0)) * wall.motion.range;
        wall.currentX = wall.baseX + (wall.motion.axis === "x" ? offset : 0);
        wall.currentZ = wall.baseZ + (wall.motion.axis === "z" ? offset : 0);
        wall.object.position.x = wall.currentX;
        wall.object.position.z = wall.currentZ;
      }
      wall.impact = Math.max(0, wall.impact - delta * 3.8);
      wall.wall.scale.y = 1 + wall.impact * 0.12;
      wall.wall.scale.z = 1 - wall.impact * 0.045;
      wall.inset.material.emissiveIntensity = 0.025 + wall.impact * 0.28;
    });

    currentGates.forEach((gate) => {
      gate.flash = Math.max(0, gate.flash - delta * 2.6);
      // Open gates retract their curtain into the floor and dim to a faint sill.
      const height = gate.open ? 0.06 : 1;
      gate.curtain.scale.y = THREE.MathUtils.damp(gate.curtain.scale.y, height, 9, delta);
      const alarm = gate.open ? 0 : 0.58 + Math.sin(elapsed * 8) * 0.42;
      [gate.membrane, gate.membraneRear].forEach((part) => {
        part.material.uniforms.uTime.value = elapsed;
        part.material.uniforms.uDanger.value = THREE.MathUtils.damp(
          part.material.uniforms.uDanger.value,
          gate.open ? 0 : 1,
          12,
          delta,
        );
      });
      gate.lamps.forEach((lamp, index) => {
        const breath = gate.open ? 0.72 : 0.9 + alarm * 0.32 + Math.sin(elapsed * 8 + index * Math.PI) * 0.08;
        lamp.scale.setScalar(breath + gate.flash * 0.55);
        lamp.material.color.lerpColors(gate.safeColor, gate.dangerColor, alarm);
        lamp.material.opacity = gate.open ? 0.48 : 0.72 + alarm * 0.28;
        gate.emitters[index].material.emissive.copy(lamp.material.color);
        gate.emitters[index].material.emissiveIntensity = gate.open ? 0.025 : 0.12 + alarm * 0.2;
      });
    });

    currentPrisms.forEach((prism) => {
      prism.linkCooldown = Math.max(0, prism.linkCooldown - delta);
      prism.angle = THREE.MathUtils.damp(prism.angle, prism.targetAngle, 6.5, delta);
      prism.object.rotation.y = -prism.angle;
      prism.flash = Math.max(0, prism.flash - delta * 2.2);
      const shimmer = 0.42 + Math.sin(elapsed * 1.3 + prism.x) * 0.1 + prism.flash * 0.9;
      prism.edges.forEach((edge, index) => {
        edge.material.opacity = shimmer * (index ? 0.8 : 1);
      });
      prism.halo.material.opacity = 0.08 + prism.flash * 0.32;
      prism.halo.scale.setScalar(1 + prism.flash * 0.22);
      prism.crest.rotation.x = elapsed * 0.35;
    });

    const speed = velocity.length();
    // The pearl only solidifies once most of its voxels have landed.
    const formation = lifePhase === "respawning"
      ? THREE.MathUtils.smoothstep(lifeProgress, 0.44, 0.96)
      : lifePhase === "disintegrating"
        ? 1 - THREE.MathUtils.smoothstep(lifeProgress, 0.08, 0.72)
      : 1;
    ball.position.set(position.x, pearlY, position.y);
    ball.scale.setScalar(Math.max(0.0001, formation));
    ball.visible = lifePhase !== "handoff" && formation > 0.002 && depthFade > 0.02;
    ball.rotation.z -= velocity.x * delta / BALL_RADIUS;
    ball.rotation.x += velocity.y * delta / BALL_RADIUS;
    ball.updateWorldMatrix(true, false);
    floorMaterial.uniforms.uPearlWorld.value.setFromMatrixPosition(ball.matrixWorld);
    ballMaterial.emissiveIntensity = (0.025 + Math.min(speed, 8) * 0.006
      + (levelSolved ? 0.12 : 0)
      + (lifePhase === "respawning" ? (1 - lifeProgress) * 0.75 : 0)
      + (lifePhase === "disintegrating" ? lifeProgress * 1.2 : 0)) * depthFade;
    const pearlBoost = THREE.MathUtils.clamp((ballMaterial.emissiveIntensity - 0.03) * 20, 0, 1.5);
    pearlUniforms.uPearlBoost.value += (pearlBoost - pearlUniforms.uPearlBoost.value) * Math.min(delta * 4, 1);
    innerLight.intensity = ((2.4 + Math.min(speed, 8) * 0.22 + (levelSolved ? 5 : 0))
      * formation + (lifePhase === "respawning" ? 5 * (1 - lifeProgress) : 0)) * depthFade;
    key.target.position.set(position.x * 0.55, 0, position.y * 0.55);
    floorMaterial.uniforms.uKeyAim.value.copy(key.target.position);
    accentSpot.target.position.set(position.x * 0.35, 0, position.y * 0.35);
    accentSpot.position.x = 8 + Math.sin(elapsed * 0.22) * 1.8;
    accentSpot.position.z = -7 + Math.cos(elapsed * 0.18) * 1.4;
    fill.intensity = (8.5 + Math.min(speed, 8) * 0.25) * chamberLevel;

    trail.visible = !["respawning", "falling", "disintegrating"].includes(lifePhase);
    trailPoints.unshift(position.clone());
    trailPoints.length = 20;
    trailPoints.forEach((point, index) => {
      const scale = (1 - index / 20) * Math.min(1, velocity.length() / 3);
      temp.position.set(point.x, 0.18, point.y);
      temp.scale.setScalar(Math.max(0.001, scale));
      temp.updateMatrix();
      trail.setMatrixAt(index, temp.matrix);
    });
    trail.instanceMatrix.needsUpdate = true;
    trailMaterial.opacity = 0.08 + Math.min(speed, 8) * 0.018;
    rebirth.visible = lifePhase === "respawning" && !settings.reducedMotion;
    rebirth.position.copy(ball.position);
    if (rebirth.visible) {
      rebirth.rotation.y += delta * 2.8;
      rebirth.children.forEach((ring, index) => {
        const wave = (lifeProgress + index * 0.16) % 1;
        ring.scale.setScalar(0.35 + wave * 2.3);
        ring.material.opacity = Math.sin(wave * Math.PI) * 0.62;
      });
    }

    voxels.visible = ["respawning", "disintegrating"].includes(lifePhase) && !settings.reducedMotion;
    if (voxels.visible) {
      const breaking = lifePhase === "disintegrating";
      // Respawn converges onto the pearl; hazard death runs the exact material
      // language in reverse and throws quantised light away from the impact.
      const settle = breaking ? 0 : THREE.MathUtils.clamp((lifeProgress - 0.72) / 0.28, 0, 1);
      voxelSeeds.forEach((seed, index) => {
        const flight = breaking
          ? THREE.MathUtils.clamp((lifeProgress - seed.delay * 0.25) / (0.72 - seed.delay * 0.25), 0, 1)
          : THREE.MathUtils.clamp((lifeProgress - seed.delay) / (0.84 - seed.delay), 0, 1);
        const eased = 1 - (1 - flight) ** 3;
        if (breaking) voxelTemp.position.copy(seed.target).lerp(seed.origin, eased);
        else voxelTemp.position.copy(seed.origin).lerp(seed.target, eased);
        voxelTemp.position.set(
          Math.round(voxelTemp.position.x / VOXEL_GRID) * VOXEL_GRID,
          Math.round(voxelTemp.position.y / VOXEL_GRID) * VOXEL_GRID,
          Math.round(voxelTemp.position.z / VOXEL_GRID) * VOXEL_GRID,
        );
        voxelTemp.position.add(ball.position);
        voxelTemp.rotation.set(seed.spin + eased * 2.4, seed.spin * 1.6 + eased * 1.8, seed.spin * 0.5);
        const scale = breaking
          ? (0.9 - eased * 0.62) * (1 - THREE.MathUtils.smoothstep(lifeProgress, 0.55, 1))
          : (0.32 + flight * 0.82) * (1 - settle);
        voxelTemp.scale.setScalar(Math.max(0.0001, scale));
        voxelTemp.updateMatrix();
        voxels.setMatrixAt(index, voxelTemp.matrix);
      });
      voxels.instanceMatrix.needsUpdate = true;
      voxelMaterial.opacity = breaking
        ? 0.96 * (1 - THREE.MathUtils.smoothstep(lifeProgress, 0.52, 1))
        : 0.32 + THREE.MathUtils.smoothstep(lifeProgress, 0, 0.2) * 0.58 * (1 - settle);
    }

    fallTrail.visible = lifePhase === "falling" && !settings.reducedMotion;
    if (fallTrail.visible) {
      fallPoints.pop();
      fallPoints.unshift(ball.position.clone());
      fallPoints.forEach((point, index) => {
        const age = index / FALL_TRAIL_COUNT;
        voxelTemp.position.copy(point);
        voxelTemp.rotation.set(0, 0, 0);
        voxelTemp.scale.setScalar(Math.max(0.0001, (1 - age) ** 1.6 * depthFade));
        voxelTemp.updateMatrix();
        fallTrail.setMatrixAt(index, voxelTemp.matrix);
        fallColor.copy(fallTint).multiplyScalar((1 - age) ** 2 * depthFade);
        fallTrail.setColorAt(index, fallColor);
      });
      fallTrail.instanceMatrix.needsUpdate = true;
      if (fallTrail.instanceColor) fallTrail.instanceColor.needsUpdate = true;
    } else {
      fallPoints.forEach((point) => point.copy(ball.position));
    }

    // Depth markers only light up for a fall, then leave the void empty again.
    abyssLevel = THREE.MathUtils.damp(
      abyssLevel,
      lifePhase === "falling" && !settings.reducedMotion ? 1 : 0,
      6,
      delta,
    );
    abyss.visible = abyssLevel > 0.004;
    abyss.children.forEach((ring, index) => {
      const near = 1 - THREE.MathUtils.smoothstep(Math.abs(pearlY - ring.position.y), 1.5, 11);
      ring.material.opacity = abyssLevel * (0.06 + near * 0.4);
      ring.rotation.z += delta * (0.05 + index * 0.02);
    });
    const lean = settings.reducedMotion ? 0.04 : 0.078;
    chamber.rotation.x = THREE.MathUtils.damp(chamber.rotation.x, tilt.y * lean, 6, delta);
    chamber.rotation.z = THREE.MathUtils.damp(chamber.rotation.z, -tilt.x * lean, 6, delta);
    lightShafts.rotation.y = Math.sin(elapsed * 0.12) * 0.035;
    dust.rotation.y += delta * 0.008;
  }

  function updatePassageBeam(position, strength, elapsed) {
    passageBeam.visible = strength > 0.002;
    if (!passageBeam.visible) return;
    passageBeam.position.x = position.x;
    passageBeam.position.z = position.y;
    const breath = 1 + Math.sin(elapsed * 2.1) * 0.035;
    passageBeam.scale.set(breath, 1, breath);
    beamOuter.material.opacity = strength * 0.075;
    beamCore.material.opacity = strength * 0.11;
    wellLight.position.set(position.x, Math.max(0.55, pearlHeight), position.y);
    wellLight.intensity += strength * 2.2;
  }

  function setQuality(quality) {
    const medium = quality === "medium";
    const low = quality === "low";
    dust.geometry.setDrawRange(0, low ? Math.min(240, particleCount) : medium ? Math.min(460, particleCount) : particleCount);
    lightShafts.visible = !low;
    majesty.children.forEach((object, index) => { object.visible = !low || index < 4; });
    voxels.count = low ? 120 : medium ? 190 : VOXEL_COUNT;
    accentSpot.visible = !low;
  }

  // The opening staging swaps the board out entirely rather than dressing it, so
  // the first chamber is still unseen when the player actually enters it.
  function setTitleStage({ sanctum = false, word = false }) {
    titleSanctum.visible = sanctum;
    wordmark.visible = word;
    chamber.visible = !sanctum;
    majesty.visible = !sanctum;
    lightShafts.visible = !sanctum && settings.quality !== "low";
    setRigLevels(sanctum ? 0 : 1, sanctum ? 1 : 0);
    // Motes read as blurred squares once the depth pass opens up, and the title
    // is meant to hold nothing but the pearl.
    dust.visible = !sanctum;
    if (!sanctum) {
      ball.visible = true;
      relic.scale.setScalar(1);
      relic.position.copy(TITLE_PEARL_HOME);
      relicKey.target.position.copy(TITLE_PEARL_HOME);
      relicRim.target.position.copy(TITLE_PEARL_HOME);
    }
    if (!word) {
      wordPlane.material.opacity = 0;
      wordSpill.material.opacity = 0;
    }
  }

  function updateTitleStage(delta, elapsed, reveal) {
    if (!settings.reducedMotion) pearlUniforms.uPearlTime.value = elapsed;
    // A star field behind the subject reads as clutter at this focal length, so
    // the sky is graded down to a suggestion and restored on the way out. The
    // studio environment goes with it: left at full strength it lights the pearl
    // from every side and flattens it into a white disc, and note that the
    // material's own envMapIntensity does not gate scene.environment.
    skyMaterial.uniforms.uDim.value = THREE.MathUtils.damp(
      skyMaterial.uniforms.uDim.value,
      titleSanctum.visible ? 0.14 : 1,
      3.2,
      delta,
    );
    scene.environmentIntensity = THREE.MathUtils.damp(
      scene.environmentIntensity,
      titleSanctum.visible ? 0.16 : 1,
      3.2,
      delta,
    );
    if (titleSanctum.visible) relic.rotation.y += delta * 0.06;
    if (wordmark.visible) {
      wordPlane.material.opacity = THREE.MathUtils.damp(wordPlane.material.opacity, reveal * 0.92, 3.4, delta);
      wordSpill.material.opacity = THREE.MathUtils.damp(wordSpill.material.opacity, reveal * 0.16, 3.4, delta);
      wordPlane.position.y = 4.3 + Math.sin(elapsed * 0.55) * 0.05;
    }
  }

  // Height the fall starts from, fixed at the moment of release. The ceiling it
  // is chosen against moves with the camera, so reading it live during the fall
  // would drag the pearl back up as the camera climbed.
  let releaseHeight = TITLE_PEARL_Y;

  // The title pearl is the same object the player is about to steer, so the
  // handoff moves it into the chamber and matches it to the game ball rather
  // than cutting between two spheres.
  function updateDeparture(progress, destination, cameraY = Infinity) {
    const settled = progress >= 1;
    titleSanctum.visible = !settled;
    chamber.visible = true;
    dust.visible = true;
    majesty.visible = true;
    lightShafts.visible = settings.quality !== "low";
    ball.visible = settled;
    if (settled) {
      relic.scale.setScalar(1);
      relic.position.copy(TITLE_PEARL_HOME);
      setRigLevels(1, 0);
      return;
    }
    const eased = progress * progress * (3 - 2 * progress);
    const floor = destination.y;
    const transfer = easeInOut(THREE.MathUtils.clamp(progress / DEPARTURE_RELEASE, 0, 1));

    // Lateral travel is done before gravity takes over, so the pearl is already
    // standing over the spawn ring when it falls rather than drifting as it drops.
    relic.position.x = THREE.MathUtils.lerp(TITLE_PEARL_HOME.x, destination.x, transfer);
    relic.position.z = THREE.MathUtils.lerp(TITLE_PEARL_HOME.z, destination.z, transfer);

    if (progress < DEPARTURE_RELEASE) {
      // The pearl only rises into headroom the camera has already vacated on its
      // way to the playing view. Lifting it on its own clock is what used to send
      // it up past the lens: the camera starts barely two units above it, so any
      // rise of its own read as the subject leaving over the top of the frame.
      const ceiling = Math.max(TITLE_PEARL_Y, cameraY - 2.6);
      releaseHeight = Math.min(floor + 4.4, ceiling);
      relic.position.y = THREE.MathUtils.lerp(TITLE_PEARL_Y, releaseHeight, transfer);
    } else if (progress < DEPARTURE_IMPACT) {
      // Accelerating fall: most of the distance is covered in the final third.
      const fall = (progress - DEPARTURE_RELEASE) / (DEPARTURE_IMPACT - DEPARTURE_RELEASE);
      relic.position.y = THREE.MathUtils.lerp(releaseHeight, floor, fall * fall);
    } else if (progress < DEPARTURE_REBOUND) {
      const bounce = (progress - DEPARTURE_IMPACT) / (DEPARTURE_REBOUND - DEPARTURE_IMPACT);
      relic.position.y = floor + Math.sin(bounce * Math.PI) * 0.82 * (1 - bounce * 0.18);
    } else {
      const bounce = (progress - DEPARTURE_REBOUND) / (1 - DEPARTURE_REBOUND);
      relic.position.y = floor + Math.sin(bounce * Math.PI) * 0.2 * (1 - bounce);
    }

    const baseScale = THREE.MathUtils.lerp(1, BALL_RADIUS / TITLE_PEARL_RADIUS, eased);
    const impactPulse = Math.exp(-Math.pow((progress - DEPARTURE_IMPACT) / 0.032, 2))
      + Math.exp(-Math.pow((progress - DEPARTURE_REBOUND) / 0.024, 2)) * 0.38;
    relic.scale.set(
      baseScale * (1 + impactPulse * 0.16),
      baseScale * (1 - impactPulse * 0.22),
      baseScale * (1 + impactPulse * 0.16),
    );
    // The portrait key is a hard 3/4 light built for one sphere against nothing.
    // Left at full strength it would rake across the whole board for the second
    // and a half the pearl is in transit, so the two rigs cross over instead.
    relicKey.target.position.copy(relic.position);
    relicRim.target.position.copy(relic.position);
    // The chamber comes up faster than the pearl's lamp goes out, so the board is
    // already at full by the time the camera reaches it.
    setRigLevels(Math.min(1, eased * 1.6), 1 - eased);
  }

  const surfaceState = { height: 0, dx: 0, dz: 0 };
  function sampleSurface(position) {
    surfaceState.height = 0;
    surfaceState.dx = 0;
    surfaceState.dz = 0;
    currentSlopes.forEach((slope) => {
      const sample = slopeSample(slope, position.x, position.y);
      if (!sample) return;
      surfaceState.height += sample.height;
      surfaceState.dx += sample.dx;
      surfaceState.dz += sample.dz;
    });
    return surfaceState;
  }

  function stepHazards(time) {
    currentLasers.forEach((laser) => {
      const previous = laser.state;
      const cycle = (time + (laser.phase || 0)) % laser.period;
      laser.state = cycle < laser.active
        ? "active"
        : cycle >= laser.period - laser.warning ? "warning" : "off";
      if (laser.state === "active" && previous !== "active") audio.laser();
    });
    currentWells.forEach((goal) => {
      goal.rejectCooldown = Math.max(0, goal.rejectCooldown - FIXED_STEP);
      if (goal.type !== "timed") return;
      goal.available = ((time + (goal.phase || 0)) % goal.period) < goal.open;
    });
  }

  function stepSwitches(position) {
    currentSwitches.forEach((switchNode) => {
      const distance = Math.hypot(position.x - switchNode.x, position.y - switchNode.z);
      if (distance > 0.82) {
        switchNode.latched = false;
        return;
      }
      if (distance >= 0.62 || switchNode.latched || switchNode.active) return;
      switchNode.latched = true;
      if (switchNode.order !== switchProgress) {
        currentSwitches.forEach((item) => { item.active = false; });
        switchProgress = 0;
      }
      if (switchNode.order === switchProgress) {
        switchNode.active = true;
        switchProgress += 1;
        audio.prism();
        haptic(12);
        $("srStatus").textContent = switchProgress === currentSwitches.length
          ? "All lumen seals aligned. The final well is open."
          : `Lumen seal ${switchProgress} aligned.`;
      }
      if (switchProgress === currentSwitches.length) {
        currentWells.forEach((goal) => {
          if (goal.type === "locked") goal.available = true;
        });
      }
    });
  }

  function activatePrismLink(source) {
    if (!source.linkId || source.linkCooldown > 0) return;
    currentPrisms.forEach((prism) => {
      if (prism.linkId !== source.linkId) return;
      prism.targetAngle += prism.step || Math.PI / 8;
      prism.linkCooldown = 0.55;
      prism.flash = 1;
    });
    audio.prism();
  }

  function resetMechanics() {
    currentTiles.forEach((tile) => {
      tile.timer = 0;
      tile.state = "idle";
      tile.fallVelocity = 0;
      tile.slab.position.y = 0.01;
      tile.slab.scale.set(1, 1, 1);
      tile.slab.rotation.set(0, 0, 0);
      tile.fracture.material.opacity = 0;
      floorMaterial.uniforms.uHoleOpen.value[tile.holeIndex] = 0;
    });
    currentGates.forEach((gate) => { gate.open = true; gate.flash = 0; });
    currentWalls.forEach((wall) => { wall.impact = 0; });
    switchProgress = 0;
    currentSwitches.forEach((switchNode) => {
      switchNode.active = false;
      switchNode.latched = false;
    });
    currentWells.forEach((goal) => {
      if (goal.type === "locked") goal.available = false;
    });
    currentPrisms.forEach((prism) => {
      prism.angle = prism.baseAngle;
      prism.targetAngle = prism.baseAngle;
      prism.linkCooldown = 0;
      prism.object.rotation.y = -prism.angle;
    });
    currentLasers.forEach((laser) => { laser.state = "off"; laser.pulse = 0; });
  }

  return {
    root, chamber, ball, key,
    buildLevel, setTitleStage, updateTitleStage, updateDeparture,
    getWalls: () => currentWalls,
    getBumpers: () => currentBumpers,
    getGates: () => currentGates,
    getPrisms: () => currentPrisms,
    getFields: () => currentFields,
    getTiles: () => currentTiles,
    getLasers: () => currentLasers,
    getGoals: () => currentWells,
    sampleSurface,
    stepHazards,
    stepSwitches,
    activatePrismLink,
    resetMechanics,
    update, updatePassageBeam, flushRetiredMaterials, setQuality,
  };
}

function loadLevel(index, announce = true, entry = "intro") {
  introFromOpening = phase === "title" || phase === "opening";
  levelIndex = index;
  const level = LEVELS[levelIndex];
  world.buildLevel(level);
  audio.setTheme(level.visual.style);
  document.documentElement.style.setProperty("--level-accent", `#${level.accent.toString(16).padStart(6, "0")}`);
  ballPosition.set(level.start.x, level.start.z);
  ballVelocity.set(0, 0);
  const landing = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;
  pearlHeight = entry === "beam" ? landing + PASSAGE_HEIGHT : landing;
  fallVelocityY = 0;
  lifeSequenceTime = 0;
  levelTime = 0;
  hazardReason = "";
  solvedGoal = null;
  levelIntroTime = entry === "beam" ? 0 : settings.reducedMotion ? 1 : introFromOpening ? 1.5 : INTRO_DURATION;
  clock.accumulator = 0;
  $("levelNumber").textContent = `Chamber ${level.numeral} of ${LEVELS[LEVELS.length - 1].numeral}`;
  $("levelName").textContent = level.name;
  $("levelHint").textContent = level.hint;
  $("hudLevel").textContent = `${level.numeral} / ${LEVELS[LEVELS.length - 1].numeral}`;
  $("hudName").textContent = level.name;
  $("controlHint").textContent = levelIndex === 0
    ? "Tilt the chamber. Keep the pearl in the light."
    : level.hint;
  if (announce) $("srStatus").textContent = `Chamber ${level.numeral}: ${level.name}. ${level.hint}`;
  setPhase(entry === "beam" ? "descending" : "intro");
}

function resetLevel() {
  const level = LEVELS[levelIndex];
  ballPosition.set(level.start.x, level.start.z);
  ballVelocity.set(0, 0);
  world.resetMechanics();
  solvedGoal = null;
  hazardReason = "";
  pearlHeight = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;
  world.chamber.rotation.set(0, 0, 0);
  audio.reset();
  haptic(8);
  $("srStatus").textContent = "Chamber reset.";
}

function updateLives() {
  [$("lifeValue"), $("pauseLives")].forEach((host) => {
    [...host.children].forEach((light, index) => light.classList.toggle("is-lost", index >= lives));
    host.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"} remaining`);
  });
}

function openPause() {
  if (phase !== "playing") return;
  releasePointer();
  const level = LEVELS[levelIndex];
  $("pauseChamber").textContent = `Chamber ${level.numeral} of ${LEVELS[LEVELS.length - 1].numeral}`;
  $("pauseName").textContent = level.name;
  $("pauseTime").textContent = formatTime(totalTime);
  setPhase("paused");
  audio.setPaused(true);
  $("resumeButton").focus({ preventScroll: true });
}

function resumeGame() {
  if (phase !== "paused") return;
  setPhase("playing");
  audio.setPaused(false);
  previousTime = performance.now();
}

function startRun() {
  lives = 3;
  totalTime = 0;
  titleDeparture = 0;
  titleImpactPlayed = false;
  updateLives();
  world.setTitleStage({});
  $("lifeEvent").classList.remove("is-visible");
  $("titleScreen").classList.remove("is-leaving");
  loadLevel(0);
}

function loseLife(reason = "fall", disintegrate = false) {
  if (phase !== "playing") return;
  releasePointer();
  phase = disintegrate ? "disintegrating" : "falling";
  hazardReason = reason;
  lives = Math.max(0, lives - 1);
  lifeSequenceTime = 0;
  fallVelocityY = 0.8;
  if (disintegrate) ballVelocity.set(0, 0);
  updateLives();
  if (disintegrate) audio.disintegrate(reason);
  else audio.lost();
  haptic([35, 45, 65]);
  $("lifeEventTitle").textContent = lives
    ? disintegrate ? "Light dispersed" : "Light lost"
    : "The well goes dark";
  $("lifeEventCopy").textContent = lives
    ? `${lives} ${lives === 1 ? "life remains" : "lives remain"}`
    : "No light remains";
  $("lifeEvent").classList.add("is-visible");
  const cause = reason === "gate"
    ? "The closed gate dispersed the pearl."
    : reason === "laser"
      ? "The live beam dispersed the pearl."
      : reason === "decoy"
        ? "The false well consumed the pearl."
        : "The pearl fell.";
  $("srStatus").textContent = lives
    ? `${cause} ${lives} ${lives === 1 ? "life remains" : "lives remain"}.`
    : `${cause} No lives remain.`;
}

function beginRespawn() {
  const level = LEVELS[levelIndex];
  phase = "respawning";
  lifeSequenceTime = 0;
  levelTime = 0;
  world.resetMechanics();
  ballPosition.set(level.start.x, level.start.z);
  ballVelocity.set(0, 0);
  tilt.set(0, 0);
  const landing = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;
  pearlHeight = settings.reducedMotion ? landing + 0.9 : landing + 5.35;
  audio.respawn();
  $("lifeEventTitle").textContent = "Light returns";
  $("lifeEventCopy").textContent = "Steady the chamber";
}

function updateKeyboardTilt() {
  keyboardTilt.set(
    (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0),
    (keys.has("ArrowDown") || keys.has("KeyS") ? 1 : 0) - (keys.has("ArrowUp") || keys.has("KeyW") ? 1 : 0),
  );
  if (keyboardTilt.lengthSq() > 1) keyboardTilt.normalize();
}

function isOffPlatform() {
  return Math.abs(ballPosition.x) > BOARD.halfWidth + BALL_RADIUS * 0.12
    || Math.abs(ballPosition.y) > BOARD.halfDepth + BALL_RADIUS * 0.12;
}

function collideWall(wall) {
  const halfW = wall.w / 2;
  const halfD = wall.d / 2;
  const nearestX = Math.max(wall.currentX - halfW, Math.min(ballPosition.x, wall.currentX + halfW));
  const nearestZ = Math.max(wall.currentZ - halfD, Math.min(ballPosition.y, wall.currentZ + halfD));
  const dx = ballPosition.x - nearestX;
  const dz = ballPosition.y - nearestZ;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= BALL_RADIUS * BALL_RADIUS) return 0;
  const distance = Math.sqrt(distanceSq);
  let nx = distance > 0.0001 ? dx / distance : 0;
  let nz = distance > 0.0001 ? dz / distance : 0;
  if (distance <= 0.0001) {
    const penX = halfW + BALL_RADIUS - Math.abs(ballPosition.x - wall.currentX);
    const penZ = halfD + BALL_RADIUS - Math.abs(ballPosition.y - wall.currentZ);
    if (penX < penZ) nx = ballPosition.x < wall.currentX ? -1 : 1;
    else nz = ballPosition.y < wall.currentZ ? -1 : 1;
  }
  const penetration = BALL_RADIUS - distance + 0.002;
  ballPosition.x += nx * penetration;
  ballPosition.y += nz * penetration;
  const normalSpeed = ballVelocity.x * nx + ballVelocity.y * nz;
  if (normalSpeed < 0) {
    const restitution = wall.bounce ?? 0.68;
    ballVelocity.x -= normalSpeed * (1 + restitution) * nx;
    ballVelocity.y -= normalSpeed * (1 + restitution) * nz;
    wall.impact = Math.min(1.4, Math.abs(normalSpeed) * 0.22);
  }
  return Math.abs(normalSpeed);
}

function overlapsGate(gate) {
  const halfW = gate.w / 2;
  const halfD = gate.d / 2;
  const nearestX = Math.max(gate.x - halfW, Math.min(ballPosition.x, gate.x + halfW));
  const nearestZ = Math.max(gate.z - halfD, Math.min(ballPosition.y, gate.z + halfD));
  const dx = ballPosition.x - nearestX;
  const dz = ballPosition.y - nearestZ;
  const reach = BALL_RADIUS + 0.06;
  return dx * dx + dz * dz < reach * reach;
}

function insideRect(item, padding = 0) {
  return Math.abs(ballPosition.x - item.x) <= item.w / 2 + padding
    && Math.abs(ballPosition.y - item.z) <= item.d / 2 + padding;
}

function overlapsLaser(laser) {
  const along = THREE.MathUtils.clamp(
    ((ballPosition.x - laser.x1) * laser.dx + (ballPosition.y - laser.z1) * laser.dz) / laser.lengthSq,
    0,
    1,
  );
  const dx = ballPosition.x - (laser.x1 + laser.dx * along);
  const dz = ballPosition.y - (laser.z1 + laser.dz * along);
  const reach = BALL_RADIUS + 0.07;
  return dx * dx + dz * dz < reach * reach;
}

// A gate reads the pearl's speed only while the pearl is clear of it, so it can
// never slam shut around the pearl and trap it inside the barrier.
function collideGate(gate, speed) {
  if (!overlapsGate(gate)) {
    gate.warning = THREE.MathUtils.clamp(speed / gate.threshold, 0, 1.4);
    const open = speed < gate.threshold;
    if (open !== gate.open) {
      gate.open = open;
      audio.gate(open);
    }
  }
  return gate.open ? 0 : collideWall(gate);
}

// Prisms are angled mirrors: the pearl reflects off the nearest point of the
// glass segment, so a straight roll can be carried sideways.
function collidePrism(prism) {
  const dirX = Math.cos(prism.angle);
  const dirZ = Math.sin(prism.angle);
  const half = prism.length / 2;
  const along = THREE.MathUtils.clamp(
    (ballPosition.x - prism.x) * dirX + (ballPosition.y - prism.z) * dirZ,
    -half,
    half,
  );
  const closestX = prism.x + dirX * along;
  const closestZ = prism.z + dirZ * along;
  const dx = ballPosition.x - closestX;
  const dz = ballPosition.y - closestZ;
  const minDistance = BALL_RADIUS + prism.thickness;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= minDistance * minDistance) return 0;
  const distance = Math.max(0.001, Math.sqrt(distanceSq));
  const nx = dx / distance;
  const nz = dz / distance;
  ballPosition.x = closestX + nx * minDistance;
  ballPosition.y = closestZ + nz * minDistance;
  const normalSpeed = ballVelocity.x * nx + ballVelocity.y * nz;
  if (normalSpeed < 0) {
    ballVelocity.x -= normalSpeed * 1.86 * nx;
    ballVelocity.y -= normalSpeed * 1.86 * nz;
  }
  return Math.abs(normalSpeed);
}

function collideBumper(bumper) {
  const dx = ballPosition.x - bumper.x;
  const dz = ballPosition.y - bumper.z;
  const minDistance = BALL_RADIUS + bumper.r;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= minDistance * minDistance) return 0;
  const distance = Math.max(0.001, Math.sqrt(distanceSq));
  const nx = dx / distance;
  const nz = dz / distance;
  ballPosition.x = bumper.x + nx * minDistance;
  ballPosition.y = bumper.z + nz * minDistance;
  const normalSpeed = ballVelocity.x * nx + ballVelocity.y * nz;
  if (normalSpeed < 0) {
    ballVelocity.x -= normalSpeed * 1.92 * nx;
    ballVelocity.y -= normalSpeed * 1.92 * nz;
  }
  return Math.abs(normalSpeed);
}

function physicsStep(delta) {
  if (phase !== "playing") return;
  world.stepHazards(levelTime);
  const activeTilt = pointerActive ? pointerTilt : keyboardTilt;
  tilt.x = THREE.MathUtils.damp(tilt.x, activeTilt.x, 7, delta);
  tilt.y = THREE.MathUtils.damp(tilt.y, activeTilt.y, 7, delta);
  ballVelocity.x += tilt.x * 13.2 * delta;
  ballVelocity.y += tilt.y * 13.2 * delta;
  const surface = world.sampleSurface(ballPosition);
  // A stronger gravity component makes the broad terrain read as terrain:
  // climbing costs momentum and descending returns it instead of merely
  // changing the pearl's render height.
  ballVelocity.x -= surface.dx * 9.4 * delta;
  ballVelocity.y -= surface.dz * 9.4 * delta;
  let fieldAmount = 0;
  world.getFields().forEach((field) => {
    if (!insideRect(field)) return;
    fieldAmount = Math.max(fieldAmount, Math.min(1, field.strength / 5));
    if (field.dominant) {
      const opposing = ballVelocity.x * field.nx + ballVelocity.y * field.nz;
      if (opposing < 0) {
        const resistance = Math.min(1, delta * 11);
        ballVelocity.x -= opposing * field.nx * resistance;
        ballVelocity.y -= opposing * field.nz * resistance;
      }
    }
    const boost = field.boost || 1;
    ballVelocity.x += field.nx * field.strength * boost * delta;
    ballVelocity.y += field.nz * field.strength * boost * delta;
  });
  audio.current(fieldAmount);
  ballVelocity.multiplyScalar(Math.exp(-delta * 0.72));
  const speed = ballVelocity.length();
  if (speed > 9.5) ballVelocity.multiplyScalar(9.5 / speed);
  ballPosition.addScaledVector(ballVelocity, delta);

  if (isOffPlatform()) {
    loseLife();
    return;
  }

  world.stepSwitches(ballPosition);

  for (const tile of world.getTiles()) {
    if (!insideRect(tile, -BALL_RADIUS * 0.18)) continue;
    if (tile.state === "idle") tile.state = "armed";
    if (tile.state === "collapsed") {
      loseLife("collapse");
      return;
    }
  }

  for (const laser of world.getLasers()) {
    if (laser.state === "active" && overlapsLaser(laser)) {
      loseLife("laser", true);
      return;
    }
  }

  let collisionForce = 0;
  let collisionMaterial = "glass";
  world.getWalls().forEach((wall) => {
    const force = collideWall(wall);
    if (force > collisionForce) { collisionForce = force; collisionMaterial = "glass"; }
  });
  world.getBumpers().forEach((bumper) => {
    const force = collideBumper(bumper);
    if (force > collisionForce) { collisionForce = force; collisionMaterial = "metal"; }
  });
  for (const gate of world.getGates()) {
    const contact = overlapsGate(gate);
    const force = collideGate(gate, speed);
    if (gate.lethal && contact && !gate.open) {
      gate.flash = 1.6;
      loseLife("gate", true);
      return;
    }
    if (force > 0.4) gate.flash = 1;
    if (force > collisionForce) { collisionForce = force; collisionMaterial = "metal"; }
  }
  world.getPrisms().forEach((prism) => {
    const force = collidePrism(prism);
    if (force > 0.4) {
      prism.flash = 1;
      world.activatePrismLink(prism);
    }
    if (force > collisionForce) { collisionForce = force; collisionMaterial = "glass"; }
  });
  if (collisionForce > 0.5) {
    audio.collide(collisionForce, collisionMaterial);
    if (collisionForce > 2.2) haptic(Math.min(18, 4 + Math.round(collisionForce)));
  }

  pearlHeight = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;

  for (const goal of world.getGoals()) {
    const dx = ballPosition.x - goal.x;
    const dz = ballPosition.y - goal.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= 0.63) continue;
    if (goal.type === "decoy") {
      loseLife("decoy", true);
      return;
    }
    if (!goal.available) {
      const incomingSpeed = ballVelocity.length();
      const nx = distance > 0.001 ? dx / distance : incomingSpeed > 0.001 ? -ballVelocity.x / incomingSpeed : 0;
      const nz = distance > 0.001 ? dz / distance : incomingSpeed > 0.001 ? -ballVelocity.y / incomingSpeed : 1;
      ballPosition.set(goal.x + nx * 0.68, goal.z + nz * 0.68);
      const inward = ballVelocity.x * nx + ballVelocity.y * nz;
      if (inward < 0) {
        ballVelocity.x -= inward * 1.55 * nx;
        ballVelocity.y -= inward * 1.55 * nz;
      }
      if (goal.rejectCooldown <= 0) {
        goal.rejectCooldown = 0.45;
        audio.gate(false);
      }
      return;
    }
    solveLevel(goal);
    return;
  }
}

function solveLevel(goal = playableGoal(LEVELS[levelIndex])) {
  if (phase !== "playing") return;
  solvedGoal = goal;
  passageTime = 0;
  passageStartedAt = performance.now();
  passageCamera.position.copy(camera.position);
  passageCamera.target.copy(cameraTarget);
  ballVelocity.multiplyScalar(0.25);
  setPhase("ascending");
  audio.solved();
  haptic([18, 45, 28, 45, 42]);
  $("srStatus").textContent = `Chamber ${LEVELS[levelIndex].numeral} resolved.`;
}

function advanceChamber() {
  if (levelIndex === LEVELS.length - 1) {
    $("finalTime").textContent = formatTime(totalTime);
    setPhase("complete");
    return;
  }
  passageTime = 0;
  passageFrom.copy(ballPosition);
  loadLevel(levelIndex + 1, true, "beam");
  passageTo.copy(ballPosition);
  ballPosition.copy(passageFrom);
  passageStartedAt = performance.now();
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function playView() {
  const mobile = innerWidth < 680;
  const aspect = innerWidth / Math.max(1, innerHeight);
  // Narrow desktop windows need a little more distance to keep both open edges
  // visible. Standard, ultrawide and 4K displays retain the authored framing.
  const narrowDesktop = mobile ? 0 : THREE.MathUtils.smoothstep(1.58 - aspect, 0, 0.3);
  return {
    position: new THREE.Vector3(
      0,
      mobile ? 17.5 : THREE.MathUtils.lerp(14.5, 15.8, narrowDesktop),
      mobile ? 18.8 : THREE.MathUtils.lerp(15.6, 17.4, narrowDesktop),
    ),
    target: new THREE.Vector3(0, 0, 0),
  };
}

// The title holds its own framing: further back, aimed above the board, so the
// chamber sits in the lower third and the wordmark lands on open air instead of
// on top of the geometry.
function titleView() {
  const mobile = innerWidth < 680;
  if (variant.chamber) return titleOrbit(1 + titleTime * TITLE_ORBIT.drift);
  return {
    position: new THREE.Vector3(0, mobile ? 18.6 : 15.6, mobile ? 22.4 : 19.4),
    target: new THREE.Vector3(0, mobile ? 3 : 3.6, -1.2),
  };
}

// One unbroken revolution around the pearl. Angle, radius, height and aim all
// advance on the same clock, so the shot never cuts, pauses, or changes hands —
// and it keeps drifting through the title instead of freezing on arrival.
const TITLE_ORBIT = { duration: 3.1, drift: 0.013 };
const TITLE_PEARL_RADIUS = 0.72;
const TITLE_PEARL_Y = 1.05;
const TITLE_FOCUS = new THREE.Vector3(0, TITLE_PEARL_Y, 0);
const DEPARTURE_DURATION = 1.5;
// Beats of the handoff, as fractions of it: the pearl is carried over the spawn
// and let go, lands, then settles over two diminishing bounces. The camera is
// done moving at the moment of release, so everything after it is a locked shot.
const DEPARTURE_RELEASE = 0.34;
const DEPARTURE_IMPACT = 0.7;
const DEPARTURE_REBOUND = 0.87;
// Fraction of the viewport the card occupies, measured rather than assumed. A
// laptop at 620px tall leaves half the room a 4K display does, and the shot has
// to give way to the type rather than the other way round.
let titleCardShare = 0.62;

function measureTitleCard() {
  const rect = $("titleCta").getBoundingClientRect();
  if (!rect.height) return;
  titleCardShare = THREE.MathUtils.clamp((rect.bottom + 46) / innerHeight, 0.4, 0.88);
}

// The settled shot is solved from the card: the pearl is sized to the room left
// under it and aimed so its top edge lands just below the call to action.
function titleSettle() {
  const room = Math.max(0.16, 1 - titleCardShare);
  const half = TITLE_PEARL_RADIUS / (0.6 * room);
  return {
    distance: THREE.MathUtils.clamp(half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), 6.5, 24),
    lift: TITLE_PEARL_RADIUS + half * (2 * titleCardShare - 1),
  };
}

function titleOrbit(turns) {
  const arrival = easeInOut(THREE.MathUtils.clamp(turns, 0, 1));
  // Angle zero puts the camera 52 degrees off the key, the three-quarter angle
  // that models a sphere best. A full turn returns to it, so the shot opens and
  // lands on the same read while passing through silhouette on the way round.
  const angle = turns * Math.PI * 2;
  const settle = titleSettle();
  const distance = THREE.MathUtils.lerp(settle.distance * 1.26, settle.distance, arrival);
  // Riding above the pearl and looking down puts the dark half of the sky
  // behind it instead of the warm horizon band.
  const pitch = THREE.MathUtils.lerp(0.13, 0.3, arrival);
  const radius = Math.cos(pitch) * distance;
  return {
    position: new THREE.Vector3(
      Math.sin(angle) * radius,
      TITLE_PEARL_Y + Math.sin(pitch) * distance + Math.sin(turns * Math.PI * 2) * 0.12,
      Math.cos(angle) * radius,
    ),
    target: new THREE.Vector3(0, TITLE_PEARL_Y + THREE.MathUtils.lerp(0.1, settle.lift, arrival), 0),
  };
}

// Samples a list of camera shots; each shot moves from one framing to the next.
function sampleShots(shots, time) {
  let remaining = time;
  for (let index = 0; index < shots.length; index++) {
    const shot = shots[index];
    const last = index === shots.length - 1;
    if (remaining < shot.duration || last) {
      const progress = THREE.MathUtils.clamp(remaining / shot.duration, 0, 1);
      const eased = (shot.ease || easeInOut)(progress);
      return {
        index,
        progress,
        caption: shot.caption,
        finished: last && remaining >= shot.duration,
        position: shot.from.position.clone().lerp(shot.to.position, eased),
        target: shot.from.target.clone().lerp(shot.to.target, eased),
      };
    }
    remaining -= shot.duration;
  }
  return null;
}

const framing = (position, target) => ({
  position: position instanceof THREE.Vector3 ? position : new THREE.Vector3(...position),
  target: target instanceof THREE.Vector3 ? target : new THREE.Vector3(...target),
});

// Opening: arrive in the sanctuary, discover the chamber, meet the pearl,
// follow its route to the well, then rise into the playing view.
function openingShots() {
  const level = LEVELS[levelIndex];
  const start = new THREE.Vector3(level.start.x, 0, level.start.z);
  const destination = playableGoal(level);
  const goal = new THREE.Vector3(destination.x, 0, destination.z);
  const settle = titleView();
  const arrival = framing([-15.5, 3.7, 23.5], [0, 1.5, -6]);
  const sanctuary = framing([-9.6, 4.4, 17.5], [0, 1.7, -8]);
  const overlook = framing([-5.4, 10.2, 12.4], [0, 0, -1.4]);
  // Targets sit beside each subject so the pearl and the well frame off-centre,
  // leaving the middle of the screen clear for the title copy. Narrow viewports
  // have far less horizontal room, so the offset shrinks with the aspect ratio.
  const compose = innerWidth < 680 ? 0.22 : 1;
  const pearl = framing(
    new THREE.Vector3(start.x + 2.5, 1.5, start.z + 2.9),
    new THREE.Vector3(start.x + 1.4 * compose, 0.5, start.z - 0.3),
  );
  const well = framing(
    new THREE.Vector3(goal.x * 0.5 - 1.2, 3.2, goal.z + 2.4),
    new THREE.Vector3(goal.x - 1.1 * compose, 0.2, goal.z),
  );
  return [
    { from: arrival, to: sanctuary, duration: 1.7, ease: easeOut },
    { from: sanctuary, to: overlook, duration: 1.4 },
    { from: overlook, to: pearl, duration: 1.3 },
    { from: pearl, to: well, duration: 1.5 },
    { from: well, to: framing(settle.position, settle.target), duration: 1.3, ease: easeInOut },
  ];
}

function handheld(amount) {
  if (settings.reducedMotion || amount <= 0) return new THREE.Vector3();
  return new THREE.Vector3(
    Math.sin(visualTime * 0.63) * 0.075 + Math.sin(visualTime * 1.41) * 0.022,
    Math.cos(visualTime * 0.52) * 0.055,
    Math.sin(visualTime * 0.37) * 0.06,
  ).multiplyScalar(amount);
}

function updateCamera(delta) {
  const level = LEVELS[levelIndex];
  const mobile = innerWidth < 680;
  const { position: destination, target: destinationTarget } = playView();

  if (phase === "opening") {
    if (orbitOpening) {
      const turns = openingTime / TITLE_ORBIT.duration;
      const view = titleOrbit(turns);
      camera.position.copy(view.position);
      cameraTarget.copy(view.target);
      camera.lookAt(cameraTarget);
      if (turns >= 1) finishOpening();
      return;
    }
    const shot = sampleShots(openingSequence, openingTime);
    const settling = shot.index === openingSequence.length - 1 ? shot.progress : 0;
    camera.position.copy(shot.position).add(handheld(1 - settling));
    cameraTarget.copy(shot.target);
    camera.lookAt(cameraTarget);
    if (shot.finished) finishOpening();
    return;
  }

  if (phase === "playing" && !settings.reducedMotion) {
    const idleOrbit = Math.sin(visualTime * 0.11 + level.visual.style) * (mobile ? 0.16 : 0.34);
    destination.x = -tilt.x * (mobile ? 0.32 : 0.55) + idleOrbit;
    destination.y += Math.abs(tilt.x) * 0.12 + Math.abs(tilt.y) * 0.18 + Math.sin(visualTime * 0.14) * 0.08;
    destination.z += tilt.y * (mobile ? 0.22 : 0.42) + Math.cos(visualTime * 0.1) * 0.13;
    destinationTarget.set(
      tilt.x * 0.28 + ballPosition.x * 0.018,
      -0.08,
      tilt.y * 0.34 + ballPosition.y * 0.018,
    );
  }
  let targetPosition = destination;
  let targetLook = destinationTarget;
  let follow = 4.8;

  if (phase === "title") {
    // The departure is driven straight off the camera's own position, so the
    // move out of the title is one continuous push with nothing to catch up on.
    if (titleDeparture > 0) {
      const t = THREE.MathUtils.clamp(titleDeparture / DEPARTURE_DURATION, 0, 1);
      // The camera makes exactly one move and then stops. It decelerates into
      // the playing view by the time the pearl is released and holds that frame
      // dead still for the fall, so the drop plays out on a locked shot. The
      // settled view already contains everything worth reading - the whole
      // chamber, the pearl, the ring it has to reach - and following the pearl
      // down would only add motion for the player to look past.
      const settle = easeOut(Math.min(1, t / DEPARTURE_RELEASE));
      camera.position.copy(departureFrom.position).lerp(destination, settle);
      cameraTarget.copy(departureFrom.target).lerp(destinationTarget, settle);
      camera.lookAt(cameraTarget);
      return;
    }
    const view = titleView();
    targetPosition = settings.reducedMotion ? view.position : view.position.add(handheld(0.5));
    targetLook = view.target;
    follow = orbitOpening ? 6.5 : 3.2;
  } else if (phase === "ascending" || phase === "descending") {
    camera.position.copy(passageCamera.position);
    cameraTarget.copy(passageCamera.target);
    camera.lookAt(cameraTarget);
    return;
  } else if (phase === "falling" && !settings.reducedMotion) {
    // Lift and pitch down after the pearl so the drop is read as distance.
    const drop = easeOut(Math.min(1, lifeSequenceTime / FALL_DURATION));
    targetPosition = destination.clone().add(new THREE.Vector3(0, 2.4 * drop, 3.2 * drop));
    targetLook = new THREE.Vector3(ballPosition.x, Math.max(-7.5, pearlHeight * 0.5), ballPosition.y);
    follow = 5.2;
  } else if (phase === "respawning" && !settings.reducedMotion) {
    targetPosition = destination.clone().add(new THREE.Vector3(0, 1.1, 1.5));
    targetLook = new THREE.Vector3(ballPosition.x, Math.min(2.4, pearlHeight), ballPosition.y);
    follow = 7.5;
  }
  camera.position.lerp(targetPosition, 1 - Math.exp(-delta * follow));
  cameraTarget.lerp(targetLook, 1 - Math.exp(-delta * follow));
  camera.lookAt(cameraTarget);
}

function startOpening() {
  openingTime = 0;
  titleTime = 0;
  titleDeparture = 0;
  world.setTitleStage({ sanctum: variant.chamber, word: variant.wordmark });
  // With the wordmark living in the scene, the DOM type would be a duplicate and
  // the scrim would only dim the light it is made of.
  screens.title.classList.toggle("has-scene-title", variant.wordmark);
  screens.title.classList.toggle("has-title-chamber", variant.chamber);
  orbitOpening = variant.chamber;
  measureTitleCard();
  openingSequence = orbitOpening ? [] : openingShots();
  if (settings.reducedMotion) {
    const view = titleView();
    camera.position.copy(view.position);
    cameraTarget.copy(view.target);
    camera.lookAt(cameraTarget);
    setPhase("title");
    $("titleScreen").classList.add("is-ready");
    return;
  }
  const start = orbitOpening ? titleOrbit(0) : openingSequence[0].from;
  camera.position.copy(start.position);
  cameraTarget.copy(start.target);
  camera.lookAt(cameraTarget);
  setPhase("opening");
}

function finishOpening() {
  if (phase !== "opening") return;
  setPhase("title");
  $("titleScreen").classList.add("is-ready");
  if (variant.swell) audio.swell();
  // Focus follows the button onto the screen rather than landing on something
  // still invisible, so this tracks the end of the CTA transition in the sheet.
  setTimeout(() => {
    if (phase === "title") $("enterButton").focus({ preventScroll: true });
  }, settings.reducedMotion ? 0 : 920);
}

// Skipping hands the camera to the title drift, which glides it into the playing view.
function skipOpening() {
  finishOpening();
}

function updateHud() {
  if (clock.hud > 0) return;
  clock.hud = 0.1;
  $("timeValue").textContent = formatTime(totalTime);
  $("tiltDot").style.setProperty("--tx", `${tilt.x * 11}px`);
  $("tiltDot").style.setProperty("--ty", `${tilt.y * 11}px`);
}

function animate(now) {
  raf = requestAnimationFrame(animate);
  // Paused, nothing moves but the ambience, and the panel above it is blurring the
  // canvas — so hold the scene at a low cadence and hand the GPU to the compositor.
  if (phase === "paused" && now - previousTime < PAUSED_FRAME_MS) return;
  const delta = Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;
  visualTime += delta;
  clock.hud -= delta;

  if (phase === "opening") {
    openingTime += delta;
  } else if (phase === "title" && titleDeparture > 0) {
    titleDeparture += delta;
    const progress = Math.min(1, titleDeparture / DEPARTURE_DURATION);
    if (orbitOpening) {
      world.updateDeparture(progress, departureTo, camera.position.y);
      if (!titleImpactPlayed && progress >= DEPARTURE_IMPACT) {
        titleImpactPlayed = true;
        audio.collide(3.8, "stone");
      }
    }
    if (progress >= 1) startRun();
  } else if (phase === "title") {
    titleTime += delta;
  } else if (phase === "intro") {
    levelIntroTime -= delta;
    if (levelIntroTime <= 0) setPhase("playing");
  } else if (phase === "playing") {
    levelTime += delta;
    totalTime += delta;
    clock.accumulator += delta;
    while (clock.accumulator >= FIXED_STEP) {
      physicsStep(FIXED_STEP);
      clock.accumulator -= FIXED_STEP;
    }
  } else if (phase === "falling") {
    lifeSequenceTime += delta;
    ballPosition.addScaledVector(ballVelocity, delta);
    ballVelocity.multiplyScalar(Math.exp(-delta * 0.45));
    fallVelocityY -= FALL_GRAVITY * delta;
    pearlHeight += fallVelocityY * delta;
    if (lifeSequenceTime >= (settings.reducedMotion ? 0.34 : FALL_DURATION)) {
      if (lives > 0) beginRespawn();
      else {
        $("lifeEvent").classList.remove("is-visible");
        setPhase("gameover");
        $("gameOverButton").focus({ preventScroll: true });
      }
    }
  } else if (phase === "disintegrating") {
    lifeSequenceTime += delta;
    const duration = settings.reducedMotion ? 0.24 : DISINTEGRATE_DURATION;
    if (lifeSequenceTime >= duration) {
      if (lives > 0) beginRespawn();
      else {
        $("lifeEvent").classList.remove("is-visible");
        setPhase("gameover");
        $("gameOverButton").focus({ preventScroll: true });
      }
    }
  } else if (phase === "respawning") {
    lifeSequenceTime += delta;
    const duration = settings.reducedMotion ? 0.38 : RESPAWN_DURATION;
    const progress = Math.min(1, lifeSequenceTime / duration);
    const landing = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;
    pearlHeight = THREE.MathUtils.lerp(landing + 5.35, landing, easeOut(progress));
    if (progress > 0.72) $("lifeEvent").classList.remove("is-visible");
    if (progress >= 1) {
      pearlHeight = landing;
      setPhase("playing");
      previousTime = performance.now();
    }
  } else if (phase === "ascending") {
    passageTime = (now - passageStartedAt) / 1000;
    const progress = Math.min(1, passageTime / (settings.reducedMotion ? 0.36 : PASSAGE_LIFT_DURATION));
    const goal = solvedGoal || playableGoal(LEVELS[levelIndex]);
    ballPosition.x = THREE.MathUtils.damp(ballPosition.x, goal.x, 7, delta);
    ballPosition.y = THREE.MathUtils.damp(ballPosition.y, goal.z, 7, delta);
    ballVelocity.multiplyScalar(Math.exp(-delta * 7));
    const landing = BALL_RADIUS + 0.02 + world.sampleSurface(ballPosition).height;
    pearlHeight = landing + PASSAGE_HEIGHT * easeInOut(THREE.MathUtils.smoothstep(progress, 0.08, 0.96));
    if (progress >= 1) advanceChamber();
  } else if (phase === "descending") {
    passageTime = (now - passageStartedAt) / 1000;
    const progress = Math.min(1, passageTime / (settings.reducedMotion ? 0.34 : PASSAGE_DROP_DURATION));
    ballPosition.lerpVectors(
      passageFrom,
      passageTo,
      easeInOut(THREE.MathUtils.smoothstep(progress, 0, 0.42)),
    );
    const landing = BALL_RADIUS + 0.02 + world.sampleSurface(passageTo).height;
    pearlHeight = THREE.MathUtils.lerp(
      landing + PASSAGE_HEIGHT,
      landing,
      easeOut(THREE.MathUtils.smoothstep(progress, 0.04, 1)),
    );
    if (progress >= 1) {
      pearlHeight = landing;
      setPhase("playing");
      previousTime = performance.now();
    }
  }

  const isSolved = phase === "ascending";
  const lifeProgress = ["respawning", "disintegrating"].includes(phase)
    ? Math.min(
      1,
      lifeSequenceTime / (phase === "disintegrating"
        ? settings.reducedMotion ? 0.24 : DISINTEGRATE_DURATION
        : settings.reducedMotion ? 0.38 : RESPAWN_DURATION),
    )
    : 1;
  audio.roll(ballVelocity.length());
  world.update(
    LEVELS[levelIndex],
    visualTime,
    delta,
    ballPosition,
    ballVelocity,
    isSolved,
    pearlHeight,
    titleDeparture > 0 ? "handoff" : phase,
    lifeProgress,
  );
  const passageStrength = phase === "ascending"
    ? Math.sin(
      Math.min(1, passageTime / (settings.reducedMotion ? 0.36 : PASSAGE_LIFT_DURATION))
      * Math.PI * 0.72,
    )
    : phase === "descending"
      ? Math.sin(
        (1 - Math.min(1, passageTime / (settings.reducedMotion ? 0.34 : PASSAGE_DROP_DURATION)))
        * Math.PI * 0.5,
      )
      : 0;
  world.updatePassageBeam(ballPosition, passageStrength, visualTime);
  world.updateTitleStage(delta, visualTime, phase === "title" ? 1 : 0);
  updateCamera(delta);
  updateHud();
  postPass.uniforms.uTime.value = visualTime;
  postPass.uniforms.uMotion.value = settings.reducedMotion ? 0 : 1;
  // A light swell peaks halfway through the handoff. It carries the cut from the
  // title's single lamp to the chamber's rig, so neither rig is seen arriving.
  const handoff = titleDeparture > 0 ? Math.sin(Math.min(1, titleDeparture / DEPARTURE_DURATION) * Math.PI) : 0;
  // The title is graded a stop under gameplay: it is a single lit object in the
  // dark, and the shadow side has to stay genuinely dark. Bloom comes down with
  // it, since at this size the glow would otherwise swallow the terminator.
  const titleGrade = orbitOpening && (phase === "opening" || phase === "title") && titleDeparture === 0;
  bloomPass.strength = THREE.MathUtils.damp(
    bloomPass.strength,
    (titleGrade ? 0.13 : qualityValues().bloom) + (isSolved ? 0.16 : 0) + handoff * 0.24,
    3,
    delta,
  );
  renderer.toneMappingExposure = THREE.MathUtils.damp(
    renderer.toneMappingExposure,
    (titleGrade ? 0.5 : isSolved ? 0.96 : 0.84) + handoff * 0.14,
    handoff > 0 ? 7 : 3,
    delta,
  );

  // Only a genuine stall trips relief. A display locked to 30Hz sits at 33ms and a
  // stutter-free 30fps must never be mistaken for a struggling GPU, so the bar is
  // 18fps held over several seconds, and it gives up one tier at a time.
  slowFrames = delta > 0.055 ? slowFrames + 1 : Math.max(0, slowFrames - 3);
  if (slowFrames > 150) {
    slowFrames = 0;
    if (settings.quality !== "low") {
      setQuality(settings.quality === "high" ? "medium" : "low");
    } else if (adaptiveDpr > 0.55) {
      performanceScale = Math.max(0.7, performanceScale * 0.86);
      resize();
    }
  }

  // Shadow maps refresh every other frame. Nothing in the chamber moves fast
  // enough for 30Hz shadows to read as lag, and it halves the shadow cost.
  // Nothing is redrawn at all until the player has the board: through the
  // opening the chamber is not on screen, and through the handoff it is standing
  // exactly as it was when the map was rendered during loading, so every pass
  // would reproduce depths that are already correct.
  frameIndex += 1;
  const shadowsHeld = phase === "opening" || phase === "title";
  renderer.shadowMap.needsUpdate = !shadowsHeld && (frameIndex & 1) === 0;
  composer.render();
  world.flushRetiredMaterials();
}

function setQuality(tier) {
  settings.quality = tier;
  performanceScale = 1;
  [...$("qualityControls").children].forEach((item) => item.classList.toggle("is-active", item.dataset.quality === tier));
  applyQuality();
  resize();
}

function applyQuality() {
  if (!renderer) return;
  const values = qualityValues();
  // One pixel budget for the whole session. The opening used to render above the
  // tier and hand back on play, but changing pixel ratio reallocates every target
  // in the composer chain, and that cost landed as a freeze on the exact frame
  // the player takes control. 1.8x device pixels is already past the point where
  // more resolves anything the eye can find.
  renderer.transmissionResolutionScale = values.transmission;
  renderer.shadowMap.enabled = settings.quality !== "low";
  if (world?.key) {
    world.key.shadow.mapSize.set(values.shadows, values.shadows);
    world.key.shadow.radius = settings.quality === "high" ? 4 : 2;
    world.key.shadow.needsUpdate = true;
  }
  world?.setQuality(settings.quality);
  if (bloomPass) bloomPass.strength = values.bloom;
}

function resize() {
  if (!renderer) return;
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const values = qualityValues();
  // A CSS viewport can be 1080p, 4K or 5K while reporting the same device tier.
  // Cap total render pixels instead of letting monitor resolution multiply every
  // bloom, depth and transmission target. The canvas still fills the display;
  // only its internal resolution is bounded to a visually dense desktop image.
  const budgetDpr = Math.sqrt(values.maxPixels / (width * height));
  const nextDpr = Math.max(0.5, Math.min(devicePixelRatio, values.dpr, budgetDpr) * performanceScale);
  if (Math.abs(nextDpr - adaptiveDpr) > 0.01) {
    adaptiveDpr = nextDpr;
    renderer.setPixelRatio(adaptiveDpr);
  }
  camera.aspect = width / height;
  camera.fov = new URLSearchParams(location.search).has("wide")
    ? 100
    : camera.aspect < 0.75
      ? 52
      : THREE.MathUtils.lerp(38, 42, THREE.MathUtils.smoothstep(1.4 - camera.aspect, 0, 0.22));
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  if (phase === "opening" || phase === "title") measureTitleCard();
  if (phase === "opening" && !orbitOpening) openingSequence = openingShots();
}

function updatePointer(event) {
  const rect = canvas.getBoundingClientRect();
  pointerTilt.set(
    THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2.25, -1, 1),
    THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2.25, -1, 1),
  );
  if (pointerTilt.lengthSq() > 1) pointerTilt.normalize();
}

async function boot() {
  if (!supportsWebGL2()) {
    $("errorMessage").hidden = false;
    $("titleScreen").classList.add("is-ready");
    return;
  }
  try {
    await initialize();
    previousTime = performance.now();
    raf = requestAnimationFrame(animate);
    startOpening();
  } catch (error) {
    console.error("Lumen Well failed to initialize", error);
    $("errorMessage").hidden = false;
    $("titleScreen").classList.add("is-ready");
  }
}

$("enterButton").addEventListener("click", () => {
  if (phase !== "title" || !world) return;
  settings.audio = $("audioConsent").checked;
  $("audioToggle").checked = settings.audio;
  $("reducedMotion").checked = settings.reducedMotion;
  // Not awaited: resuming the context is the audio device's business and the
  // camera should not wait on it to leave the title.
  audio.setEnabled(settings.audio);
  // The exit variant lets the card retire before the board takes the screen.
  if (variant.exit && !settings.reducedMotion) {
    $("titleScreen").classList.add("is-leaving");
    const start = LEVELS[0].start;
    departureTo.set(start.x, BALL_RADIUS + 0.02, start.z);
    departureFrom.position.copy(camera.position);
    departureFrom.target.copy(cameraTarget);
    titleImpactPlayed = false;
    titleDeparture = 0.001;
    return;
  }
  startRun();
});

$("skipButton").addEventListener("click", skipOpening);

// Parallax variant: the card drifts a few pixels against the chamber so the type
// reads as suspended in the room rather than pasted onto the render.
addEventListener("pointermove", (event) => {
  if (!variant.parallax || phase !== "title") return;
  const x = (event.clientX / innerWidth - 0.5) * 2;
  const y = (event.clientY / innerHeight - 0.5) * 2;
  screens.title.style.setProperty("--px", `${(-x * 9).toFixed(2)}px`);
  screens.title.style.setProperty("--py", `${(-y * 7).toFixed(2)}px`);
}, { passive: true });

canvas.addEventListener("pointerdown", (event) => {
  if (phase !== "playing") return;
  event.preventDefault();
  pointerActive = true;
  try { canvas.setPointerCapture?.(event.pointerId); } catch {}
  updatePointer(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (!pointerActive || phase !== "playing") return;
  event.preventDefault();
  updatePointer(event);
});
const releasePointer = () => { pointerActive = false; pointerTilt.set(0, 0); };
window.addEventListener("pointerup", releasePointer);
window.addEventListener("pointercancel", releasePointer);
window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
    updateKeyboardTilt();
  }
  if (phase === "opening" && ["Space", "Enter", "Escape", "NumpadEnter"].includes(event.code)) {
    event.preventDefault();
    skipOpening();
  }
  if (event.code === "KeyR" && phase === "playing") resetLevel();
  // Escape is a toggle, and space or enter lifts the pause when the panel itself
  // has no control focused — the two things players try first.
  if (event.code === "Escape") {
    if (phase === "playing") openPause();
    else if (phase === "paused") resumeGame();
  }
  if (phase === "paused" && ["Space", "Enter", "NumpadEnter"].includes(event.code)
    && !event.target.closest?.("button,input")) {
    event.preventDefault();
    resumeGame();
  }
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
  updateKeyboardTilt();
});

$("pauseButton").addEventListener("click", openPause);
$("resetButton").addEventListener("click", resetLevel);
$("resumeButton").addEventListener("click", resumeGame);
$("pauseRestartButton").addEventListener("click", () => {
  resetLevel();
  resumeGame();
});
$("restartButton").addEventListener("click", () => {
  startRun();
});
$("gameOverButton").addEventListener("click", startRun);
$("audioToggle").addEventListener("change", async (event) => {
  settings.audio = event.target.checked;
  $("audioConsent").checked = settings.audio;
  await audio.setEnabled(settings.audio);
});
$("audioConsent").addEventListener("change", (event) => { settings.audio = event.target.checked; });
$("reducedMotion").addEventListener("change", (event) => {
  settings.reducedMotion = event.target.checked;
  postPass.uniforms.uMotion.value = settings.reducedMotion ? 0 : 1;
});
$("qualityControls").addEventListener("click", (event) => {
  const button = event.target.closest("[data-quality]");
  if (button) setQuality(button.dataset.quality);
});
window.addEventListener("resize", resize, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) openPause();
});
window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(raf);
  audio.dispose();
  composer?.dispose();
  renderer?.dispose();
});

if (labMode) {
  createLab({
    state: variant,
    onReplay: () => {
      if (!world) return;
      // Audio needs a gesture, and every lab control is one, so the swell can be
      // heard on the next replay without stepping through the consent flow.
      if (variant.swell) audio.setEnabled(true);
      screens.title.classList.remove("is-ready", "is-leaving");
      screens.title.style.removeProperty("--px");
      screens.title.style.removeProperty("--py");
      // Reflow between removal and the next frame so the reveal animations rerun.
      void screens.title.offsetWidth;
      setPhase("opening");
      startOpening();
    },
  });
}

$("reducedMotion").checked = settings.reducedMotion;
if (settings.quality === "low") {
  [...$("qualityControls").children].forEach((item) => item.classList.toggle("is-active", item.dataset.quality === "low"));
}

boot();
