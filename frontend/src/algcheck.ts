// Comprobación en el navegador de los algoritmos que se añaden en Pyraminx, Skewb, Megaminx y
// Square-1 (los cubos NxN los comprueba el servidor). Vale si deja el puzzle igual que alguno de los
// algoritmos que ya tiene el caso, con cualquier giro final de la capa de arriba.
import { getSim, type SimId } from "./sim";

const FINAL: Record<string, string[]> = {
  pyraminx: ["", "U", "U'"],
  skewb: [""],
  megaminx: ["", "U", "U'", "U2", "U2'"],
  "square-1": Array.from({ length: 12 }, (_, k) => (k === 5 ? "" : `(${k - 5},0)`)), // de (-5,0) a (6,0)
};

// Devuelve el error (en español, se traduce con td) o "" si el algoritmo vale.
export function checkOther(puzzle: SimId, setup: string, alg: string, known: string[]): string {
  const sim = getSim(puzzle);
  const start = sim.apply(sim.solved(), setup);
  let end: unknown;
  try {
    end = sim.apply(start, alg);
  } catch (e) {
    return (e as Error).message;
  }
  const goals = new Set<string>();
  for (const k of known) {
    try { goals.add(sim.key(sim.apply(start, k))); } catch { /* algoritmo de referencia mal escrito */ }
  }
  const ok = (FINAL[puzzle] ?? [""]).some((f) => {
    try { return goals.has(sim.key(sim.apply(end, f))); } catch { return false; }
  });
  return ok ? "" : "Ese algoritmo no resuelve este caso";
}
