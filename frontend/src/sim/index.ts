// Registro de simuladores y vistas para dibujar (redes desplegadas y Square-1).
import type { P2, V3 } from "./geom";
import { dot, unfold, type NetNode } from "./geom";
import { makeCube, makeMegaminx, makePyraminx, makeSkewb, StickerPuzzle, tokens } from "./sticker";
import { sq1Apply, sq1Key, sq1Solved, sq1Tokens, type Sq1 } from "./square1";

export type SimId = "2x2" | "3x3" | "4x4" | "5x5" | "pyraminx" | "megaminx" | "skewb" | "square-1";

// Colores por cara (letras de puzzleStyle.LETTER_COLORS)
// alg: como en los diagramas de casos · wca: orientación de las mezclas (blanco arriba, verde delante)
const SCHEMES: Record<string, { alg: string[]; wca: string[] }> = {
  cube: { alg: ["O", "R", "Y", "W", "G", "B"], wca: ["R", "O", "W", "Y", "G", "B"] },
  pyraminx: { alg: ["G", "R", "B", "Y"], wca: ["G", "R", "B", "Y"] },
  skewb: { alg: ["O", "R", "Y", "W", "G", "B"], wca: ["R", "O", "W", "Y", "G", "B"] },
  // U F R BR BL L DR DBR B DBL DL D
  megaminx: {
    alg: ["Y", "G", "R", "B", "P", "K", "L", "C", "O", "S", "E", "W"],
    wca: ["W", "G", "R", "B", "P", "K", "L", "C", "O", "S", "E", "Y"],
  },
};

const cache = new Map<string, StickerPuzzle>();
export function sticker(id: SimId): StickerPuzzle {
  let p = cache.get(id);
  if (!p) {
    p = id === "pyraminx" ? makePyraminx() : id === "skewb" ? makeSkewb() : id === "megaminx" ? makeMegaminx()
      : makeCube(parseInt(id, 10));
    cache.set(id, p);
  }
  return p;
}

const family = (id: SimId) => (id.endsWith("x" + id[0]) ? "cube" : id);

export interface Sim<S = unknown> {
  solved: () => S;
  apply: (s: S, alg: string) => S;
  tokens: (alg: string) => string[];
  // Letras para dibujar el estado en la vista indicada (mask "top": solo el color de arriba)
  key: (s: S, view?: string, mask?: string) => string;
  view: string; // vista completa por defecto
}

export function getSim(id: SimId, scheme: "alg" | "wca" = "alg"): Sim {
  if (id === "square-1") {
    const sim: Sim<Sq1> = {
      solved: sq1Solved, apply: sq1Apply, tokens: sq1Tokens,
      key: (s, _v, mask) => sq1Key(s, mask), view: "square1",
    };
    return sim as Sim;
  }
  const P = sticker(id);
  const colors = SCHEMES[family(id)][scheme];
  const fullView = family(id) === "cube" ? `cube${id[0]}` : id;
  const sim: Sim<Uint8Array> = {
    solved: () => P.solved(),
    apply: (s, alg) => P.apply(s, alg),
    tokens,
    key: (s, view = fullView, mask = "") => {
      const up = colors[family(id) === "cube" || id === "skewb" ? 2 : 0]; // color de la cara de arriba
      return viewFacelets(view).map((i) => {
        const l = colors[s[i]];
        return mask === "top" && l !== up ? "X" : l;
      }).join("");
    },
    view: fullView,
  };
  return sim as Sim;
}

// ---------- Vistas ----------
// gap: separación entre caras en la red (en las unidades de cada puzzle)
interface ViewDef { puzzle: SimId; tree: NetNode[]; up: V3[]; gap: number; only?: (i: number) => boolean }

const CUBE_TREE: NetNode[] = [
  { face: 4 }, { face: 2, parent: 4 }, { face: 3, parent: 4 }, { face: 1, parent: 4 },
  { face: 0, parent: 4 }, { face: 5, parent: 0 },
];

function viewDef(view: string): ViewDef {
  if (view.startsWith("cube")) return { puzzle: `${view[4]}x${view[4]}` as SimId, tree: CUBE_TREE, up: [[0, 1, 0]], gap: 0.12 * +view[4] };
  if (view === "skewb") return { puzzle: "skewb", tree: CUBE_TREE, up: [[0, 1, 0]], gap: 0.24 };
  if (view === "pyraminx")
    return { puzzle: "pyraminx", tree: [{ face: 0 }, { face: 1, parent: 0 }, { face: 2, parent: 0 }, { face: 3, parent: 0 }], up: [[0, 1, 0]], gap: 0.3 };
  if (view === "megaminx" || view === "megaminx-top") {
    const tree: NetNode[] = [{ face: 0 }, ...[1, 2, 3, 4, 5].map((f) => ({ face: f, parent: 0 }))];
    if (view === "megaminx") tree.push({ face: 11, offset: [6.6, 0] }, ...[6, 7, 8, 9, 10].map((f) => ({ face: f, parent: 11 })));
    const def: ViewDef = { puzzle: "megaminx", tree, up: [[0, 0, -1], [0, 0, 1]], gap: view === "megaminx" ? 0.16 : 0.1 };
    if (view === "megaminx-top") {
      // capa de arriba: la cara U y las 15 pegatinas de las caras vecinas que giran con ella
      const P = sticker("megaminx");
      const order = P.facelets.map((f, i) => [dot(f.c, [0, 1, 0]), i] as const).sort((a, b) => b[0] - a[0]);
      const set = new Set(order.slice(0, 26).map(([, i]) => i));
      def.only = (i) => set.has(i);
    }
    return def;
  }
  throw new Error("vista desconocida: " + view);
}

