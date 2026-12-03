import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { flaskGlassGeometry, labelTexture } from "../glass";
import { glass, TestTube, Beaker, Bubbles, Bunsen, Thermometer, ReagentBottle, FallingDrop } from "./parts";
import type { StageSpec } from "./spec";

type Spec<K extends StageSpec["kind"]> = Extract<StageSpec, { kind: K }>;
const steel = <meshStandardMaterial color="#8d97a1" metalness={0.8} roughness={0.35} />;
const css = (c: string, fallback = "#dcecf4") => (c.startsWith("#") || c.startsWith("rgb") ? c : LIQ[c] ?? fallback);
export const LIQ: Record<string, string> = {
  colourless: "#dcecf4", blue: "#4a90d9", "deep blue": "#1f3f9a", "pale green": "#cfe6c7", "yellow-brown": "#c9a24a", yellow: "#e8d44d",
};
export const PPT: Record<string, string> = {
  white: "#f4f4f1", "pale blue": "#8fc1ec", green: "#6f9a63", "reddish-brown": "#8a3b1c", yellow: "#f2d33c", brown: "#7a4a22",
  "pale yellow": "#efe59a", "green-blue": "#4fa88f", "green-white": "#bfd9c0",
};

/* ---------------------------- generic tube rack ---------------------------- */

export function TubesStage({ s }: { s: Spec<"tubes"> }) {
  const n = Math.max(s.tubes.length, 3);
  const sp = 0.052;
  const x0 = -((n - 1) * sp) / 2;
  const w = n * sp + 0.04;
  const idx = s.tubes.findIndex((t) => t.id === s.active);
  const tx = (i: number) => x0 + i * sp;
  return (
    <group>
      <group position={[0, 0, 0.06]}>
        <mesh position={[0, 0.034, 0]} castShadow><boxGeometry args={[w, 0.008, 0.045]} /><meshStandardMaterial color="#8a5a2b" roughness={0.7} /></mesh>
        <mesh position={[0, 0.008, 0]}><boxGeometry args={[w, 0.008, 0.045]} /><meshStandardMaterial color="#8a5a2b" roughness={0.7} /></mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * (w / 2 - 0.004), 0.02, 0]}><boxGeometry args={[0.008, 0.032, 0.045]} /><meshStandardMaterial color="#8a5a2b" /></mesh>)}
      </group>
      {s.tubes.map((t, i) => (
        <group key={t.id}>
          <TestTube position={[tx(i), 0.04, 0.06]} liquid={css(t.liquid)} ppt={t.ppt ? PPT[t.ppt] ?? "#ddd" : null} active={t.id === s.active} label={t.label} r={0.0125} />
          {t.solid && <mesh position={[tx(i), 0.05, 0.06]}><boxGeometry args={[0.008, 0.012, 0.004]} /><meshStandardMaterial color={t.solid} metalness={0.5} roughness={0.5} /></mesh>}
          {t.bubbles ? <Bubbles origin={[tx(i), 0.05, 0.06]} height={0.07} rate={t.bubbles} size={0.0022} spread={0.004} count={10} /> : null}
        </group>
      ))}
      {s.bottles.map((b, i) => (
        <ReagentBottle key={i} position={[-((s.bottles.length - 1) * 0.075) / 2 + i * 0.075, 0, -0.17]} colour={b.colour} label={b.label} lifted={s.activeBottle === i} />
      ))}
      <FallingDrop x={idx >= 0 ? tx(idx) : 0} z={0.06} seq={s.dropSeq} bottom={0.15} />
    </group>
  );
}

/* ------------------------------- galvanic cell ------------------------------- */

const METAL_COL: Record<string, string> = { Mg: "#cfd3d6", Zn: "#aeb7bd", Fe: "#6b6f73", Pb: "#5b5e63", Cu: "#b5651d", Ag: "#d9dde0" };
const ION_COL: Record<string, string> = { Cu: "#4a90d9", Fe: "#cfe6c7" };

