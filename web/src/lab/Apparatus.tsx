import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import * as THREE from "three";
import {
  useStore, burette, flask, flaskColour, bottleById, BURETTE_CAPACITY, type Bottle,
} from "../store";
import {
  flaskGlassGeometry, flaskLiquidGeometry, flaskLevel, labelTexture, COLOUR_HEX, colourOpacity,
} from "./glass";

export const TOP_Y = 1.25; // burette 0.00 mark
export const BOT_Y = 0.5; // burette 50.00 mark
const LEN = TOP_Y - BOT_Y;
const TIP_Y = 0.385;
const R_TUBE = 0.0125;
export const FLASK_SCALE = 1.35;

export const tapRate = (t: number) => (t <= 0.02 ? 0 : t < 0.5 ? 1 + (t / 0.5) * 9 : 10 + ((t - 0.5) / 0.5) * 30);

const glassMat = (opacity = 0.2) => (
  <meshPhysicalMaterial
    color="#e6f3fb" transparent opacity={opacity} roughness={0.04} metalness={0}
    envMapIntensity={1.4} clearcoat={1} clearcoatRoughness={0.05} side={THREE.DoubleSide} depthWrite={false}
  />
);

/* ------------------------------ bench & stand ------------------------------ */

export function Stand() {
  const metal = <meshStandardMaterial color="#8d97a1" metalness={0.8} roughness={0.35} />;
  return (
    <group position={[-0.28, 0, 0]}>
      <mesh castShadow position={[0, 0.015, 0]}><boxGeometry args={[0.3, 0.03, 0.22]} />{metal}</mesh>
      <mesh castShadow position={[0, 0.74, -0.02]}><cylinderGeometry args={[0.008, 0.008, 1.48, 16]} />{metal}</mesh>
      <mesh castShadow position={[0.13, 1.0, -0.02]}><boxGeometry args={[0.26, 0.012, 0.016]} />{metal}</mesh>
      <mesh castShadow position={[0.268, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.0165, 0.004, 10, 28]} />{metal}
      </mesh>
      <mesh castShadow position={[0.13, 0.7, -0.02]}><boxGeometry args={[0.26, 0.012, 0.016]} />{metal}</mesh>
      <mesh castShadow position={[0.268, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.0165, 0.004, 10, 28]} />{metal}
      </mesh>
    </group>
  );
}

/* --------------------------------- burette --------------------------------- */

const DROPS = 24;

