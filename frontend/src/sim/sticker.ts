// Puzzles de pegatinas: cubos NxN, Pyraminx, Skewb y Megaminx.
// El estado es la cara de origen (color) de la pegatina que hay en cada hueco.
import { parse as parseCube } from "../moves";
import {
  applyPerm, centroid, composePow, cross, dot, lerp, mul, sub, turnPerm, unit,
  type Face, type Facelet, type Perm, type V3,
} from "./geom";

export class StickerPuzzle {
  private cache = new Map<string, Perm>();
  constructor(
    readonly faces: Face[],
    readonly facelets: Facelet[],
    // token → clave de la permutación y cómo construirla
    private moveOf: (tok: string) => { key: string; make: () => Perm },
  ) {}

  solved() {
    return Uint8Array.from(this.facelets, (f) => f.face);
  }

  perm(tok: string): Perm {
    const { key, make } = this.moveOf(tok);
    let p = this.cache.get(key);
    if (!p) { p = make(); this.cache.set(key, p); }
    return p;
  }

  apply(s: Uint8Array, alg: string) {
    for (const t of tokens(alg)) s = applyPerm(s, this.perm(t));
    return s;
  }
}

export const tokens = (alg: string) => alg.replace(/[()]/g, " ").trim().split(/\s+/).filter(Boolean);
const bad = (t: string): never => { throw new Error(`Movimiento no válido: ${t}`); };

// Pegatinas en orden por cara
function build(faces: Face[], perFace: (f: Face, i: number) => V3[][]): Facelet[] {
  const out: Facelet[] = [];
  faces.forEach((f, i) => perFace(f, i).forEach((pts) => out.push({ pts, c: centroid(pts), face: i })));
  return out;
}

// Las k pegatinas más cercanas al exterior en la dirección n (una capa)
function topK(facelets: Facelet[], n: V3, k: number) {
  const order = facelets.map((f, i) => [dot(f.c, n), i] as const).sort((a, b) => b[0] - a[0]);
  return new Set(order.slice(0, k).map(([, i]) => i));
}

// ---------- Cubos NxN (caras R L U D F B) ----------
const CUBE_N: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function makeCube(n: number) {
  const h = n / 2;
  const faces: Face[] = CUBE_N.map((nv) => {
    const k = nv.findIndex((v) => v !== 0);
    const a = (k + 1) % 3, b = (k + 2) % 3;
    const corner = (x: number, y: number): V3 => { const p: V3 = [0, 0, 0]; p[k] = nv[k] * h; p[a] = x; p[b] = y; return p; };
    return { n: nv, pts: [corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)] };
  });
  const facelets = build(faces, (f) => {
    const nv = f.n, k = nv.findIndex((v) => v !== 0);
    const a = (k + 1) % 3, b = (k + 2) % 3;
    const out: V3[][] = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const p = (x: number, y: number): V3 => { const q: V3 = [0, 0, 0]; q[k] = nv[k] * h; q[a] = x - h; q[b] = y - h; return q; };
        out.push([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]);
      }
    return out;
  });
  const AX: Record<string, V3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const layer = (c: V3, ax: number) => Math.min(n - 1, Math.max(0, Math.floor(c[ax] + h)));
  return new StickerPuzzle(faces, facelets, (tok) => {
    const [m] = parseCube(tok, n); // lanza error si no es válido
    const ax = "xyz".indexOf(m.axis);
    const q = ((Math.round(m.angle / (Math.PI / 2)) % 4) + 4) % 4;
    const key = `${m.axis}${m.layers.join(",")}:${q}`;
    return {
      key,
      make: () => turnPerm(facelets, AX[m.axis], (q * Math.PI) / 2, (f) => m.layers.includes(layer(f.c, ax))),
    };
  });
}