export function CellStage({ s }: { s: Spec<"cell"> }) {
  const tex = useMemo(() => labelTexture([`${s.volts.toFixed(2)} V`], { w: 160, h: 64, size: 34, bg: "#0b1a2b", fg: "#7bdcb5" }), [s.volts]);
  const bridge = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(-0.105, 0.04, 0.03), new THREE.Vector3(-0.105, 0.16, 0.03), new THREE.Vector3(0.105, 0.16, 0.03), new THREE.Vector3(0.105, 0.04, 0.03)], false, "catmullrom", 0.05), []);
  const wire = (from: [number, number, number], to: [number, number, number], col: string) => {
    const mid: [number, number, number] = [(from[0] + to[0]) / 2, 0.22, (from[2] + to[2]) / 2];
    return <mesh><tubeGeometry args={[new THREE.CatmullRomCurve3([new THREE.Vector3(...from), new THREE.Vector3(...mid), new THREE.Vector3(...to)]), 24, 0.002, 6]} /><meshStandardMaterial color={col} /></mesh>;
  };
  return (
    <group>
      <Beaker position={[-0.12, 0, 0.03]} liquid={ION_COL[s.a] ?? "#dcecf4"} r={0.05} h={0.09} level={0.75} opacity={0.55} />
      <Beaker position={[0.12, 0, 0.03]} liquid={ION_COL[s.b] ?? "#dcecf4"} r={0.05} h={0.09} level={0.75} opacity={0.55} />
      <mesh position={[-0.12, 0.085, 0.03]} castShadow><boxGeometry args={[0.02, 0.14, 0.004]} /><meshStandardMaterial color={METAL_COL[s.a] ?? "#aaa"} metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0.12, 0.085, 0.03]} castShadow><boxGeometry args={[0.02, 0.14, 0.004]} /><meshStandardMaterial color={METAL_COL[s.b] ?? "#aaa"} metalness={0.8} roughness={0.35} /></mesh>
      {s.bridge && (
        <>
          <mesh><tubeGeometry args={[bridge, 40, 0.008, 10]} />{glass(0.3)}</mesh>
          <mesh position={[-0.105, 0.045, 0.03]}><cylinderGeometry args={[0.0075, 0.0075, 0.02, 10]} /><meshStandardMaterial color="#f5f1e8" /></mesh>
          <mesh position={[0.105, 0.045, 0.03]}><cylinderGeometry args={[0.0075, 0.0075, 0.02, 10]} /><meshStandardMaterial color="#f5f1e8" /></mesh>
        </>
      )}
      <group position={[0, 0, -0.1]}>
        <mesh position={[0, 0.03, 0]} castShadow><boxGeometry args={[0.12, 0.06, 0.08]} /><meshStandardMaterial color="#2f3a46" roughness={0.5} /></mesh>
        <mesh position={[0, 0.038, 0.0405]}><planeGeometry args={[0.08, 0.032]} /><meshBasicMaterial map={tex} /></mesh>
      </group>
      {wire([-0.12, 0.155, 0.03], [-0.04, 0.045, -0.055], "#111")}
      {wire([0.12, 0.155, 0.03], [0.04, 0.045, -0.055], "#c0392b")}
    </group>
  );
}

/* ---------------------------- filtration and crystals ---------------------------- */

