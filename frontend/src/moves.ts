// Notación de movimientos para cubos NxN (WCA / SiGN):
// R U F L D B · R' R2 · Rw / r (dos capas) · 3Rw (tres capas) · 2R (solo la 2ª capa)
// M E S (capa central; en cubos pares, todas las capas internas) · x y z (giro del cubo entero)
export type Axis = "x" | "y" | "z";
export interface Move {
  token: string;
  axis: Axis;
  layers: number[]; // índices de capa 0..n-1 a lo largo del eje
  angle: number;    // radianes
}

// cara -> eje, lado (+1 / -1) y sentido del giro horario
const FACE: Record<string, [Axis, 1 | -1, number]> = {
  R: ["x", 1, -1], L: ["x", -1, 1],
  U: ["y", 1, -1], D: ["y", -1, 1],
  F: ["z", 1, -1], B: ["z", -1, 1],
};
const TOKEN = /^(\d*)([RLUDFBrludfbMESxyz])(w?)(\d*)('?)(\d*)$/;

export function tokens(alg: string) {
  return alg.replace(/[()]/g, " ").trim().split(/\s+/).filter(Boolean);
}

export function parse(alg: string, n: number): Move[] {
  const out: Move[] = [];
  const all = Array.from({ length: n }, (_, i) => i);
  for (const t of tokens(alg)) {
    const m = TOKEN.exec(t);
    if (!m) throw new Error(`Movimiento no válido: ${t}`);
    const [, pre, L, w, s1, prime, s2] = m;
    const turns = parseInt(s1 || s2 || "1", 10);
    const sign = prime ? -1 : 1;
    let axis: Axis, dir: number, layers: number[];
    if ("xyz".includes(L)) {
      axis = L as Axis; dir = -1; layers = all;
    } else if ("MES".includes(L)) {
      [axis, , dir] = FACE[{ M: "L", E: "D", S: "F" }[L as "M" | "E" | "S"]];
      // impares: la capa central · pares (4x4): todas las capas internas
      layers = n % 2 ? [(n - 1) / 2] : all.slice(1, n - 1);
    } else {
      const U = L.toUpperCase();
      const [ax, side, d] = FACE[U];
      axis = ax; dir = d;
      let idx: number[];
      if (L !== U || w) {
        const k = parseInt(pre || "2", 10);
        idx = Array.from({ length: k }, (_, i) => i + 1);
      } else if (pre) idx = [parseInt(pre, 10)];
      else idx = [1];
      layers = idx.map((k) => (side === 1 ? n - k : k - 1));
    }
    out.push({ token: t, axis, layers, angle: (dir * sign * turns * Math.PI) / 2 });
  }
  return out;
}

export function invert(alg: string) {
  return tokens(alg)
    .reverse()
    .map((t) => (t.endsWith("'") ? t.slice(0, -1) : /2$/.test(t) ? t : t + "'"))
    .join(" ");
}
