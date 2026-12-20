import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ==== ESTILO COMPARTIDO ====
// Todo lo visual vive aquí. PuzzlePreview.tsx, CubeViewer.tsx y CaseDiagram.tsx lo importan,
// así que cualquier cambio de este archivo se aplica a todos.

export const FIT = 0.965;      // tamaño de cada pieza (pyraminx, megaminx, skewb, square-1)
export const RELIEF = 0.004;   // altura del relieve de las piezas
export const CUBE_FIT = 0.985;
export const SHARP = 0.15;    // redondez de las esquinas en Pyraminx, Skewb y Square-1 (el resto, 0.25)
const CORE = 0x1c1f24;         // interior del Square-1: solo se ve al fondo de las juntas // separación en 2x2, 3x3, 4x4 y 5x5: 1 = sin hueco
// Velocidad de las simulaciones de los casos (1 = la original; 0.7 = un 30 % más lentas).
// Todas las duraciones de las animaciones se dividen entre este valor.
export const SIM_SPEED = 0.7;

// Orden de caras: +x, -x, +y, -y, +z, -z  =  R, L, U, D, F, B
export const COLORS = [0xc8102e, 0xff6a13, 0xf4f6f8, 0xffd500, 0x009b48, 0x0a49b8];
export const DARK = 0x5a5f69; // gris oscuro del cuerpo y los huecos
export const MASK = 0xa3a8b0; // gris de las piezas que no importan en un caso
export const MEGA_COLORS = [
  0xf4f6f8, 0x9aa0a6, 0xc8102e, 0xff6a13, 0x009b48, 0x0a49b8,
  0xffd500, 0xefd9a7, 0x7b3fc4, 0xff6fae, 0x7ccf2e, 0x3fb6f0,
];

// Esquema para los algoritmos: amarillo arriba, verde delante (como en speedcubedb)
// Orden: R, L, U, D, F, B
export const ALG_SCHEME = [COLORS[1], COLORS[0], COLORS[3], COLORS[2], COLORS[4], COLORS[5]];

// Colores de los diagramas 2D (letras del JSON de algoritmos)
export const LETTER_COLORS: Record<string, number> = {
  Y: COLORS[3], W: COLORS[2], G: COLORS[4], B: COLORS[5], O: COLORS[1], R: COLORS[0], X: MASK,
  // resto de colores del Megaminx
  S: MEGA_COLORS[1], E: MEGA_COLORS[7], P: MEGA_COLORS[8], K: MEGA_COLORS[9], L: MEGA_COLORS[10], C: MEGA_COLORS[11],
};
export const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");

// ==== STICKERLESS ====
// Cada pieza es de plástico de color: las juntas entre piezas se ven del mismo color, más oscuro,
// y cada pieza tiene un degradado de brillo (claro arriba a la izquierda, oscuro abajo a la derecha)
const scale = (c: number, k: number) =>
  [16, 8, 0].reduce((v, sh) => v | (Math.max(0, Math.min(255, Math.round(((c >> sh) & 255) * k))) << sh), 0);
const SEAMS = new Map<number, number>([
  [COLORS[0], 0x6e0817], [COLORS[1], 0x8f3600], [COLORS[2], 0xb9bfc7],
  [COLORS[3], 0x9c8000], [COLORS[4], 0x004d23], [COLORS[5], 0x04225a], [MASK, 0x5d6168],
]);
export const seam = (c: number) => SEAMS.get(c) ?? scale(c, 0.55);
// [brillo, color, sombra] del degradado de cada pieza
const HIGHLIGHTS = new Map<number, [number, number]>([
  [COLORS[0], [0xe0263f, 0xa50d26]], [COLORS[1], [0xff8a45, 0xe05500]], [COLORS[2], [0xffffff, 0xdfe3e8]],
  [COLORS[3], [0xffe24d, 0xe0b800]], [COLORS[4], [0x12b85c, 0x007a38]], [COLORS[5], [0x1d5fd6, 0x073a93]],
]);
export function shades(c: number): [number, number, number] {
  const h = HIGHLIGHTS.get(c);
  return h ? [h[0], c, h[1]] : [scale(c, 1.15), c, scale(c, 0.86)];
}
export const shade = scale;

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Plástico mate tipo stickerless (un material por color, compartido)
const cache = new Map<number, THREE.MeshStandardMaterial>();
const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
export function mat(color: number) {
  let m = cache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0 });
    cache.set(color, m);
  }
  return m;
}

