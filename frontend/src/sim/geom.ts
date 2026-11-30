// Geometría común de los simuladores: cada puzzle es una lista de pegatinas (facelets) en 3D
// y cada movimiento es un giro de las pegatinas que quedan a un lado de un plano de corte.
// De ahí se calcula una permutación que se aplica al estado (el color de cada hueco).

export type V3 = [number, number, number];
export type P2 = [number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => mul(a, 1 / len(a));
export const lerp = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));
export const centroid = (pts: V3[]): V3 => mul(pts.reduce(add, [0, 0, 0] as V3), 1 / pts.length);

// Giro de v alrededor del eje (unitario) por el ángulo dado (regla de la mano derecha)
export function rot(v: V3, axis: V3, ang: number): V3 {
  const c = Math.cos(ang), s = Math.sin(ang);
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
}

export interface Facelet {
  pts: V3[];   // polígono de la pegatina
  c: V3;       // centro
  face: number; // cara a la que pertenece (en el puzzle resuelto, su color)
}

export interface Face {
  n: V3;      // normal hacia fuera
  pts: V3[];  // vértices del polígono de la cara
}

export type Perm = Int32Array; // nuevo[i] = viejo[perm[i]]

// Permutación de un giro: las pegatinas elegidas giran alrededor del eje
export function turnPerm(facelets: Facelet[], axis: V3, ang: number, sel: (f: Facelet, i: number) => boolean): Perm {
  const p = Int32Array.from(facelets, (_, i) => i);
  facelets.forEach((f, i) => {
    if (!sel(f, i)) return;
    const r = rot(f.c, axis, ang);
    let best = -1, bd = Infinity;
    facelets.forEach((g, j) => {
      const d = len(sub(g.c, r));
      if (d < bd) { bd = d; best = j; }
    });
    if (bd > 1e-6) throw new Error("giro que no encaja en el puzzle");
    p[best] = i;
  });
  return p;
}

export const applyPerm = (s: Uint8Array, p: Perm) => Uint8Array.from(p, (k) => s[k]);

export function composePow(p: Perm, k: number): Perm {
  let r = Int32Array.from(p, (_, i) => i);
  for (let i = 0; i < k; i++) r = Int32Array.from(r, (_, j) => p[r[j]]);
  return r;
}

// ---------- Desplegado plano (red) para dibujar ----------
// Cada cara se abate sobre la de su padre girándola por la arista común; la raíz se proyecta
// mirándola desde fuera con "up" hacia arriba.
export interface NetNode { face: number; parent?: number; offset?: P2 }

// `gap`: separación entre cada cara y la de su padre, para que se distinga cada cara
export function unfold(faces: Face[], tree: NetNode[], up: V3[], gap = 0): Map<number, (p: V3) => P2> {
  const maps = new Map<number, (p: V3) => P2>();
  const shared = (a: Face, b: Face) => {
    const out: V3[] = [];
    for (const p of a.pts) if (b.pts.some((q) => len(sub(p, q)) < 1e-6)) out.push(p);
    if (out.length !== 2) throw new Error("caras no contiguas");
    return out;
  };
  let rootIdx = 0;
  for (const node of tree) {
    const f = faces[node.face];
    if (node.parent === undefined) {
      const n = unit(f.n);
      const u0 = up[rootIdx++];
      const v = unit(sub(u0, mul(n, dot(u0, n)))); // "arriba" dentro del plano de la cara
      const u = cross(v, n); // derecha, mirando desde fuera
      const o = centroid(f.pts);
      const off = node.offset ?? [0, 0];
      maps.set(node.face, (p) => [dot(sub(p, o), u) + off[0], -dot(sub(p, o), v) + off[1]]);
    } else {
      const parent = faces[node.parent];
      const [A, B] = shared(f, parent);
      const e = unit(sub(B, A));
      const theta = Math.atan2(dot(cross(f.n, parent.n), e), dot(f.n, parent.n));
      // hacia fuera del padre, dentro de su plano y perpendicular a la arista común
      const m = sub(mul(add(A, B), 0.5), centroid(parent.pts));
      const away = mul(unit(sub(m, mul(e, dot(m, e)))), gap);
      const toParent = maps.get(node.parent)!;
      maps.set(node.face, (p) => toParent(add(add(A, rot(sub(p, A), e, theta)), away)));
    }
  }
  return maps;
}
