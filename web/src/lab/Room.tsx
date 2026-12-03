import { useMemo } from "react";
import * as THREE from "three";

/** Room extents (scene units ≈ metres). Bench top is y = 0; floor is 0.9 m below. */
export const X0 = -4.5, X1 = 4.5, Z0 = -1.0, Z1 = 5.5, FLOOR = -0.9, CEIL = 2.5;
const MID_Y = (FLOOR + CEIL) / 2, H = CEIL - FLOOR;

/** Walk-mode obstacles as [xmin, xmax, zmin, zmax]. */
export const COLLIDERS: [number, number, number, number][] = [
  [-1.85, 1.85, -1.1, 0.8], // main bench
  [-3.8, -1.2, 2.55, 3.45], // islands
  [1.2, 3.8, 2.55, 3.45],
  [-3.8, -1.2, 4.15, 5.05],
  [1.2, 3.8, 4.15, 5.05],
  [2.65, 4.2, -1.1, -0.15], // fume cupboard
  [-4.5, -4.0, 1.6, 2.5], // safety station
];

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/* ------------------------------ posters ------------------------------ */

function periodicTable() {
  const r = (start: number, s: string) => s.split(" ").map((x, i) => [x, start + i] as [string, number]);
  const rows: [string, number][][] = [
    [["H", 1], ["He", 18]],
    [...r(1, "Li Be"), ...r(13, "B C N O F Ne")],
    [...r(1, "Na Mg"), ...r(13, "Al Si P S Cl Ar")],
    r(1, "K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr"),
    r(1, "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe"),
    r(1, "Cs Ba * Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn"),
    r(1, "Fr Ra ** Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og"),
  ];
  const lan = r(3, "La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu");
  const act = r(3, "Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr");
  const nonmetal = new Set(["H", "C", "N", "O", "P", "S", "Se"]);
  const halogen = new Set(["F", "Cl", "Br", "I", "At", "Ts"]);
  const noble = new Set(["He", "Ne", "Ar", "Kr", "Xe", "Rn", "Og"]);
  const metalloid = new Set(["B", "Si", "Ge", "As", "Sb", "Te"]);
  const colour = (s: string, col: number, lanact = false) => {
    if (lanact) return "#2aa198";
    if (noble.has(s)) return "#8e6fd1";
    if (halogen.has(s)) return "#e0709c";
    if (nonmetal.has(s)) return "#e6c441";
    if (metalloid.has(s)) return "#79b36a";
    if (col === 1 && s !== "H") return "#e5534b";
    if (col === 2) return "#e8933c";
    if (col >= 3 && col <= 12) return "#4a8fd8";
    return "#6aa5a0";
  };
  return tex(2048, 1260, (g, w, h) => {
    g.fillStyle = "#f6f4ec"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#12263a"; g.font = "700 64px system-ui"; g.textAlign = "center";
    g.fillText("PERIODIC TABLE OF THE ELEMENTS", w / 2, 82);
    const cw = 104, ch = 104, ox = 80, oy = 120;
    const cell = (s: string, col: number, row: number, c: string) => {
      const x = ox + (col - 1) * cw, y = oy + row * ch;
      g.fillStyle = c; g.fillRect(x + 3, y + 3, cw - 6, ch - 6);
      g.fillStyle = "#fff"; g.font = "700 44px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(s, x + cw / 2, y + ch / 2);
    };
    rows.forEach((row, ri) => row.forEach(([s, col]) => {
      if (s === "*" || s === "**") { cell(s, col, ri, "#2aa198"); return; }
      cell(s, col, ri, colour(s, col));
    }));
    lan.forEach(([s, col]) => cell(s, col, 8.2, colour(s, col, true)));
    act.forEach(([s, col]) => cell(s, col, 9.2, colour(s, col, true)));
  });
}

