import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, PerformanceMonitor, Sparkles, Stars } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { Suspense, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import Logo3D from './Logo3D';
import { LightTree, MOBILE, NameParticles, Snow } from './Particles';
import type { SceneState } from './types';

const lerp = THREE.MathUtils.lerp, SNOW = '#e9f1ff';

function Sky() {
  return <mesh scale={95}><sphereGeometry args={[1, 32, 16]} />
    <shaderMaterial side={THREE.BackSide} depthWrite={false} fog={false}
      vertexShader={`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec3 p;void main(){float h=normalize(p).y;vec3 c=mix(vec3(.10,.15,.34),vec3(.015,.02,.075),smoothstep(-.05,.65,h));c+=vec3(.25,.12,.05)*smoothstep(.2,-.05,h)*.35;gl_FragColor=vec4(c,1.);}`} /></mesh>;
}

function Aurora({ y = 26, z = -52, h = 34, hue = 0 }: { y?: number; z?: number; h?: number; hue?: number }) {
  const m = useRef<THREE.ShaderMaterial>(null);
  useFrame(({ clock }) => { if (m.current) m.current.uniforms.t.value = clock.elapsedTime; });
  return <mesh position={[0, y, z]}><planeGeometry args={[130, h]} />
    <shaderMaterial ref={m} transparent depthWrite={false} fog={false} blending={THREE.AdditiveBlending} uniforms={{ t: { value: 0 }, hue: { value: hue } }}
      vertexShader={`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec2 u;uniform float t,hue;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float w=n(vec2(u.x*5.+t*.12,t*.1))*.5+n(vec2(u.x*11.-t*.2,t*.15))*.25;float y=u.y-.25-w*.45;
          float curtain=smoothstep(0.,.18,y)*smoothstep(.85,.1,y);float rays=.55+.45*n(vec2(u.x*60.+t*.3,0.));
          float b=curtain*rays*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);
          vec3 c=mix(vec3(.1,1.,.55),vec3(.55,.3,1.),clamp(u.y*1.4+u.x*.3+hue,0.,1.));gl_FragColor=vec4(c*b*.9,b*.55);}`} /></mesh>;
}

function Moon() {
  return <group position={[-24, 20, -55]}>
    <mesh><sphereGeometry args={[3.4, 40, 40]} /><meshBasicMaterial color="#fff3d2" toneMapped={false} fog={false} /></mesh>
    <mesh position={[0, 0, 0.5]}><planeGeometry args={[34, 34]} /><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false}
      vertexShader={`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec2 u;void main(){float d=length(u-.5)*2.;float a=pow(max(0.,1.-d),2.4);gl_FragColor=vec4(vec3(1.,.9,.7)*a,a*.6);}`} /></mesh>
  </group>;
}

function Shooter({ delay }: { delay: number }) {
  const r = useRef<THREE.Mesh>(null), s = useRef(-delay);
  useFrame((_, d) => {
    const m = r.current!; s.current += d; const t = s.current;
    if (t < 0) { m.visible = false; return; }
    m.visible = true; m.position.set(-34 + t * 50, 32 - t * 17, -44);
    if (t > 1.3) s.current = -(3 + Math.random() * 6);
  });
  return <mesh ref={r} rotation={[0, 0, -0.33]}><boxGeometry args={[7, 0.05, 0.05]} /><meshBasicMaterial color="#fff" toneMapped={false} fog={false} /></mesh>;
}

function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(120, 120, 100, 100), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), far = THREE.MathUtils.smoothstep(Math.hypot(x, y), 14, 40);
      p.setZ(i, Math.sin(x * 0.28) * Math.cos(y * 0.22) * (0.14 + far * 1.6) + Math.sin(x * 0.9 + y * 0.7) * 0.03);
    }
    g.computeVertexNormals(); return g;
  }, []);
  return <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]}><meshStandardMaterial color="#b9cbef" roughness={0.55} metalness={0.1} envMapIntensity={0.6} /></mesh>;
}

function Mountain({ x, z, s }: { x: number; z: number; s: number }) {
  return <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 5, 0]}><coneGeometry args={[7, 10, 5]} /><meshStandardMaterial color="#1c2a5c" flatShading roughness={1} /></mesh>
    <mesh position={[0, 8.2, 0]}><coneGeometry args={[2.9, 4.2, 5]} /><meshStandardMaterial color="#e6eeff" flatShading roughness={0.8} /></mesh>
  </group>;
}

