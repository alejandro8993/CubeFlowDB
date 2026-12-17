// "Mostrar movimientos": cubos pequeños que repiten en bucle cada movimiento de la notación (R, R', U2,
// M, x...), como GIF, para quien no sabe qué significa cada letra. Solo en los cubos (2x2 a 5x5).
// No son imágenes: un único visor 3D dibuja cada cubo en su recuadro, y solo los que se ven en pantalla.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useI18n } from "./i18n";
import { parse } from "./moves";
import { addLights, ALG_SCHEME, makeCubie } from "./puzzleStyle";

type Base = "R" | "L" | "U" | "D" | "F" | "B" | "wide" | "wide3" | "inner" | "M" | "E" | "S" | "x" | "y" | "z";
interface Tile { alg: string; label: string; base: Base }

// Movimientos que se enseñan según el tamaño del cubo
function movesFor(n: number): Tile[] {
  const t = (alg: string, base: Base, label = alg): Tile => ({ alg, label, base });
  const faces = (["R", "L", "U", "D", "F", "B"] as const).flatMap((f) => [t(f, f), t(f + "'", f)]);
  const out = [...faces, t("R2", "R")];
  if (n === 3) out.push(t("r", "wide", "r · Rw"));
  if (n >= 4) out.push(t("Rw", "wide"), t("2R", "inner"));
  if (n === 5) out.push(t("3Rw", "wide3"));
  if (n >= 3) out.push(t("M", "M"), t("M'", "M"), t("E", "E"), t("S", "S"));
  out.push(t("x", "x"), t("y", "y"), t("z", "z"));
  return out;
}

// Bucle de cada movimiento: quieto, gira (con frenado al final), se queda y vuelve a empezar
const WAIT = 350, HOLD = 800;
const turnMs = (angle: number) => (Math.abs(angle) > 2 ? 900 : 600);

export default function MoveGuide({ puzzle }: { puzzle: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const m = /^(\d)x\1$/.exec(puzzle);
  const n = m ? Number(m[1]) : 0;
  if (!n) return null;
  return (
    <details className="move-guide" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t(open ? "moves.hide" : "moves.show")}</summary>
      {open && <MoveGrid n={n} />}
    </details>
  );
}

function MoveGrid({ n }: { n: number }) {
  const { t } = useI18n();
  const tiles = movesFor(n);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(5.7, 5, 7.9);
    camera.lookAt(0, -0.1, 0);
    const scene = new THREE.Scene();
    addLights(scene);

    const step = 3 / n, off = (n - 1) / 2;
    const idx = (v: number) => Math.round(v / step + off);
    // Cada recuadro: su cubo resuelto con la capa que gira dentro de un pivote
    const items = tiles.map((tile, i) => {
      const root = new THREE.Group();
      const cubies: THREE.Mesh[] = [];
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++)
          for (let z = 0; z < n; z++) {
            if (x > 0 && x < n - 1 && y > 0 && y < n - 1 && z > 0 && z < n - 1) continue;
            const c = makeCubie(n, x, y, z, ALG_SCHEME);
            root.add(c);
            cubies.push(c);
          }
      const mv = parse(tile.alg, n)[0];
      const pivot = new THREE.Group();
      root.add(pivot);
      cubies.filter((c) => mv.layers.includes(idx(c.position[mv.axis]))).forEach((c) => pivot.attach(c));
      return { root, pivot, mv, canvas: canvases.current[i], seen: false, last: -1 };
    });

    // Solo se dibujan los que están en pantalla
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const it = items.find((x) => x.canvas === e.target);
      if (it) { it.seen = e.isIntersecting; it.last = -1; }
    }));
    items.forEach((it) => it.canvas && io.observe(it.canvas));

    let size = 0;
    const draw = (it: (typeof items)[number], k: number) => {
      const cv = it.canvas;
      if (!cv) return;
      const px = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio, 2));
      if (!px) return;
      if (cv.width !== px) { cv.width = cv.height = px; it.last = -1; }
      if (k === it.last) return; // no ha cambiado: no hace falta volver a dibujarlo
      if (px !== size) { renderer.setSize(px, px, false); size = px; }
      it.pivot.rotation.set(0, 0, 0);
      it.pivot.rotation[it.mv.axis] = it.mv.angle * k;
      scene.add(it.root);
      renderer.render(scene, camera);
      scene.remove(it.root);
      const g = cv.getContext("2d")!;
      g.clearRect(0, 0, px, px);
      g.drawImage(renderer.domElement, 0, 0, px, px);
      it.last = k;
    };

    const t0 = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      for (const it of items) {
        if (!it.seen) continue;
        const ms = turnMs(it.mv.angle);
        const p = (now - t0) % (WAIT + ms + HOLD);
        const x = Math.min(Math.max((p - WAIT) / ms, 0), 1);
        draw(it, x === 0 || x === 1 ? x : 1 - Math.pow(1 - x, 3));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      items.forEach((it) => it.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }));
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  const desc = (tile: Tile) => {
    const suffix = tile.alg.endsWith("'") ? t("moves.prime") : tile.alg.endsWith("2") ? t("moves.double") : "";
    return t(`moves.${tile.base}`) + suffix;
  };

  return (
    <>
      <p className="muted small">{t("moves.legend")}</p>
      <div className="move-grid">
        {tiles.map((tile, i) => (
          <figure key={tile.alg} className="move-tile">
            <canvas ref={(el) => { canvases.current[i] = el; }} aria-hidden="true" />
            <figcaption><strong>{tile.label}</strong><span>{desc(tile)}</span></figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
