import * as THREE from "three";
import { fragmentShader } from "./observatory-worlds.js?v=1";

const section = document.querySelector("#observatory");
const stage = section.querySelector(".obs-stage");
const canvas = stage.querySelector("canvas");
const still = stage.querySelector("a");
const paths = stage.querySelectorAll("path");
const controls = section.querySelector(".obs-controls");
const button = action => controls.querySelector(`[data-act="${action}"]`);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const events = new AbortController();
const on = (target, type, handler, options) =>
  target.addEventListener(type, handler, { ...options, signal: events.signal });
const clamp = THREE.MathUtils.clamp;
const names = ["hole", "giant", "rings"];
const last = names.length - 1;
let renderer, grain, geometry, scene, camera, worlds;
let width, height, phone, visible = false, fallback = false;
let selected = 1, position = 1, origin = 1, elapsed = 1;
let paused = false, time = 0, frame = 0, previous = 0;
let idleAt = 4;
let drag, hover = false, sweep = 0, jitter = -1;
let turn = 0, reverse = 0, spin = 0, speed = 0, force = 0;
const touch = new THREE.Vector2(.32, -.18);
const poses = names.map(() => ({ x: 0, y: 0, r: 0, lean: 0 }));

function copy(el, key) {
  el.dataset.i18n = "obs." + key;
  el.textContent = window.PortfolioI18n.T[document.documentElement.lang]?.obs[key]
    ?? window.PortfolioI18n.T.en.obs[key];
}
function describe() {
  section.querySelector(".obs-count").textContent = `0${selected+1} / 0${last+1}`;
  copy(section.querySelector("#obs-name"), names[selected]);
  copy(section.querySelector("#obs-tip"), names[selected]+"Tip");
  copy(button("pause"), paused ? "resume" : "pause");
  button("prev").disabled = selected === 0 || paused;
  button("next").disabled = selected === last || paused;
  button("flip").disabled = paused;
  button("pause").hidden = motion.matches || fallback;
  button("flip").hidden = fallback;
  section.querySelector("#obs-tip").hidden = fallback;
  section.querySelector("#obs-help").hidden = fallback;
  if (fallback) {
    still.href = still.querySelector("img").src = `assets/observatory/${selected}.webp`;
  }
}