function hazardPoster() {
  return tex(1024, 1400, (g, w, h) => {
    g.fillStyle = "#fff8e1"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c62828"; g.fillRect(0, 0, w, 150);
    g.fillStyle = "#fff"; g.font = "700 72px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("HAZARD SYMBOLS", w / 2, 78);
    const items: [string, string][] = [["🔥", "Flammable"], ["☠", "Toxic"], ["⚠", "Irritant"], ["☣", "Corrosive"], ["💥", "Explosive"], ["🌿", "Environmental"]];
    items.forEach(([e, t], i) => {
      const cx = 270 + (i % 2) * 480, cy = 340 + Math.floor(i / 2) * 360;
      g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4);
      g.fillStyle = "#fff"; g.strokeStyle = "#d32f2f"; g.lineWidth = 16; g.fillRect(-110, -110, 220, 220); g.strokeRect(-110, -110, 220, 220);
      g.restore();
      g.fillStyle = "#111"; g.font = "110px system-ui"; g.fillText(e, cx, cy + 6);
      g.font = "700 44px system-ui"; g.fillText(t, cx, cy + 190);
    });
  });
}

function rulesPoster() {
  return tex(1024, 1400, (g, w, h) => {
    g.fillStyle = "#e8f5e9"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1b7f3b"; g.fillRect(0, 0, w, 150);
    g.fillStyle = "#fff"; g.font = "700 72px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("LAB SAFETY RULES", w / 2, 78);
    g.fillStyle = "#12331d"; g.font = "600 46px system-ui"; g.textAlign = "left";
    ["1. Wear a lab coat and goggles.", "2. No eating or drinking.", "3. Never taste chemicals.", "4. Read the label twice.", "5. Add acid to water, never", "    water to acid.", "6. Tie back long hair.", "7. Report spills and breakages.", "8. Know where the eyewash,", "    shower and exits are.", "9. Wash hands before leaving."]
      .forEach((l, i) => g.fillText(l, 70, 250 + i * 96));
  });
}

function boardTexture() {
  return tex(2048, 700, (g, w, h) => {
    g.fillStyle = "#f8fafb"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1a3a8a"; g.font = "700 96px system-ui"; g.textAlign = "left";
    g.fillText("Acid-base titration", 90, 150);
    g.fillStyle = "#222"; g.font = "56px system-ui";
    g.fillText("HCl(aq) + NaOH(aq)  →  NaCl(aq) + H₂O(l)", 90, 270);
    g.fillText("n = C × V        C(acid) × V(acid) = C(base) × V(base)", 90, 360);
    g.fillStyle = "#c62828"; g.fillText("Read the bottom of the meniscus. Add drops near the endpoint.", 90, 470);
    g.fillStyle = "#2e7d32"; g.fillText("Titres must agree within 0.10 cm³ (concordant).", 90, 560);
  });
}

function Poster({ map, pos, size, rotY = 0 }: { map: THREE.Texture; pos: [number, number, number]; size: [number, number]; rotY?: number }) {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0, -0.004]}><boxGeometry args={[size[0] + 0.05, size[1] + 0.05, 0.01]} /><meshStandardMaterial color="#2a2f35" /></mesh>
      <mesh><planeGeometry args={size} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}

/* ------------------------------ furniture ------------------------------ */

const steel = <meshStandardMaterial color="#aab4bd" metalness={0.85} roughness={0.3} />;

function Cabinet({ w, d, h = 0.85, y = -0.475 }: { w: number; d: number; h?: number; y?: number }) {
  const doors = Math.max(2, Math.round(w / 0.6));
  return (
    <group position={[0, y, 0]}>
      <mesh castShadow receiveShadow><boxGeometry args={[w - 0.1, h, d - 0.1]} /><meshStandardMaterial color="#d9dfe4" roughness={0.6} /></mesh>
      {Array.from({ length: doors + 1 }, (_, i) => (
        <mesh key={i} position={[-(w - 0.1) / 2 + (i * (w - 0.1)) / doors, 0, (d - 0.1) / 2 + 0.002]}>
          <boxGeometry args={[0.008, h - 0.06, 0.004]} /><meshStandardMaterial color="#5c6670" />
        </mesh>
      ))}
      {Array.from({ length: doors }, (_, i) => (
        <mesh key={i} position={[-(w - 0.1) / 2 + ((i + 0.5) * (w - 0.1)) / doors + 0.05, 0.28, (d - 0.1) / 2 + 0.012]}>
          <boxGeometry args={[0.012, 0.12, 0.012]} />{steel}
        </mesh>
      ))}
      <mesh position={[0, -h / 2 - 0.02, 0]}><boxGeometry args={[w - 0.06, 0.04, d - 0.06]} /><meshStandardMaterial color="#2b3138" /></mesh>
    </group>
  );
}