export function Burette() {
  const lab = useStore((s) => s.lab);
  const tap = useStore((s) => s.tap);
  const setTap = useStore((s) => s.setTap);
  const dropSeq = useStore((s) => s.dropSeq);
  const vol = burette(lab).contents.volumeCm3;
  const liquidH = (vol / BURETTE_CAPACITY) * LEN;
  const flaskTop = flaskLevel(flask(lab).contents.volumeCm3) * FLASK_SCALE + 0.01;
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const [hover, setHover] = useState(false);
  useCursor(hover, "grab");

  // tick marks
  const ticks = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ticks.current;
    if (!m) return;
    const d = new THREE.Object3D();
    for (let i = 0; i <= 50; i++) {
      const major = i % 5 === 0, mid = i % 10 === 0;
      const w = mid ? 0.016 : major ? 0.011 : 0.006;
      d.position.set(-0.002 + w / 2 - 0.006, TOP_Y - (i / 50) * LEN, R_TUBE + 0.0003);
      d.scale.set(w, 1, 1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);

  // falling drops
  const pool = useRef<(THREE.Mesh | null)[]>([]);
  const drops = useRef(Array.from({ length: DROPS }, () => ({ y: -1, v: 0, on: false })));
  const spawned = useRef(0);
  useEffect(() => {
    if (dropSeq === spawned.current) return;
    spawned.current = dropSeq;
    const free = drops.current.find((d) => !d.on);
    if (free) { free.on = true; free.y = TIP_Y - 0.01; free.v = 0; }
  }, [dropSeq]);
  const stream = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    drops.current.forEach((d, i) => {
      const m = pool.current[i];
      if (!m) return;
      if (d.on) {
        d.v += 4.5 * dt;
        d.y -= d.v * dt;
        if (d.y <= flaskTop) d.on = false;
      }
      m.visible = d.on;
      m.position.y = d.y;
    });
    const s = stream.current;
    if (s) {
      const flow = tapRate(useStore.getState().tap) > 12 && burette(useStore.getState().lab).contents.volumeCm3 > 0.05;
      s.visible = flow;
      const h = Math.max(0.01, TIP_Y - flaskTop);
      s.scale.set(1, h, 1);
      s.position.y = TIP_Y - h / 2;
    }
  });

  const down = useRef<{ y: number } | null>(null);
  return (
    <group>
      {/* glass tube */}
      <mesh castShadow position={[0, BOT_Y + LEN / 2, 0]}>
        <cylinderGeometry args={[R_TUBE, R_TUBE, LEN + 0.02, 32, 1, true]} />
        {glassMat(0.16)}
      </mesh>
      {/* click target: pour into burette */}
      <mesh
        position={[0, BOT_Y + LEN / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          const st = useStore.getState();
          if (st.selected) st.startPour("burette");
        }}
      >
        <cylinderGeometry args={[0.03, 0.03, LEN, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* liquid */}
      {liquidH > 0.0005 && (
        <mesh position={[0, BOT_Y + liquidH / 2, 0]}>
          <cylinderGeometry args={[R_TUBE - 0.0018, R_TUBE - 0.0018, liquidH, 32]} />
          <meshPhysicalMaterial color="#5aa9e6" transparent opacity={0.7} roughness={0.1} />
        </mesh>
      )}
      {/* meniscus */}
      {liquidH > 0.0005 && (
        <mesh position={[0, BOT_Y + liquidH, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R_TUBE - 0.0035, 0.0008, 8, 32]} />
          <meshBasicMaterial color="#0b3d7a" />
        </mesh>
      )}
      {/* scale */}
      <instancedMesh ref={ticks} args={[undefined, undefined, 51]}>
        <boxGeometry args={[1, 0.00075, 0.0006]} />
        <meshBasicMaterial color="#0b1a2b" />
      </instancedMesh>
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[0.031, TOP_Y - (i / 10) * LEN, R_TUBE + 0.0004]}>
          <planeGeometry args={[0.036, 0.018]} />
          <meshBasicMaterial map={labelTexture([String(i * 5)], { w: 96, h: 48, bg: "transparent", fg: "#0b1a2b", size: 40 })} transparent />
        </mesh>
      ))}
      {/* jet + tip */}
      <mesh position={[0, BOT_Y - 0.02, 0]}>
        <cylinderGeometry args={[R_TUBE * 0.9, 0.003, 0.04, 20, 1, true]} />
        {glassMat(0.2)}
      </mesh>
      <mesh castShadow position={[0, (BOT_Y - 0.04 + TIP_Y) / 2 - 0.0, 0]}>
        <cylinderGeometry args={[0.004, 0.0015, BOT_Y - 0.04 - TIP_Y + 0.0, 12]} />
        {glassMat(0.3)}
      </mesh>

      {/* stopcock: barrel + draggable lever */}
      <group position={[0, BOT_Y - 0.05, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.009, 0.009, 0.05, 20]} />
          <meshStandardMaterial color="#d9e2ea" roughness={0.2} />
        </mesh>
        <group rotation={[0, 0, -(tap * Math.PI) / 2]}>
          <mesh position={[0.026, 0, 0.032]} castShadow>
            <boxGeometry args={[0.06, 0.011, 0.011]} />
            <meshStandardMaterial color={hover || tap > 0 ? "#ffb02e" : "#e8503a"} emissive={hover ? "#552200" : "#000"} />
          </mesh>
        </group>
        <mesh
          position={[0.02, 0, 0.03]}
          onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
          onPointerOut={() => setHover(false)}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
            down.current = { y: e.nativeEvent.clientY };
            if (controls) controls.enabled = false;
          }}
          onPointerMove={(e) => {
            if (!down.current) return;
            setTap(Math.max(0, Math.min(1, (e.nativeEvent.clientY - down.current.y) / 110)));
          }}
          onPointerUp={() => {
            down.current = null;
            setTap(0);
            if (controls) controls.enabled = true;
          }}
        >
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* stream */}
      <mesh ref={stream} visible={false}>
        <cylinderGeometry args={[0.0024, 0.0024, 1, 8]} />
        <meshPhysicalMaterial color="#bcdcf5" transparent opacity={0.75} roughness={0.1} />
      </mesh>
      {/* drops */}
      {Array.from({ length: DROPS }, (_, i) => (
        <mesh key={i} ref={(m) => { pool.current[i] = m; }} visible={false}>
          <sphereGeometry args={[0.0048, 10, 10]} />
          <meshPhysicalMaterial color="#bcdcf5" transparent opacity={0.85} roughness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------- flask ---------------------------------- */

export function Flask() {
  const lab = useStore((s) => s.lab);
  const colour = flaskColour(lab);
  const vol = flask(lab).contents.volumeCm3;
  const level = flaskLevel(vol);
  const glass = useMemo(() => flaskGlassGeometry(), []);
  const liquid = useMemo(() => flaskLiquidGeometry(Math.round(level * 400) / 400), [level]);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const grp = useRef<THREE.Group>(null);
  const swirl = useRef(0);
  const target = useRef(new THREE.Color(COLOUR_HEX[colour]));
  const [hover, setHover] = useState(false);
  const pressed = useRef<number | null>(null);
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  useCursor(hover, "grab");

  useEffect(() => { target.current.set(COLOUR_HEX[colour] ?? "#cfe6f3"); }, [colour]);

  useFrame(({ clock }, dt) => {
    const m = mat.current;
    if (m) {
      m.color.lerp(target.current, 1 - Math.exp(-dt * 6));
      m.opacity += (colourOpacity(colour) - m.opacity) * (1 - Math.exp(-dt * 6));
    }
    swirl.current *= Math.exp(-dt * 2.2);
    if (grp.current) {
      const t = clock.elapsedTime * 11;
      grp.current.position.x = Math.cos(t) * swirl.current * 0.012;
      grp.current.position.z = 0.02 + Math.sin(t) * swirl.current * 0.012;
    }
  });

  return (
    <group
      ref={grp} position={[0, 0.006, 0.02]} scale={FLASK_SCALE}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onPointerDown={(e) => {
        pressed.current = e.nativeEvent.clientX;
        (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
        if (controls && useStore.getState().selected === null) controls.enabled = false;
      }}
      onPointerMove={(e) => {
        if (pressed.current === null) return;
        swirl.current = Math.min(1.2, swirl.current + Math.abs(e.nativeEvent.movementX) * 0.03);
      }}
      onPointerUp={() => {
        pressed.current = null;
        if (controls) controls.enabled = true;
      }}
      onClick={(e) => {
        e.stopPropagation();
        const st = useStore.getState();
        if (st.selected) st.startPour("flask");
      }}
    >
      <mesh geometry={glass} castShadow>{glassMat(0.2)}</mesh>
      {liquid && (
        <mesh geometry={liquid}>
          <meshPhysicalMaterial ref={mat} color={COLOUR_HEX[colour]} transparent opacity={colourOpacity(colour)} roughness={0.08} clearcoat={0.6} />
        </mesh>
      )}
    </group>
  );
}

/* --------------------------------- bottles --------------------------------- */

const TARGETS = {
  flask: new THREE.Vector3(0.0, 0.46, 0.2),
  burette: new THREE.Vector3(0.0, 1.4, 0.2),
};
const DURATION = 2600;
const smooth = (x: number) => x * x * (3 - 2 * x);

export function BottleMesh({ b }: { b: Bottle }) {
  const selected = useStore((s) => s.selected === b.id);
  const pouring = useStore((s) => s.pouring);
  const select = useStore((s) => s.select);
  const [hover, setHover] = useState(false);
  useCursor(hover);
  const grp = useRef<THREE.Group>(null);
  const stream = useRef<THREE.Mesh>(null);
  const isDropper = b.kind === "indicator";
  const home = useMemo(() => new THREE.Vector3(...b.pos), [b.pos]);
  const lift = useRef(0);
  const tex = useMemo(() => labelTexture([b.label, b.sub], { w: 256, h: 128, size: b.label.length > 12 ? 30 : 38 }), [b]);
  const H = isDropper ? 0.1 : 0.15;
  const R = isDropper ? 0.03 : 0.046;
  const amIPouring = pouring?.bottleId === b.id;

  useFrame((_, dt) => {
    const g = grp.current;
    if (!g) return;
    lift.current += ((selected && !amIPouring ? 1 : 0) - lift.current) * (1 - Math.exp(-dt * 10));
    if (!amIPouring || !pouring) {
      g.position.set(home.x, home.y + 0.025 * lift.current, home.z);
      g.rotation.set(0, 0, 0);
      if (stream.current) stream.current.visible = false;
      return;
    }
    const p = Math.min(1, (performance.now() - pouring.start) / DURATION);
    const k = smooth(Math.min(1, Math.min(p / 0.3, (1 - p) / 0.2)));
    const tgt = TARGETS[pouring.target];
    g.position.lerpVectors(home, tgt, k);
    g.rotation.x = (isDropper ? -2.5 : -1.25) * k;
    if (p >= 0.5 && !pouring.committed) useStore.getState().commitPour();
    const flow = p > 0.4 && p < 0.78 && !isDropper;
    const drip = p > 0.45 && p < 0.7 && isDropper;
    const s = stream.current;
    if (s) {
      s.visible = flow || drip;
      const top = tgt.y - 0.02;
      const st = useStore.getState().lab;
      const bottom = pouring.target === "flask"
        ? flaskLevel(flask(st).contents.volumeCm3) * FLASK_SCALE + 0.02
        : BOT_Y + LEN * (burette(st).contents.volumeCm3 / BURETTE_CAPACITY);
      const h = Math.max(0.02, top - bottom);
      s.scale.set(drip ? 0.6 : 1, h, drip ? 0.6 : 1);
      s.position.set(0, bottom + h / 2, 0);
    }
    if (p >= 1) useStore.getState().endPour();
  });

  return (
    <>
    <group
      ref={grp}
      scale={1.05}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (useStore.getState().pouring) return;
        select(selected ? null : b.id);
      }}
    >
      {/* bottle body */}
      <mesh castShadow position={[0, H / 2, 0]}>
        <cylinderGeometry args={[R, R, H, 32]} />
        <meshPhysicalMaterial color={b.colour} transparent opacity={0.28} roughness={0.05} clearcoat={1} depthWrite={false} emissive={hover || selected ? "#2a6fb0" : "#000"} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, H * 0.35, 0]}>
        <cylinderGeometry args={[R - 0.003, R - 0.003, H * 0.7, 32]} />
        <meshPhysicalMaterial color={b.liquid} transparent opacity={0.78} roughness={0.1} />
      </mesh>
      <mesh castShadow position={[0, H + 0.012, 0]}>
        <cylinderGeometry args={[R * 0.4, R * 0.55, 0.026, 20]} />
        <meshStandardMaterial color={isDropper ? "#1d1d1d" : "#2b3a4a"} roughness={0.5} />
      </mesh>
      <mesh position={[0, H + 0.032, 0]} castShadow>
        {isDropper ? <sphereGeometry args={[R * 0.45, 16, 16]} /> : <cylinderGeometry args={[R * 0.42, R * 0.42, 0.02, 20]} />}
        <meshStandardMaterial color={isDropper ? "#1d1d1d" : "#101820"} roughness={0.6} />
      </mesh>
      <mesh position={[0, H * 0.5, R + 0.0008]}>
        <planeGeometry args={[R * 1.7, R * 0.85]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
    {/* pour stream, in world space */}
    <mesh ref={stream} visible={false}>
      <cylinderGeometry args={[0.005, 0.005, 1, 8]} />
      <meshPhysicalMaterial color={b.liquid} transparent opacity={0.8} roughness={0.1} />
    </mesh>
    </>
  );
}
