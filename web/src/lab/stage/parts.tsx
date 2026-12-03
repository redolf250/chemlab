import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { labelTexture } from "../glass";

export const glass = (opacity = 0.2) => (
  <meshPhysicalMaterial color="#e6f3fb" transparent opacity={opacity} roughness={0.04} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.4} side={THREE.DoubleSide} depthWrite={false} />
);

/** Lathe profile of a round-bottomed tube: radius r, total height h; liquid up to fillH (from the bottom). */
function tubeGeometry(r: number, h: number, fillH: number | null): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const top = fillH === null ? h : Math.min(h, fillH);
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    const y = r + r * Math.sin(a);
    if (y <= top) pts.push(new THREE.Vector2(Math.max(0.0005, r * Math.cos(a)), y));
  }
  if (top > r) pts.push(new THREE.Vector2(r, top));
  if (fillH !== null) pts.push(new THREE.Vector2(0.0005, top));
  return new THREE.LatheGeometry(pts, 24);
}

export function TestTube({ position, liquid, ppt, level = 0.55, active = false, upright = true, r = 0.014, h = 0.15, label }: {
  position: [number, number, number]; liquid: string; ppt?: string | null; level?: number; active?: boolean; upright?: boolean; r?: number; h?: number; label?: string;
}) {
  const shell = useMemo(() => tubeGeometry(r, h, null), [r, h]);
  const liq = useMemo(() => tubeGeometry(r * 0.88, h, level * h), [r, h, level]);
  const sed = useMemo(() => (ppt ? tubeGeometry(r * 0.88, h, r + 0.016) : null), [ppt, r, h]);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const target = useRef(new THREE.Color(liquid));
  useEffect(() => { target.current.set(liquid); }, [liquid]);
  useFrame((_, dt) => { mat.current?.color.lerp(target.current, 1 - Math.exp(-dt * 5)); });
  return (
    <group position={position} rotation={[upright ? 0 : Math.PI, 0, 0]}>
      <mesh geometry={shell} castShadow>{glass(0.22)}</mesh>
      <mesh geometry={liq}><meshPhysicalMaterial ref={mat} color={liquid} transparent opacity={0.72} roughness={0.08} /></mesh>
      {sed && <mesh geometry={sed}><meshStandardMaterial color={ppt!} roughness={0.9} /></mesh>}
      {active && <mesh position={[0, h + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r + 0.003, 0.0018, 8, 24]} /><meshBasicMaterial color="#5aa9e6" /></mesh>}
      {label && <mesh position={[0, h * 0.2, r + 0.001]}><planeGeometry args={[0.022, 0.014]} /><meshBasicMaterial map={labelTexture([label], { w: 64, h: 40, size: 28, bg: "#fafafa" })} /></mesh>}
    </group>
  );
}

export function Beaker({ position, liquid, level = 0.6, r = 0.055, h = 0.11, opacity = 0.65, opaqueWall = false }: {
  position: [number, number, number]; liquid: string; level?: number; r?: number; h?: number; opacity?: number; opaqueWall?: boolean;
}) {
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const target = useRef(new THREE.Color(liquid));
  useEffect(() => { target.current.set(liquid); }, [liquid]);
  useFrame((_, dt) => { mat.current?.color.lerp(target.current, 1 - Math.exp(-dt * 4)); });
  const lh = Math.max(0.002, level * h);
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r * 0.97, h, 36, 1, true]} />
        {opaqueWall ? <meshStandardMaterial color="#f2f2f0" roughness={0.9} side={THREE.DoubleSide} /> : glass(0.2)}
      </mesh>
      <mesh position={[0, 0.002, 0]}><cylinderGeometry args={[r * 0.97, r * 0.97, 0.004, 36]} />{opaqueWall ? <meshStandardMaterial color="#f2f2f0" /> : glass(0.3)}</mesh>
      <mesh position={[0, lh / 2 + 0.003, 0]}>
        <cylinderGeometry args={[r * 0.95, r * 0.93, lh, 36]} />
        <meshPhysicalMaterial ref={mat} color={liquid} transparent opacity={opacity} roughness={0.08} />
      </mesh>
    </group>
  );
}

export function Bubbles({ origin, height, rate, count = 16, size = 0.0035, colour = "#eef8ff", spread = 0.006 }: {
  origin: [number, number, number]; height: number; rate: number; count?: number; size?: number; colour?: string; spread?: number;
}) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ ph: i / count, dx: (Math.random() - 0.5) * spread * 2, dz: (Math.random() - 0.5) * spread * 2, k: 0.8 + Math.random() * 0.6 })), [count, spread]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const active = Math.ceil(Math.min(1, Math.max(0, rate)) * count);
    seeds.forEach((s, i) => {
      const m = refs.current[i];
      if (!m) return;
      m.visible = i < active;
      if (!m.visible) return;
      const p = ((t * (0.12 + rate * 0.3) * s.k) / height + s.ph) % 1;
      m.position.set(origin[0] + s.dx + Math.sin(t * 5 + i) * 0.0015, origin[1] + p * height, origin[2] + s.dz);
      m.scale.setScalar(0.6 + 0.8 * p);
    });
  });
  return (
    <>{seeds.map((_, i) => (
      <mesh key={i} ref={(m) => { refs.current[i] = m; }} visible={false}>
        <sphereGeometry args={[size, 8, 8]} /><meshPhysicalMaterial color={colour} transparent opacity={0.8} roughness={0.05} />
      </mesh>
    ))}</>
  );
}