function Stool({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, FLOOR, z]}>
      <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.19, 0.19, 0.05, 24]} /><meshStandardMaterial color="#1f2a36" roughness={0.6} /></mesh>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.025, 0.025, 0.6, 12]} />{steel}</mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.2, 0.2, 0.03, 24]} />{steel}</mesh>
    </group>
  );
}

function Flaskish({ x, z, colour, s = 1 }: { x: number; z: number; colour: string; s?: number }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.02, 0.085, 0.12, 20]} /><meshPhysicalMaterial color="#e6f3fb" transparent opacity={0.25} roughness={0.05} depthWrite={false} /></mesh>
      <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.04, 0.078, 0.07, 20]} /><meshPhysicalMaterial color={colour} transparent opacity={0.7} /></mesh>
      <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.02, 0.02, 0.06, 12]} /><meshPhysicalMaterial color="#e6f3fb" transparent opacity={0.25} depthWrite={false} /></mesh>
    </group>
  );
}

function Rack({ x, z }: { x: number; z: number }) {
  const cols = ["#f4d23c", "#e0338a", "#4cc2ff", "#7be0b0", "#e8e8e8", "#f28c28"];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.3, 0.012, 0.07]} /><meshStandardMaterial color="#8a5a2b" /></mesh>
      <mesh position={[0, 0.005, 0]}><boxGeometry args={[0.3, 0.012, 0.07]} /><meshStandardMaterial color="#8a5a2b" /></mesh>
      {cols.map((c, i) => (
        <group key={i} position={[-0.125 + i * 0.05, 0, 0]}>
          <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.011, 0.011, 0.11, 10]} /><meshPhysicalMaterial color="#e6f3fb" transparent opacity={0.3} depthWrite={false} /></mesh>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.009, 0.009, 0.05, 10]} /><meshPhysicalMaterial color={c} transparent opacity={0.8} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Bunsen({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[0.05, 0.055, 0.02, 20]} />{steel}</mesh>
      <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.012, 0.012, 0.16, 12]} />{steel}</mesh>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.016, 0.016, 0.03, 12]} /><meshStandardMaterial color="#d9a21b" metalness={0.6} roughness={0.4} /></mesh>
    </group>
  );
}

function Island({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, -0.025, 0]} castShadow receiveShadow><boxGeometry args={[2.6, 0.05, 0.9]} /><meshStandardMaterial color="#14181c" roughness={0.3} /></mesh>
      <group><Cabinet w={2.5} d={0.85} /></group>
      <Flaskish x={-0.8} z={0.1} colour="#e0338a" /><Flaskish x={-0.55} z={0.0} colour="#cfe6f3" s={0.9} />
      <Rack x={0.1} z={0.05} /><Bunsen x={0.65} z={-0.05} /><Flaskish x={0.95} z={0.1} colour="#f4d23c" />
      <mesh position={[0.2, 0.45, -0.38]}>
        <boxGeometry args={[2.4, 0.04, 0.02]} /><meshStandardMaterial color="#2b3138" />
      </mesh>
      <Stool x={-0.75} z={0.75} /><Stool x={0.0} z={0.75} /><Stool x={0.75} z={0.75} />
    </group>
  );
}

function Shelf({ y, colours }: { y: number; colours: string[] }) {
  return (
    <group position={[0, y, Z0 + 0.12]}>
      <mesh castShadow><boxGeometry args={[3.5, 0.03, 0.22]} /><meshStandardMaterial color="#b9c0c6" /></mesh>
      {colours.map((c, i) => (
        <group key={i} position={[-1.6 + i * 0.145, 0, 0]}>
          <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.04, 0.04, 0.12, 14]} /><meshPhysicalMaterial color="#d8e6ee" transparent opacity={0.35} depthWrite={false} /></mesh>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.036, 0.036, 0.08, 14]} /><meshPhysicalMaterial color={c} transparent opacity={0.85} /></mesh>
          <mesh position={[0, 0.145, 0]}><cylinderGeometry args={[0.016, 0.02, 0.03, 10]} /><meshStandardMaterial color="#222" /></mesh>
        </group>
      ))}
    </group>
  );
}

