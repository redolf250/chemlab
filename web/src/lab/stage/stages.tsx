import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { CameraControls, Environment, Lightformer } from "@react-three/drei";
import { Room } from "../Room";
import { flaskGlassGeometry, labelTexture } from "../glass";
import { glass, TestTube, Beaker, Bubbles, Bunsen, Thermometer, ReagentBottle, FallingDrop } from "./parts";
import type { StageSpec } from "./spec";
import { TubesStage, CellStage, FilterStage, CrucibleStage, BathStage, VFlaskStage, TitrStage, RateStage, RefluxStage } from "./stages2";

type Spec<K extends StageSpec["kind"]> = Extract<StageSpec, { kind: K }>;
const steel = <meshStandardMaterial color="#8d97a1" metalness={0.8} roughness={0.35} />;

const CAMS: Record<StageSpec["kind"], [number, number, number, number, number, number]> = {
  qual: [0.05, 0.36, 0.5, 0, 0.05, -0.02],
  tubes: [0.05, 0.36, 0.5, 0, 0.05, -0.02],
  flame: [0.06, 0.34, 0.58, 0, 0.1, 0],
  cup: [0.06, 0.32, 0.55, 0, 0.06, 0],
  electro: [0.06, 0.38, 0.85, 0, 0.12, 0.03],
  gas: [0.0, 0.34, 0.72, 0, 0.09, 0.02],
  heat: [0.05, 0.4, 0.95, 0, 0.17, 0.03],
  cell: [0.04, 0.34, 0.7, 0, 0.08, 0],
  filter: [0.04, 0.34, 0.72, 0.02, 0.1, 0],
  crucible: [0.05, 0.36, 0.7, 0, 0.14, 0.03],
  bath: [0.05, 0.34, 0.62, 0, 0.08, 0.03],
  vflask: [0.04, 0.4, 0.78, 0, 0.12, 0.03],
  titr: [0.06, 0.48, 1.0, 0.03, 0.27, 0],
  rate: [0.03, 0.3, 0.6, 0, 0.06, 0.03],
  reflux: [0.04, 0.4, 0.85, 0, 0.17, 0],
};

function Rig({ kind, zoom }: { kind: StageSpec["kind"]; zoom: number }) {
  const ref = useRef<CameraControls>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.mouseButtons.wheel = 0 as never; // keep the page scrollable
    c.touches.two = 0 as never;
    const v = CAMS[kind];
    c.setLookAt(v[0] * zoom, v[1] * zoom, v[2] * zoom, v[3], v[4], v[5], false);
  }, [kind, zoom]);
  return <CameraControls ref={ref} makeDefault minDistance={0.25} maxDistance={1.6} maxPolarAngle={Math.PI / 2.05} smoothTime={0.2} />;
}

function Rack({ n }: { n: number }) {
  const w = Math.max(0.1, n * 0.056 + 0.04);
  return (
    <group position={[0, 0, 0.06]}>
      <mesh position={[0, 0.034, 0]} castShadow><boxGeometry args={[w, 0.008, 0.045]} /><meshStandardMaterial color="#8a5a2b" roughness={0.7} /></mesh>
      <mesh position={[0, 0.008, 0]}><boxGeometry args={[w, 0.008, 0.045]} /><meshStandardMaterial color="#8a5a2b" roughness={0.7} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * (w / 2 - 0.004), 0.02, 0]}><boxGeometry args={[0.008, 0.032, 0.045]} /><meshStandardMaterial color="#8a5a2b" /></mesh>)}
    </group>
  );
}

const LIQ: Record<string, string> = {
  colourless: "#dcecf4", blue: "#4a90d9", "deep blue": "#1f3f9a", "pale green": "#cfe6c7", "yellow-brown": "#c9a24a", yellow: "#e8d44d",
};
const PPT: Record<string, string> = { white: "#f4f4f1", "pale blue": "#8fc1ec", green: "#6f9a63", "reddish-brown": "#8a3b1c" };
const REAGENTS: [string, string, string][] = [
  ["NaOH", "NaOH", "#dbe9f6"], ["NH3", "NH₃", "#dbe9f6"], ["NaCl", "NaCl", "#dbe9f6"],
  ["dilute HCl", "HCl", "#e8f3f9"], ["acidified BaCl2", "BaCl₂", "#e8f3f9"], ["acidified AgNO3", "AgNO₃", "#e8f3f9"], ["NaOH + Al foil (warm)", "NaOH+Al", "#dbe9f6"],
];

