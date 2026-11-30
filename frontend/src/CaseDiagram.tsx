import { useId, useMemo } from "react";
import { LETTER_COLORS, DARK, hex } from "./puzzleStyle";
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

const col = (ch: string) => hex(LETTER_COLORS[ch] ?? LETTER_COLORS.X);

// Vista superior: cara de arriba + franja de cada lado (OLL, PLL, ZBLL, 1LLL, paridades)
function Top({ d, size }: { d: CubeDiagram; size: number }) {
  const n = d.n;
  const strip = 0.32;
  const gap = 0.12;
  const total = n + 2 * (strip + gap);
  const s = size / total;
  const o = (strip + gap) * s;
  const r = s * 0.14;
  const cells = [];
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = Math.floor(i / n);
    cells.push(<rect key={"u" + i} x={o + x * s + s * 0.05} y={o + y * s + s * 0.05} width={s * 0.9} height={s * 0.9} rx={r} fill={col(d.u[i])} />);
  }
  const side = (str: string | undefined, key: string, horiz: boolean, at: number) =>
    (str ?? "").split("").map((ch, i) =>
      horiz ? (
        <rect key={key + i} x={o + i * s + s * 0.08} y={at} width={s * 0.84} height={strip * s} rx={r * 0.6} fill={col(ch)} />
      ) : (
        <rect key={key + i} x={at} y={o + i * s + s * 0.08} width={strip * s} height={s * 0.84} rx={r * 0.6} fill={col(ch)} />
      )
    );
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      <rect x={o - s * 0.02} y={o - s * 0.02} width={n * s + s * 0.04} height={n * s + s * 0.04} rx={r * 1.4} fill={hex(DARK)} />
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
  const quad = (pts: [number, number, number][], ch: string, key: string) => {
    const c = pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    const k = 0.86;
    const q = pts.map((p) => P(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, c[2] + (p[2] - c[2]) * k));
    return <polygon key={key} points={q.map(T).join(" ")} fill={col(ch)} stroke={col(ch)} strokeWidth={scale * 0.08} strokeLinejoin="round" />;
  };
  const polys = [];
  for (let i = 0; i < n * n; i++) {
    const a = i % n, b = Math.floor(i / n);
    polys.push(quad([[a, n, b], [a + 1, n, b], [a + 1, n, b + 1], [a, n, b + 1]], d.u[i], "u" + i)); // fila b: de atrás a delante
    const y = n - b; // filas de arriba a abajo
    polys.push(quad([[a, y, n], [a + 1, y, n], [a + 1, y - 1, n], [a, y - 1, n]], d.f[i], "f" + i));
    polys.push(quad([[n, y, n - a], [n, y, n - a - 1], [n, y - 1, n - a - 1], [n, y - 1, n - a]], d.r[i], "r" + i));
  }
  const body = [P(0, n, 0), P(n, n, 0), P(n, 0, 0), P(n, 0, n), P(0, 0, n), P(0, n, n)];
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      <polygon points={body.map(T).join(" ")} fill={hex(DARK)} stroke={hex(DARK)} strokeWidth={scale * 0.12} strokeLinejoin="round" />
      {polys}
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
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" role="img" width={fluid ? "100%" : size} height={fluid ? "100%" : size}
      viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`}
    >
      {backs?.map((pts, i) => (
        <polygon key={"b" + i} points={pts.map((q) => q.join(",")).join(" ")} fill={hex(DARK)} stroke={hex(DARK)} strokeWidth={sw * 3} strokeLinejoin="round" />
      ))}
      {polys.map((p, i) => (
        <polygon
          key={i} points={p.pts.map((q) => q.join(",")).join(" ")} fill={col(p.c)}
          stroke={hex(DARK)} strokeWidth={sw} strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export default function CaseDiagram({ d, size = 120 }: { d: Diagram; size?: number }) {
  if (d.s !== undefined) return <Net view={d.view} s={d.s} size={size} />;
  const c = d as CubeDiagram;
  return d.view === "iso" ? <Iso d={c} size={size} /> : <Top d={c} size={size} />;
}
