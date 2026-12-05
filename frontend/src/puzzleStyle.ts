import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ==== ESTILO COMPARTIDO ====
// Todo lo visual vive aquí. PuzzlePreview.tsx, CubeViewer.tsx y CaseDiagram.tsx lo importan,
// así que cualquier cambio de este archivo se aplica a todos.

export const FIT = 0.965;      // tamaño de cada pieza (pyraminx, megaminx, skewb, square-1)
export const RELIEF = 0.004;   // altura del relieve de las piezas
export const CUBE_FIT = 0.985; // separación en 2x2, 3x3, 4x4 y 5x5: 1 = sin hueco
// Velocidad de las simulaciones de los casos (1 = la original; 0.7 = un 30 % más lentas).
// Todas las duraciones de las animaciones se dividen entre este valor.
export const SIM_SPEED = 0.7;

// Orden de caras: +x, -x, +y, -y, +z, -z  =  R, L, U, D, F, B
export const COLORS = [0xd7261e, 0xff7a00, 0xf2f2f0, 0xffd400, 0x00a650, 0x0b5fc4];
export const DARK = 0x5a5f69; // gris oscuro del cuerpo y los huecos
export const MASK = 0xa3a8b0; // gris de las piezas que no importan en un caso
export const MEGA_COLORS = [
  0xf2f2f0, 0x9a9a9a, 0xd7261e, 0xff7a00, 0x00a650, 0x0b5fc4,
  0xffd400, 0xf5e6a8, 0x7b3fa0, 0xf48fb1, 0xa8e04a, 0x67c9e6,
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

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Plástico mate tipo stickerless (un material por color, compartido)
const cache = new Map<number, THREE.MeshStandardMaterial>();
export function mat(color: number) {
  let m = cache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    cache.set(color, m);
  }
  return m;
}

// Luces suaves para un acabado mate
export function addLights(scene: THREE.Scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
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
  const geo = new THREE.ExtrudeGeometry(roundedShape(body, 0.1), {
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
  g.add(new THREE.Mesh(geo, mat(DARK)));
  if (top !== null) g.add(facelet(pts.map((p) => v3(p[0], y1, p[1])), top));
  if (bottom !== null) g.add(facelet(pts.map((p) => v3(p[0], y0, p[1])), bottom));
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const col = sides[i];
    if (col === null || col === undefined) return;
    g.add(facelet([v3(p[0], y0, p[1]), v3(q[0], y0, q[1]), v3(q[0], y1, q[1]), v3(p[0], y1, p[1])], col, FIT, 0.22));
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
  | "roux_fb" | "roux_f2b" | "cmll" | "lse_eo" | "lse_ulur" | "petrus_222" | "petrus_223" | "petrus_eo" | "coll";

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
  return false;
}

// Una pieza de un cubo NxNxN (la usan la vista previa y el cubo animado).
// x, y, z van de 0 a n-1 y son su posición resuelta.
const cubieGeos = new Map<number, THREE.BufferGeometry>();
export function makeCubie(
  n: number, x: number, y: number, z: number,
  scheme: number[] = COLORS, mask: Mask = ""
) {
  const step = 3 / n;
  const off = (n - 1) / 2;
  const last = n - 1;
  let geo = cubieGeos.get(n);
  if (!geo) {
    const s = step * CUBE_FIT;
    geo = new RoundedBoxGeometry(s, s, s, 3, step * 0.12);
    cubieGeos.set(n, geo);
  }
  const dark = mat(DARK);
  const outer = [x === last, x === 0, y === last, y === 0, z === last, z === 0];
  const m = new THREE.Mesh(
    geo,
    outer.map((o, face) =>
      !o ? dark : mat(masked(mask, n, x, y, z, face) ? MASK : scheme[face])
    )
  );
  m.position.set((x - off) * step, (y - off) * step, (z - off) * step);
  return m;
}
