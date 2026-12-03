/** What a bench tells its 3D stage to draw. Plain data, so the benches stay free of three.js. */
export interface TubeSpec { id: number; liquid: string; ppt?: string | null; label: string; solid?: string | null; bubbles?: number }
export type StageSpec =
  | { kind: "qual"; tubes: { id: number; liquid: string; ppt: string | null; label: string }[]; active: number | null; dropSeq: number; reagent: string | null }
  | { kind: "tubes"; tubes: TubeSpec[]; bottles: { label: string; colour: string }[]; active: number | null; dropSeq: number; activeBottle: number | null }
  | { kind: "electro"; electrolyte: string; electrodes: string; amps: number; secs: number; running: boolean; cathodeGasCm3: number; anodeGasCm3: number; cathodeCu: boolean; anodeCu: boolean; fade: number }
  | { kind: "gas"; method: string; produced: boolean; collectedCm3: number; heated: boolean; gasId: string | null; seq: number }
  | { kind: "heat"; power: number; tempC: number; massG: number }
  | { kind: "cup"; tempC: number; mixed: boolean }
  | { kind: "flame"; hex: string | null; seq: number; labels: string[] }
  | { kind: "cell"; a: string; b: string; bridge: boolean; volts: number }
  | { kind: "filter"; mixed: boolean; filtered: boolean; filtrateFrac: number; crystals: number; dishLevel: number }
  | { kind: "crucible"; power: number; waterLeft: number }
  | { kind: "bath"; tempC: number; state: "none" | "clear" | "crystals" | "undissolved" }
  | { kind: "vflask"; frac: number; overshoot: boolean; grams: number | null; beaker: number }
  | { kind: "titr"; fill: number; burColour: string; flaskColour: string; flaskLevel: number; seq: number }
  | { kind: "rate"; mode: "cross" | "marble"; seq: number; volFrac: number; powder: boolean }
  | { kind: "reflux"; running: boolean; catalyst: boolean; ester: number };
