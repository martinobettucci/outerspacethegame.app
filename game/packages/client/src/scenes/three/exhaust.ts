/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import type { XYZ } from './atelier';

/** The volume is a physical box in nozzle radii. Its front cap is at x=0.
 * A camera ray starts on the near face and stops at the opposite face.
 * Raster depth rejection hides any plume occluded by its own nacelle. */
const vertexShader = `
varying vec3 entry, direction;
void main(){
  vec3 eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
  entry=position;
  direction=position-eye;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const fragmentShader = `
uniform float clock, travel, phase;
uniform vec3 tint;
varying vec3 entry, direction;
void main(){
  vec3 ray=normalize(direction);
  vec3 edge=mix(vec3(-5.6,-1.34,-1.34),vec3(0.,1.34,1.34),step(vec3(0.),ray));
  vec3 timeToEdge=abs((edge-entry)/(ray+vec3(.0000001)));
  float ds=min(timeToEdge.x,min(timeToEdge.y,timeToEdge.z))/16.;
  float len=mix(1.37,5.5,travel)*(.97+.025*sin(phase+clock*7.1));
  float jitter=fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296)));
  vec3 energy=vec3(0.);
  for(int i=0;i<16;i++){
    vec3 p=entry+ray*(float(i)+jitter)*ds;
    float z=-p.x/len;
    if(z<0.||z>1.)continue;
    float flow=clock*8.-z*12.+phase;
    float radius=length(p.yz+.062*z*vec2(sin(flow),cos(flow*1.25)));
    float shock=abs(fract(z*len*.62+.29)-.5)*2.;
    float r=radius/max(.02,.622+.27*z-.115*shock);
    float edgeLight=exp(-2.87*r*r);
    float diamond=1.-smoothstep(.15,.83,shock+r*.74);
    vec3 core=vec3(2.42,2.88,3.8)*exp(-9.5*r*r-3.3*z);
    energy+=(tint*(edgeLight+diamond*.45)+core)*pow(1.-z,1.72);
  }
  // Premultiplied additive light, never add opaque alpha for the volume.
  gl_FragColor=vec4(energy*ds*.73,0.);
}`;

export function exhaust(origin: XYZ, radius: number, color: number, phase: number) {
  const shape = new T.BoxGeometry(5.6, 2.68, 2.68);
  shape.translate(-2.8, 0, 0);
  const plume = new T.Mesh(
    shape,
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader,
      fragmentShader,
      uniforms: {
        tint: { value: new T.Color(color) },
        clock: { value: 0 },
        travel: { value: 0 },
        phase: { value: phase },
      },
    }),
  );
  plume.name = 'plume';
  plume.scale.setScalar(radius);
  plume.position.set(...origin);
  return plume;
}

export function plumeClock(ship: T.Group) {
  const nozzles: T.ShaderMaterial[] = [];
  ship.traverse((obj) => {
    if (obj.name === 'plume' && obj instanceof T.Mesh) nozzles.push(obj.material);
  });
  return (time: number, travel: boolean) => {
    for (const material of nozzles) {
      material.uniforms.clock!.value = time;
      material.uniforms.travel!.value = travel ? 1 : 0;
    }
  };
}