const facCache = new Map<string, number[]>();
export function viewFacelets(view: string): number[] {
  let r = facCache.get(view);
  if (!r) {
    const def = viewDef(view);
    const P = sticker(def.puzzle);
    const faces = new Set(def.tree.map((n) => n.face));
    r = P.facelets.map((_, i) => i).filter((i) => faces.has(P.facelets[i].face) && (!def.only || def.only(i)));
    facCache.set(view, r);
  }
  return r;
}

// polys: pegatinas · backs: fondo oscuro de cada cara completa (para que se vea dónde empieza y acaba)
export interface Drawing { polys: { pts: P2[]; c: string }[]; box: [number, number, number, number]; backs?: P2[][] }

const shapeCache = new Map<string, { stickers: P2[][]; backs: P2[][] }>();
function viewShapes(view: string) {
  let r = shapeCache.get(view);
  if (!r) {
    const def = viewDef(view);
    const P = sticker(def.puzzle);
    const maps = unfold(P.faces, def.tree, def.up, def.gap);
    const idx = viewFacelets(view);
    const stickers = idx.map((i) => P.facelets[i].pts.map(maps.get(P.facelets[i].face)!));
    // fondo solo para las caras que se ven enteras
    const full = def.tree.map((nd) => nd.face).filter((f) => P.facelets.every((x, i) => x.face !== f || idx.includes(i)));
    const backs = full.map((f) => P.faces[f].pts.map(maps.get(f)!));
    r = { stickers, backs };
    shapeCache.set(view, r);
  }
  return r;
}

function boxOf(polys: { pts: P2[] }[]): Drawing["box"] {
  const xs = polys.flatMap((p) => p.pts.map((q) => q[0])), ys = polys.flatMap((p) => p.pts.map((q) => q[1]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// ---------- Square-1 ----------
function sq1Drawing(key: string): Drawing {
  const polys: Drawing["polys"] = [];
  const re = 1 / Math.cos(Math.PI / 12), rc = Math.SQRT2, gap = 0.08, w = 0.22;
  // Ángulos vistos desde arriba (0° = derecha, antihorario); el hueco 0 empieza en -105° (delante-izquierda).
  // En pantalla, delante queda abajo: y = -sin(ángulo). Las dos capas se dibujan vistas desde arriba.
  const at = (deg: number, r: number, cx: number): P2 => {
    const a = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(a), -r * Math.sin(a)];
  };
  const layerAt = (s: string, cx: number) => {
    for (let k = 0; k < 12; k++) {
      const kind = s[k * 3], ud = s[k * 3 + 1], side = s[k * 3 + 2];
      const a0 = -105 + 30 * k, a1 = a0 + 30;
      if (kind === "e") {
        polys.push({ pts: [at(0, 0, cx), at(a0, re, cx), at(a1, re, cx)], c: ud });
        polys.push({ pts: [at(a0, re + gap, cx), at(a1, re + gap, cx), at(a1, re + gap + w, cx), at(a0, re + gap + w, cx)], c: side });
      } else {
        // media esquina: la mitad "c" va del borde a la punta y la "d" de la punta al otro borde
        const tip = kind === "c" ? a1 : a0, edge = kind === "c" ? a0 : a1;
        polys.push({ pts: [at(0, 0, cx), at(edge, re, cx), at(tip, rc, cx)], c: ud });
        polys.push({ pts: [at(edge, re + gap, cx), at(tip, rc + gap * 1.4, cx), at(tip, rc + (gap + w) * 1.4, cx), at(edge, re + gap + w, cx)], c: side });
      }
    }
  };
  layerAt(key.slice(0, 36), 0);
  layerAt(key.slice(36, 72), 3.6);
  // capa del medio vista de frente, bajo la capa de arriba: el corte cae donde el de la capa de arriba
  // (-tan 15°, a la izquierda del centro). La parte izquierda es fija; la derecha, girada, enseña el color de atrás
  const flipped = key[72] === "1";
  const y0 = 1.95, h = 0.32, cut = -Math.tan(Math.PI / 12), g2 = 0.05;
  polys.push({ pts: [[-1, y0], [cut - g2, y0], [cut - g2, y0 + h], [-1, y0 + h]], c: "R" });
  const end = flipped ? 0.4 : 1;
  polys.push({ pts: [[cut + g2, y0], [end, y0], [end, y0 + h], [cut + g2, y0 + h]], c: flipped ? "O" : "R" });
  return { polys, box: boxOf(polys) };
}

export function draw(view: string, s: string): Drawing {
  if (view === "square1") return sq1Drawing(s);
  const { stickers, backs } = viewShapes(view);
  const polys = stickers.map((pts, i) => ({ pts, c: s[i] ?? "X" }));
  return { polys, backs, box: boxOf([...polys, ...backs.map((pts) => ({ pts }))]) };
}