function Pine({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return <group position={[x, 0, z]} scale={s}>{[0, 1, 2].map(k => <group key={k} position={[0, 0.9 + k * 0.95, 0]}>
    <mesh><coneGeometry args={[1.3 - k * 0.3, 1.6, 8]} /><meshStandardMaterial color="#0b3d2a" flatShading /></mesh>
    <mesh position={[0, 0.25, 0]}><coneGeometry args={[1.2 - k * 0.28, 1, 8]} /><meshStandardMaterial color={SNOW} flatShading /></mesh></group>)}</group>;
}

function House({ position, rotY = 0, body = '#6b3f2a', w = 2.6, h = 2.3, d = 2.3, seed = 0 }: { position: [number, number, number]; rotY?: number; body?: string; w?: number; h?: number; d?: number; seed?: number }) {
  const wins = useRef<THREE.MeshStandardMaterial[]>([]), R = Math.max(w, d);
  useFrame(({ clock }) => wins.current.forEach((m, i) => { if (m) m.emissiveIntensity = 1.9 + Math.sin(clock.elapsedTime * (2 + i) + seed) * 0.4; }));
  const win = (i: number, x: number, y: number) => <mesh key={i} position={[x, y, d / 2 + 0.02]}><planeGeometry args={[0.55, 0.7]} />
    <meshStandardMaterial ref={m => { if (m) wins.current[i] = m; }} color="#ffcf7a" emissive="#ffa63d" emissiveIntensity={2} /></mesh>;
  return <group position={position} rotation={[0, rotY, 0]}>
    <mesh position={[0, h / 2, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color={body} roughness={0.9} /></mesh>
    <mesh position={[0, h + 0.75, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[R * 0.82, 1.5, 4]} /><meshStandardMaterial color="#2b2f4a" /></mesh>
    <mesh position={[0, h + 0.85, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[R * 0.87, 1.4, 4]} /><meshStandardMaterial color={SNOW} /></mesh>
    <Sparkles position={[w * 0.25, h + 2.4, -d * 0.2]} count={14} scale={[0.5, 1.8, 0.5]} size={8} speed={0.4} opacity={0.5} color="#cfd8ff" />
    {win(0, -w * 0.25, h * 0.58)}{win(1, w * 0.25, h * 0.58)}
    <mesh position={[0, 0.55, d / 2 + 0.02]}><planeGeometry args={[0.6, 1.1]} /><meshStandardMaterial color="#3a2218" /></mesh>
    <pointLight position={[0, h * 0.5, d + 0.8]} color="#ffb04a" intensity={22} distance={9} />
  </group>;
}

/* Fırlanan bəzəklər və kiçik hədiyyələr (instanced, mühit əksi ilə) */
function Orbiters() {
  const NB = MOBILE ? 26 : 56, NG = MOBILE ? 10 : 22, b = useRef<THREE.InstancedMesh>(null), g = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(() => {
    const mk = (n: number, pal: string[]) => Array.from({ length: n }, (_, i) => ({ r: 8 + Math.random() * 7, a: Math.random() * 6.28, sp: (0.05 + Math.random() * 0.08) * (Math.random() > 0.5 ? 1 : -1), y: 1.5 + Math.random() * 9, ph: Math.random() * 6.28, s: 0.5 + Math.random() * 0.9, c: new THREE.Color(pal[i % pal.length]) }));
    return { b: mk(NB, ['#d3202b', '#ffcf5a', '#3a47c4', '#f5f2ea', '#c9ae88']), g: mk(NG, ['#d3202b', '#2c3796', '#0f6b46', '#ffcf5a']) };
  }, [NB, NG]);
  useMemo(() => { /* ilkin rənglər useFrame-də */ }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ([[b.current, data.b, 0.26], [g.current, data.g, 0.34]] as const).forEach(([mesh, arr, base], k) => {
      if (!mesh) return;
      arr.forEach((d, i) => {
        const a = d.a + t * d.sp;
        o.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.7 + d.ph) * 0.6, Math.sin(a) * d.r * 0.55 - 3);
        o.rotation.set(t * 0.3 + d.ph, t * 0.4 * (k ? 1 : 0.3), d.ph); o.scale.setScalar(base * d.s * (k ? 1.2 : 1));
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (t < 0.2) mesh.setColorAt(i, d.c);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor && t < 0.3) mesh.instanceColor.needsUpdate = true;
    });
  });
  return <>
    <instancedMesh ref={b} args={[undefined, undefined, NB]} frustumCulled={false}><sphereGeometry args={[1, 24, 24]} /><meshPhysicalMaterial metalness={0.9} roughness={0.28} clearcoat={0.6} envMapIntensity={1.5} /></instancedMesh>
    <instancedMesh ref={g} args={[undefined, undefined, NG]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshPhysicalMaterial metalness={0.4} roughness={0.25} clearcoat={1} envMapIntensity={1.4} /></instancedMesh>
  </>;
}

/* Böyük 3D hədiyyə qutusu + işıq sütunu */
function Gift({ mode }: { mode: SceneState['mode'] }) {
  const g = useRef<THREE.Group>(null), lid = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null), beam = useRef<THREE.ShaderMaterial>(null);
  const open = mode === 'reveal', show = mode !== 'idle';
  useFrame(({ clock, pointer }, d) => {
    const t = clock.elapsedTime, k = Math.min(1, d * 4);
    if (g.current) { g.current.scale.setScalar(lerp(g.current.scale.x, show ? 1.1 : 0.001, k * 0.8)); g.current.rotation.y += d * (open ? 0.2 : 0.7); g.current.rotation.x = lerp(g.current.rotation.x, -pointer.y * 0.25, 0.05); g.current.position.y = lerp(g.current.position.y, open ? -0.6 : 0.2 + Math.sin(t * 1.6) * 0.15, 0.06); }
    if (lid.current) { lid.current.position.y = lerp(lid.current.position.y, open ? 4.2 : 0.68, 0.05); lid.current.rotation.z = lerp(lid.current.rotation.z, open ? 0.5 : 0, 0.05); lid.current.rotation.x = lerp(lid.current.rotation.x, open ? 0.25 : 0, 0.05); }
    if (light.current) light.current.intensity = lerp(light.current.intensity, open ? 110 : show ? 10 : 0, 0.05);
    if (beam.current) { beam.current.uniforms.o.value = lerp(beam.current.uniforms.o.value, open ? 1 : 0, 0.04); beam.current.uniforms.t.value = t; }
  });
  const gold = <meshStandardMaterial color="#ffcf5a" metalness={1} roughness={0.2} emissive="#7a5200" envMapIntensity={2} />;
  return <group position={[0, 2.2, 6.5]}><group ref={g} scale={0.001}>
    <pointLight ref={light} position={[0, 1, 0]} color="#ffd166" distance={20} intensity={0} />
    <mesh><boxGeometry args={[1.5, 1.3, 1.5]} /><meshPhysicalMaterial color="#c4202b" metalness={0.45} roughness={0.2} clearcoat={1} envMapIntensity={1.5} /></mesh>
    <mesh><boxGeometry args={[0.3, 1.32, 1.52]} />{gold}</mesh><mesh><boxGeometry args={[1.52, 1.32, 0.3]} />{gold}</mesh>
    <group ref={lid} position={[0, 0.68, 0]}>
      <mesh><boxGeometry args={[1.68, 0.3, 1.68]} /><meshPhysicalMaterial color="#d92a35" metalness={0.45} roughness={0.2} clearcoat={1} envMapIntensity={1.5} /></mesh>
      <mesh position={[0, 0.24, 0]}><torusKnotGeometry args={[0.25, 0.08, 120, 14, 2, 3]} />{gold}</mesh></group>
    <mesh position={[0, 7, 0]}><cylinderGeometry args={[0.45, 1.5, 14, 40, 1, true]} />
      <shaderMaterial ref={beam} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} uniforms={{ o: { value: 0 }, t: { value: 0 } }}
        vertexShader={`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 u;uniform float o,t;void main(){float a=pow(1.-u.y,1.6)*(.65+.35*sin(u.x*40.+t*3.));gl_FragColor=vec4(vec3(1.,.82,.4)*a*o,a*o*.5);}`} /></mesh>
  </group></group>;
}

/* Geniş ekranda kart sağda dayanır, qəhrəman obyektlər (logo, hədiyyə, ad) sola sürüşür */
function Hero({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ size }, d) => { const asp = size.width / size.height, tx = asp > 1.3 && size.width >= 1000 ? -4.6 : 0; if (g.current) g.current.position.x = lerp(g.current.position.x, tx, Math.min(1, d * 3)); });
  return <group ref={g}>{children}</group>;
}

