import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const mobile = typeof window !== 'undefined' && (innerWidth < 760 || /Mobi|Android/i.test(navigator.userAgent));
export const MOBILE = mobile;

/* ---------- GPU qar ---------- */
export function Snow({ n = mobile ? 4000 : 14000 }: { n?: number }) {
  const m = useRef<THREE.ShaderMaterial>(null);
  const { pos, seed } = useMemo(() => {
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 70, Math.random() * 28, Math.random() * 46 - 28], i * 3); seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
    return { pos, seed };
  }, [n]);
  useFrame(({ clock }) => { if (m.current) m.current.uniforms.uTime.value = clock.elapsedTime; });
  return <points frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /><bufferAttribute attach="attributes-aSeed" args={[seed, 4]} /></bufferGeometry>
    <shaderMaterial ref={m} transparent depthWrite={false} uniforms={{ uTime: { value: 0 } }}
      vertexShader={`uniform float uTime;attribute vec4 aSeed;varying float vA;
        void main(){vec3 p=position;float H=28.;p.y=mod(p.y-uTime*(.5+aSeed.x*1.1),H)-1.5;
          p.x+=sin(uTime*(.25+aSeed.y*.5)+aSeed.z*6.28)*(.5+aSeed.w);p.z+=cos(uTime*.35+aSeed.w*6.28)*.6;
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((.35+aSeed.x*.9)*(70./-mv.z),1.,16.);vA=smoothstep(-1.5,.5,p.y)*(.45+aSeed.y*.55);}`}
      fragmentShader={`varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d)*vA;gl_FragColor=vec4(vec3(.92,.95,1.),a);}`} />
  </points>;
}

/* ---------- işıqlı hissəcik küknar ---------- */
const PAL = ['#ff4d5a', '#ffd166', '#6fe3ff', '#ff7be0', '#9dff8c', '#ffffff'].map(c => new THREE.Color(c));
export function LightTree({ position, scale = 1, seed = 1 }: { position: [number, number, number]; scale?: number; seed?: number }) {
  const m = useRef<THREE.ShaderMaterial>(null), star = useRef<THREE.Mesh>(null), N = mobile ? 2200 : 6500;
  const d = useMemo(() => {
    const p = new Float32Array(N * 3), c = new Float32Array(N * 3), ph = new Float32Array(N); let s = seed * 9301;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) {
      const t = Math.pow(r(), 0.85), a = r() * Math.PI * 2 + t * 30, rad = (1 - t) * 2.6 * (0.55 + 0.45 * Math.sqrt(r())) ;
      p.set([Math.cos(a) * rad, 0.6 + t * 7.2, Math.sin(a) * rad], i * 3);
      const bright = r() > 0.82, col = bright ? PAL[Math.floor(r() * PAL.length)] : new THREE.Color('#2fbf74').lerp(new THREE.Color('#0b5a3a'), r());
      c.set([col.r, col.g, col.b], i * 3); ph[i] = bright ? 1 + r() * 8 : -r();
    } return { p, c, ph };
  }, [N, seed]);
  const star3 = useMemo(() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 0.2 : 0.5, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); }, []);
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (m.current) m.current.uniforms.uTime.value = t; if (star.current) { star.current.rotation.y = t * 1.3; star.current.scale.setScalar(1 + Math.sin(t * 3) * 0.1); } });
  return <group position={position} scale={scale}>
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[d.p, 3]} /><bufferAttribute attach="attributes-color" args={[d.c, 3]} /><bufferAttribute attach="attributes-aPh" args={[d.ph, 1]} /></bufferGeometry>
      <shaderMaterial ref={m} transparent depthWrite={false} blending={THREE.AdditiveBlending} vertexColors uniforms={{ uTime: { value: 0 } }}
        vertexShader={`uniform float uTime;attribute float aPh;varying vec3 vC;varying float vB;
          void main(){vC=color;float tw=aPh>0.?.35+.65*abs(sin(uTime*(1.3+fract(aPh)*2.)+aPh*7.)):.55+.2*sin(uTime+position.y*2.);vB=tw*(aPh>0.?1.7:.55);
            vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(aPh>0.?7.:3.)*(26./-mv.z);}`}
        fragmentShader={`varying vec3 vC;varying float vB;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC*vB,a*.9);}`} />
    </points>
    <mesh ref={star} geometry={star3} position={[0, 8.15, -0.07]}><meshBasicMaterial color="#ffd166" toneMapped={false} /></mesh>
    <pointLight position={[0, 8, 1]} color="#ffd166" intensity={26} distance={12} />
  </group>;
}