function QualStage({ s }: { s: Spec<"qual"> }) {
  const n = Math.max(s.tubes.length, 3);
  const x0 = -((n - 1) * 0.056) / 2;
  const activeIdx = s.tubes.findIndex((t) => t.id === s.active);
  const tubeX = (i: number) => x0 + i * 0.056;
  return (
    <group>
      <Rack n={n} />
      {s.tubes.map((t, i) => (
        <TestTube key={t.id} position={[tubeX(i), 0.04, 0.06]} liquid={LIQ[t.liquid] ?? LIQ["colourless"]!} ppt={t.ppt ? PPT[t.ppt] ?? "#ddd" : null} active={t.id === s.active} label={String(i + 1)} />
      ))}
      {REAGENTS.map(([key, label, col], i) => (
        <ReagentBottle key={key} position={[-0.225 + i * 0.075, 0, -0.17]} colour={col} label={label} lifted={s.reagent === key} />
      ))}
      <FallingDrop x={activeIdx >= 0 ? tubeX(activeIdx) : 0} z={0.06} seq={s.dropSeq} bottom={0.15} />
    </group>
  );
}

/* ------------------------------- electrolysis ------------------------------- */

function InvertedTube({ x, z, gasFrac }: { x: number; z: number; gasFrac: number }) {
  const h = 0.16, r = 0.016, y0 = 0.12;
  const gh = Math.max(0, Math.min(1, gasFrac)) * h;
  return (
    <group position={[x, y0, z]}>
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r, h, 20, 1, true]} />{glass(0.25)}</mesh>
      <mesh position={[0, h, 0]}><sphereGeometry args={[r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />{glass(0.25)}</mesh>
      <mesh position={[0, (h - gh) / 2, 0]}><cylinderGeometry args={[r * 0.92, r * 0.92, Math.max(0.001, h - gh), 20]} /><meshPhysicalMaterial color="#cfe8f5" transparent opacity={0.5} /></mesh>
    </group>
  );
}