// ---------- Pyraminx (WCA: cara de abajo horizontal y una cara de frente) ----------
// Caras: 0 delante (U L R), 1 izquierda (U B L), 2 derecha (U R B), 3 abajo (L B R)
export function makePyraminx() {
  const a = 3, H = a * Math.sqrt(2 / 3);
  const V: Record<string, V3> = {
    U: [0, (3 * H) / 4, 0],
    L: [-a / 2, -H / 4, a / (2 * Math.sqrt(3))],
    R: [a / 2, -H / 4, a / (2 * Math.sqrt(3))],
    B: [0, -H / 4, -a / Math.sqrt(3)],
  };
  const tri = [["U", "L", "R"], ["U", "B", "L"], ["U", "R", "B"], ["L", "B", "R"]];
  const faces: Face[] = tri.map((t) => {
    const pts = t.map((k) => V[k]);
    return { n: unit(centroid(pts)), pts };
  });
  const facelets = build(faces, (f) => {
    const [A, B, C] = f.pts;
    const P = (i: number, j: number): V3 => {
      const u = mul(sub(B, A), i / 3), v = mul(sub(C, A), j / 3);
      return [A[0] + u[0] + v[0], A[1] + u[1] + v[1], A[2] + u[2] + v[2]];
    };
    const out: V3[][] = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3 - i; j++) {
        out.push([P(i, j), P(i + 1, j), P(i, j + 1)]);
        if (i + j <= 1) out.push([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
      }
    return out;
  });
  // Altura de la cara opuesta a 0 y del vértice a H: punta > 2H/3, dos capas > H/3
  return new StickerPuzzle(faces, facelets, (tok) => {
    const m = /^([ULRBulrb])('?)$/.exec(tok) ?? bad(tok);
    const axis = unit(V[m[1].toUpperCase()]);
    const tip = m[1] === m[1].toLowerCase();
    const lim = (tip ? (2 * H) / 3 : H / 3) - H / 4;
    const k = m[2] ? 2 : 1;
    return {
      key: m[1] + k,
      make: () => turnPerm(facelets, axis, (-2 * Math.PI * k) / 3, (f) => dot(f.c, axis) > lim),
    };
  });
}

// ---------- Skewb (WCA: R = vértice abajo-derecha-atrás, U = arriba-izquierda-atrás,
// L = abajo-izquierda-delante, B = abajo-izquierda-atrás) ----------
export function makeSkewb() {
  const faces: Face[] = CUBE_N.map((nv) => {
    const k = nv.findIndex((v) => v !== 0);
    const a = (k + 1) % 3, b = (k + 2) % 3;
    const p = (x: number, y: number): V3 => { const q: V3 = [0, 0, 0]; q[k] = nv[k]; q[a] = x; q[b] = y; return q; };
    return { n: nv, pts: [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)] };
  });
  const facelets = build(faces, (f) => {
    const nv = f.n, k = nv.findIndex((v) => v !== 0);
    const a = (k + 1) % 3, b = (k + 2) % 3;
    const p = (x: number, y: number): V3 => { const q: V3 = [0, 0, 0]; q[k] = nv[k]; q[a] = x; q[b] = y; return q; };
    const out: V3[][] = [[p(1, 0), p(0, 1), p(-1, 0), p(0, -1)]];
    for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) out.push([p(x, 0), p(x, y), p(0, y)]);
    return out;
  });
  const CORNER: Record<string, V3> = { R: [1, -1, -1], U: [-1, 1, -1], L: [-1, -1, 1], B: [-1, -1, -1] };
  const ROT: Record<string, V3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  return new StickerPuzzle(faces, facelets, (tok) => {
    const m = /^([RULBxyz])(2?)('?)$/.exec(tok) ?? bad(tok);
    if (m[1] in ROT) {
      const q = m[2] ? 2 : m[3] ? 3 : 1;
      return { key: m[1] + q, make: () => turnPerm(facelets, ROT[m[1]], (-q * Math.PI) / 2, () => true) };
    }
    if (m[2]) bad(tok);
    const axis = unit(CORNER[m[1]]);
    const k = m[3] ? 2 : 1;
    return { key: m[1] + k, make: () => turnPerm(facelets, axis, (-2 * Math.PI * k) / 3, (f) => dot(f.c, axis) > 0) };
  });
}

// ---------- Megaminx ----------
// Caras: 0 U · 1-5 corona superior (F, R, BR, BL, L) · 6-10 corona inferior (DR, DBR, B, DBL, DL) · 11 D
export const MEGA_FACES = ["U", "F", "R", "BR", "BL", "L", "DR", "DBR", "B", "DBL", "DL", "D"];

export function makeMegaminx() {
  const ct = 1 / Math.sqrt(5), st = 2 / Math.sqrt(5);
  const deg = Math.PI / 180;
  const normals: V3[] = [[0, 1, 0]];
  for (let k = 0; k < 5; k++) normals.push([st * Math.sin(72 * k * deg), ct, st * Math.cos(72 * k * deg)]);
  for (let k = 0; k < 5; k++) normals.push([st * Math.sin((72 * k + 36) * deg), -ct, st * Math.cos((72 * k + 36) * deg)]);
  normals.push([0, -1, 0]);
  // Caras contiguas: ángulo entre normales ≈ 63,4°
  const adj = (i: number, j: number) => i !== j && Math.abs(dot(normals[i], normals[j]) - ct) < 1e-9;
  const solve3 = (a: V3, b: V3, c: V3): V3 => {
    // a·x = b·x = c·x = 1
    const det = dot(a, cross(b, c));
    const s = mul(cross(b, c), 1 / det), t = mul(cross(c, a), 1 / det), u = mul(cross(a, b), 1 / det);
    return [s[0] + t[0] + u[0], s[1] + t[1] + u[1], s[2] + t[2] + u[2]];
  };
  const faces: Face[] = normals.map((n, i) => {
    const nb = normals.map((_, j) => j).filter((j) => adj(i, j));
    const pts: V3[] = [];
    for (const j of nb) for (const k of nb) if (j < k && adj(j, k)) pts.push(solve3(n, normals[j], normals[k]));
    const c = mul(n, 1);
    const ref = unit(sub(pts[0], c)), ref2 = cross(n, ref);
    pts.sort((p, q) => Math.atan2(dot(sub(p, c), ref2), dot(sub(p, c), ref)) - Math.atan2(dot(sub(q, c), ref2), dot(sub(q, c), ref)));
    return { n, pts };
  });
  const facelets = build(faces, (f) => {
    const c = centroid(f.pts), v = f.pts, t = 0.34;
    const W = v.map((p) => lerp(c, p, 0.45));
    const P = (i: number) => lerp(v[i], v[(i + 1) % 5], t);
    const Q = (i: number) => lerp(v[i], v[(i + 1) % 5], 1 - t);
    const out: V3[][] = [W];
    for (let i = 0; i < 5; i++) {
      out.push([v[i], P(i), W[i], Q((i + 4) % 5)]);
      out.push([P(i), Q(i), W[(i + 1) % 5], W[i]]);
    }
    return out;
  });
  const layers = normals.map((n) => topK(facelets, n, 26));
  const idx = (name: string) => MEGA_FACES.indexOf(name);
  return new StickerPuzzle(faces, facelets, (tok) => {
    let m = /^([RD])(\+\+|--)$/.exec(tok);
    if (m) {
      // R++: todo menos la capa L, 2/5 horario visto desde la derecha · D++: todo menos U, visto desde abajo
      const keep = m[1] === "R" ? idx("L") : idx("U");
      const axis = mul(normals[keep], -1);
      const k = m[2] === "++" ? 2 : 3;
      return { key: tok, make: () => turnPerm(facelets, axis, (-2 * Math.PI * k) / 5, (_, i) => !layers[keep].has(i)) };
    }
    m = /^(DBR|DBL|BR|BL|DR|DL|U|F|R|L|B|D|y)(2?)('?)$/.exec(tok) ?? bad(tok);
    const k = (m[2] ? 2 : 1) * (m[3] ? -1 : 1);
    const q = ((k % 5) + 5) % 5;
    if (m[1] === "y") return { key: "y" + q, make: () => turnPerm(facelets, normals[0], (-2 * Math.PI * q) / 5, () => true) };
    const f = idx(m[1]);
    return {
      key: m[1] + q,
      make: () => composePow(turnPerm(facelets, normals[f], (-2 * Math.PI) / 5, (_, i) => layers[f].has(i)), q),
    };
  });
}
