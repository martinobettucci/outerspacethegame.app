/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
import * as T from 'three';

/** A single rotating polar graticule on the navigation plane. The tail
 * is anti-aliased in screen space, independent of the sensor radius. */
export function telescopeSweep({ radiusPc, x, y }: { radiusPc: number; x: number; y: number }) {
  const geo = new T.CircleGeometry(radiusPc, 192);
  const material = new T.ShaderMaterial({
    uniforms: { radiusPc: { value: radiusPc } },
    vertexShader: /* glsl */ `
      varying vec2 mark;
      void main(){
        mark=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 mark;
      uniform float radiusPc;
      float grid(float x){return abs(fract(x+.5)-.5);}
      void main(){
        float r=length(mark);
        float px=max(1e-6,fwidth(r));
        float w=max(1e-6,fwidth(mark.y));
        float d=r*radiusPc;
        float metres=max(.00001,radiusPc*px);
        float y=mark.y/w;
        float edge=(1.-smoothstep(.0,.85,abs(y)))*.082+exp(-.85*abs(y))*.047;
        float cosA=mark.x/max(r,.0001);
        float trail=exp(-19.*abs(mark.y)/max(r,.03))*(1.-smoothstep(-2.,0.,y));
        float forward=smoothstep(.70,.98,cosA);
        float graduations=1.-smoothstep(.05,1.,grid(.04*d)*25./metres);
        graduations*=1.-smoothstep(2.,6.,abs(y));
        float scale=1.-smoothstep(.05,1.,grid(.01*d)*100./metres);
        float pulse=(edge+.014*trail+graduations*.14+.006*scale*trail);
        pulse*=forward*smoothstep(4.,14.,d)*(1.-.4*r);
        float outer=1.-smoothstep(.45,2.,(1.-r)/px);
        float echo=exp(-40.*abs(1.-r));
        float flux=pulse+.095*outer+.007*echo+.0008;
        gl_FragColor=vec4(vec3(.20,.74,.98)*flux,1.);
      }
    `,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new T.Mesh(geo, material);
  beam.rotation.x = -Math.PI * 0.5;
  beam.name = 'tele-scan-sweep';
  beam.position.set(x, 0.43, y);
  return beam;
}