function ElectroStage({ s }: { s: Spec<"electro"> }) {
  const acidic = s.electrolyte === "CuSO4";
  const liquid = useMemo(() => (acidic ? new THREE.Color("#4a90d9").lerp(new THREE.Color("#dcecf4"), Math.min(1, s.fade)).getStyle() : "#dcecf4"), [acidic, s.fade]);
  const eCol = (copper: boolean, plated: boolean) => (copper || plated ? "#b5651d" : "#2b2b2b");
  const cathodeCol = s.cathodeCu ? "#b5651d" : eCol(s.electrodes === "copper", false);
  const anodeScale = s.anodeCu ? 1 - 0.25 * Math.min(1, s.secs / 900) : 1;
  const wire = (from: [number, number, number], to: [number, number, number], col: string) => {
    const mid: [number, number, number] = [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 0.07, (from[2] + to[2]) / 2];
    return <mesh><tubeGeometry args={[new THREE.CatmullRomCurve3([new THREE.Vector3(...from), new THREE.Vector3(...mid), new THREE.Vector3(...to)]), 24, 0.0022, 6]} /><meshStandardMaterial color={col} /></mesh>;
  };
  const ampTex = useMemo(() => labelTexture([`${s.amps.toFixed(1)} A`], { w: 128, h: 64, size: 36, bg: "#0b1a2b", fg: "#7bdcb5" }), [s.amps]);
  const rate = s.running ? s.amps / 1.5 : 0;
  return (
    <group>
      <Beaker position={[0, 0, 0.03]} liquid={liquid} r={0.065} h={0.11} level={0.78} opacity={0.6} />
      <mesh position={[-0.03, 0.115, 0.03]} castShadow><cylinderGeometry args={[0.0055, 0.0055, 0.22, 12]} /><meshStandardMaterial color={cathodeCol} metalness={s.electrodes === "copper" || s.cathodeCu ? 0.6 : 0.1} roughness={0.5} /></mesh>
      <mesh position={[0.03, 0.115, 0.03]} scale={[anodeScale, 1, anodeScale]} castShadow><cylinderGeometry args={[0.0055, 0.0055, 0.22, 12]} /><meshStandardMaterial color={eCol(s.electrodes === "copper", false)} metalness={s.electrodes === "copper" ? 0.6 : 0.1} roughness={0.5} /></mesh>
      <InvertedTube x={-0.03} z={0.03} gasFrac={s.cathodeGasCm3 / 80} />
      <InvertedTube x={0.03} z={0.03} gasFrac={s.anodeGasCm3 / 80} />
      <Bubbles origin={[-0.03, 0.025, 0.03]} height={0.07} rate={s.cathodeGasCm3 > 0 || s.running ? rate : 0} size={0.003} />
      <Bubbles origin={[0.03, 0.025, 0.03]} height={0.07} rate={s.anodeGasCm3 > 0 || (s.running && s.electrodes === "carbon") ? rate : 0} size={0.003} />
      <group position={[0.2, 0, 0.0]}>
        <mesh position={[0, 0.03, 0]} castShadow><boxGeometry args={[0.1, 0.06, 0.09]} /><meshStandardMaterial color="#2f3a46" roughness={0.5} /></mesh>
        <mesh position={[0, 0.036, 0.0455]}><planeGeometry args={[0.05, 0.025]} /><meshBasicMaterial map={ampTex} /></mesh>
        <mesh position={[-0.025, 0.012, 0.0455]}><cylinderGeometry args={[0.005, 0.005, 0.004, 10]} /><meshStandardMaterial color="#111" /></mesh>
        <mesh position={[0.025, 0.012, 0.0455]}><cylinderGeometry args={[0.005, 0.005, 0.004, 10]} /><meshStandardMaterial color="#c0392b" /></mesh>
      </group>
      {wire([-0.03, 0.225, 0.03], [0.175, 0.012, 0.047], "#111")}
      {wire([0.03, 0.225, 0.03], [0.225, 0.012, 0.047], "#c0392b")}
    </group>
  );
}

/* ----------------------------------- gases ----------------------------------- */