/** The student's workbench: black epoxy top, cabinets, sink, gas taps, reagent shelves. */
export function Bench() {
  const top = [3.6, 0.05, 1.7] as const;
  return (
    <group>
      <group position={[0, 0, -0.1]}>
        <mesh position={[0, -0.025, 0]} castShadow receiveShadow><boxGeometry args={[...top]} /><meshStandardMaterial color="#15191d" roughness={0.28} metalness={0.1} /></mesh>
        <Cabinet w={3.5} d={1.6} />
      </group>
      {/* white tile under the flask */}
      <mesh receiveShadow position={[0, 0.003, 0.02]}><boxGeometry args={[0.34, 0.006, 0.34]} /><meshStandardMaterial color="#fff" roughness={0.5} /></mesh>
      {/* sink with swan-neck tap */}
      <mesh position={[-1.45, 0.001, -0.55]} receiveShadow><boxGeometry args={[0.55, 0.004, 0.42]} />{steel}</mesh>
      <mesh position={[-1.45, 0.001, -0.55]}><boxGeometry args={[0.46, 0.006, 0.33]} /><meshStandardMaterial color="#7d8791" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[-1.45, 0.14, -0.82]}><cylinderGeometry args={[0.014, 0.014, 0.28, 12]} />{steel}</mesh>
      <mesh position={[-1.45, 0.28, -0.72]} rotation={[0, 0, 0]}><boxGeometry args={[0.02, 0.02, 0.2]} />{steel}</mesh>
      <mesh position={[-1.45, 0.25, -0.62]}><cylinderGeometry args={[0.01, 0.01, 0.06, 10]} />{steel}</mesh>
      {/* gas taps */}
      {[-0.7, 0.2, 1.3].map((x) => (
        <group key={x} position={[x, 0.02, -0.9]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.08, 14]} /><meshStandardMaterial color="#e6b800" metalness={0.5} roughness={0.4} /></mesh>
          <mesh position={[0, 0.03, 0.02]}><boxGeometry args={[0.07, 0.014, 0.014]} /><meshStandardMaterial color="#c0392b" /></mesh>
        </group>
      ))}
      {/* reagent shelves on the back wall */}
      <Shelf y={1.05} colours={["#f4d23c", "#4cc2ff", "#e0338a", "#cfe6f3", "#7be0b0", "#f28c28", "#8e6fd1", "#cfe6f3", "#d7263d", "#4cc2ff", "#f4d23c", "#7be0b0", "#cfe6f3", "#e0338a", "#f28c28", "#4cc2ff", "#8e6fd1", "#cfe6f3", "#f4d23c", "#7be0b0", "#d7263d", "#cfe6f3", "#4cc2ff", "#f28c28"]} />
      <Shelf y={1.65} colours={["#cfe6f3", "#d7263d", "#f4d23c", "#7be0b0", "#8e6fd1", "#cfe6f3", "#4cc2ff", "#e0338a", "#f28c28", "#cfe6f3", "#7be0b0", "#f4d23c", "#d7263d", "#4cc2ff", "#cfe6f3", "#8e6fd1", "#e0338a", "#7be0b0", "#f28c28", "#cfe6f3", "#4cc2ff", "#f4d23c", "#d7263d", "#cfe6f3"]} />
    </group>
  );
}

function FumeCupboard() {
  return (
    <group position={[3.4, 0, -0.62]}>
      <Cabinet w={1.55} d={0.9} />
      <mesh position={[0, -0.025, 0]} castShadow><boxGeometry args={[1.55, 0.05, 0.9]} /><meshStandardMaterial color="#1b2026" roughness={0.3} /></mesh>
      {/* hood body */}
      <mesh position={[0, 1.1, -0.05]} castShadow><boxGeometry args={[1.55, 2.2, 0.8]} /><meshStandardMaterial color="#cfd6dc" roughness={0.6} /></mesh>
      <mesh position={[0, 0.55, 0.0]}><boxGeometry args={[1.35, 0.9, 0.8]} /><meshStandardMaterial color="#e9eef2" roughness={0.7} /></mesh>
      {/* sash */}
      <mesh position={[0, 0.95, 0.36]}><boxGeometry args={[1.3, 1.0, 0.02]} /><meshPhysicalMaterial color="#cfe6f3" transparent opacity={0.22} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position={[0, 1.47, 0.36]}><boxGeometry args={[1.34, 0.04, 0.04]} /><meshStandardMaterial color="#3a4450" /></mesh>
      <mesh position={[0, 0.43, 0.36]}><boxGeometry args={[1.34, 0.04, 0.04]} /><meshStandardMaterial color="#3a4450" /></mesh>
      <mesh position={[0, 1.88, 0.42]}><boxGeometry args={[0.7, 0.1, 0.02]} /><meshBasicMaterial color="#1b7f3b" /></mesh>
      <mesh position={[0, 2.35, -0.05]}><cylinderGeometry args={[0.2, 0.2, 0.6, 16]} />{steel}</mesh>
    </group>
  );
}