export function FilterStage({ s }: { s: Spec<"filter"> }) {
  const flaskGeo = useMemo(() => flaskGlassGeometry(), []);
  const crystals = Math.max(0, Math.min(1, s.crystals));
  const pts = useMemo(() => Array.from({ length: 24 }, (_, i) => [Math.cos(i * 2.4) * 0.03 * Math.sqrt(i / 24), Math.sin(i * 2.4) * 0.03 * Math.sqrt(i / 24)] as const), []);
  return (
    <group>
      <mesh position={[0.14, 0.12, -0.04]}><cylinderGeometry args={[0.005, 0.005, 0.24, 10]} />{steel}</mesh>
      <mesh position={[0.14, 0.01, -0.04]}><boxGeometry args={[0.1, 0.02, 0.08]} />{steel}</mesh>
      <mesh position={[0.07, 0.2, -0.04]}><boxGeometry args={[0.14, 0.005, 0.005]} />{steel}</mesh>
      <mesh position={[0, 0.2, -0.04]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.04, 0.003, 8, 24]} />{steel}</mesh>
      <group position={[0, 0.04, -0.04]} scale={0.55}><mesh geometry={flaskGeo} castShadow>{glass(0.25)}</mesh>
        {s.filtrateFrac > 0 && <mesh position={[0, 0.002 + s.filtrateFrac * 0.04, 0]}><cylinderGeometry args={[0.075, 0.082, 0.004 + s.filtrateFrac * 0.08, 24]} /><meshPhysicalMaterial color="#d6e9f2" transparent opacity={0.7} /></mesh>}
      </group>
      <group position={[0, 0.2, -0.04]}>
        <mesh position={[0, -0.025, 0]}><coneGeometry args={[0.048, 0.07, 28, 1, true]} />{glass(0.28)}</mesh>
        <mesh position={[0, -0.022, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.042, 0.062, 28, 1, true]} /><meshStandardMaterial color="#f8f6ef" side={THREE.DoubleSide} roughness={1} /></mesh>
        {s.filtered && <mesh position={[0, -0.046, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.03, 0.03, 20]} /><meshStandardMaterial color="#c9a86a" roughness={1} /></mesh>}
      </group>
      {s.mixed && !s.filtered && <Beaker position={[0.2, 0, 0.05]} liquid="#c9b27c" r={0.045} h={0.09} level={0.6} opacity={0.85} />}
      <group position={[-0.14, 0, 0.03]}>
        <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[0.045, 0.03, 0.024, 24]} /><meshStandardMaterial color="#f3f0e8" roughness={0.7} /></mesh>
        {s.dishLevel > 0 && <mesh position={[0, 0.024, 0]}><cylinderGeometry args={[0.038, 0.038, 0.002, 24]} /><meshPhysicalMaterial color="#d6e9f2" transparent opacity={0.8} /></mesh>}
        {crystals > 0 && pts.slice(0, Math.max(3, Math.round(crystals * 24))).map((p, i) => <mesh key={i} position={[p[0], 0.027, p[1]]} rotation={[i, i * 2, 0]}><boxGeometry args={[0.005, 0.005, 0.005]} /><meshStandardMaterial color="#fafafa" roughness={0.3} /></mesh>)}
      </group>
    </group>
  );
}

/* ----------------------------------- crucible ----------------------------------- */

export function CrucibleStage({ s }: { s: Spec<"crucible"> }) {
  const col = useMemo(() => new THREE.Color("#f4f4f2").lerp(new THREE.Color("#2f6fe0"), Math.max(0, Math.min(1, s.waterLeft))), [s.waterLeft]);
  return (
    <group>
      <Bunsen position={[0, 0, 0.03]} power={s.power} />
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return <mesh key={i} position={[Math.cos(a) * 0.075, 0.085, 0.03 + Math.sin(a) * 0.075]} rotation={[Math.sin(a) * 0.13, 0, -Math.cos(a) * 0.13]}><cylinderGeometry args={[0.004, 0.004, 0.18, 8]} />{steel}</mesh>;
      })}
      <mesh position={[0, 0.175, 0.03]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.07, 0.004, 8, 3]} />{steel}</mesh>
      <group position={[0, 0.19, 0.03]}>
        <mesh position={[0, 0.015, 0]} castShadow><cylinderGeometry args={[0.03, 0.02, 0.03, 24, 1, true]} /><meshStandardMaterial color="#efe9dc" roughness={0.8} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0.001, 0]}><cylinderGeometry args={[0.02, 0.02, 0.003, 24]} /><meshStandardMaterial color="#efe9dc" /></mesh>
        <mesh position={[0, 0.011, 0]}><cylinderGeometry args={[0.026, 0.019, 0.014, 24]} /><meshStandardMaterial color={col} roughness={0.9} /></mesh>
      </group>
      <Bubbles origin={[0, 0.215, 0.03]} height={0.06} rate={s.power > 0 && s.waterLeft > 0.1 ? 0.5 : 0} size={0.003} colour="#ffffff" spread={0.02} count={10} />
    </group>
  );
}

