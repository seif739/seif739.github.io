/* Mercury · the same layout anchors drive the liquid, flares and live worlds. */
(() => {
  const root = document.documentElement;
  const stage = document.getElementById("heroStage");
  const overlay = document.getElementById("siteIntro");
  const canvas = overlay.querySelector("canvas");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const name = document.getElementById("heroName");
  const text = name.getAttribute("aria-label") || name.textContent.trim();
  name.setAttribute("aria-label", text);

  function pageTop(element) {
    let top = 0;
    for (; element; element = element.offsetParent) top += element.offsetTop;
    return top;
  }

  stage.worldTargets = () => {
    const { width, height } = stage.getBoundingClientRect();
    const actions = document.querySelector("#heroLaunch .hero__actions");
    let horizon = height * .65;
    if (actions && matchMedia("(min-width: 1025px)").matches) {
      const bottom = pageTop(actions) + actions.offsetHeight - pageTop(stage);
      horizon = Math.max(height * .35, Math.min(bottom + 56, height * .62));
    }
    return { horizon, pearlX: width * .9, pearlY: height * .25 };
  };

  const controller = new AbortController();
  const { signal } = controller;
  let frame, deadline, gl;
  function finish() {
    if (signal.aborted) return;
    controller.abort();
    clearTimeout(deadline);
    cancelAnimationFrame(frame);
    overlay.remove();
    // Release GPU resources after the hero's entrance, outside the handoff frame.
    if (gl) setTimeout(() => gl.getExtension("WEBGL_lose_context")?.loseContext(), 1100);
    if (root.classList.contains("site-intro-pending")) {
      root.classList.remove("site-intro-pending");
      window.dispatchEvent(new Event("site-intro:done"));
    }
  }
  if (motion.matches || !root.classList.contains("site-intro-pending")) return finish();
  deadline = setTimeout(finish, 5700);
  motion.addEventListener("change", finish, { signal });
  canvas.addEventListener("webglcontextlost", finish, { signal });
  window.addEventListener("keydown", e => { if (e.key === "Escape") finish(); }, { signal });

  // Only rasterize the lettering once. The softened mask supplies both the
  // silhouette and a continuous height field for the chrome reflections.
  function lettering() {
    const mask = document.createElement("canvas");
    mask.width = 1536;
    mask.height = 288;
    const ctx = mask.getContext("2d");
    ctx.font = "500 204px Sora, sans-serif";
    ctx.textAlign = "center";
    ctx.letterSpacing = "-6px";
    const metric = ctx.measureText(text);
    ctx.filter = "blur(8px)";
    ctx.fillText(text, 768, 144 + (metric.actualBoundingBoxAscent - metric.actualBoundingBoxDescent) / 2, 1450);
    return mask;
  }

  const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D letters;
  uniform vec2 viewport;
  uniform vec4 targets;
  uniform float time;
  out vec4 pixel;

  float joinMetal(float a, float b, float k) {
    float h = max(k - abs(a-b), 0.) / k;
    return min(a,b) - .25*k*h*h;
  }

  // A tapered, stretching neck followed by a few smaller detached beads.
  float drop(vec2 p, vec2 end, float side, float travel, float radius) {
    float stretch = 4.*travel*(1.-travel);
    vec2 bend = vec2(side*.116, -side*.076);
    // Keep Terra's return arc open even when its horizon is at screen center.
    float arc = side < 0. ? .13*sign(end.y+.00001) : 0.;
    bend.y += arc*(travel-.5);
    vec2 center = end*travel + bend*stretch;
    vec2 velocity = end + 4.*bend*(1.-2.*travel) + vec2(0.,arc*stretch);
    vec2 dir = normalize(velocity + vec2(.0001,0.));
    vec2 delta = p-center;
    vec2 q = vec2(dot(delta,dir),dot(delta,vec2(-dir.y,dir.x)));
    float r = radius*(1.-.71*smoothstep(1.90,2.08,time));

    float trail = min(length(velocity)*.22,.115)*stretch;
    // A continuous taper keeps the reflected horizon intact as the neck retracts.
    float tail = smoothstep(0.,r+trail,-q.x);
    float reach = 1.+stretch*.19+tail*trail/max(.01,r);
    float d = length(vec2(q.x/reach,q.y*(1.+stretch*.24+tail*1.4)))-r;
    for(int i=0;i<4;i++){
      float j = float(i);
      vec2 offset = vec2(1.55+j*.31, .24*sin(j*4.+side*2.))*trail;
      float bead = length(q+offset)-(.0085-j*.00165)*stretch;
      d = joinMetal(d, bead, .006);
    }
    return d;
  }

  float field(vec2 p) {
    float t = time;
    float melt = smoothstep(.62,1.48,t);
    float travel = smoothstep(1.42,2.08,t);
    float tension = 4.*melt*(1.-melt);
    float d = 1.;
    float scale = min(.79,1.45*viewport.y/viewport.x);
    if(t < 1.56){
      vec2 q = p/scale;
      q.x /= 1.-.89*melt;
      float ripple = sin(q.x*28.+t*3.)+.45*sin(q.x*61.-t*5.)+.24*sin(q.x*118.);
      q.y -= (.017*ripple + .025*(1.-abs(q.x)*2.))*tension;
      q.x += .010*tension*sin(32.*q.y+q.x*14.+t*5.);
      q.y /= 1.-.58*melt;
      vec2 uv = vec2(q.x,q.y*5.33333)+.5;
      float a = texture(letters,uv).a;
      d = (.445-.18*tension-a)*.014*scale + .02*smoothstep(1.31,1.55,t);
      // Thicken the strokes into a single suspended volume.
      float fill = smoothstep(.80,1.43,t);
      vec2 v = p+vec2(0.,.011*tension*sin(p.x*48.+t*4.));
      float mass = length(v*vec2(mix(.19,1.,fill),1.))-.064*fill;
      if(fill>0.) d = joinMetal(d,mass,.009*fill+.0001);
    }
    if(t > 1.28){
      float a = drop(p,targets.xy,-1.,travel,.047);
      float b = drop(p,targets.zw, 1.,travel,.039);
      float pair = joinMetal(a,b,.056);
      float split = smoothstep(1.28,1.54,t);
      d = mix(d,pair,split);
    }
    return d;
  }

  void main() {
    vec2 p = (vec2(gl_FragCoord.x, viewport.y-gl_FragCoord.y)-.5*viewport)/viewport.x;
    float t = time;
    float d = field(p);
    float aa = max(fwidth(d),.48/viewport.x);
    float alpha = 1.-smoothstep(-aa*.6,aa*.6,d);
    if(alpha<.001) {pixel=vec4(0.);return;}
    // Sample across several texels to suppress 8-bit banding in moving highlights.
    vec2 e = vec2(mix(.002,.004,smoothstep(1.1,1.5,t)),0.);
    vec2 slope = vec2(field(p+e.xy)-field(p-e.xy),field(p+e.yx)-field(p-e.yx))/(2.*e.x);
    float depth = max(-d,0.);
    float roundness = mix(.0047,.047,smoothstep(.99,1.58,t));
    vec2 n = slope*inversesqrt(dot(slope,slope)+.048);
    n *= sqrt(max(.002,1.-smoothstep(0.,roundness,depth)));
    n += .064*vec2(sin(27.*p.y+12.*p.x+3.*t),sin(18.*p.x-3.*t));
    vec3 N = normalize(vec3(n,sqrt(max(.01,1.-dot(n,n)))));
    vec3 R = reflect(vec3(0.,0.,-1.),N);
    // Long white softboxes, a dark horizon and warm/cool edge lights.
    float h = R.y+.22*R.x+.12*sin(16.*p.x-3.2*t+R.x*3.);
    float top = 1.-smoothstep(-.32,.05,h);
    vec3 c = mix(vec3(.055,.076,.115),vec3(.59,.66,.75),top);
    c += vec3(.31,.36,.44)*smoothstep(.22,.88,h);
    c += .76*exp(-65.*pow(abs(h+.28),2.));
    c += .72*exp(-170.*pow(abs(h-.52),2.));
    c *= .55+.45*smoothstep(-.98,-.44,h);
    float sweep = R.x*.24+p.x+.54-1.08*t+.08*R.y;
    c += .74*exp(-100.*sweep*sweep);
    float rim = pow(1.-N.z,2.);
    vec3 tint = mix(vec3(.36,.73,1.),vec3(1.,.76,.46),smoothstep(-.24,.24,p.x));
    c += rim*(.22+tint*.55);
    c += tint*pow(abs(R.x),9.)*.65;
    c = mix(c,vec3(1.)+tint,smoothstep(1.88,2.08,t));
    pixel = vec4(min(c,vec3(1.))*alpha,alpha);
  }`;

  function prepare(width, height, targets) {
    gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) return null;
    const ratio = Math.min(Math.max(1,devicePixelRatio), 1920 / width, 1920 / height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      void main(){
        vec2 v = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
        gl_Position = vec4(v,0.,1.);
      }`);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lettering());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform = key => gl.getUniformLocation(program, key);
    const time = uniform("time");
    gl.uniform2f(uniform("viewport"), canvas.width, canvas.height);
    gl.uniform4fv(uniform("targets"), targets.flatMap(([x,y]) => [(x-width/2)/width, (y-height/2)/width]));
    // Restrict shading to the occupied band. The clear also erases the previous trail.
    const w = canvas.width, h = canvas.height;
    const top = Math.min(h/2, ...targets.map(p => p[1]*ratio)) - w*.21;
    const bottom = Math.max(h/2, ...targets.map(p => p[1]*ratio)) + w*.21;
    return seconds => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      if (seconds < 1.42) gl.scissor(0, h/2-w*.14, w, w*.28);
      else gl.scissor(w*.24, h-bottom, w*.76, bottom-top);
      gl.uniform1f(time, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
    };
  }

  async function start() {
    await document.fonts.load("500 204px Sora", text);
    if (signal.aborted) return;
    const width = overlay.clientWidth, height = overlay.clientHeight;
    const layout = stage.getBoundingClientRect();
    const { horizon, pearlX, pearlY } = stage.worldTargets();
    const targets = [[layout.left + layout.width/2, layout.top + horizon],
      [layout.left + pearlX, layout.top + pearlY]];
    const draw = prepare(width, height, targets);
    if (!draw) return finish();
    draw(0);
    window.addEventListener("resize", () => {
      if (Math.abs(overlay.clientWidth-width)>2 || Math.abs(overlay.clientHeight-height)>100) finish();
    }, { signal });

    // Give the world shaders a head start without waiting indefinitely on textures.
    await Promise.race([stage.preparingWorlds, new Promise(resolve => setTimeout(resolve, 1100))]);
    if (signal.aborted) return;
    clearTimeout(deadline);
    deadline = setTimeout(finish, 3900);
    const lights = overlay.querySelectorAll(".mercury-light");
    lights.forEach((el,i) => {
      el.style.left = targets[i][0]+"px";
      el.style.top = targets[i][1]+"px";
    });
    let previous, ignition;
    let t = 0;
    function tick(now) {
      // After a missed frame, continue the flight without jumping over the split.
      previous ??= now;
      t += Math.min(42, now - previous) / 1000;
      previous = now;
      // Freeze at the landing points. The compositor fades the last frame
      // under the flares so the two WebGL renderers never animate together.
      if (ignition === undefined) draw(Math.min(t, 2.08));
      if (t >= 2.08 && ignition === undefined) {
        ignition = now;
        stage.classList.add("is-igniting");
        overlay.classList.add("is-igniting");
      }
      // Account for a delayed first world frame on a cold device.
      if (ignition !== undefined && now - ignition >= 770 && (stage.classList.contains("is-placed")
          || stage.classList.contains("no-webgl") || now - ignition >= 1200)) return finish();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  const run = () => start().catch(error => { console.warn(error); finish(); });
  // Deferred scripts see "interactive" before the hero module has run.
  if (document.readyState !== "complete") document.addEventListener("DOMContentLoaded", run, { once: true, signal });
  else run();
})();
