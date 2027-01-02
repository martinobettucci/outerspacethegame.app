/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** Coherent convection at four cell scales. Integrate in HDR, before
 * the lens bloom, to keep umbrae visible beside prominences. */
const convection = /* glsl */ `
uniform float time, seed, flare, pixelRadius;
uniform vec3 tint;
float curl(vec3 p,float t){
  return dot(sin(p+t),cos(p.zxy-t));
}
float lane(float g){return 1./(1.+9.*g*g);}
`;

export const photosphere =
  convection +
  /* glsl */ `
varying vec3 vLocal;
uniform vec3 eyeDir;
void main(){
  vec3 n=normalize(vLocal);
  float mu=max(0.,dot(n,eyeDir));
  float t=time*.019+seed*3.1;
  vec3 q=n+.13*sin(n.yzx*3.1+vec3(7.,-5.,6.)*t);
  float big=curl(q*4.,t*5.);
  q+=.063*sin(q.zxy*7.+big+t);
  float f=curl(q*11.8,t*6.+4.);
  float r=curl(q*25.,-5.*t+.85*f);
  float k=curl(q*59.,1.52*t+.47*r);
  float m=lane(curl(q*116.,.76*t+.44*k));
  float small=smoothstep(50.,110.,pixelRadius);
  float spots=smoothstep(1.42,2.1,big+.22*f+.12*r);
  float cells=.43+.19*f+.10*r+.11*k+.16*big;
  cells+=.37*lane(r)+.19*lane(k)+.4*small*m;
  float surface=.55+smoothstep(-.4,1.7,cells);
  float limb=.42+.61*pow(mu,.38);
  float filaments=lane(f+big)*.53+lane(r+k)*.39;
  // Keep the entire surface inside the film curve during a flare.
  // Brightness follows rare turbulent knots. The corona carries the warning.
  float magnetic=clamp(.19+.62*filaments+.21*lane(big+r),.0,1.);
  float plate=clamp(cells*.61+.2*r+.12*k,.0,1.);
  float granule=mix(.22,1.,smoothstep(.0,1.,plate));
  float power=max(.10,surface*limb-.34*spots);
  power*=.83+.18*filaments+.14*flare;
  float hot=pow(clamp(.45*magnetic+.53*granule+.09*flare,.0,1.),3.);
  vec3 c=tint*(.61+.62*granule+magnetic*.45)*power;
  c+=mix(tint,vec3(1.),.66)*(.19+.73*hot)*power*power;
  c*=1.-.91*spots*spots;
  gl_FragColor=vec4(c,1.);
}`;

// Ring of bright plasma over a much fainter scattering envelope. Using
// Cartesian harmonics avoids a seam at the polar angle discontinuity.
export const corona =
  convection +
  /* glsl */ `
varying vec2 vUv;
void main(){
  vec2 p=(vUv-.5)*5.8;
  float r=length(p);
  if(r<.975||r>2.9)discard;
  vec2 axis=p/r;
  float t=time*.036+seed*10.;
  float altitude=max(0.,r-1.);
  vec3 q=vec3(axis.xy*7.,altitude*3.-t);
  float field=curl(q,t);
  float grain=curl(q*5.+field,t*2.);
  float streamer=lane(curl(q*12.+.77*grain,t));
  float flame=lane(field*1.6-.41*grain+.15*streamer);
  float slope=max(0.,altitude-.013*(grain+field));
  float diffusion=(.092+.021*field+.032*streamer)*exp(-3.3*altitude);
  float ejection=flame*exp(-slope*(13.-7.*flare));
  float spicules=(.41+streamer*.5+grain*.086)*exp(-slope*36.);
  float loops=0.;
  for(int i=0;i<5;i++){
    float a=seed*6.28+float(i)*2.405+sin(t*.7+float(i))*.12;
    vec2 node=vec2(cos(a),sin(a));
    float high=.088+.061*sin(t*1.4+float(i))+.048*flare;
    vec2 d=vec2(dot(axis,vec2(-node.y,node.x))-.35*altitude,altitude-.026);
    d.x+=.004*grain;
    float shell=(length(d*vec2(.78,1.))-.94*high);
    float line=exp(-abs(shell)*147.);
    loops+=line*step(.8,dot(axis,node))*(.8+streamer);
  }
  float glow=diffusion+.57*ejection+spicules+.61*loops;
  vec3 hot=mix(tint,vec3(1.),.45);
  vec3 col=glow*tint*(1.3+flare)+hot*.81*exp(-22.*altitude);
  col*=1.-smoothstep(2.,2.85,r);
  gl_FragColor=vec4(col,1.);
}`;