/* ---------------------------------- water bath ---------------------------------- */

export function BathStage({ s }: { s: Spec<"bath"> }) {
  const pts = useMemo(() => Array.from({ length: 30 }, (_, i) => [Math.cos(i * 2.4) * 0.009 * Math.sqrt(i / 30), (i % 6) * 0.008 + 0.02, Math.sin(i * 2.4) * 0.009 * Math.sqrt(i / 30)] as const), []);
  return (
    <group>
      <Beaker position={[0, 0, 0.03]} liquid="#cfe6f3" r={0.07} h={0.12} level={0.8} opacity={0.4} />
      <group position={[0, 0.03, 0.03]}>
        <TestTube position={[0, 0, 0]} liquid="#e2eef5" level={0.6} r={0.016} h={0.15} />
        {s.state === "undissolved" && <mesh position={[0, 0.022, 0]}><cylinderGeometry args={[0.013, 0.013, 0.02, 14]} /><meshStandardMaterial color="#f7f7f5" /></mesh>}
        {s.state === "crystals" && pts.map((p, i) => <mesh key={i} position={[p[0], p[1] + 0.02, p[2]]} rotation={[i, i * 3, 0]}><boxGeometry args={[0.004, 0.004, 0.004]} /><meshStandardMaterial color="#fafafa" roughness={0.3} /></mesh>)}
      </group>
      <Thermometer position={[0.045, 0.012, 0.045]} tempC={s.tempC} len={0.19} />
      <Bubbles origin={[0, 0.03, 0.03]} height={0.08} rate={s.tempC > 97 ? 0.8 : 0} size={0.003} spread={0.05} />
    </group>
  );
}

/* ---------------------------- volumetric flask and balance ---------------------------- */

export function VFlaskStage({ s }: { s: Spec<"vflask"> }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI * 0.92; pts.push(new THREE.Vector2(0.06 * Math.cos(a), 0.06 + 0.06 * Math.sin(a))); }
    pts.push(new THREE.Vector2(0.011, 0.14), new THREE.Vector2(0.011, 0.3));
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  const level = Math.max(0, Math.min(1.04, s.frac));
  const yTop = level <= 0 ? 0 : level <= 0.78 ? (level / 0.78) * 0.115 + 0.004 : 0.119 + ((level - 0.78) / 0.22) * 0.112;
  const liqGeo = useMemo(() => {
    if (yTop < 0.006) return null;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI * 0.92; const y = 0.06 + 0.056 * Math.sin(a); if (y <= yTop) pts.push(new THREE.Vector2(0.056 * Math.cos(a), y)); }
    if (yTop > 0.14) pts.push(new THREE.Vector2(0.0095, 0.14));
    pts.push(new THREE.Vector2(yTop > 0.119 ? 0.0095 : 0.05, yTop), new THREE.Vector2(0.0005, yTop));
    return new THREE.LatheGeometry(pts, 32);
  }, [yTop]);
  const gramTex = useMemo(() => labelTexture([s.grams === null ? "0.00 g" : `${s.grams.toFixed(2)} g`], { w: 160, h: 64, size: 34, bg: "#0b1a2b", fg: "#7bdcb5" }), [s.grams]);
  return (
    <group>
      <group position={[0.02, 0, 0.03]}>
        <mesh geometry={geo} castShadow>{glass(0.2)}</mesh>
        {liqGeo && <mesh geometry={liqGeo}><meshPhysicalMaterial color={s.overshoot ? "#9fc3dd" : "#8ec2ea"} transparent opacity={0.7} roughness={0.08} /></mesh>}
        <mesh position={[0, 0.231, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.0125, 0.0007, 6, 24]} /><meshBasicMaterial color="#e63946" /></mesh>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.013, 0.011, 0.02, 12]} />{glass(0.3)}</mesh>
      </group>
      <group position={[-0.19, 0, 0.04]}>
        <mesh position={[0, 0.02, 0]} castShadow><boxGeometry args={[0.13, 0.04, 0.11]} /><meshStandardMaterial color="#d9dee3" roughness={0.5} /></mesh>
        <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.045, 0.045, 0.006, 24]} />{steel}</mesh>
        {s.grams !== null && <mesh position={[0, 0.054, 0]}><cylinderGeometry args={[0.012, 0.016, 0.012, 14]} /><meshStandardMaterial color="#f8f8f6" roughness={0.9} /></mesh>}
        <mesh position={[0, 0.02, 0.0555]}><planeGeometry args={[0.07, 0.028]} /><meshBasicMaterial map={gramTex} /></mesh>
      </group>
      {s.beaker > 0 && <Beaker position={[0.17, 0, 0.04]} liquid="#d6e9f2" r={0.04} h={0.09} level={s.beaker} opacity={0.5} />}
    </group>
  );
}

