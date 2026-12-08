import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { LOGO_D, LOGO_H, LOGO_W } from './logoPath';
import type { SceneState } from './types';

const lerp = THREE.MathUtils.lerp, WIDTH = 8.4, S = WIDTH / LOGO_W;

function useLogoGeometry() {
  return useMemo(() => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_W} ${LOGO_H}"><path d="${LOGO_D}"/></svg>`;
    const data = new SVGLoader().parse(svg);
    const shapes = data.paths.flatMap(p => SVGLoader.createShapes(p));
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 70, bevelEnabled: true, bevelThickness: 9, bevelSize: 5, bevelSegments: 4, curveSegments: 10 });
    g.center(); return g;
  }, []);
}

function Hat() {
  const brim = useRef<THREE.Mesh>(null);
  const fur = <meshStandardMaterial color="#fffaf0" roughness={1} emissive="#fff2d8" emissiveIntensity={0.22} />;
  const red = <meshStandardMaterial color="#d3202b" roughness={0.85} emissive="#5a0008" emissiveIntensity={0.6} />;
  return <group position={[-2.45, 1.7, 0.45]} rotation={[0, 0, 0.72]} scale={0.72}>
    <mesh ref={brim} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.15, 0.85]}><torusGeometry args={[0.95, 0.3, 24, 48]} />{fur}</mesh>
    <mesh position={[0, 0.85, 0]}><coneGeometry args={[0.95, 1.7, 40, 1, true]} />{red}</mesh>
    <mesh position={[0.42, 1.65, 0]} rotation={[0, 0, -0.75]}><coneGeometry args={[0.62, 1.2, 32, 1, true]} />{red}</mesh>
    <mesh position={[1.0, 1.7, 0]}><sphereGeometry args={[0.3, 24, 24]} />{fur}</mesh>
  </group>;
}

export default function Logo3D({ state, entered }: { state: SceneState; entered: boolean }) {
  const root = useRef<THREE.Group>(null), spin = useRef<THREE.Group>(null), glint = useRef<THREE.PointLight>(null), glint2 = useRef<THREE.PointLight>(null);
  const geo = useLogoGeometry();
  const mats = useMemo(() => [
    new THREE.MeshPhysicalMaterial({ color: '#2c3796', metalness: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, emissive: '#10185a', emissiveIntensity: 0.9, envMapIntensity: 1.6 }),
    new THREE.MeshPhysicalMaterial({ color: '#ffd37a', metalness: 1, roughness: 0.18, emissive: '#b87500', emissiveIntensity: 1.1, envMapIntensity: 2 }),
  ], []);
  useFrame(({ pointer, clock }, d) => {
    const t = clock.elapsedTime, g = root.current!, s = spin.current!, k = Math.min(1, d * 3);
    const gift = state.mode !== 'idle', rev = state.mode === 'reveal';
    const ty = (gift ? 9 : 6.0) + Math.sin(t * 0.9) * 0.18, tz = rev ? -9 : gift ? -3 : 0, ts = (entered ? 1.2 : 0.9) * (rev ? 0.001 : gift ? 0.62 : 1);
    g.position.y = lerp(g.position.y, ty, k); g.position.z = lerp(g.position.z, tz, k * 0.7);
    g.scale.setScalar(lerp(g.scale.x, ts, k * 0.8));
    const idle = entered ? 0 : t * 0.5;
    s.rotation.y = lerp(s.rotation.y, Math.sin(t * 0.45) * 0.28 + pointer.x * 0.45 + idle, k * 1.5);
    s.rotation.x = lerp(s.rotation.x, -pointer.y * 0.22 + Math.sin(t * 0.6) * 0.04, k * 1.5);
    if (glint.current) glint.current.position.set(Math.cos(t * 0.8) * 7, 3 + Math.sin(t * 0.5) * 2, 4 + Math.sin(t * 0.8) * 2);
    if (glint2.current) glint2.current.position.set(Math.cos(t * 0.6 + 3) * 7, -1 + Math.sin(t * 0.7) * 2, 3);
  });
  return <group ref={root} position={[0, 5.6, 0]} scale={0.9}>
    <pointLight ref={glint} color="#ffe2a0" intensity={90} distance={22} />
    <pointLight ref={glint2} color="#7f9bff" intensity={60} distance={20} />
    <group ref={spin}>
      <group scale={[S, -S, S]}><mesh geometry={geo} material={mats} /></group>
      <Hat />
      <Sparkles count={60} scale={[10, 7, 3]} size={4} speed={0.5} color="#ffe9b0" />
    </group>
  </group>;
}
