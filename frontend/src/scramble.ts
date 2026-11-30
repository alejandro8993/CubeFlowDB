// Mezclas al estilo WCA (movimientos aleatorios) para el cronómetro.
import { sq1Move, sq1Solved, type Sq1 } from "./sim/square1";
import type { SimId } from "./sim";

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const SUF = ["", "'", "2"];

// Cubos: sin repetir cara seguida (R tras R o Rw) ni tres giros seguidos del mismo eje (R L R)
const AXIS: Record<string, number> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
function cube(faces: string[], len: number) {
  const face = (m?: string) => m?.[0];
  const out: string[] = [];
  while (out.length < len) {
    const m = pick(faces);
    const a = face(out.at(-1)), b = face(out.at(-2));
    if (a === m[0]) continue;
    if (a && b && AXIS[a] === AXIS[m[0]] && AXIS[b] === AXIS[m[0]]) continue;
    out.push(m + pick(SUF));
  }
  return out.join(" ");
}

function cornerTurns(moves: string[], len: number) {
  const out: string[] = [];
  while (out.length < len) {
    const m = pick(moves);
    if (out.at(-1)?.[0] === m) continue;
    out.push(m + pick(["", "'"]));
  }
  return out;
}

function pyraminx() {
  const tips = ["l", "r", "b", "u"].map((t) => pick(["", t, t + "'"])).filter(Boolean);
  return [...cornerTurns(["U", "L", "R", "B"], 11), ...tips].join(" ");
}

function megaminx() {
  const lines: string[] = [];
  for (let l = 0; l < 7; l++) {
    const row: string[] = [];
    for (let k = 0; k < 10; k++) row.push((k % 2 ? "D" : "R") + pick(["++", "--"]));
    row.push(pick(["U", "U'"]));
    lines.push(row.join(" "));
  }
  return lines.join("\n");
}

function square1() {
  let s: Sq1 = sq1Solved();
  const out: string[] = [];
  for (let k = 0; k < 12; k++) {
    for (let tries = 0; tries < 200; tries++) {
      const x = Math.floor(Math.random() * 12) - 5, y = Math.floor(Math.random() * 12) - 5;
      if (!x && !y && k > 0) continue;
      try {
        const t = sq1Move(sq1Move(s, `(${x},${y})`), "/");
        s = t;
        out.push(x || y ? `(${x},${y}) /` : "/");
        break;
      } catch { /* corte imposible: probar otro giro */ }
    }
  }
  return out.join(" ");
}

export function scramble(id: SimId): string {
  switch (id) {
    case "2x2": return cube(["R", "U", "F"], 11);
    case "3x3": return cube(["R", "L", "U", "D", "F", "B"], 25);
    case "4x4": return cube(["R", "L", "U", "D", "F", "B", "Rw", "Uw", "Fw"], 40);
    case "5x5": return cube(["R", "L", "U", "D", "F", "B", "Rw", "Lw", "Uw", "Dw", "Fw", "Bw"], 60);
    case "pyraminx": return pyraminx();
    case "megaminx": return megaminx();
    case "skewb": return cornerTurns(["R", "U", "L", "B"], 11).join(" ");
    case "square-1": return square1();
  }
}