/* ------------------------------ burette titration ------------------------------ */

export function TitrStage({ s }: { s: Spec<"titr"> }) {
  const flaskGeo = useMemo(() => flaskGlassGeometry(), []);
  const L = 0.4, top = 0.58, bot = top - L;
  const drop = useRef<THREE.Mesh>(null);
  const t0 = useRef(-1);
  const last = useRef(s.seq);
  useFrame(({ clock }) => {
    if (s.seq !== last.current) { last.current = s.seq; t0.current = clock.elapsedTime; }
    const m = drop.current;
    if (!m) return;
    const age = clock.elapsedTime - t0.current;
    if (t0.current < 0 || age > 0.45) { m.visible = false; return; }
    m.visible = true;
    const p = age / 0.45;
    m.position.y = bot - 0.02 - p * p * (bot - 0.02 - 0.12);
  });
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const target = useRef(new THREE.Color(s.flaskColour));
  useEffect(() => { target.current.set(s.flaskColour); }, [s.flaskColour]);
  useFrame((_, dt) => { mat.current?.color.lerp(target.current, 1 - Math.exp(-dt * 6)); });
  const fill = Math.max(0, Math.min(1, s.fill));
  return (
    <group>
      <mesh position={[0.12, 0.2, -0.03]}><cylinderGeometry args={[0.005, 0.005, 0.74, 10]} />{steel}</mesh>
      <mesh position={[0.12, 0.012, -0.03]}><boxGeometry args={[0.2, 0.024, 0.14]} />{steel}</mesh>
      <mesh position={[0.065, 0.47, -0.03]}><boxGeometry args={[0.11, 0.008, 0.008]} />{steel}</mesh>
      <group position={[0, 0, 0]}>
        <mesh position={[0, (top + bot) / 2, 0]}><cylinderGeometry args={[0.0125, 0.0125, L, 24, 1, true]} />{glass(0.22)}</mesh>
        {fill > 0.005 && <mesh position={[0, bot + (fill * L) / 2, 0]}><cylinderGeometry args={[0.0105, 0.0105, fill * L, 24]} /><meshPhysicalMaterial color={s.burColour} transparent opacity={0.75} roughness={0.1} /></mesh>}
        {Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[0.0135, top - (i / 10) * L, 0]}><boxGeometry args={[0.012, 0.0008, 0.0008]} /><meshBasicMaterial color="#0b1a2b" /></mesh>)}
        <mesh position={[0, bot - 0.012, 0]}><cylinderGeometry args={[0.0035, 0.0015, 0.04, 10]} />{glass(0.3)}</mesh>
        <mesh position={[0.012, bot - 0.014, 0.012]} rotation={[0, 0, 0]}><boxGeometry args={[0.03, 0.006, 0.006]} /><meshStandardMaterial color="#e8503a" /></mesh>
      </group>
      <mesh ref={drop} visible={false}><sphereGeometry args={[0.0042, 10, 10]} /><meshPhysicalMaterial color={s.burColour} transparent opacity={0.85} /></mesh>
      <mesh position={[0, 0.003, 0]}><boxGeometry args={[0.2, 0.006, 0.2]} /><meshStandardMaterial color="#fafafa" roughness={0.5} /></mesh>
      <group position={[0, 0.007, 0]} scale={0.65}>
        <mesh geometry={flaskGeo} castShadow>{glass(0.22)}</mesh>
        {s.flaskLevel > 0 && <mesh position={[0, 0.003 + s.flaskLevel * 0.045, 0]}><cylinderGeometry args={[0.06 + 0.02 * (1 - s.flaskLevel), 0.082, 0.006 + s.flaskLevel * 0.09, 28]} /><meshPhysicalMaterial ref={mat} color={s.flaskColour} transparent opacity={0.78} roughness={0.08} /></mesh>}
      </group>
    </group>
  );
}