// Luces suaves para un acabado mate
export function addLights(scene: THREE.Scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.35));
  scene.add(new THREE.HemisphereLight(0xffffff, 0x50555f, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.6);
  fill.position.set(-5, -2, 3);
  scene.add(fill);
}

// Contorno 2D con las esquinas redondeadas
export function roundedShape(pts: THREE.Vector2[], frac: number) {
  const n = pts.length;
  const start: THREE.Vector2[] = [];
  const end: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const da = pts[(i + n - 1) % n].clone().sub(p);
    const db = pts[(i + 1) % n].clone().sub(p);
    const r = Math.min(da.length(), db.length()) * frac;
    start.push(p.clone().add(da.normalize().multiplyScalar(r)));
    end.push(p.clone().add(db.normalize().multiplyScalar(r)));
  }
  const s = new THREE.Shape();
  s.moveTo(end[0].x, end[0].y);
  for (let k = 1; k <= n; k++) {
    const i = k % n;
    s.lineTo(start[i].x, start[i].y);
    s.quadraticCurveTo(pts[i].x, pts[i].y, end[i].x, end[i].y);
  }
  return s;
}

// Pieza de color: polígono plano en 3D con esquinas redondeadas y muy poco relieve
export function facelet(
  pts: THREE.Vector3[],
  color: number,
  shrink = FIT,
  frac = 0.25,
  depth = RELIEF
) {
  const c = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
  if (n.dot(c) < 0) n.negate(); // siempre hacia fuera del puzzle
  const u = pts[0].clone().sub(c).normalize();
  const w = n.clone().cross(u);
  const p2 = pts.map((p) => {
    const d = p.clone().sub(c);
    return new THREE.Vector2(d.dot(u) * shrink, d.dot(w) * shrink);
  });
  const geo = new THREE.ExtrudeGeometry(roundedShape(p2, frac), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelOffset: -0.01,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(u, w, n).setPosition(c));
  return new THREE.Mesh(geo, mat(color));
}

// Pieza stickerless: la placa de detrás (sin hueco) se ve en las juntas con el color oscuro de la pieza
export function piece(pts: THREE.Vector3[], color: number, frac = 0.25) {
  const g = new THREE.Group();
  const back = facelet(pts, seam(color), 1, 0);
  const c = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
  if (n.dot(c) < 0) n.negate();
  back.position.copy(n.multiplyScalar(-0.012));
  g.add(back, facelet(pts, color, FIT, frac));
  return g;
}

// Pieza del Square-1: polígono en el plano XZ (puntos [x, z]) extruido en Y entre y0 e y1,
// con cuerpo oscuro de bordes redondeados, pegatina arriba/abajo y una pegatina por lado
// (sides[i] = color del lado que va del punto i al i+1, o null si es un lado interior).
export function prism(
  pts: [number, number][], y0: number, y1: number,
  top: number | null, bottom: number | null, sides: (number | null)[]
) {
  const g = new THREE.Group();
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const body = pts.map((p) => new THREE.Vector2(cx + (p[0] - cx) * 0.99, -(cz + (p[1] - cz) * 0.99)));
  const bt = 0.02;
  const geo = new THREE.ExtrudeGeometry(roundedShape(body, 0.05), {
    depth: y1 - y0 - 2 * bt,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: 0.02,
    bevelOffset: -0.02,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y0 + bt, 0);
  g.add(new THREE.Mesh(geo, mat(CORE)));
  if (top !== null) g.add(piece(pts.map((p) => v3(p[0], y1, p[1])), top, SHARP));
  if (bottom !== null) g.add(piece(pts.map((p) => v3(p[0], y0, p[1])), bottom, SHARP));
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const col = sides[i];
    if (col === null || col === undefined) return;
    g.add(piece([v3(p[0], y0, p[1]), v3(q[0], y0, q[1]), v3(q[0], y1, q[1]), v3(p[0], y1, p[1])], col, SHARP));
  });
  return g;
}

