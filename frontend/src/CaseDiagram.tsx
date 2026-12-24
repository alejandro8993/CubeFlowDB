import { type ReactNode, useId, useMemo } from "react";
import { useColors } from "./colors";
import { LETTER_COLORS, hex, seam, shades } from "./puzzleStyle";
import { draw } from "./sim";

// Cubos NxN: vista "top" o "iso" con las caras u, f, r (b, l). Resto de puzzles: una vista
// desplegada ("pyraminx", "skewb", "megaminx", "megaminx-top", "square1", "cube3"...) con las
// letras de cada pegatina en "s".
export interface Diagram {
  view: string;
  n?: number;
  u?: string;
  f?: string;
  r?: string;
  b?: string;
  l?: string;
  s?: string;
  arrows?: number[][]; // [x1, y1, x2, y2, doble] en casillas de la cara de arriba (0..n)
}

type CubeDiagram = Diagram & { n: number; u: string; f: string; r: string };

const num = (ch: string) => LETTER_COLORS[ch] ?? LETTER_COLORS.X;
const seamOf = (ch: string) => hex(seam(num(ch)));

// Stickerless: un degradado por color (claro arriba a la izquierda, oscuro abajo a la derecha)
function useGrads(letters: string) {
  const id = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const used = [...new Set(letters.split(""))];
  const defs = (
    <defs>
      {used.map((ch) => {
        const [hi, c, lo] = shades(num(ch));
        return (
          <linearGradient key={ch} id={id + ch} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={hex(hi)} />
            <stop offset="0.55" stopColor={hex(c)} />
            <stop offset="1" stopColor={hex(lo)} />
          </linearGradient>
        );
      })}
    </defs>
  );
  return { defs, fill: (ch: string) => `url(#${id}${ch})`, id };
}

// Distancia del centro de un polígono a su lado más cercano (para que las juntas no se coman las piezas pequeñas)
function inner(pts: P2[]) {
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  return Math.min(...pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1];
    return Math.abs((c[0] - p[0]) * dy - (c[1] - p[1]) * dx) / (Math.hypot(dx, dy) || 1);
  }));
}

// Polígono convexo encogido una distancia fija (deja la junta igual de ancha en todas las piezas)
type P2 = [number, number];
function inset(pts: P2[], d: number): P2[] {
  const n = pts.length;
  let a = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  const sg = a > 0 ? 1 : -1;
  const L = pts.map((p, i) => {
    const q = pts[(i + 1) % n];
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    return { p: [p[0] - (dy / l) * sg * d, p[1] + (dx / l) * sg * d] as P2, v: [dx, dy] as P2 };
  });
  return L.map((_, i) => {
    const A = L[(i + n - 1) % n], B = L[i];
    const den = A.v[0] * B.v[1] - A.v[1] * B.v[0];
    if (Math.abs(den) < 1e-9) return B.p;
    const t = ((B.p[0] - A.p[0]) * B.v[1] - (B.p[1] - A.p[1]) * B.v[0]) / den;
    return [A.p[0] + A.v[0] * t, A.p[1] + A.v[1] * t];
  });
}

