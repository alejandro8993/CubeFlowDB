// Visor 3D del Square-1: cada pieza es un prisma que se coloca según el estado del simulador.
// Los giros (x, y) rotan las capas alrededor del eje vertical y "/" gira 180° la mitad derecha
// alrededor del eje perpendicular al corte.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { LETTER_COLORS, prism, SIM_SPEED } from "./puzzleStyle";
import { animate, makeScene, PREVIEW } from "./scene3d";
import { SQ1_AXIS, SQ1_PIECES, SQ1_START, sq1Tokens, sq1Where, type Sq1 } from "./sim/square1";

interface Props {
  states: Sq1[];  // estado tras cada movimiento
  toks: string[];
  pos: number;
  speed: number;
  preview?: boolean; // vista de la mezcla del cronómetro: gira sola
}

const RAD = Math.PI / 180;
const Y = new THREE.Vector3(0, 1, 0);
// dirección (en planta) de un ángulo ψ: ψ crece en sentido antihorario visto desde arriba y ψ = -90° es delante
const dir = (deg: number, r: number): [number, number] => [r * Math.cos(deg * RAD), -r * Math.sin(deg * RAD)];
const AXIS = new THREE.Vector3(...((): [number, number, number] => { const [x, z] = dir(SQ1_AXIS, 1); return [x, 0, z]; })());
const col = (l: string) => LETTER_COLORS[l];

// Giro de una pieza desde su sitio en el puzzle resuelto hasta donde está ahora
// eslint-disable-next-line react-refresh/only-export-components
export function placement(home: { top: boolean; slot: number }, now: { top: boolean; slot: number }, w: number) {
  const a = SQ1_START + 30 * home.slot, b = SQ1_START + 30 * now.slot;
  if (home.top === now.top) return new THREE.Quaternion().setFromAxisAngle(Y, (b - a) * RAD);
  // en la otra capa: volteada por el corte y luego girada hasta su sitio
  const flipped = 2 * SQ1_AXIS - a - w;
  const flip = new THREE.Quaternion().setFromAxisAngle(AXIS, Math.PI);
  return new THREE.Quaternion().setFromAxisAngle(Y, (b - flipped) * RAD).multiply(flip);
}

export default function Square1Viewer3D({ states, toks, pos, speed, preview = false }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const api = useRef<{ show: (s: Sq1) => void; turn: (tok: string, from: Sq1, to: Sq1, ms: number) => void } | null>(null);
  const last = useRef({ pos, states });

  useEffect(() => {
    const { root, fit, dispose } = makeScene(mount.current!, 0.5, -0.6, preview ? PREVIEW : {});
    const re = 1 / Math.cos(15 * RAD), rc = Math.SQRT2;

    // Piezas en su sitio del puzzle resuelto
    const pieces = SQ1_PIECES.map((p) => {
      const a = SQ1_START + 30 * p.slot;
      const pts: [number, number][] = p.corner
        ? [[0, 0], dir(a, re), dir(a + 30, rc), dir(a + 60, re)]
        : [[0, 0], dir(a, re), dir(a + 30, re)];
      const sides = p.corner ? [null, col(p.sides[0]), col(p.sides[1]), null] : [null, col(p.sides[0]), null];
      const g = p.top ? prism(pts, 0.39, 1, col(p.ud), null, sides) : prism(pts, -1, -0.39, null, col(p.ud), sides);
      root.add(g);
      return { g, w: p.corner ? 60 : 30 };
    });

    // Capa del medio: la mitad izquierda no se mueve; la derecha gira con "/"
    const t = Math.tan(15 * RAD);
    root.add(prism([[-1, 1], [-t, 1], [t, -1], [-1, -1]], -0.37, 0.37, null, null, [col("R"), null, col("O"), col("B")]));
    const midRight = prism([[-t, 1], [1, 1], [1, -1], [t, -1]], -0.37, 0.37, null, null, [col("R"), col("G"), col("O"), null]);
    root.add(midRight);
    fit();

    const show = (s: Sq1) => {
      const where = sq1Where(s);
      pieces.forEach((p, i) => p.g.quaternion.copy(placement(SQ1_PIECES[i], where[i], p.w)));
      midRight.quaternion.setFromAxisAngle(AXIS, s.mid ? Math.PI : 0);
    };

    let finish: (() => void) | null = null;
    const turn = (tok: string, from: Sq1, to: Sq1, ms: number) => {
      finish?.();
      show(from);
      const where = sq1Where(from);
      const groups: { pivot: THREE.Group; axis: THREE.Vector3; angle: number; moved: THREE.Group[] }[] = [];
      const group = (axis: THREE.Vector3, angle: number, moved: THREE.Group[]) => {
        if (!angle || !moved.length) return;
        const pivot = new THREE.Group();
        root.add(pivot);
        moved.forEach((g) => pivot.attach(g));
        groups.push({ pivot, axis, angle, moved });
      };
      const m = /^\((-?\d+),(-?\d+)\)$/.exec(sq1Tokens(tok)[0] ?? "");
      if (m) {
        // capa de arriba: x·30° horario visto desde arriba; la de abajo: y·30° horario visto desde abajo
        group(Y, -Number(m[1]) * 30 * RAD, pieces.filter((_, i) => where[i].top).map((p) => p.g));
        group(Y, Number(m[2]) * 30 * RAD, pieces.filter((_, i) => !where[i].top).map((p) => p.g));
      } else {
        // "/": las piezas de los huecos 0-5 de cada capa y la mitad derecha del medio
        const right = pieces.filter((p, i) => where[i].slot + p.w / 30 <= 6).map((p) => p.g);
        group(AXIS, Math.PI, [...right, midRight]);
      }
      finish = animate(ms, (k) => groups.forEach((x) => x.pivot.quaternion.setFromAxisAngle(x.axis, x.angle * k)), () => {
        groups.forEach((x) => { x.moved.forEach((g) => root.attach(g)); root.remove(x.pivot); });
        show(to);
        finish = null;
      });
    };

    api.current = { show, turn };
    const st = last.current.states[last.current.pos];
    if (st) show(st);
    return () => { finish?.(); dispose(); api.current = null; };
  }, []);

  useEffect(() => {
    const prev = last.current;
    last.current = { pos, states };
    const a = api.current;
    if (!a || !states.length) return;
    if (prev.states === states && pos === prev.pos + 1 && toks[prev.pos]) a.turn(toks[prev.pos], states[prev.pos], states[pos], 500 / (speed * SIM_SPEED));
    else a.show(states[pos]);
  }, [pos, states, toks, speed]);

  return <div ref={mount} className="solid" />;
}