function SafetyStation() {
  const sign = useMemo(() => tex(256, 256, (g, w, h) => {
    g.fillStyle = "#1b7f3b"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "700 40px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("EYE WASH", w / 2, 90); g.font = "110px system-ui"; g.fillText("👁", w / 2, 170);
  }), []);
  const aid = useMemo(() => tex(256, 256, (g, w, h) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#1b9a3b"; g.fillRect(96, 40, 64, 176); g.fillRect(40, 96, 176, 64);
  }), []);
  return (
    <group position={[X0 + 0.02, 0, 2.05]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 1.15, 0]}><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial map={sign} /></mesh>
      <mesh position={[0, 0.9, 0.12]}><cylinderGeometry args={[0.16, 0.12, 0.08, 20]} />{steel}</mesh>
      <mesh position={[-0.55, 1.3, 0.02]}><boxGeometry args={[0.28, 0.28, 0.1]} /><meshStandardMaterial color="#fff" /></mesh>
      <mesh position={[-0.55, 1.3, 0.075]}><planeGeometry args={[0.24, 0.24]} /><meshBasicMaterial map={aid} /></mesh>
      {/* fire extinguisher */}
      <mesh position={[0.6, 0.75, 0.07]} castShadow><cylinderGeometry args={[0.055, 0.055, 0.5, 18]} /><meshStandardMaterial color="#c4161c" roughness={0.35} /></mesh>
      <mesh position={[0.6, 1.02, 0.07]}><cylinderGeometry args={[0.02, 0.03, 0.06, 12]} />{steel}</mesh>
      {/* emergency shower: pipe and ring */}
      <mesh position={[1.1, 0.75 + 0.55, 0.06]}><cylinderGeometry args={[0.02, 0.02, 3.1, 12]} /><meshStandardMaterial color="#e6b800" metalness={0.4} roughness={0.5} /></mesh>
      <mesh position={[1.1, 2.1, 0.2]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.1, 0.012, 8, 20]} /><meshStandardMaterial color="#e6b800" /></mesh>
    </group>
  );
}