// Vista superior: cara de arriba + franja de cada lado (OLL, PLL, ZBLL, 1LLL, paridades)
function Top({ d, size }: { d: CubeDiagram; size: number }) {
  const n = d.n;
  const strip = 0.32;
  const gap = 0.12;
  const total = n + 2 * (strip + gap);
  const s = size / total;
  const o = (strip + gap) * s;
  const r = s * 0.12;
  const g = useGrads(d.u + (d.f ?? "") + (d.r ?? "") + (d.b ?? "") + (d.l ?? ""));
  const seams = [], cells = [];
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = Math.floor(i / n);
    // fondo de cada pieza con su color oscuro (las juntas) y la pieza con su degradado
    seams.push(<rect key={"j" + i} x={o + x * s} y={o + y * s} width={s} height={s} fill={seamOf(d.u[i])} />);
    cells.push(<rect key={"u" + i} x={o + x * s + s * 0.045} y={o + y * s + s * 0.045} width={s * 0.91} height={s * 0.91} rx={r} fill={g.fill(d.u[i])} />);
  }
  const side = (str: string | undefined, key: string, horiz: boolean, at: number) =>
    (str ?? "").split("").map((ch, i) =>
      horiz ? (
        <rect key={key + i} x={o + i * s + s * 0.06} y={at} width={s * 0.88} height={strip * s} rx={r * 0.7} fill={g.fill(ch)} stroke={seamOf(ch)} strokeWidth={s * 0.035} />
      ) : (
        <rect key={key + i} x={at} y={o + i * s + s * 0.06} width={strip * s} height={s * 0.88} rx={r * 0.7} fill={g.fill(ch)} stroke={seamOf(ch)} strokeWidth={s * 0.035} />
      )
    );
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      {g.defs}
      <clipPath id={g.id + "clip"}><rect x={o} y={o} width={n * s} height={n * s} rx={r * 1.6} /></clipPath>
      <g clipPath={`url(#${g.id}clip)`}>{seams}</g>
      {cells}
      {side(d.b, "b", true, 0)}
      {side(d.f, "f", true, o + n * s + gap * s)}
      {side(d.l, "l", false, 0)}
      {side(d.r, "r", false, o + n * s + gap * s)}
      {d.arrows && <Arrows arrows={d.arrows} s={s} o={o} />}
    </svg>
  );
}

// Flechas de PLL: hacia dónde va cada pieza (doble punta = intercambio)
function Arrows({ arrows, s, o }: { arrows: number[][]; s: number; o: number }) {
  const id = useId().replace(/:/g, "");
  const at = (x: number, y: number) => [o + x * s, o + y * s];
  const w = Math.max(1.4, s * 0.075);
  return (
    <g>
      <defs>
        <marker id={`h${id}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#111" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
        </marker>
      </defs>
      {arrows.map(([ax, ay, bx, by, both], k) => {
        const [x1, y1] = at(ax, ay), [x2, y2] = at(bx, by);
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const cut = s * 0.2;
        const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const p1 = [x1 + ux * (both ? cut : cut * 0.6), y1 + uy * (both ? cut : cut * 0.6)];
        const p2 = [x2 - ux * cut, y2 - uy * cut];
        return (
          <g key={k}>
            <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#fff" strokeWidth={w * 2.2} strokeLinecap="round" opacity={0.85} />
            <line
              x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#111" strokeWidth={w} strokeLinecap="round"
              markerEnd={`url(#h${id})`} markerStart={both ? `url(#h${id})` : undefined}
            />
          </g>
        );
      })}
    </g>
  );
}

