export const floorVertex = `
uniform float uTime;
varying vec2 vUv; varying vec3 vWorld;
varying vec3 vNormal; varying vec3 vTangent; varying vec3 vBitangent;
void main(){
  vUv=uv; vec3 p=position;
  float edge=smoothstep(.12,.48,abs(uv.x-.5)+abs(uv.y-.5));
  float broad=sin(uv.x*6.2+uTime*.16)*sin(uv.y*5.4-uTime*.12);
  float crossWave=sin((uv.x+uv.y)*7.5+uTime*.1);
  p.z+=(broad*.019+crossWave*.006)*(1.-edge);
  vec4 world=modelMatrix*vec4(p,1.); vWorld=world.xyz;
  // The board tilts under the player, so the shading frame has to travel with
  // it: lighting is evaluated in world space against these three axes.
  mat3 m=mat3(modelMatrix);
  vNormal=normalize(m*normal);
  vTangent=normalize(m*vec3(1.,0.,0.));
  vBitangent=normalize(cross(vNormal,vTangent));
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

export const floorFragment = `
uniform float uTime; uniform vec3 uAccent; uniform vec3 uFloorA; uniform vec3 uFloorB;
uniform float uSolved; uniform float uStyle;
uniform vec2 uPearl; uniform float uPearlGlow; uniform vec2 uBoard;
uniform vec3 uPearlWorld; uniform vec3 uPearlTint;
uniform vec4 uWells[3]; uniform vec3 uWellTint;
uniform vec3 uKeyPos; uniform vec3 uKeyAim; uniform vec2 uKeyCone; uniform vec3 uKeyTint;
uniform vec3 uFillPos; uniform vec3 uFillTint;
uniform vec3 uFogColor; uniform float uFogDensity;
uniform vec4 uHoles[3]; uniform float uHoleOpen[3];
varying vec2 vUv; varying vec3 vWorld;
varying vec3 vNormal; varying vec3 vTangent; varying vec3 vBitangent;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fbm(vec2 p){float n=0.;float a=.5;for(int i=0;i<4;i++){n+=noise(p)*a;p=mat2(1.7,1.2,-1.2,1.7)*p+2.4;a*=.5;}return n;}
float style(float id){return 1.-step(.4,abs(uStyle-id));}
void main(){
  vec2 centered=vUv-.5;vec2 p=vUv*5.;
  for(int i=0;i<3;i++){
    vec2 hole=abs(vUv-uHoles[i].xy);
    if(uHoleOpen[i]>.5&&hole.x<uHoles[i].z&&hole.y<uHoles[i].w)discard;
  }
  // Two taps are plenty for a domain warp. Spending a full fbm on a field whose
  // only job is to displace another fbm was the most expensive thing on screen.
  float vein=fbm(p+noise(p*1.8+uTime*.025)*.66+noise(p*3.6)*.34);
  float hair=pow(smoothstep(.48,.75,vein),5.);
  float rim=smoothstep(.36,.51,max(abs(vUv.x-.5),abs(vUv.y-.5)));
  float grid=(1.-smoothstep(.0,.035,abs(fract(vUv.x*18.)-.5)))*(1.-smoothstep(.0,.16,abs(centered.y)));
  // Slow circular ripples read as decoration rather than material. These broad,
  // drifting mineral blooms move like light under polished stone without
  // suggesting a false radial mechanic.
  float mineral=noise(p*.82+vec2(uTime*.035,-uTime*.022));
  float bloom=pow(smoothstep(.56,.88,mineral),2.4);
  float veilFlow=noise(vec2(p.x*.52-uTime*.045,p.y*1.08+noise(p*.34)*.7));
  float veil=pow(smoothstep(.56,.88,veilFlow),2.2);
  float crown=pow(.5+.5*cos(atan(centered.y,centered.x)*10.+length(centered)*28.),24.);
  float gatework=pow(.5+.5*cos(centered.y*58.+uTime*.32),16.)*(1.-smoothstep(.12,.46,abs(centered.x)));
  float fan=pow(max(0.,cos(atan(centered.y,centered.x)*7.+length(centered)*6.)),26.);
  // Chamber I is intentionally unmarked: its lesson is simply pearl to well,
  // so decorative lines would imply a mechanic that does not exist.
  float motif=grid*style(1.)+bloom*style(2.)+veil*style(3.)+crown*style(4.)
    +gatework*style(5.)+fan*style(6.);
  // Ridged noise on a tighter field than the one driving tone. Distance to the
  // midline turns soft blotches into thin filaments, which is the difference
  // between stone that looks veined and stone that looks like brown cloud.
  float t2=noise(p*6.7);
  float turb=noise(p*3.1)*.62+t2*.38;
  float ridge=pow(1.-abs(turb*2.-1.),9.)*(.55+.45*t2);
  vec3 albedo=mix(uFloorA,uFloorB,vein*.28);
  albedo+=mix(uFloorB,uAccent,.18)*ridge*.42;
  albedo+=uAccent*(motif*.17+uSolved*.12);albedo=mix(albedo,uFloorA*.55,rim*.7);
  float calm=.5+.5*sin(p.x*.72+sin(p.y*.58-uTime*.11)*1.2+uTime*.14);
  albedo+=mix(uFillTint,uAccent,.35)*(.016+calm*.016)*(1.-rim);

  // The stone is ground flat but not optically flat, so highlights should break
  // up rather than slide across a mirror. The relief reuses the vein turbulence
  // as its height field, which costs two taps instead of a second noise field.
  vec3 N=normalize(vNormal
    +(vTangent*(t2-noise(p*6.7+vec2(.12,0.)))
     +vBitangent*(t2-noise(p*6.7+vec2(0.,.12))))*2.1
    +vTangent*cos(p.x*.72+uTime*.14)*.014
    +vBitangent*cos(p.y*.58-uTime*.11)*.012);
  vec3 V=normalize(cameraPosition-vWorld);
  // Schlick for a dielectric. Grazing angles going glassy is what sells polish;
  // raising the overall level only washes the chamber out.
  float fres=.035+.965*pow(1.-max(dot(N,V),.001),5.);
  float polish=(1.-rim*.75)*(.45+vein*.55);
  // A wide lobe on purpose. A mirror-tight highlight on a floor collapses to a
  // dot; opening it is what lets the pearl smear toward the camera the way a
  // bright object does on wet stone.
  float shine=mix(12.,44.,polish);

  vec3 lit=vec3(0.);
  // The pearl is the one source inside the room, so it gets true inverse-square
  // falloff. That tight pool is what makes its height off the floor readable.
  vec3 pd=uPearlWorld-vWorld;float pd2=dot(pd,pd);
  vec3 pl=pd*inversesqrt(pd2);
  float patt=uPearlGlow/(1.+pd2*.85);
  // Reflectance is only about four percent, but the pearl is an emitter well
  // above white, so its reflection carries that radiance rather than being
  // clamped to the four percent of a lit surface.
  lit+=uPearlTint*patt*(max(dot(N,pl),0.)*.34+pow(max(dot(N,normalize(pl+V)),0.),shine)*fres*14.);

  // Each open well lights its own surroundings, so a chamber reads as lit by
  // the thing you are aiming at.
  for(int i=0;i<3;i++){
    float energy=uWells[i].w;
    if(energy>.001){
      vec3 wd=uWells[i].xyz-vWorld;float wd2=dot(wd,wd);
      vec3 wl=wd*inversesqrt(wd2);
      float watt=energy/(1.+wd2*.7);
      lit+=uWellTint*watt*(max(dot(N,wl),0.)*.3+pow(max(dot(N,normalize(wl+V)),0.),shine)*fres*9.);
    }
  }

  // The key is a real cone aimed at the board, and its aim tracks the pearl, so
  // it lays down a soft pool that drifts as you play. Treating it as a uniform
  // direction instead is what flattens the slab into one even sheet.
  vec3 kd=uKeyPos-vWorld;float kdist=length(kd);vec3 kl=kd/kdist;
  float cone=smoothstep(uKeyCone.x,uKeyCone.y,dot(kl,normalize(uKeyPos-uKeyAim)));
  float katt=cone/(1.+kdist*kdist*.004);
  lit+=uKeyTint*katt*(max(dot(N,kl),0.)*.16+pow(max(dot(N,normalize(kl+V)),0.),shine)*fres*6.);

  // Fill is a cool point source off the far shoulder. Keeping it close in level
  // to the key is deliberate: the warm-to-cool travel across the slab does more
  // for the room than either source does on its own.
  // No specular term for the fill: its mirror point falls outside the board at
  // every camera the game uses, so the lobe cost bought nothing on screen.
  vec3 fd=uFillPos-vWorld;float fd2=dot(fd,fd);
  lit+=uFillTint*(max(dot(N,fd*inversesqrt(fd2)),0.)*.15/(1.+fd2*.006));

  // What actually reads as polish on dark stone is not a highlight but the room
  // itself reflected at grazing angles, so the far end of the board mirrors the
  // horizon while the stone underfoot stays matte.
  vec3 R=reflect(-V,N);
  vec3 env=mix(uFogColor,mix(uFillTint,uAccent,.5),smoothstep(.45,-.1,R.y));
  lit+=env*(.04+.96*pow(1.-max(dot(N,V),.001),4.))*.4;

  // Contact shadow. The pearl occludes the room's ambient where it sits, and its
  // own light is added after, so the contact reads as a shadow with a hot core
  // rather than as one flat smear of brightness.
  vec2 board=vec2((vUv.x-.5)*uBoard.x,-(vUv.y-.5)*uBoard.y);
  vec2 toPearl=board-uPearl;
  float ao=1.-.42*exp(-dot(toPearl,toPearl)*2.6)*min(uPearlGlow,1.4);

  // The slab sits a touch under its old level so the light that is now added on
  // top lands the chamber where it was, rather than brighter than it was.
  vec2 viewDir=normalize(vec2(dot(V,vTangent),dot(V,vBitangent))+vec2(.0001));
  vec2 across=vec2(-viewDir.y,viewDir.x);
  vec2 pearlMirror=vec2(dot(toPearl,viewDir)/2.4,dot(toPearl,across)/.3);
  float pearlReflection=exp(-dot(pearlMirror,pearlMirror)*2.1)*uPearlGlow;
  float wellReflection=0.;
  for(int i=0;i<3;i++){
    if(uWells[i].w>.001){
      vec2 wellBoard=vec2(uWells[i].x,uWells[i].z);
      vec2 deltaWell=board-wellBoard;
      vec2 localWell=vec2(dot(deltaWell,viewDir)/2.8,dot(deltaWell,across)/.42);
      wellReflection+=exp(-dot(localWell,localWell)*1.8)*uWells[i].w;
    }
  }
  vec3 mirrored=uPearlTint*pearlReflection*.16+uWellTint*wellReflection*.12;
  // Lift the stone's diffuse floor rather than increasing exposure or bloom:
  // the board becomes legible while every energy source keeps its hierarchy.
  vec3 roomLift=vec3(.012)+mix(uFillTint,uAccent,.3)*.028;
  vec3 color=(albedo+roomLift)*ao*.96+lit+mirrored*(.35+.65*fres);
  // Aerial perspective on the same curve as the scene's exponential fog, so the
  // far end of the board dissolves into the chamber air instead of stopping at
  // a hard lit edge. Depth arrives by taking light away, not by adding it.
  float dist=length(cameraPosition-vWorld);
  float fog=1.-exp(-dist*dist*uFogDensity*uFogDensity);
  gl_FragColor=vec4(mix(color,uFogColor,clamp(fog,0.,1.)),1.);
}`;

export const abyssFragment = `
uniform float uTime; uniform vec3 uAccent; varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+31.32);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 p=vUv-.5;float r=length(p);float a=atan(p.y,p.x);
  float depth=smoothstep(.72,.08,r);
  float vortex=.5+.5*sin(a*5.-uTime*.32-r*28.);
  float farDust=step(.965,hash(floor((p+uTime*.004)*54.)))*depth;
  vec3 deep=vec3(.002,.004,.012);
  vec3 glow=uAccent*(.018+vortex*.026)*depth;
  glow+=mix(uAccent,vec3(.72,.9,1.),.48)*farDust*.18;
  float edge=smoothstep(.51,.455,max(abs(p.x),abs(p.y)));
  gl_FragColor=vec4(deep+glow,edge*.98);
}`;

export const gateFragment = `
uniform float uTime; uniform float uDanger; uniform vec3 uAccent; varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+31.7);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
void main(){
  vec2 p=vUv;
  float drift=noise(vec2(p.x*5.2-uTime*.28,p.y*3.4+uTime*.16));
  float fold=noise(vec2(p.x*13.+drift*2.,p.y*7.-uTime*.35));
  float edge=pow(1.-abs(p.x-.5)*2.,.42)*smoothstep(0.,.12,p.y)*smoothstep(0.,.12,1.-p.y);
  float alarm=.5+.5*sin(uTime*8.);
  vec3 safe=mix(uAccent,vec3(.84,1.,.96),.38);
  vec3 danger=vec3(1.,.055,.025);
  vec3 color=mix(safe,danger,uDanger*(.72+.28*alarm));
  float body=(.1+drift*.11+fold*.08)*edge;
  float hot=pow(smoothstep(.72,.96,fold),2.)*(.12+uDanger*.2);
  gl_FragColor=vec4(color*(body+hot),clamp(body+hot,0.,.5));
}`;

export const wellVertex = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export const wellFragment = `
uniform float uTime; uniform vec3 uAccent; uniform float uEnergy; uniform float uDirection; varying vec2 vUv;
void main(){
  vec2 p=vUv-.5;float r=length(p);float a=atan(p.y,p.x);
  float depth=smoothstep(.5,.0,r);
  float throat=pow(depth,3.4);
  float current=.5+.5*sin(r*25.-uTime*1.15*uDirection+a*2.);
  float iris=.5+.5*cos(a*6.+uTime*.16*uDirection);
  float collar=smoothstep(.5,.44,r)-smoothstep(.43,.35,r);
  float inner=smoothstep(.37,.3,r)-smoothstep(.29,.2,r);
  vec3 metal=uAccent*(collar*.34+inner*.16);
  vec3 liquid=uAccent*depth*(.045+current*.025+iris*.018);
  vec3 heart=mix(uAccent,vec3(1.,.92,.76),.34)*throat*(.055+uEnergy*.24);
  vec3 c=metal+liquid+heart;
  float alpha=collar*.58+inner*.34+depth*.42+throat*.12;
  gl_FragColor=vec4(c,alpha*(.68+uEnergy*.18));
}`;

export const dustVertex = `
uniform float uTime; uniform float uPixelRatio; attribute float aSeed; varying float vSeed;
void main(){
  vec3 p=position;p.y+=sin(uTime*(.1+aSeed*.12)+aSeed*30.)*.6;
  p.xz+=vec2(sin(uTime*.07+aSeed*19.),cos(uTime*.06+aSeed*27.))*.22;
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=(.7+aSeed*1.6)*uPixelRatio*(22./max(3.,-mv.z));vSeed=aSeed;
}`;

export const dustFragment = `
varying float vSeed;
void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.04,d)*(.12+vSeed*.23);
vec3 c=mix(vec3(.85,.62,.3),vec3(.72,.95,.92),vSeed);gl_FragColor=vec4(c,a);}
`;

export const skyVertex = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export const skyFragment = `
uniform float uTime;uniform vec3 uAccent;uniform vec3 uHorizon;uniform float uDim;varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 p=vUv;float vertical=smoothstep(.05,.82,p.y);
  vec3 night=mix(vec3(.012,.025,.048),vec3(.075,.038,.125),vertical);
  float bandCenter=.38+sin(p.x*11.+uTime*.045)*.035+sin(p.x*27.-uTime*.03)*.012;
  float aurora=exp(-pow(abs(p.y-bandCenter)*17.,1.45))*(.45+.55*sin(p.x*24.+uTime*.12)*.5+.5);
  float second=exp(-pow(abs(p.y-(bandCenter+.07))*24.,1.3))*(.5+.5*cos(p.x*19.-uTime*.09));
  float horizon=exp(-abs(p.y-.28)*48.);
  // One star per cell, drawn as a round falloff around a jittered centre. The
  // cell used to be filled edge to edge, which painted the sky with slanted
  // dashes wherever the sphere's UV grid was sheared by the view.
  vec2 grid=p*vec2(520.,260.);vec2 cell=floor(grid);float seed=hash(cell);
  vec2 offset=fract(grid)-.5-(vec2(hash(cell+17.1),hash(cell+43.7))-.5)*.5;
  float star=step(.9925,seed)*exp(-dot(offset,offset)*26.);
  float flicker=.45+.55*sin(uTime*(.6+seed*1.8)+seed*28.);
  float glow=exp(-length((p-vec2(.5,.34))*vec2(1.1,2.8))*5.5);
  vec3 color=night+uHorizon*aurora*.32+uAccent*second*.2;
  color+=mix(uHorizon,uAccent,.55)*horizon*.48+uAccent*glow*.2;
  color+=vec3(.75,.86,1.)*star*flicker*.95;
  // The title dims the whole sky to near black so the pearl is the only thing
  // on screen; play fades it back to full.
  gl_FragColor=vec4(color*uDim,1.);
}`;

export const postVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export const postFragment = `
uniform sampler2D tDiffuse; uniform float uTime; uniform float uMotion;
uniform vec3 uAccent;
varying vec2 vUv;
// A sin-based hash correlates along diagonals, so the grain used to lay a fixed
// herringbone over every pixel of the frame. This one has no such structure.
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 c=vUv-.5;float r=length(c);
  // Preserve one source pixel per output pixel. The former RGB offset softened
  // the whole image even when the depth-of-field pass was disabled.
  vec3 col=texture2D(tDiffuse,vUv).rgb;
  col*=1.-smoothstep(.32,.78,r)*.42;
  float anamorphic=pow(max(0.,1.-abs(vUv.y-.5)*180.),3.)*pow(max(0.,1.-abs(vUv.x-.5)*1.7),5.);
  col+=uAccent*anamorphic*.025;
  // Film grain lives here rather than in a blended DOM layer over the canvas:
  // one texture read per pixel instead of a full-screen composite every frame.
  float t=uMotion>.5?floor(uTime*24.)*7.31:0.;
  float grain=hash(vUv*vec2(940.,610.)+t);
  col+=(grain-.5)*.022;
  gl_FragColor=vec4(col,1.);
}`;