function Rig({ entered, mode }: { entered: boolean; mode: SceneState['mode'] }) {
  const t0 = useRef(0);
  useFrame(({ camera, pointer, clock, size }, d) => {
    const t = clock.elapsedTime, asp = size.width / size.height, fit = asp < 1 ? 1 + (1 - asp) * 0.95 : 1;
    if (entered) t0.current += d;
    const fly = entered ? 1 - Math.pow(1 - Math.min(1, t0.current / 3.2), 3) : 0;
    const tx = pointer.x * 2.2 + Math.sin(t * 0.15) * 1.1, ty = lerp(7.5, 4.2 + pointer.y * 0.8, fly), tz = lerp(27, (mode === 'reveal' ? 14.5 : 14) * fit, fly);
    camera.position.x = lerp(camera.position.x, tx * fly + Math.sin(t * 0.1) * 3 * (1 - fly), 0.05);
    camera.position.y = lerp(camera.position.y, ty, 0.06);
    camera.position.z = lerp(camera.position.z, tz, entered ? 0.05 : 0.02);
    camera.lookAt(0, mode === 'idle' ? 4.6 : 4.2, 0);
    const cam = camera as THREE.PerspectiveCamera; cam.fov = lerp(cam.fov, entered ? 52 : 62, 0.04); cam.updateProjectionMatrix();
  });
  return null;
}