const GAS_TINT: Record<string, string> = { Cl2: "#cfe27a" };
function GasStage({ s }: { s: Spec<"gas"> }) {
  const flaskGeo = useMemo(() => flaskGlassGeometry(), []);
  const frac = Math.min(1, s.collectedCm3 / 100);
  const tint = s.gasId ? GAS_TINT[s.gasId] ?? "#e9f6ff" : "#e9f6ff";
  const tubePath = useMemo(() => {
    const start = new THREE.Vector3(-0.2, 0.17, 0.02);
    const pts = [start, new THREE.Vector3(-0.2, 0.26, 0.02), new THREE.Vector3(-0.12, 0.3, 0.02)];
    if (s.method === "over water") pts.push(new THREE.Vector3(0.0, 0.3, 0.02), new THREE.Vector3(0.1, 0.22, 0.02), new THREE.Vector3(0.12, 0.03, 0.02));
    else if (s.method === "downward delivery") pts.push(new THREE.Vector3(0.05, 0.3, 0.02), new THREE.Vector3(0.15, 0.3, 0.02), new THREE.Vector3(0.15, 0.04, 0.02));
    else pts.push(new THREE.Vector3(0.05, 0.3, 0.02), new THREE.Vector3(0.15, 0.2, 0.02), new THREE.Vector3(0.15, 0.17, 0.02));
    return new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.2);
  }, [s.method]);
  const h = 0.15, r = 0.032;
  const gasH = frac * h;
  const jar = (upright: boolean, y: number) => (
    <group position={[0.14, y, 0.02]}>
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r, h, 24, 1, true]} />{glass(0.22)}</mesh>
      {frac > 0 && (
        <mesh position={[0, upright ? gasH / 2 : h - gasH / 2, 0]}><cylinderGeometry args={[r * 0.95, r * 0.95, Math.max(0.002, gasH), 24]} /><meshPhysicalMaterial color={tint} transparent opacity={0.28} depthWrite={false} /></mesh>
      )}
    </group>
  );
  return (
    <group>
      <Bunsen position={[-0.2, 0, 0.02]} power={s.heated ? 300 : 0} />
      <mesh position={[-0.2, 0.067, 0.02]}><boxGeometry args={[0.1, 0.004, 0.1]} /><meshStandardMaterial color="#9aa6b0" metalness={0.7} roughness={0.5} /></mesh>
      <group position={[-0.2, 0.072, 0.02]} scale={0.55}>
        <mesh geometry={flaskGeo} castShadow>{glass(0.25)}</mesh>
        {s.produced && <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.07, 0.078, 0.06, 24]} /><meshPhysicalMaterial color="#dbe9f6" transparent opacity={0.6} /></mesh>}
        <mesh position={[0, 0.222, 0]}><cylinderGeometry args={[0.03, 0.025, 0.03, 16]} /><meshStandardMaterial color="#8b3a1e" roughness={0.8} /></mesh>
      </group>
      <Bubbles origin={[-0.2, 0.09, 0.02]} height={0.04} rate={s.produced ? 0.7 : 0} size={0.003} />
      <mesh><tubeGeometry args={[tubePath, 60, 0.0035, 8]} />{glass(0.35)}</mesh>
      {s.method === "over water" && (
        <>
          <Beaker position={[0.12, 0, 0.02]} liquid="#cfe8f5" r={0.085} h={0.07} level={0.75} opacity={0.35} />
          <mesh position={[0.12, 0.03, 0.02]}><cylinderGeometry args={[0.04, 0.04, 0.004, 20]} /><meshStandardMaterial color="#9aa6b0" /></mesh>
          <group position={[0.0, 0.0, 0]}>
            <group position={[0.12, 0.034, 0.02]}>
              <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r, h, 24, 1, true]} />{glass(0.22)}</mesh>
              <mesh position={[0, h, 0]}><sphereGeometry args={[r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />{glass(0.22)}</mesh>
              <mesh position={[0, (h - gasH) / 2, 0]}><cylinderGeometry args={[r * 0.95, r * 0.95, Math.max(0.001, h - gasH), 24]} /><meshPhysicalMaterial color="#cfe8f5" transparent opacity={0.45} /></mesh>
              {frac > 0 && <mesh position={[0, h - gasH / 2, 0]}><cylinderGeometry args={[r * 0.95, r * 0.95, Math.max(0.001, gasH), 24]} /><meshPhysicalMaterial color={tint} transparent opacity={0.25} depthWrite={false} /></mesh>}
            </group>
          </group>
          <Bubbles origin={[0.12, 0.045, 0.02]} height={0.1} rate={s.produced && frac < 0.99 ? 0.8 : 0} size={0.0028} spread={0.004} />
        </>
      )}
      {s.method === "downward delivery" && jar(true, 0)}
      {s.method === "upward delivery" && <group position={[0, 0.015, 0]}>{jar(false, 0.0)}</group>}
    </group>
  );
}

/* ------------------------------ heating and calorimetry ------------------------------ */

function HeatStage({ s }: { s: Spec<"heat"> }) {
  const level = Math.max(0.1, (s.massG / 200) * 0.7);
  const boil = s.tempC >= 99;
  return (
    <group>
      <Bunsen position={[0, 0, 0.03]} power={s.power} />
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return <mesh key={i} position={[Math.cos(a) * 0.085, 0.11, 0.03 + Math.sin(a) * 0.085]} rotation={[Math.sin(a) * 0.13, 0, -Math.cos(a) * 0.13]}><cylinderGeometry args={[0.004, 0.004, 0.23, 8]} />{steel}</mesh>;
      })}
      <mesh position={[0, 0.225, 0.03]}><torusGeometry args={[0.092, 0.004, 8, 32]} />{steel}</mesh>
      <mesh position={[0, 0.222, 0.03]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.09, 24]} /><meshStandardMaterial color="#7d868e" wireframe /></mesh>
      <Beaker position={[0, 0.228, 0.03]} liquid={boil ? "#e4f3fa" : "#cfe6f3"} r={0.065} h={0.11} level={level} opacity={0.5} />
      <Thermometer position={[0.03, 0.234, 0.04]} tempC={s.tempC} />
      <Bubbles origin={[0, 0.236, 0.03]} height={0.07 * level / 0.7} rate={boil ? 1 : s.tempC > 70 ? 0.15 : 0} size={0.003} spread={0.04} count={22} />
    </group>
  );
}