/* ---------- Püşk nəticəsi: partlayış → adın hissəciklərlə formalaşması ---------- */
async function sampleName(text: string, N: number) {
  try { await document.fonts.load('700 200px "Space Grotesk"', text); } catch { /* ignore */ }
  const W = 2048, H = 420, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  let fs = 300; x.font = `700 ${fs}px "Space Grotesk", sans-serif`;
  const w = x.measureText(text).width; if (w > W * 0.94) { fs = Math.floor(fs * W * 0.94 / w); x.font = `700 ${fs}px "Space Grotesk", sans-serif`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, W / 2, H / 2);
  const img = x.getImageData(0, 0, W, H).data, pts: number[] = [];
  for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (img[(j * W + i) * 4 + 3] > 140) pts.push(i, j);
  const out = new Float32Array(N * 3), cnt = pts.length / 2 || 1;
  for (let k = 0; k < N; k++) { const q = Math.floor(Math.random() * cnt) * 2; out.set([(pts[q] - W / 2) / W * 12 + (Math.random() - 0.5) * 0.035, -(pts[q + 1] - H / 2) / W * 12 + (Math.random() - 0.5) * 0.035, (Math.random() - 0.5) * 0.5], k * 3); }
  return out;
}

export function NameParticles({ name, active, origin }: { name: string; active: boolean; origin: [number, number, number] }) {
  const N = mobile ? 9000 : 22000, ref = useRef<THREE.Points>(null), m = useRef<THREE.ShaderMaterial>(null), t0 = useRef(0);
  const { viewport, camera } = useThree();
  const base = useMemo(() => {
    const seed = new Float32Array(N * 3), tgt = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed.set([Math.random(), Math.random(), Math.random()], i * 3); const c = new THREE.Color().setHSL(0.09 + Math.random() * 0.05, 0.9, 0.55 + Math.random() * 0.35); col.set([c.r, c.g, c.b], i * 3); }
    return { seed, tgt, col };
  }, [N]);
  useEffect(() => {
    let live = true;
    if (name) sampleName(name, N).then(a => { if (!live || !ref.current) return; const at = ref.current.geometry.attributes.aTarget as THREE.BufferAttribute; (at.array as Float32Array).set(a); at.needsUpdate = true; });
    return () => { live = false; };
  }, [name, N]);
  useFrame(({ clock, size }, dt) => {
    const mm = m.current, p = ref.current; if (!mm || !p) return;
    p.visible = active; if (!active) { t0.current = 0; return; }
    t0.current += dt; const u = mm.uniforms; u.uTime.value = clock.elapsedTime; u.uProg.value = Math.min(1, t0.current / 4.2);
    const w = viewport.getCurrentViewport(camera, [0, 0, 0]).width; u.uCenter.value.y = size.width / size.height < 1.1 ? 8.2 : 5.6; u.uScale.value = Math.min(1, (w * (w > 20 ? 0.58 : 0.88)) / 12);
  });
  return <points ref={ref} visible={false} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[base.seed, 3]} /><bufferAttribute attach="attributes-aSeed" args={[base.seed, 3]} /><bufferAttribute attach="attributes-aTarget" args={[base.tgt, 3]} /><bufferAttribute attach="attributes-color" args={[base.col, 3]} /></bufferGeometry>
    <shaderMaterial ref={m} transparent depthWrite={false} blending={THREE.AdditiveBlending} vertexColors
      uniforms={{ uTime: { value: 0 }, uProg: { value: 0 }, uScale: { value: 1 }, uOrigin: { value: new THREE.Vector3(...origin) }, uCenter: { value: new THREE.Vector3(0, 5.6, 1) } }}
      vertexShader={`uniform float uTime,uProg,uScale;uniform vec3 uOrigin,uCenter;attribute vec3 aSeed,aTarget;varying vec3 vC;varying float vA;
        mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
        void main(){vC=color;vec3 dir=normalize(aSeed*2.-1.+1e-4);
          float ex=smoothstep(0.,.3,uProg);vec3 b=uOrigin+dir*(2.+aSeed.x*11.)*ex+vec3(0.,ex*3.*aSeed.y,0.);
          b.y-=ex*ex*2.*aSeed.z; b.xz=rot(uProg*5.*(.4+aSeed.y))*(b.xz-uOrigin.xz)+uOrigin.xz;
          vec3 tg=uCenter+aTarget*uScale+vec3(sin(uTime*1.4+aSeed.x*30.),cos(uTime*1.2+aSeed.y*30.),sin(uTime+aSeed.z*30.))*.04;
          float m=smoothstep(.28+aSeed.x*.25,1.,uProg);m=m*m*(3.-2.*m);vec3 p=mix(b,tg,m);
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          float tw=.7+.5*sin(uTime*3.+aSeed.x*40.);gl_PointSize=mix(5.,3.2,m)*tw*(22./-mv.z)*(.7+aSeed.y*.6);vA=smoothstep(0.,.1,uProg);}`}
      fragmentShader={`varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC*1.6,a*vA);}`} />
  </points>;
}
