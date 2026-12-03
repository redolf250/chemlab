import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, Environment, Lightformer } from "@react-three/drei";
import { useStore, BOTTLES, type View } from "../store";
import { Stand, Burette, Flask, BottleMesh, tapRate } from "./Apparatus";
import { Room, COLLIDERS, X0, X1, Z0, Z1, FLOOR, CEIL } from "./Room";

const VIEWS: Record<View, [number, number, number, number, number, number]> = {
  overview: [0.3, 0.62, 2.15, 0.0, 0.52, -0.05],
  burette: [0.22, 0.88, 1.3, 0, 0.88, 0],
  flask: [0.0, 0.42, 0.85, 0, 0.2, 0],
};

/** Where to stand and what to look at in walk mode: [x, z, targetX, targetY, targetZ]. */
const WALK_VIEWS: Record<View, [number, number, number, number, number]> = {
  overview: [0.4, 2.0, 0, 0.45, -0.1],
  burette: [0.1, 1.05, 0, 0.9, 0],
  flask: [0.0, 1.0, 0, 0.1, 0],
};
const EYE = 0.78; // 1.68 m eye height minus the 0.9 m bench height
const RADIUS = 0.26;

function Rig() {
  const ref = useRef<CameraControls>(null);
  const view = useStore((s) => s.view);
  const first = useRef(true);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(X0 + 0.3, FLOOR + 0.1, Z0 + 0.2), new THREE.Vector3(X1 - 0.3, CEIL - 0.2, Z1 - 0.3)));
    c.boundaryEnclosesCamera = true;
    const v = VIEWS[view];
    c.setLookAt(v[0], v[1], v[2], v[3], v[4], v[5], !first.current);
    first.current = false;
  }, [view]);
  return <CameraControls ref={ref} makeDefault minDistance={0.35} maxDistance={4} maxPolarAngle={Math.PI / 2.02} smoothTime={0.25} />;
}

/** First-person walking: WASD / arrows to move, drag on empty space to look. */
function WalkRig() {
  const { camera, gl, set } = useThree();
  const view = useStore((s) => s.view);
  const pose = useRef({ x: 0.4, z: 2.0, yaw: 0, pitch: -0.2 });
  const goal = useRef<{ x: number; z: number; yaw: number; pitch: number } | null>(null);
  const keys = useRef(new Set<string>());
  const shift = useRef(false);
  const gate = useRef({ enabled: true });

  // apparatus sets gate.enabled = false while the tap lever or flask is being dragged
  useEffect(() => {
    set({ controls: gate.current as never });
    return () => set({ controls: null as never });
  }, [set]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.rotation.order = "YXZ";
    cam.fov = 62;
    cam.updateProjectionMatrix();
    return () => { cam.fov = 38; cam.updateProjectionMatrix(); cam.rotation.order = "XYZ"; };
  }, [camera]);

  // presets: walk to a good spot and look at the target
  useEffect(() => {
    const [x, z, tx, ty, tz] = WALK_VIEWS[view];
    const dx = tx - x, dz = tz - z, dy = ty - EYE;
    goal.current = { x, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }, [view]);

  useEffect(() => {
    const typing = (e: KeyboardEvent) => ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName);
    const down = (e: KeyboardEvent) => {
      shift.current = e.shiftKey;
      if (typing(e)) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        keys.current.add(e.code); goal.current = null; e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => { shift.current = e.shiftKey; keys.current.delete(e.code); };
    let dragging = false, moved = 0;
    const pd = () => { dragging = true; moved = 0; };
    const pm = (e: PointerEvent) => {
      if (!dragging || !gate.current.enabled) return;
      moved += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (moved < 3) return;
      goal.current = null;
      const p = pose.current;
      p.yaw -= e.movementX * 0.0038;
      p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - e.movementY * 0.0038));
    };
    const pu = () => { dragging = false; };
    const blur = () => keys.current.clear();
    const el = gl.domElement;
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", pd); window.addEventListener("pointermove", pm); window.addEventListener("pointerup", pu);
    return () => {
      window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", pd); window.removeEventListener("pointermove", pm); window.removeEventListener("pointerup", pu);
    };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const p = pose.current;
    const k = keys.current;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const str = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const g = goal.current;
    if (g) {
      const a = 1 - Math.exp(-dt * 4);
      let dyaw = g.yaw - p.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      p.x += (g.x - p.x) * a; p.z += (g.z - p.z) * a;
      p.yaw += dyaw * a; p.pitch += (g.pitch - p.pitch) * a;
      if (Math.hypot(g.x - p.x, g.z - p.z) < 0.01 && Math.abs(dyaw) < 0.01) goal.current = null;
    } else if (fwd || str) {
      const speed = shift.current ? 3.2 : 1.7;
      const mx = -Math.sin(p.yaw) * fwd + Math.cos(p.yaw) * str;
      const mz = -Math.cos(p.yaw) * fwd - Math.sin(p.yaw) * str;
      const len = Math.hypot(mx, mz) || 1;
      p.x += (mx / len) * speed * dt; p.z += (mz / len) * speed * dt;
    }
    // room walls and furniture
    p.x = Math.max(X0 + RADIUS, Math.min(X1 - RADIUS, p.x));
    p.z = Math.max(Z0 + RADIUS, Math.min(Z1 - RADIUS, p.z));
    for (const [x0, x1, z0, z1] of COLLIDERS) {
      const ax0 = x0 - RADIUS, ax1 = x1 + RADIUS, az0 = z0 - RADIUS, az1 = z1 + RADIUS;
      if (p.x > ax0 && p.x < ax1 && p.z > az0 && p.z < az1) {
        const push = [p.x - ax0, ax1 - p.x, p.z - az0, az1 - p.z];
        const m = Math.min(...push);
        if (m === push[0]) p.x = ax0; else if (m === push[1]) p.x = ax1; else if (m === push[2]) p.z = az0; else p.z = az1;
      }
    }
    camera.position.set(p.x, EYE, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0);
  });
  return null;
}