// Vista isométrica: arriba, delante y derecha (F2L y primeras capas)
function Iso({ d, size }: { d: CubeDiagram; size: number }) {
  const n = d.n;
  const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  const P = (x: number, y: number, z: number): [number, number] => [(x - z) * c30, (x + z) * s30 - y];
  // límites para escalar
  const xs = [-n * c30, n * c30], ys = [-n, n];
  const scale = (size * 0.94) / Math.max(xs[1] - xs[0], ys[1] - ys[0]);
  const ox = (size - (xs[1] - xs[0]) * scale) / 2, oy = (size - (ys[1] - ys[0]) * scale) / 2;
  const T = ([x, y]: [number, number]) => `${(x - xs[0]) * scale + ox},${(y - ys[0]) * scale + oy}`;
  const g = useGrads(d.u + d.f + d.r);
  const seams: ReactNode[] = [];
  const quad = (pts: [number, number, number][], ch: string, key: string) => {
    const c = pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    const at = (k: number) => pts.map((p) => P(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, c[2] + (p[2] - c[2]) * k));
    seams.push(<polygon key={"j" + key} points={at(1).map(T).join(" ")} fill={seamOf(ch)} stroke={seamOf(ch)} strokeWidth={scale * 0.05} strokeLinejoin="round" />);
    return <polygon key={key} points={at(0.86).map(T).join(" ")} fill={g.fill(ch)} stroke={g.fill(ch)} strokeWidth={scale * 0.06} strokeLinejoin="round" />;
  };
  const polys = [];
  for (let i = 0; i < n * n; i++) {
    const a = i % n, b = Math.floor(i / n);
    polys.push(quad([[a, n, b], [a + 1, n, b], [a + 1, n, b + 1], [a, n, b + 1]], d.u[i], "u" + i)); // fila b: de atrás a delante
    const y = n - b; // filas de arriba a abajo
    polys.push(quad([[a, y, n], [a + 1, y, n], [a + 1, y - 1, n], [a, y - 1, n]], d.f[i], "f" + i));
    polys.push(quad([[n, y, n - a], [n, y, n - a - 1], [n, y - 1, n - a - 1], [n, y - 1, n - a]], d.r[i], "r" + i));
  }
  // luz desde arriba: la cara de delante algo más oscura y la de la derecha, más
  const face = (pts: [number, number, number][]) => pts.map((p) => T(P(...p))).join(" ");
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      {g.defs}
      {seams}
      {polys}
      <polygon points={face([[0, n, n], [n, n, n], [n, 0, n], [0, 0, n]])} fill="#000" opacity={0.07} />
      <polygon points={face([[n, n, n], [n, n, 0], [n, 0, 0], [n, 0, n]])} fill="#000" opacity={0.16} />
    </svg>
  );
}

// Vista desplegada de los demás puzzles (y de los cubos en el cronómetro)
// fluid: ocupa el contenedor (100 % de ancho y alto) en vez de un cuadrado de `size`
export function Net({ view, s, size = 120, fluid = false }: { view: string; s: string; size?: number; fluid?: boolean }) {
  const { polys, backs, box } = useMemo(() => draw(view, s), [view, s]);
  const [x0, y0, x1, y1] = box;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.05;
  const sw = Math.max(x1 - x0, y1 - y0) * 0.012;
  const g = useGrads(polys.map((p) => p.c).join(""));
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" role="img" width={fluid ? "100%" : size} height={fluid ? "100%" : size}
      viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`}
    >
      {g.defs}
      {backs?.map((pts, i) => (
        <polygon key={"b" + i} points={pts.map((q) => q.join(",")).join(" ")} fill="#24272d" stroke="#24272d" strokeWidth={sw * 2} strokeLinejoin="round" />
      ))}
      {polys.map((p, i) => (
        <polygon key={"j" + i} points={p.pts.map((q) => q.join(",")).join(" ")} fill={seamOf(p.c)} stroke={seamOf(p.c)} strokeWidth={sw * 0.8} strokeLinejoin="round" />
      ))}
      {polys.map((p, i) => (
        <polygon
          key={i} points={inset(p.pts as P2[], Math.min(sw * 0.9, inner(p.pts as P2[]) * 0.22)).map((q) => q.join(",")).join(" ")} fill={g.fill(p.c)}
          stroke={g.fill(p.c)} strokeWidth={Math.min(sw * 0.6, inner(p.pts as P2[]) * 0.15)} strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

// Los casos de los cubos se pintan con los colores que ha elegido el usuario (colors.ts)
export default function CaseDiagram({ d, size = 120 }: { d: Diagram; size?: number }) {
  const { recolor } = useColors();
  if (d.s !== undefined) return <Net view={d.view} s={d.view === "cube3" ? recolor(d.s) : d.s} size={size} />;
  const k = (x?: string) => (x === undefined ? x : recolor(x));
  const c = { ...d, u: k(d.u), f: k(d.f), r: k(d.r), b: k(d.b), l: k(d.l) } as CubeDiagram;
  return d.view === "iso" ? <Iso d={c} size={size} /> : <Top d={c} size={size} />;
}
