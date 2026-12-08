import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';

export type GPerson = { _id: string; name: string; surname: string; email: string; status: string };
export type GPair = { giverEmail: string; receiverEmail: string; giver: string; receiver: string };
const COL: Record<string, string> = { confirmed: '#7ef0b0', pending: '#ffcf5a', declined: '#ff8a98' };
const R = 3;

function Network({ people, pairs }: { people: GPerson[]; pairs: GPair[] | null }) {
  const mesh = useRef<THREE.InstancedMesh>(null), pulses = useRef<THREE.InstancedMesh>(null), group = useRef<THREE.Group>(null), ring = useRef<THREE.Group>(null);
  const [hover, setHover] = useState<number | null>(null), [sel, setSel] = useState<number | null>(null), o = useMemo(() => new THREE.Object3D(), []);
  const pos = useMemo(() => people.map((_, i) => { const n = people.length, y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996323; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(R); }), [people]);
  const idx = useMemo(() => new Map(people.map((p, i) => [p.email, i])), [people]);
  const arcs = useMemo(() => (pairs || []).map(p => { const a = idx.get(p.giverEmail), b = idx.get(p.receiverEmail); if (a === undefined || b === undefined) return null;
    const A = pos[a], B = pos[b], c = A.clone().add(B).multiplyScalar(0.5), lift = 1 + Math.min(0.9, A.distanceTo(B) / R * 0.55); c.normalize().multiplyScalar(R * lift);
    return { a, b, curve: new THREE.QuadraticBezierCurve3(A, c, B), t: Math.random() }; }).filter(Boolean) as { a: number; b: number; curve: THREE.QuadraticBezierCurve3; t: number }[], [pairs, idx, pos]);
  const geos = useMemo(() => arcs.map(a => new THREE.BufferGeometry().setFromPoints(a.curve.getPoints(40))), [arcs]);
  const colors = useMemo(() => { const c = new Float32Array(people.length * 3); people.forEach((p, i) => new THREE.Color(COL[p.status] || '#fff').toArray(c, i * 3)); return c; }, [people]);

  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime, m = mesh.current; if (group.current) group.current.rotation.y += d * (hover === null && sel === null ? 0.12 : 0.02);
    if (ring.current) ring.current.rotation.z = t * 0.1;
    if (m) { pos.forEach((p, i) => { const s = (i === hover || i === sel ? 2.4 : 1) * (0.9 + Math.sin(t * 2 + i) * 0.12); o.position.copy(p); o.scale.setScalar(0.085 * s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }
    const pu = pulses.current; if (pu) { arcs.forEach((a, i) => { a.t = (a.t + d * 0.22) % 1; o.position.copy(a.curve.getPoint(a.t)); o.scale.setScalar(sel === null || a.a === sel || a.b === sel ? 0.05 : 0.0001); o.updateMatrix(); pu.setMatrixAt(i, o.matrix); }); pu.instanceMatrix.needsUpdate = true; }
  });
  const who = hover ?? sel;
  return <>
    <group ref={group}>
      <mesh><icosahedronGeometry args={[R * 0.985, 3]} /><meshBasicMaterial color="#c9ae88" wireframe transparent opacity={0.07} /></mesh>
      <mesh><sphereGeometry args={[R * 0.97, 48, 48]} /><meshBasicMaterial color="#0b0d1f" transparent opacity={0.85} /></mesh>
      <instancedMesh key={people.length} ref={mesh} args={[undefined, undefined, Math.max(1, people.length)]}
        onPointerMove={e => { e.stopPropagation(); setHover(e.instanceId ?? null); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(null); document.body.style.cursor = ''; }}
        onClick={e => { e.stopPropagation(); setSel(s => s === e.instanceId ? null : e.instanceId ?? null); }}>
        <sphereGeometry args={[1, 16, 16]}><instancedBufferAttribute attach="attributes-color" args={[colors, 3]} /></sphereGeometry>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </instancedMesh>
      {geos.map((g, i) => { const a = arcs[i], on = sel === null || a.a === sel || a.b === sel; return <line key={i}><primitive object={g} attach="geometry" /><lineBasicMaterial color="#ffd37a" transparent opacity={on ? 0.5 : 0.05} toneMapped={false} /></line>; })}
      {arcs.length > 0 && <instancedMesh key={arcs.length} ref={pulses} args={[undefined, undefined, arcs.length]}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#fff6d6" toneMapped={false} /></instancedMesh>}
      {who !== null && people[who] && <Html position={pos[who].clone().multiplyScalar(1.12)} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
        <div className="gtip"><b>{people[who].name} {people[who].surname}</b>{pairs && arcs.find(a => a.a === who) && <small>🎁 → {pairs.find(p => p.giverEmail === people[who].email)?.receiver}</small>}</div></Html>}
    </group>
    <group ref={ring} rotation={[1.2, 0.2, 0]}>
      {[R * 1.35, R * 1.55].map((r, i) => <mesh key={i}><torusGeometry args={[r, 0.008, 8, 160]} /><meshBasicMaterial color={i ? '#7f9bff' : '#ffd37a'} toneMapped={false} transparent opacity={0.55} /></mesh>)}
    </group>
  </>;
}

export default function GiftGlobe({ people, pairs }: { people: GPerson[]; pairs: GPair[] | null }) {
  return (
    <Canvas camera={{ position: [0, 1.2, 8.6], fov: 42 }} dpr={[1, 1.6]} gl={{ antialias: false }}>
      <Network people={people} pairs={pairs} />
      <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.6} />
      <EffectComposer multisampling={0}><Bloom intensity={1.3} luminanceThreshold={0.2} mipmapBlur /></EffectComposer>
    </Canvas>
  );
}