function releaseGPU() {
  worlds?.forEach(mesh => mesh.material.dispose());
  geometry?.dispose();
  grain?.dispose();
  renderer?.dispose();
}
function showStill() {
  fallback = true;
  paused = false;
  stop();
  releaseGPU();
  canvas.hidden = true;
  stage.querySelector("svg").style.display = "none";
  still.hidden = false;
  describe();
}
function mount() {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return showStill();
  renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
  camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z = 5;
  scene = new THREE.Scene();
  let seed = 123;
  const data = Uint8Array.from({ length: 256*256 }, () => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed >>> 24;
  });
  grain = new THREE.DataTexture(data,256,256,THREE.RedFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.minFilter = grain.magFilter = THREE.LinearFilter;
  grain.needsUpdate = true;
  geometry = new THREE.PlaneGeometry(2,2);
  worlds = names.map((_, i) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        grain: { value: grain }, world: { value: i }, time: { value: 0 },
        turn: { value: 0 }, tilt: { value: 0 }, force: { value: 0 },
        touch: { value: touch }, extent: { value: [1.9,1.32,2.08][i] },
      },
      vertexShader: `
        varying vec2 point;
        uniform float extent;
        void main(){
          point = position.xy*extent;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  });
  resize();
}

function resize() {
  if (!renderer || fallback) return;
  width = stage.clientWidth;
  height = stage.clientHeight;
  phone = width <= 991;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setSize(width,height,false);
  camera.left = -width/2;
  camera.right = width/2;
  camera.top = height/2;
  camera.bottom = -height/2;
  camera.updateProjectionMatrix();
  // Fit both the active sphere and the widest projected ring system.
  let lo = 0, hi = width;
  for (let i=0; i<24; i++) {
    const r = (lo+hi)/2;
    if (r*2.9 < width*(phone ? .98 : .56) && r*2 < height*.82) lo = r;
    else hi = r;
  }
  radius = lo;
  draw(0,0,true);
}

let radius;
function draw(dt, velocity, snap = false) {
  const lean = clamp(velocity*.055,-.3,.3);
  const dip = Math.min(.09,Math.abs(velocity)*.014);
  worlds.forEach((mesh,i) => {
    const m = i-position, distance = Math.abs(m);
    const focus = Math.max(0,1-distance);
    const theta = .35*m;
    const x = phone ? 2.2*m : Math.sin(theta)*5.52;
    const z = phone ? -.5*distance : (1-Math.cos(theta))*2.4;
    // Project the tilted arc into screen space. Spheres keep a circular silhouette.
    const depth = phone ? 1 : 4.4/(4.4-.5*x-.75*z);
    const scale = phone ? .6+.9*focus : .8+.2*focus;
    const size = radius*scale*(phone ? 2/3 : Math.pow(depth,.18));
    const pose = poses[i];
    const follow = snap ? 1 : 1-Math.exp(-dt*(velocity ? Math.max(6.5,15-1.15*distance) : 11));
    const tx = phone ? x*width*.209 : (.866*x-.5*z)*Math.sqrt(depth)*width*.228;
    const ty = phone ? -distance*radius*.57 : (.19*x+.24*z)*radius;
    pose.x += (tx-pose.x)*follow;
    const lift = ty+radius*(.06*focus-dip);
    const limit = Math.max(0,height/2-size-6);
    pose.y += (clamp(lift,-limit,limit)-pose.y)*follow;
    pose.r += (size*[.97,1,.68][i]-pose.r)*follow;
    pose.lean += (lean-pose.lean)*follow;
    const u = mesh.material.uniforms;
    const extent = u.extent.value * pose.r;
    mesh.visible = Math.abs(pose.x) < width/2+extent;
    mesh.renderOrder = i===selected ? 2 : 1;
    mesh.position.set(pose.x,pose.y,0);
    mesh.scale.setScalar(extent);
    u.time.value = time;
    u.turn.value = -theta + pose.lean + (i===selected ? turn+spin : 0);
    u.tilt.value = .32*pose.lean + (i===selected ? spin*.32 : 0);
    u.force.value = i===selected ? force : 0;
  });
  renderer.render(scene,camera);
  outline(dt);
}

function outline(dt) {
  const active = hover && !motion.matches && !drag;
  sweep = active ? Math.min(1,sweep+dt/.68) : 0;
  const tick = Math.floor(time*10);
  if (!active && !paths[0].hasAttribute("d")) return;
  if (jitter===tick && sweep===1) return;
  jitter = tick;
  const {x,y,r} = poses[selected];
  paths.forEach((path,i) => {
    if (!sweep) return path.removeAttribute("d");
    const points = Array.from({length:24},(_,j) => {
      const a = Math.PI*j/12;
      const size = r*(1.06+i*.045+(Math.random()-.5)*.028);
      return [width/2+x+Math.cos(a)*size,height/2-y+Math.sin(a)*size];
    });
    path.setAttribute("d","M"+points.join("L")+"Z");
    path.setAttribute("stroke-width",r*.012);
    path.setAttribute("pathLength",1);
    path.style.strokeDasharray = Math.min(1,sweep*(1.4-.4*sweep))+" 1";
  });
}

// Parametric cubic-bezier(.32,.72,0,1) with x solved for elapsed time.
function ease(t) {
  let a=0, b=1;
  for(let i=0; i<14; i++) {
    const x=(a+b)/2;
    if (.96*x*(1-x)**2+x**3<t) a=x;
    else b=x;
  }
  return 2.16*b*(1-b)**2+3*b*b*(1-b)+b**3;
}
function stop() {
  cancelAnimationFrame(frame);
  frame = previous = 0;
}
function wake() {
  idleAt = time+4;
  if (motion.matches || !visible || document.hidden || paused || fallback || !renderer || frame) return;
  frame = requestAnimationFrame(animate);
}
function animate(now) {
  frame = 0;
  const dt = previous ? Math.min(.05,(now-previous)/1000) : 0;
  previous = now;
  time += dt;
  const before = position;
  if (elapsed < .46) {
    elapsed += dt;
    position = elapsed>=.46 ? selected : origin+(selected-origin)*ease(elapsed/.46);
  }
  turn += (reverse-turn)*(1-Math.exp(-11*dt));
  if (!drag) {
    speed *= Math.pow(.89,dt*60);
    speed += (-(9.5**2)*spin-12*speed)*dt;
    spin += speed*dt;
    if (Math.abs(spin)+Math.abs(speed)<.002) spin = speed = 0;
    force *= Math.exp(-1.7*dt);
  }
  draw(dt,dt ? (position-before)/dt : 0);
  if (time<idleAt || drag || hover) frame = requestAnimationFrame(animate);
  else previous = 0;
}

function refresh() {
  if (paused) return;
  if (renderer && !fallback && motion.matches) draw(0,0,true);
  else wake();
}
function select(index) {
  selected = clamp(index,0,last);
  origin = position;
  elapsed = motion.matches ? 1 : 0;
  if (motion.matches) position = selected;
  force = turn = reverse = spin = speed = 0;
  hover = false;
  describe();
  refresh();
}
function action(key) {
  if (fallback && (key==="effect" || key==="flip")) return;
  if (paused && key!=="pause" && key!=="reset") return;
  switch(key) {
    case "prev": return select(selected-1);
    case "next": return select(selected+1);
    case "first": return select(0);
    case "last": return select(last);
    case "reset":
      paused = false;
      time = 0;
      return select(1);
    case "pause":
      paused = !paused;
      if (paused) stop();
      describe();
      if (!paused) wake();
      break;
    case "flip":
      reverse = reverse ? 0 : Math.PI;
      if (motion.matches) turn = reverse;
      refresh();
      break;
    case "effect":
      touch.set(.32,-.18);
      force = force>.9 ? 0 : 1;
      refresh();
  }
}
on(controls,"click",e => action(e.target.dataset.act));
on(stage,"keydown",e => {
  if (e.target !== stage) return;
  const key = {ArrowLeft:"prev",ArrowRight:"next",Home:"first",End:"last"," ":"flip",Enter:"effect"}[e.key];
  if (!key) return;
  e.preventDefault();
  action(key);
});

function local(e, i=selected) {
  const rect = stage.getBoundingClientRect();
  const pose = poses[i];
  return new THREE.Vector2((e.clientX-rect.left-width/2-pose.x)/pose.r,
    (height/2-e.clientY+rect.top-pose.y)/pose.r);
}
function hit(e,i=selected) {
  const p = local(e,i);
  if (i===2) {
    p.rotateAround(new THREE.Vector2(),-.33);
    return p.length()<1 || Math.hypot(p.x,p.y/.27)<2.04;
  }
  return p.length() < 1;
}
on(stage,"pointerdown",e => {
  if (!e.isPrimary || e.button!==0 || paused || fallback || !renderer) return;
  stage.setPointerCapture(e.pointerId);
  stage.focus({preventScroll:true});
  drag = { id:e.pointerId, start:e.clientX, x:e.clientX, from:position, active:hit(e), moved:false };
});
on(stage,"pointermove",e => {
  if (paused || fallback || !renderer || !e.isPrimary) return;
  hover = e.pointerType==="mouse" && hit(e);
  wake();
  if (!drag || drag.id!==e.pointerId) return;
  const dx = e.clientX-drag.start;
  if (!drag.moved && Math.abs(dx)<5) return;
  drag.moved = true;
  if (drag.active) {
    const delta = (e.clientX-drag.x)/poses[selected].r*.95;
    spin = clamp(spin+delta,-Math.PI,Math.PI);
    speed += (clamp(delta,-.5,.5)*60-speed)*.32;
    touch.copy(local(e)).clampLength(0,selected===2 ? 2 : .94);
    force = 1;
  } else {
    elapsed = 1;
    position = clamp(drag.from-dx/(width*.42),0,last);
  }
  drag.x = e.clientX;
  refresh();
});
function release(e) {
  if (!drag || e.pointerId!==drag.id) return;
  const gesture = drag;
  drag = null;
  if (paused) return;
  if (!gesture.active) {
    const neighbor = names.findIndex((_,i)=>hit(e,i));
    select(!gesture.moved && e.type==="pointerup" && neighbor>=0 ? neighbor : Math.round(position));
  } else if (e.type==="pointerup" && !gesture.moved) {
    touch.copy(local(e)).clampLength(0,selected===2 ? 2 : .94);
    force = 1;
  }
  if (motion.matches) spin = speed = 0;
  refresh();
}
on(stage,"pointerup",release);
on(stage,"pointercancel",release);
on(stage,"pointerleave",()=>hover=false);
on(stage,"blur",()=>hover=false);

// Keep vertical wheel gestures available to the page and its smooth scroller.
let intent=0, envelope=0, wheelAt=0, stepAt=-Infinity, direction=0;
on(stage,"wheel",e => {
  if (e.ctrlKey || paused || (!e.shiftKey && Math.abs(e.deltaX)<=Math.abs(e.deltaY))) return;
  const delta = e.deltaX || e.deltaY;
  if (Math.abs(delta)<.3) return;
  e.preventDefault();
  e.stopPropagation();
  const gap=e.timeStamp-wheelAt, sign=Math.sign(delta), amount=Math.min(24,Math.abs(delta));
  wheelAt=e.timeStamp;
  if (gap>150 || sign!==direction) {
    intent=envelope=0;
    stepAt=-Infinity;
  }
  direction=sign;
  envelope*=Math.exp(-gap/550);
  const rising=amount>envelope;
  envelope=Math.max(envelope,amount);
  if (amount<envelope*.8 || (gap>130 && !rising)) return;
  intent+=amount;
  if (intent>=6 && e.timeStamp-stepAt>=(amount>=16 ? 190 : 90)) {
    select(selected+sign);
    intent=0;
    stepAt=e.timeStamp;
  }
},{passive:false});

const observer = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible && !renderer && !fallback) mount();
  if (visible) refresh();
  else stop();
});
const resizer = new ResizeObserver(resize);
on(motion,"change",()=>{
  stop();
  paused=false;
  select(selected);
});
on(document,"visibilitychange",()=>document.hidden ? stop() : wake());
on(canvas,"webglcontextlost",showStill);
on(window,"pagehide",e=>{
  stop();
  if (e.persisted) return;
  observer.disconnect();
  resizer.disconnect();
  events.abort();
  releaseGPU();
});
on(window,"pageshow",wake);
describe();
observer.observe(stage);
resizer.observe(stage);
