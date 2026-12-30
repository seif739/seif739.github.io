// Local coordinates are in planet radii. Keep the transparent margins for
// atmospheric scattering, lensing and the outer edge of the ice rings.
export const fragmentShader = `
varying vec2 point;
uniform sampler2D grain;
uniform float time, turn, force, tilt;
uniform vec2 touch;
uniform int world;

mat2 rotate(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}
float noise(vec2 p) {
  vec2 f = fract(p);
  return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float clouds(vec2 p) {
  float sum = 0.;
  float amp = .52;
  for(int i=0; i<6; ++i) {
    sum += amp*noise(p);
    p = mat2(1.63,1.21,-1.21,1.63)*p;
    amp *= .5;
  }
  return sum;
}
vec2 vortex(vec2 p, vec2 center, float power) {
  vec2 d = p-center;
  return center+rotate(power*exp(-dot(d,d)*6.))*d;
}

vec4 eclipse(vec2 p) {
  p = rotate(-.37+turn*.5)*p;
  float r = max(length(p),.001);
  float a = atan(p.y,p.x);
  float edge = .56 + .02*sin(turn);
  // The far side of the disk arcs over the shadow. The near side
  // crosses it in a much thinner band.
  float bend = sqrt(max(0., .49-p.x*p.x));
  float height = p.y - bend*(p.y>0. ? .99 : -.86);
  float d = min(abs(p.y)*1.1,abs(height)+.009);
  float dust = noise(vec2(95.*d,6.*a-time*.45));
  float disk = exp(-d*19.)*(.3+1.2*dust)*(1.-smoothstep(.66,1.64,r));
  disk += .7*exp(-abs(p.y)*100.)*(1.-smoothstep(.65,1.8,r));
  float photon = abs(r-edge);
  float field = exp(-photon*8.)*.48 + exp(-photon*90.)*1.6;
  float wisps = clouds(vec2(32.*r,a*2.+time*.23+3./r));
  field += wisps*wisps*exp(-abs(r-.65)*5.);
  float power = (field+disk)*(1.-.37*p.x);
  vec3 c = vec3(1.,.39,.105)*power + vec3(.42,.62,.55)*power*power*.51;
  float shadow = smoothstep(edge-.018,edge,r);
  float crossing = exp(-abs(p.y+.07*cos(turn))*48.)*(.24+.76*dust);
  c = mix(vec3(1.,.53,.19)*crossing,c,shadow);
  return vec4(c,max(1.-shadow,clamp(power*2.,0.,1.)));
}

vec3 storm(vec2 uv) {
  vec2 q = uv*vec2(3.,11.);
  q.x += .23*sin(q.y*2.+.09*time);
  float curl = clouds(q);
  float wave = clouds(q+vec2(curl*2.,curl*.63));
  float band = uv.y+.065*wave+.041*curl;
  float b = noise(vec2(4.,band*17.))*.6 + noise(vec2(8.,band*55.))*.4;
  b += .32*(wave-.5)+.055*sin(370.*band)+.035*sin(800.*band);
  vec3 col = mix(vec3(.10,.18,.27),vec3(.32,.52,.62),smoothstep(.15,.42,b));
  col = mix(col,vec3(.96,.86,.69),smoothstep(.36,.55,b));
  col = mix(col,vec3(.84,.37,.16),smoothstep(.55,.71,b));
  col = mix(col,vec3(.35,.115,.08),smoothstep(.69,.88,b));
  return col*(.68+.63*clouds(q*5.+wave));
}

vec4 planet(vec2 p, bool ice) {
  float r = length(p);
  float z = sqrt(max(0.,1.-r*r));
  vec3 n = vec3(p,z);
  vec3 sun = normalize(vec3(-.65,.68,.38*cos(turn)));
  float light = dot(n,sun);
  vec3 rim = ice ? vec3(.27,.85,1.) : vec3(.58,.78,1.);
  float haze = exp(-max(0.,r-1.)*19.)*max(.02,light+.28);
  vec4 result = vec4(rim,haze*.43);
  if(r<=1.) {
    vec2 pos = ice ? p : vortex(p,rotate(.24+tilt)*touch,force*4.);
    vec2 uv = vec2(atan(pos.x,max(.001,z))+turn+time*.032,asin(clamp(pos.y,-1.,1.)));
    vec3 albedo;
    if(ice) {
      float bands = clouds(uv*vec2(2.,24.));
      albedo = mix(vec3(.052,.26,.45),vec3(.57,1.,.97),bands+.32*p.y);
      albedo += .06*sin(uv.y*135.+bands*3.);
      light -= .19*(1.-smoothstep(.01,.04,abs(p.y-.22*z-.18)));
    } else {
      albedo = storm(uv);
    }
    vec3 col = albedo*(.056+1.16*pow(max(0.,light+.08),.65));
    col += rim*pow(1.-z,3.)*(.11+.78*max(0.,light));
    result = vec4(col,1.);
  }
  if(ice) {
    float wave = force*.105*sin(24.*length(p-rotate(-.33+tilt)*touch)-time*6.);
    vec2 disc = vec2(p.x,(p.y+wave)/(.26+.10*sin(turn)));
    float radius = length(disc);
    if(radius>1.19 && radius<2.04 && (r>1. || disc.y<0.)) {
      float stripes = noise(vec2(radius*92.,5.));
      float gaps = smoothstep(.008,.019,abs(radius-1.73))*smoothstep(.002,.009,abs(radius-1.91));
      float opacity = (.32+.52*stripes+.13*sin(radius*90.))*gaps;
      float shade = smoothstep(.04,.48,disc.y)*(1.-smoothstep(.7,1.,abs(disc.x-.64*disc.y)));
      vec3 color = mix(vec3(.38,.66,.85),vec3(.95,.98,.89),stripes)*(1.-.84*shade);
      result = r<1. ? vec4(mix(result.rgb,color,opacity),1.) : vec4(color,opacity);
    }
  }
  return result;
}
void main(){
  float angle = tilt + (world==2 ? -.33 : .24);
  vec2 p = rotate(angle)*point;
  if(world==0) gl_FragColor=eclipse(p-.34*force*rotate(angle)*touch);
  else gl_FragColor=planet(p,world==2);
}`;