export default function Scene({ entered, state, calm = false }: { entered: boolean; state: SceneState; calm?: boolean }) {
  const [dpr, setDpr] = useState(MOBILE ? 1.2 : 1.6);
  return (
    <div className="scene">
      <Canvas camera={{ position: [0, 7.5, 27], fov: 62 }} dpr={calm ? 1 : dpr} frameloop={calm ? 'demand' : 'always'} gl={{ antialias: false, powerPreference: 'high-performance' }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(MOBILE ? 1.2 : 1.6)} />
        <fog attach="fog" args={['#0a1238', 26, 85]} />
        <ambientLight intensity={0.45} color="#7088d8" />
        <directionalLight position={[-15, 17, -20]} intensity={1.6} color="#a9c0ff" />
        <hemisphereLight args={['#4a63b8', '#dfe8ff', 0.5]} />
        <Suspense fallback={null}>
          <Environment resolution={128} frames={1}>
            <color attach="background" args={['#46558f']} />
            <Lightformer form="rect" intensity={5} color="#ffd9a0" position={[-6, 4, -4]} scale={[10, 4, 1]} />
            <Lightformer form="rect" intensity={4} color="#7f9bff" position={[7, 3, 2]} scale={[8, 5, 1]} />
            <Lightformer form="ring" intensity={3} color="#ffffff" position={[0, 7, 6]} scale={6} />
            <Lightformer form="rect" intensity={2} color="#ff7a7a" position={[0, -2, 6]} scale={[12, 2, 1]} />
          </Environment>
          <Sky /><Stars radius={90} depth={40} count={MOBILE ? 1800 : 4500} factor={4.5} fade speed={1.5} />
          <Aurora /><Aurora y={30} z={-62} h={40} hue={0.35} /><Moon />
          <Shooter delay={2} /><Shooter delay={8} />
          {[[-44, -50, 1.6], [-22, -58, 2.1], [6, -62, 2.5], [34, -52, 1.8], [56, -44, 1.4]].map(([x, z, s], i) => <Mountain key={i} x={x} z={z} s={s} />)}
          <Ground />
          <House position={[-13, 0, -3]} rotY={0.5} body="#7a4a30" seed={1} />
          <House position={[-19, 0, -8]} rotY={0.3} body="#5b6a8c" w={3} h={2.8} seed={2} />
          <House position={[13.4, 0, -2.6]} rotY={-0.5} body="#8a4b36" seed={3} />
          <House position={[19.5, 0, -8.5]} rotY={-0.3} body="#6a5a7a" w={3} h={2.6} seed={4} />
          {[[-4, -10, 1.3], [4.2, -11, 1.4], [-22, -2, 1.2], [23, -1, 1.2], [-9, -14, 1.7], [9.5, -15, 1.6], [-2.4, 11, .7], [5.5, 10.5, .8], [-16, 3, 1], [16.5, 4, 1]].map(([x, z, s], i) => <Pine key={i} x={x} z={z} s={s} />)}
          <LightTree position={[-8.5, 0, -6]} scale={1.05} seed={1} /><LightTree position={[8.8, 0, -6.5]} scale={1.15} seed={2} />
          <Hero><Float speed={1.2} floatIntensity={0.6} rotationIntensity={0}><Logo3D state={state} entered={entered} /></Float>
          <Orbiters />
          <Gift mode={state.mode} />
          <NameParticles name={state.name} active={state.mode === 'reveal' && !!state.name} origin={[0, 2.2, 6.5]} /></Hero>
          <Sparkles position={[0, 4, 3]} count={MOBILE ? 80 : 220} scale={[22, 10, 14]} size={4} speed={0.5} color="#ffe9b0" />
          <Snow />
        </Suspense>
        <Rig entered={entered} mode={state.mode} />
        <EffectComposer multisampling={0}>
          <Bloom intensity={1.1} luminanceThreshold={0.45} luminanceSmoothing={0.3} mipmapBlur />
          <ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0009)} radialModulation={false} modulationOffset={0} />
          <Noise opacity={0.035} blendFunction={BlendFunction.SOFT_LIGHT} />
          <Vignette darkness={0.7} offset={0.25} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