/** Turns the tap position into discrete 0.05 cm3 drops. Also handles keyboard control. */
function TapDriver() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const rate = tapRate(useStore.getState().tap);
    if (rate <= 0) { acc.current = 0; return; }
    acc.current += rate * Math.min(dt, 0.1);
    let n = 0;
    while (acc.current >= 1 && n < 4) {
      acc.current -= 1; n++;
      if (!useStore.getState().drop()) { acc.current = 0; break; }
    }
  });
  useEffect(() => {
    const typing = (e: KeyboardEvent) => ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName);
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (e.code === "Space") { e.preventDefault(); if (!e.repeat) useStore.getState().setTap(e.shiftKey ? 0.9 : 0.3); }
      if (e.code === "KeyF" && !e.repeat) useStore.getState().drop();
    };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") useStore.getState().setTap(0); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);
  return null;
}

export function LabScene() {
  const select = useStore((s) => s.select);
  const camMode = useStore((s) => s.camMode);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: VIEWS.overview.slice(0, 3) as [number, number, number], fov: 38, near: 0.05, far: 40 }}
      onPointerMissed={() => { if (!useStore.getState().pouring) select(null); }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={["#0d1620"]} />
      <ambientLight intensity={0.5} />
      <directionalLight castShadow position={[1.8, 2.4, 2.6]} intensity={0.9} shadow-mapSize={[2048, 2048]} shadow-camera-left={-2.5} shadow-camera-right={2.5} shadow-camera-top={2} shadow-camera-bottom={-1.5} shadow-bias={-0.0004} />
      <Suspense fallback={null}>
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={1.4} position={[0, 3, 2]} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={0.9} position={[-4, 1.5, 0]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
          <Lightformer form="rect" intensity={0.7} position={[4, 1, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
          <Lightformer form="ring" intensity={1.5} position={[0, 1, -3]} scale={3} />
        </Environment>
        <Room />
        <Stand />
        <Burette />
        <Flask />
        {BOTTLES.map((b) => <BottleMesh key={b.id} b={b} />)}
      </Suspense>
      <TapDriver />
      {camMode === "orbit" ? <Rig key="orbit" /> : <WalkRig key="walk" />}
    </Canvas>
  );
}
