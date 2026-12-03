import type { Solution } from "./solution";
import { getSubstance, LabError } from "./substances";

const KW = 1e-14;

/** Mean negative charge per mole of a weak acid family (total concentration 1). */
function meanNegativeCharge(h: number, pKas: number[]): number {
  const n = pKas.length;
  // terms[j] ∝ fraction of species that has lost j protons
  const terms: number[] = [];
  let prodK = 1;
  for (let j = 0; j <= n; j++) {
    if (j > 0) prodK *= 10 ** -pKas[j - 1]!;
    terms.push(h ** (n - j) * prodK);
  }
  const total = terms.reduce((s, t) => s + t, 0);
  return terms.reduce((s, t, j) => s + (j * t) / total, 0);
}

/**
 * pH from a single charge-balance equation (valid for strong, weak and
 * polyprotic systems alike):
 *   [H+] + Σcations = [OH-] + Σstrong anions + Σ C_i · n̄_i([H+])
 * The left-minus-right residual increases monotonically with [H+], so
 * bisection on log10[H+] is robust and deterministic.
 */
export function solvePH(s: Solution): number {
  if (s.volumeCm3 <= 0) throw new LabError("Cannot compute pH of an empty vessel.");
  const V = s.volumeCm3 / 1000;
  let cat = 0;
  let an = 0;
  const weak: { c: number; pKas: number[] }[] = [];
  for (const [id, n] of Object.entries(s.moles)) {
    const sub = getSubstance(id);
    cat += (n * sub.cationEq) / V;
    an += (n * sub.strongAnionEq) / V;
    if (sub.weakPKas.length) weak.push({ c: n / V, pKas: sub.weakPKas });
  }
  const residual = (h: number) =>
    h + cat - KW / h - an - weak.reduce((sum, w) => sum + w.c * meanNegativeCharge(h, w.pKas), 0);

  let lo = -15; // log10[H+]
  let hi = 1.5;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (residual(10 ** mid) > 0) hi = mid;
    else lo = mid;
  }
  return -(lo + hi) / 2;
}