function Windows() {
  return (
    <group>
      {[0.6, 2.4, 4.2].map((z) => (
        <group key={z} position={[X0 + 0.02, 1.2, z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh><planeGeometry args={[1.5, 1.1]} /><meshBasicMaterial color="#cfe9ff" toneMapped={false} /></mesh>
          <mesh position={[0, 0, 0.005]}><boxGeometry args={[0.03, 1.1, 0.02]} /><meshStandardMaterial color="#e8edf1" /></mesh>
          <mesh position={[0, 0, 0.005]}><boxGeometry args={[1.5, 0.03, 0.02]} /><meshStandardMaterial color="#e8edf1" /></mesh>
          {[[0, 0.56, 1.56, 0.06], [0, -0.56, 1.56, 0.06]].map(([x, y, w, h], i) => (
            <mesh key={i} position={[x!, y!, 0.01]}><boxGeometry args={[w!, h!, 0.03]} /><meshStandardMaterial color="#e8edf1" /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Ceiling() {
  const xs = [-3, 0, 3], zs = [0.5, 2.5, 4.5];
  return (
    <group>
      {xs.flatMap((x) => zs.map((z) => (
        <group key={`${x}${z}`} position={[x, CEIL - 0.02, z]}>
          <mesh><boxGeometry args={[1.3, 0.04, 0.35]} /><meshStandardMaterial color="#dfe4e8" /></mesh>
          <mesh position={[0, -0.025, 0]}><boxGeometry args={[1.2, 0.01, 0.26]} /><meshBasicMaterial color="#fffdf5" toneMapped={false} /></mesh>
        </group>
      )))}
      <pointLight position={[0, 2.0, 0.8]} intensity={9} distance={9} color="#fff6e6" />
      <pointLight position={[-2.8, 2.0, 3.2]} intensity={7} distance={8} color="#fff6e6" />
      <pointLight position={[2.8, 2.0, 3.2]} intensity={7} distance={8} color="#fff6e6" />
    </group>
  );
}

export function Room() {
  const floor = useMemo(() => tex(256, 256, (g, w, h) => {
    g.fillStyle = "#7c858d"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#838c94"; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.strokeStyle = "#5e666d"; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
  }, [X1 - X0, Z1 - Z0]), []);
  const wallTile = useMemo(() => tex(128, 128, (g, w, h) => {
    g.fillStyle = "#9fb4c4"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6f8799"; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  }, [(X1 - X0) / 0.2, 1.9 / 0.2]), []);
  const sideTile = useMemo(() => tex(128, 128, (g, w, h) => {
    g.fillStyle = "#9fb4c4"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6f8799"; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  }, [(Z1 - Z0) / 0.2, 1.1 / 0.2]), []);
  const pt = useMemo(periodicTable, []);
  const haz = useMemo(hazardPoster, []);
  const rules = useMemo(rulesPoster, []);
  const board = useMemo(boardTexture, []);
  const paint = <meshStandardMaterial color="#7f93a3" roughness={0.9} side={THREE.DoubleSide} />;
  const L = Z1 - Z0, Cz = (Z0 + Z1) / 2, W = X1 - X0;
  return (
    <group>
      {/* floor, ceiling, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, Cz]} receiveShadow><planeGeometry args={[W, L]} /><meshStandardMaterial map={floor} roughness={0.5} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, Cz]}><planeGeometry args={[W, L]} /><meshStandardMaterial color="#aebbc5" roughness={1} /></mesh>
      <mesh position={[0, MID_Y, Z0]} receiveShadow><planeGeometry args={[W, H]} />{paint}</mesh>
      <mesh position={[0, MID_Y, Z1]} rotation={[0, Math.PI, 0]}><planeGeometry args={[W, H]} />{paint}</mesh>
      <mesh position={[X0, MID_Y, Cz]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[L, H]} />{paint}</mesh>
      <mesh position={[X1, MID_Y, Cz]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[L, H]} />{paint}</mesh>
      {/* white tile splashbacks (above the bench) */}
      <mesh position={[0, 0.05, Z0 + 0.003]}><planeGeometry args={[W, 1.9]} /><meshStandardMaterial map={wallTile} roughness={0.3} /></mesh>
      <mesh position={[X0 + 0.003, -0.35, Cz]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[L, 1.1]} /><meshStandardMaterial map={sideTile} roughness={0.3} /></mesh>
      <mesh position={[X1 - 0.003, -0.35, Cz]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[L, 1.1]} /><meshStandardMaterial map={sideTile} roughness={0.3} /></mesh>
      {/* skirting */}
      <mesh position={[0, FLOOR + 0.05, Z0 + 0.01]}><boxGeometry args={[W, 0.1, 0.02]} /><meshStandardMaterial color="#3a444d" /></mesh>

      <Bench />
      <FumeCupboard />
      <SafetyStation />
      <Windows />
      <Ceiling />
      <Island x={-2.5} z={3.0} /><Island x={2.5} z={3.0} />
      <Island x={-2.5} z={4.6} /><Island x={2.5} z={4.6} />

      {/* posters and board */}
      <Poster map={pt} pos={[-3.1, 1.15, Z0 + 0.012]} size={[1.9, 1.17]} />
      <Poster map={rules} pos={[X1 - 0.012, 1.2, 1.2]} size={[0.85, 1.16]} rotY={-Math.PI / 2} />
      <Poster map={haz} pos={[X1 - 0.012, 1.2, 2.5]} size={[0.85, 1.16]} rotY={-Math.PI / 2} />
      <Poster map={board} pos={[0, 1.25, Z1 - 0.012]} size={[3.4, 1.15]} rotY={Math.PI} />
    </group>
  );
}