/* ------------------------------------ rates ------------------------------------ */

function crossTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f7f7f4"; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#111"; g.lineWidth = 14; g.beginPath(); g.moveTo(34, 34); g.lineTo(94, 94); g.moveTo(94, 34); g.lineTo(34, 94); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function RateStage({ s }: { s: Spec<"rate"> }) {
  const flaskGeo = useMemo(() => flaskGlassGeometry(), []);
  const cross = useMemo(crossTexture, []);
  const liq = useRef<THREE.MeshPhysicalMaterial>(null);
  const plunger = useRef<THREE.Group>(null);
  const born = useRef(0);
  const prog = useRef(0);
  useEffect(() => { born.current = performance.now(); prog.current = 0; }, [s.seq]);
  useFrame(() => {
    const p = s.seq === 0 ? 0 : Math.min(1, (performance.now() - born.current) / 3200);
    if (liq.current) liq.current.opacity = s.mode === "cross" ? 0.35 + 0.63 * p : 0.6;
    if (liq.current && s.mode === "cross") liq.current.color.set(new THREE.Color("#e6eef2").lerp(new THREE.Color("#f3efc4"), p));
    if (plunger.current) plunger.current.position.x = 0.02 + p * s.volFrac * 0.11;
    prog.current = p;
  });
  return (
    <group>
      {s.mode === "cross" ? (
        <>
          <mesh position={[0, 0.002, 0.03]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.16, 0.16]} /><meshBasicMaterial map={cross} /></mesh>
          <group position={[0, 0.004, 0.03]} scale={0.7}>
            <mesh geometry={flaskGeo} castShadow>{glass(0.2)}</mesh>
            <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.06, 0.08, 0.075, 28]} /><meshPhysicalMaterial ref={liq} color="#e6eef2" transparent opacity={0.35} roughness={0.15} /></mesh>
          </group>
        </>
      ) : (
        <>
          <group position={[-0.1, 0.004, 0.03]} scale={0.6}>
            <mesh geometry={flaskGeo} castShadow>{glass(0.22)}</mesh>
            <mesh position={[0, 0.032, 0]}><cylinderGeometry args={[0.065, 0.078, 0.06, 24]} /><meshPhysicalMaterial ref={liq} color="#dbe9f6" transparent opacity={0.6} /></mesh>
            <mesh position={[0, 0.016, 0]}><boxGeometry args={[s.powder ? 0.07 : 0.03, 0.008, 0.03]} /><meshStandardMaterial color={s.powder ? "#e9e6dc" : "#cfcabb"} roughness={1} /></mesh>
            <mesh position={[0, 0.222, 0]}><cylinderGeometry args={[0.03, 0.025, 0.03, 16]} /><meshStandardMaterial color="#8b3a1e" roughness={0.8} /></mesh>
          </group>
          <mesh><tubeGeometry args={[new THREE.CatmullRomCurve3([new THREE.Vector3(-0.1, 0.15, 0.03), new THREE.Vector3(-0.1, 0.19, 0.03), new THREE.Vector3(-0.04, 0.19, 0.03), new THREE.Vector3(0.0, 0.07, 0.03)]), 30, 0.003, 8]} />{glass(0.4)}</mesh>
          <group position={[0.02, 0.06, 0.03]} rotation={[0, 0, -Math.PI / 2]}>
            <mesh position={[0.065, 0, 0]}><cylinderGeometry args={[0.018, 0.018, 0.13, 20, 1, true]} />{glass(0.25)}</mesh>
          </group>
          <group ref={plunger} position={[0.02, 0.06, 0.03]}>
            <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.016, 0.016, 0.012, 16]} /><meshStandardMaterial color="#222" /></mesh>
            <mesh position={[0.07, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.003, 0.003, 0.14, 8]} />{steel}</mesh>
          </group>
          <Bubbles origin={[-0.1, 0.014, 0.03]} height={0.03} rate={0.6} size={0.002} spread={0.01} count={8} />
        </>
      )}
    </group>
  );
}

