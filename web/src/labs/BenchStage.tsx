import { lazy, Suspense } from "react";
import type { StageSpec } from "../lab/stage/spec";

const Canvas3D = lazy(() => import("../lab/stage/stages"));

/** A 3D view of the apparatus on the bench, driven by the bench's own state. Loads three.js on demand. */
export function BenchStage({ spec, height = 400 }: { spec: StageSpec; height?: number }) {
  return (
    <div className="stage" style={{ height }}>
      <Suspense fallback={<div className="stagewait">Loading 3D bench…</div>}>
        <Canvas3D spec={spec} />
      </Suspense>
      <div className="stagehint">Drag to look around</div>
    </div>
  );
}