/** A Bunsen burner; the flame height follows `power` (0 off) and the colour can be tinted. */
export function Bunsen({ position, power, tint = null, seq = 0 }: { position: [number, number, number]; power: number; tint?: string | null; seq?: number }) {
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const born = useRef(0);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const imat = useRef<THREE.MeshBasicMaterial>(null);
  const innerBase = useMemo(() => new THREE.Color("#bfe0ff"), []);
  const ic = useMemo(() => new THREE.Color(), []);
  const blue = useMemo(() => new THREE.Color("#4da3ff"), []);
  const c = useMemo(() => new THREE.Color(), []);
  useEffect(() => { born.current = performance.now(); }, [seq]);
  useFrame(({ clock }) => {
    const on = power > 0;
    const hgt = on ? 0.03 + (power / 600) * 0.045 : 0.0001;
    const f = 1 + Math.sin(clock.elapsedTime * 22) * 0.05 + Math.sin(clock.elapsedTime * 37) * 0.04;
    if (outer.current) { outer.current.visible = on; outer.current.scale.set(1, hgt * f, 1); outer.current.position.y = 0.17 + hgt / 2; }
    if (inner.current) { inner.current.visible = on; inner.current.scale.set(1, hgt * 0.55 * f, 1); inner.current.position.y = 0.17 + hgt * 0.275; }
    const age = (performance.now() - born.current) / 1000;
    const k = tint ? Math.max(0, 1 - age / 3.2) : 0;
    c.copy(blue);
    if (tint) c.lerp(new THREE.Color(tint), k);
    mat.current?.color.copy(c);
    ic.copy(innerBase);
    if (tint) ic.lerp(new THREE.Color(tint), 0.75 * k);
    imat.current?.color.copy(ic);
    if (light.current) { light.current.intensity = on ? 0.6 : 0; light.current.color.copy(c); }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.01, 0]} castShadow><cylinderGeometry args={[0.05, 0.055, 0.02, 24]} /><meshStandardMaterial color="#8d97a1" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0, 0.095, 0]} castShadow><cylinderGeometry args={[0.012, 0.012, 0.16, 14]} /><meshStandardMaterial color="#8d97a1" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.017, 0.017, 0.03, 14]} /><meshStandardMaterial color="#d9a21b" metalness={0.6} roughness={0.4} /></mesh>
      <mesh ref={outer} visible={false}><coneGeometry args={[0.014, 1, 14, 1, true]} /><meshBasicMaterial ref={mat} color="#4da3ff" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh ref={inner} visible={false}><coneGeometry args={[0.008, 1, 12, 1, true]} /><meshBasicMaterial ref={imat} color="#bfe0ff" transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <pointLight ref={light} position={[0, 0.25, 0]} distance={0.6} intensity={0} />
    </group>
  );
}

export function Thermometer({ position, tempC, min = 0, max = 110, len = 0.17 }: { position: [number, number, number]; tempC: number; min?: number; max?: number; len?: number }) {
  const f = Math.max(0.02, Math.min(1, (tempC - min) / (max - min)));
  return (
    <group position={position} rotation={[0, 0, 0.08]}>
      <mesh position={[0, len / 2, 0]}><cylinderGeometry args={[0.0035, 0.0035, len, 10]} />{glass(0.3)}</mesh>
      <mesh position={[0, 0.004, 0]}><sphereGeometry args={[0.0055, 10, 10]} /><meshStandardMaterial color="#d62828" /></mesh>
      <mesh position={[0, (len * 0.9 * f) / 2 + 0.004, 0]}><cylinderGeometry args={[0.0014, 0.0014, len * 0.9 * f, 8]} /><meshStandardMaterial color="#d62828" emissive="#5a0a0a" /></mesh>
    </group>
  );
}

export function ReagentBottle({ position, colour, label, lifted = false }: { position: [number, number, number]; colour: string; label: string; lifted?: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const ty = lifted ? 0.03 : 0;
    g.current.position.y += (ty - g.current.position.y) * (1 - Math.exp(-dt * 8));
  });
  const tex = useMemo(() => labelTexture([label], { w: 128, h: 64, size: 30, bg: "#fafafa" }), [label]);
  return (
    <group position={position}>
      <group ref={g}>
        <mesh position={[0, 0.045, 0]} castShadow><cylinderGeometry args={[0.027, 0.027, 0.09, 20]} />{glass(0.28)}</mesh>
        <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.0245, 0.0245, 0.058, 20]} /><meshPhysicalMaterial color={colour} transparent opacity={0.85} roughness={0.1} /></mesh>
        <mesh position={[0, 0.105, 0]}><cylinderGeometry args={[0.009, 0.019, 0.025, 12]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
        <mesh position={[0, 0.04, 0.0275]}><planeGeometry args={[0.04, 0.02]} /><meshBasicMaterial map={tex} /></mesh>
      </group>
    </group>
  );
}

/** A reagent drop that falls from (x, 0.3) into a tube each time `seq` changes. */
export function FallingDrop({ x, z, seq, colour = "#cfe8f5", bottom = 0.14 }: { x: number; z: number; seq: number; colour?: string; bottom?: number }) {
  const m = useRef<THREE.Mesh>(null);
  const t0 = useRef(-1);
  const last = useRef(seq);
  useFrame(({ clock }) => {
    if (seq !== last.current) { last.current = seq; t0.current = clock.elapsedTime; }
    const mesh = m.current;
    if (!mesh) return;
    const age = clock.elapsedTime - t0.current;
    if (t0.current < 0 || age > 0.5) { mesh.visible = false; return; }
    mesh.visible = true;
    const p = age / 0.5;
    mesh.position.set(x, 0.32 - p * p * (0.32 - bottom), z);
  });
  return <mesh ref={m} visible={false}><sphereGeometry args={[0.0042, 10, 10]} /><meshPhysicalMaterial color={colour} transparent opacity={0.9} roughness={0.05} /></mesh>;
}