/* ---------------------------------- reflux ---------------------------------- */

export function RefluxStage({ s }: { s: Spec<"reflux"> }) {
  return (
    <group>
      <mesh position={[0.13, 0.2, -0.03]}><cylinderGeometry args={[0.005, 0.005, 0.42, 10]} />{steel}</mesh>
      <mesh position={[0.13, 0.012, -0.03]}><boxGeometry args={[0.16, 0.024, 0.12]} />{steel}</mesh>
      <mesh position={[0.065, 0.14, -0.03]}><boxGeometry args={[0.13, 0.006, 0.006]} />{steel}</mesh>
      <mesh position={[0, 0.03, 0.0]}><cylinderGeometry args={[0.065, 0.07, 0.05, 24]} /><meshStandardMaterial color="#2f3a46" roughness={0.6} /></mesh>
      <mesh position={[0, 0.068, 0]} castShadow><sphereGeometry args={[0.052, 28, 20]} />{glass(0.22)}</mesh>
      <mesh position={[0, 0.058, 0]}><sphereGeometry args={[0.046, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshPhysicalMaterial color={s.ester > 0.05 ? "#f2e8c4" : "#e8f0f4"} transparent opacity={0.65} /></mesh>
      <mesh position={[0, 0.145, 0]}><cylinderGeometry args={[0.012, 0.012, 0.1, 16, 1, true]} />{glass(0.25)}</mesh>
      <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.012, 0.012, 0.22, 16, 1, true]} />{glass(0.3)}</mesh>
      <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.02, 0.02, 0.2, 20, 1, true]} /><meshPhysicalMaterial color="#8ec2ea" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <Bubbles origin={[0, 0.07, 0]} height={0.05} rate={s.running ? 0.9 : 0} size={0.003} spread={0.03} />
      <Bubbles origin={[0, 0.2, 0]} height={0.12} rate={s.running ? 0.35 : 0} size={0.0022} spread={0.004} count={8} colour="#dfeaf0" />
      <mesh position={[-0.04, 0.38, 0]} rotation={[0, 0, 0.9]}><cylinderGeometry args={[0.003, 0.003, 0.09, 8]} /><meshStandardMaterial color="#2a5fa8" /></mesh>
      <mesh position={[0.04, 0.2, 0.0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.003, 0.003, 0.09, 8]} /><meshStandardMaterial color="#2a5fa8" /></mesh>
      <ReagentBottle position={[-0.17, 0, 0.02]} colour="#e8f3f9" label="EtOH" />
      <ReagentBottle position={[-0.17, 0, -0.07]} colour="#e8f3f9" label="CH₃COOH" />
    </group>
  );
}
