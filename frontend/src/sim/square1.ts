// Square-1. Cada capa tiene 12 huecos de 30°: las aristas ocupan 1 y las esquinas 2.
// Ángulos vistos desde arriba, crecientes en sentido antihorario; el hueco 0 empieza en el corte
// delantero (WCA: la pieza pequeña de la capa del medio a la izquierda de la cara de delante).
// (x, y): capa de arriba x·30° horario visto desde arriba y la de abajo y·30° horario visto desde abajo.
// "/": giro de 180° de la mitad derecha (huecos 0-5 de las dos capas).

export interface Sq1 { top: number[]; bot: number[]; mid: number }

interface Piece { corner: boolean; ud: string; sides: string[] }

// Colores: arriba amarillo, abajo blanco, delante rojo, derecha verde, detrás naranja, izquierda azul
const F = "R", Rt = "G", Bk = "O", Lf = "B";
const LAYOUT: [boolean, string[]][] = [
  [false, [F]], [true, [F, Rt]], [false, [Rt]], [true, [Rt, Bk]],
  [false, [Bk]], [true, [Bk, Lf]], [false, [Lf]], [true, [Lf, F]],
];

const PIECES: Piece[] = [];
function layer(ud: string) {
  const slots: number[] = [];
  for (const [corner, sides] of LAYOUT) {
    const id = PIECES.length;
    PIECES.push({ corner, ud, sides });
    slots.push(id * 2);
    if (corner) slots.push(id * 2 + 1);
  }
  return slots;
}
const SOLVED_TOP = layer("Y");
const SOLVED_BOT = layer("W");

export const sq1Solved = (): Sq1 => ({ top: [...SOLVED_TOP], bot: [...SOLVED_BOT], mid: 0 });

const pieceAt = (v: number) => v >> 1;

// ¿El corte pasa entre piezas en esta capa? (huecos 11|0 y 5|6)
const cutOk = (l: number[]) => pieceAt(l[11]) !== pieceAt(l[0]) && pieceAt(l[5]) !== pieceAt(l[6]);

const TOKEN = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|\//g;

export function sq1Tokens(alg: string) {
  const out: string[] = [];
  const rest = alg.replace(TOKEN, (m) => { out.push(m.replace(/\s+/g, "")); return " "; });
  if (rest.trim()) throw new Error(`Movimiento no válido: ${rest.trim().split(/\s+/)[0]}`);
  return out;
}

export function sq1Move(s: Sq1, tok: string): Sq1 {
  if (tok === "/") {
    if (!cutOk(s.top) || !cutOk(s.bot)) throw new Error("Corte imposible en esta posición");
    const top = [...s.top], bot = [...s.bot];
    for (let k = 0; k < 6; k++) { top[5 - k] = s.bot[k]; bot[5 - k] = s.top[k]; }
    return { top, bot, mid: s.mid ^ 1 };
  }
  const m = /^\((-?\d+),(-?\d+)\)$/.exec(tok);
  if (!m) throw new Error(`Movimiento no válido: ${tok}`);
  const x = +m[1], y = +m[2];
  const top = new Array<number>(12), bot = new Array<number>(12);
  for (let k = 0; k < 12; k++) {
    top[(((k - x) % 12) + 12) % 12] = s.top[k];
    bot[(((k + y) % 12) + 12) % 12] = s.bot[k];
  }
  return { top, bot, mid: s.mid };
}

export const sq1Apply = (s: Sq1, alg: string) => sq1Tokens(alg).reduce(sq1Move, s);

// Forma de cubo: aristas y esquinas alternadas en las dos capas y capa del medio cuadrada
export function sq1IsCube(s: Sq1) {
  const ok = (l: number[]) => "ecc".repeat(8).includes(l.map((v) => (PIECES[pieceAt(v)].corner ? "c" : "e")).join(""));
  return ok(s.top) && ok(s.bot) && s.mid === 0;
}

// Clave para diagramas: por hueco, tipo (e arista, c/d mitades de esquina), color de arriba/abajo
// y color lateral; al final, la capa del medio (0 o 1). "mask" deja visibles solo los colores
// de arriba y abajo ("top") o todo ("").
export function sq1Key(s: Sq1, mask = "") {
  // en las esquinas, "c" = la otra mitad está en el hueco siguiente y "d" = en el anterior
  const layer = (l: number[]) => l.map((v, k) => {
    const p = PIECES[pieceAt(v)];
    const kind = !p.corner ? "e" : pieceAt(l[(k + 1) % 12]) === pieceAt(v) ? "c" : "d";
    const side = p.sides[v & 1];
    return kind + p.ud + (mask === "top" ? "X" : side);
  }).join("");
  return layer(s.top) + layer(s.bot) + s.mid;
}

export const sq1Same = (a: Sq1, b: Sq1) => sq1Key(a) === sq1Key(b);

// ---------- Para el visor 3D ----------
export const SQ1_START = -105; // ángulo (grados) donde empieza el hueco 0
export const SQ1_AXIS = -15;   // dirección del eje del corte "/" (perpendicular al corte)

// Piezas con su sitio en el puzzle resuelto: capa y primer hueco que ocupan
export interface Sq1Piece { corner: boolean; ud: string; sides: string[]; top: boolean; slot: number }
export const SQ1_PIECES: Sq1Piece[] = PIECES.map((p, id) => {
  const k = SOLVED_TOP.indexOf(id * 2);
  return k >= 0 ? { ...p, top: true, slot: k } : { ...p, top: false, slot: SOLVED_BOT.indexOf(id * 2) };
});

// Dónde está cada pieza en un estado: capa y primer hueco (en sentido creciente) que ocupa
export function sq1Where(s: Sq1) {
  const out = SQ1_PIECES.map(() => ({ top: true, slot: 0 }));
  for (const [top, l] of [[true, s.top], [false, s.bot]] as const)
    for (let k = 0; k < 12; k++) {
      const id = pieceAt(l[k]);
      // en las esquinas, el primer hueco es el que no tiene a la misma pieza justo antes
      if (PIECES[id].corner && pieceAt(l[(k + 11) % 12]) === id) continue;
      out[id] = { top, slot: k };
    }
  return out;
}
