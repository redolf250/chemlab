import * as THREE from "three";

/** Conical flask outer profile (r, y) in scene units (metres-ish). */
export const FLASK_PROFILE: [number, number][] = [
  [0.0, 0.0], [0.082, 0.0], [0.092, 0.012], [0.088, 0.03],
  [0.034, 0.165], [0.027, 0.185], [0.027, 0.225], [0.033, 0.232],
];
const WALL = 0.004;
const inner = FLASK_PROFILE.slice(1, 6).map(([r, y]): [number, number] => [Math.max(0.001, r - WALL), y + (y === 0 ? 0.004 : 0)]);

/** Volume (model units) of liquid up to height h inside the flask. */
function volumeUpTo(h: number): number {
  let v = 0;
  const pts = [[0, 0.004] as [number, number], ...inner];
  for (let i = 0; i < pts.length - 1; i++) {
    const [r0, y0] = pts[i]!, [r1, y1] = pts[i + 1]!;
    if (h <= y0) break;
    const top = Math.min(h, y1);
    const t = (top - y0) / (y1 - y0 || 1);
    const rt = r0 + (r1 - r0) * t;
    const dy = top - y0;
    v += (Math.PI * dy * (r0 * r0 + r0 * rt + rt * rt)) / 3;
  }
  return v;
}
const K = 250 / volumeUpTo(0.15); // 250 cm3 ~ 0.15 m of liquid height

export function flaskLevel(volumeCm3: number): number {
  const target = volumeCm3 / K;
  let lo = 0, hi = 0.22;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (volumeUpTo(mid) < target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function flaskLiquidGeometry(level: number): THREE.LatheGeometry | null {
  if (level < 0.005) return null;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0.004)];
  const poly: [number, number][] = [[0, 0.004], ...inner];
  for (let i = 0; i < poly.length - 1; i++) {
    const [r0, y0] = poly[i]!, [r1, y1] = poly[i + 1]!;
    if (level >= y1) { pts.push(new THREE.Vector2(r1, y1)); continue; }
    const t = (level - y0) / (y1 - y0);
    pts.push(new THREE.Vector2(r0 + (r1 - r0) * t, level));
    break;
  }
  pts.push(new THREE.Vector2(0, level));
  return new THREE.LatheGeometry(pts, 48);
}

export function flaskGlassGeometry(): THREE.LatheGeometry {
  return new THREE.LatheGeometry(FLASK_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 56);
}

const cache = new Map<string, THREE.CanvasTexture>();
export function labelTexture(lines: string[], opts: { w?: number; h?: number; bg?: string; fg?: string; size?: number } = {}): THREE.CanvasTexture {
  const key = JSON.stringify([lines, opts]);
  const hit = cache.get(key);
  if (hit) return hit;
  const { w = 256, h = 128, bg = "#fafafa", fg = "#102030", size = 40 } = opts;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  if (bg !== "transparent") { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((t, i) => {
    g.font = `${i === 0 ? "700" : "400"} ${i === 0 ? size : size * 0.6}px system-ui, sans-serif`;
    g.fillText(t, w / 2, (h * (i + 1)) / (lines.length + 1));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export const COLOUR_HEX: Record<string, string> = {
  colourless: "#cfe6f3", red: "#d7263d", orange: "#f28c28", yellow: "#f4d23c", pink: "#e0338a", "pale pink": "#f0a8cb",
};
export const colourOpacity = (name: string) => (name === "colourless" ? 0.45 : 0.8);