function CupStage({ s }: { s: Spec<"cup"> }) {
  return (
    <group>
      <Beaker position={[0, 0, 0.03]} liquid="#e3eff5" r={0.045} h={0.1} level={s.mixed ? 0.75 : 0.5} opaqueWall opacity={0.9} />
      <mesh position={[0, 0.102, 0.03]}><cylinderGeometry args={[0.048, 0.048, 0.006, 28]} /><meshStandardMaterial color="#f7f7f5" /></mesh>
      <Thermometer position={[0.012, 0.01, 0.035]} tempC={s.tempC} min={15} max={45} len={0.2} />
      <mesh position={[-0.014, 0.08, 0.03]}><cylinderGeometry args={[0.0025, 0.0025, 0.16, 8]} />{glass(0.5)}</mesh>
      <ReagentBottle position={[-0.12, 0, 0.0]} colour="#e8f3f9" label="HCl" />
      <ReagentBottle position={[0.12, 0, 0.0]} colour="#dbe9f6" label="NaOH" />
    </group>
  );
}

/* -------------------------------- flame tests -------------------------------- */

function FlameStage({ s }: { s: Spec<"flame"> }) {
  return (
    <group>
      <Bunsen position={[0, 0, 0.03]} power={400} tint={s.hex} seq={s.seq} />
      <group position={[0, 0.215, 0.03]} rotation={[0, 0, 0.55]}>
        <mesh position={[0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0012, 0.0012, 0.14, 6]} />{steel}</mesh>
        <mesh position={[0.175, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, 0.07, 10]} /><meshStandardMaterial color="#222" /></mesh>
        <mesh position={[-0.004, 0, 0]}><torusGeometry args={[0.005, 0.0009, 6, 16]} />{steel}</mesh>
      </group>
      {s.labels.map((l, i) => (
        <ReagentBottle key={i} position={[-0.17 + i * 0.075, 0, -0.14]} colour="#e8f3f9" label={l} />
      ))}
    </group>
  );
}

function Scene({ spec }: { spec: StageSpec }) {
  switch (spec.kind) {
    case "qual": return <QualStage s={spec} />;
    case "tubes": return <TubesStage s={spec} />;
    case "cell": return <CellStage s={spec} />;
    case "filter": return <FilterStage s={spec} />;
    case "crucible": return <CrucibleStage s={spec} />;
    case "bath": return <BathStage s={spec} />;
    case "vflask": return <VFlaskStage s={spec} />;
    case "titr": return <TitrStage s={spec} />;
    case "rate": return <RateStage s={spec} />;
    case "reflux": return <RefluxStage s={spec} />;
    case "electro": return <ElectroStage s={spec} />;
    case "gas": return <GasStage s={spec} />;
    case "heat": return <HeatStage s={spec} />;
    case "cup": return <CupStage s={spec} />;
    case "flame": return <FlameStage s={spec} />;
  }
}

export default function StageCanvas({ spec }: { spec: StageSpec }) {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0.06, 0.2, 0.5], fov: 38, near: 0.05, far: 40 }} gl={{ antialias: true }}>
      <color attach="background" args={["#0d1620"]} />
      <ambientLight intensity={0.5} />
      <directionalLight castShadow position={[1.8, 2.4, 2.6]} intensity={0.9} shadow-mapSize={[1024, 1024]} shadow-camera-left={-1.5} shadow-camera-right={1.5} shadow-camera-top={1.5} shadow-camera-bottom={-1} shadow-bias={-0.0004} />
      <Suspense fallback={null}>
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={1.4} position={[0, 3, 2]} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={0.9} position={[-4, 1.5, 0]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
          <Lightformer form="ring" intensity={1.5} position={[0, 1, -3]} scale={3} />
        </Environment>
        <Room />
        <Scene spec={spec} />
      </Suspense>
      <Rig kind={spec.kind} zoom={spec.kind === "tubes" ? Math.max(1, (spec.tubes.length * 0.052 + 0.1) / 0.42) : 1} />
    </Canvas>
  );
}