// Máscaras: qué pegatinas se pintan en gris para destacar lo que importa en un caso
// "f2l": la última capa en gris · "oll": de la última capa solo se ve el color de arriba
// "cross": solo centros y aristas de abajo · "first_layer": solo centros y capa de abajo
// "centers": solo centros · "edges": centros y aristas (reducción de 4x4 y 5x5)
// "ll_edges": las esquinas de la última capa en gris (ordenar aristas del método principiante)
// Roux: "roux_fb" solo el primer bloque · "roux_f2b" los dos bloques · "cmll" los bloques y las esquinas
// de arriba · "lse_eo" y "lse_ulur": todo a color (seis últimas aristas)
// Petrus: "petrus_222" y "petrus_223" solo el bloque · "petrus_eo" las esquinas de fuera del bloque en
// gris · "coll": de las aristas de arriba solo se ve el color de arriba
export type Mask =
  | "" | "f2l" | "oll" | "cross" | "first_layer" | "centers" | "edges" | "ll_edges"
  | "roux_fb" | "roux_f2b" | "cmll" | "lse_eo" | "lse_ulur" | "petrus_222" | "petrus_223" | "petrus_eo" | "coll" | "zz_eoline";

function masked(mask: Mask, n: number, x: number, y: number, z: number, face: number) {
  if (!mask) return false;
  const m = n - 1;
  const ext = [x, y, z].filter((v) => v === 0 || v === m).length; // 1 = centro, 2 = arista, 3 = esquina
  if (mask === "f2l") return y === m;
  if (mask === "oll") return y === m && face !== 2;
  if (mask === "cross") return !(ext === 1 || (ext === 2 && y === 0));
  if (mask === "first_layer") return !(ext === 1 || y === 0);
  if (mask === "centers") return ext !== 1;
  if (mask === "edges") return ext === 3;
  if (mask === "ll_edges") return y === m && ext === 3;
  const f2b = (x === 0 || x === m) && y < m;
  if (mask === "roux_fb") return !(x === 0 && y < m);
  if (mask === "roux_f2b") return !f2b;
  if (mask === "cmll") return !(f2b || (y === m && ext === 3));
  if (mask === "coll") return y === m && ext === 2 && face !== 2;
  if (mask === "petrus_222") return !(x < m && y < m && z < m);
  if (mask === "petrus_223") return !(x < m && y < m);
  if (mask === "petrus_eo") return ext === 3 && !(x < m && y < m);
  if (mask === "zz_eoline") return ext === 3; // EOLine de ZZ: solo aristas y centros
  return false;
}

// Una pieza de un cubo NxNxN (la usan la vista previa y el cubo animado).
// x, y, z van de 0 a n-1 y son su posición resuelta.
const baseGeos = new Map<number, THREE.BufferGeometry>();
const cubieGeos = new Map<string, THREE.BufferGeometry>();
export function makeCubie(
  n: number, x: number, y: number, z: number,
  scheme: number[] = COLORS, mask: Mask = ""
) {
  const step = 3 / n;
  const off = (n - 1) / 2;
  const last = n - 1;
  const outer = [x === last, x === 0, y === last, y === 0, z === last, z === 0];
  const cols = outer.map((o, face) => (!o ? null : masked(mask, n, x, y, z, face) ? MASK : scheme[face]));
  const key = n + ":" + cols.join(",");
  let geo = cubieGeos.get(key);
  if (!geo) {
    let base = baseGeos.get(n);
    if (!base) {
      const s = step * CUBE_FIT;
      base = new RoundedBoxGeometry(s, s, s, 3, step * 0.12);
      baseGeos.set(n, base);
    }
    geo = base.clone();
    const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal");
    const half = (step * CUBE_FIT) / 2;
    const out = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], nv = [nor.getX(i), nor.getY(i), nor.getZ(i)];
      const ax = [0, 1, 2].reduce((a, b) => (Math.abs(nv[b]) > Math.abs(nv[a]) ? b : a), 0);
      const face = ax * 2 + (nv[ax] > 0 ? 0 : 1);
      let col: number;
      if (cols[face] !== null) col = cols[face]!;
      else {
        // cara interior: el color oscuro de la cara de fuera más cercana
        let best = -1, bestT = -Infinity;
        cols.forEach((cc, f) => {
          if (cc === null) return;
          const t = (f % 2 ? -1 : 1) * p[f >> 1] / half;
          if (t > bestT) { bestT = t; best = f; }
        });
        col = best < 0 ? DARK : seam(cols[best]!);
      }
      c.setHex(col);
      out.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
    cubieGeos.set(key, geo);
  }
  const m = new THREE.Mesh(geo, vertexMat);
  m.position.set((x - off) * step, (y - off) * step, (z - off) * step);
  return m;
}
