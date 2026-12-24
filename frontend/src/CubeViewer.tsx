import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useColors } from "./colors";
import { useI18n } from "./i18n";
import { makeMirrors, readMirrors, saveMirrors } from "./mirror3d";
import { parse, tokens, type Move } from "./moves";
import { CUBE_FIT, SIM_SPEED, addLights, makeCubie, type Mask } from "./puzzleStyle";

interface Props {
  n: number;        // tamaño del cubo (2-5)
  setup: string;    // movimientos que crean el caso (se aplican al instante)
  alg: string;      // algoritmo a reproducir
  mask?: Mask;
}

interface Engine {
  reset: () => void;
  turn: (m: Move, ms: number) => Promise<void>;
  apply: (m: Move) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Letra de cada cara, sobre su centro. Va fija en el espacio (U es siempre la cara de arriba): gira
// con el ratón, pero no con los movimientos, tampoco con x, y, z.
// [letra, hacia dónde mira, giro en x e y del plano (que mira a +z) para leerse derecha desde fuera]
const FACES: [string, [number, number, number], number, number][] = [
  ["U", [0, 1, 0], -Math.PI / 2, 0],
  ["D", [0, -1, 0], Math.PI / 2, 0],
  ["R", [1, 0, 0], 0, Math.PI / 2],
  ["L", [-1, 0, 0], 0, -Math.PI / 2],
  ["F", [0, 0, 1], 0, 0],
  ["B", [0, 0, -1], 0, Math.PI],
];

function letterTexture(ch: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(0, 0, 0, 0.5)"; // círculo oscuro para que se lea sobre cualquier color
  g.beginPath();
  g.arc(64, 64, 62, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "700 82px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(ch, 64, 69);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function faceLetters(step: number) {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1);
  const size = Math.min(0.62, step * 0.7);
  for (const [ch, [x, y, z], rx, ry] of FACES) {
    const mat = new THREE.MeshBasicMaterial({ map: letterTexture(ch), transparent: true, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z).multiplyScalar(1.51); // justo por fuera de las pegatinas
    m.rotation.set(rx, ry, 0);
    m.scale.setScalar(size);
    group.add(m);
  }
  const dispose = () => {
    group.children.forEach((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    geo.dispose();
  };
  return { group, dispose };
}

export default function CubeViewer({ n, setup, alg, mask = "" }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const run = useRef(0);
  const [pos, setPos] = useState(0); // movimientos ya hechos
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mirrors, setMirrors] = useState(readMirrors); // caras ocultas reflejadas fuera del cubo
  const mirrorsOn = useRef(mirrors);
  const { t, td } = useI18n();
  const colors = useColors(); // colores de arriba y delante elegidos por el usuario
  const scheme = useRef(colors.scheme);
  scheme.current = colors.scheme;

  const { moves, setupMoves, error } = useMemo(() => {
    try {
      return { moves: parse(alg, n), setupMoves: parse(setup, n), error: "" };
    } catch (e) {
      return { moves: [] as Move[], setupMoves: [] as Move[], error: (e as Error).message };
    }
  }, [alg, setup, n]);
  const toks = tokens(alg);

  // Escena: se crea una vez por tamaño de cubo y máscara
  useEffect(() => {
    const el = mount.current!;
    const w = el.clientWidth || 480;
    const h = el.clientHeight || 360;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.touchAction = "none";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    camera.position.set(4.6, 4.4, 6.2);
    camera.lookAt(0, -0.15, 0);
    addLights(scene);

    const view = new THREE.Group(); // giro con el ratón
    const root = new THREE.Group(); // cubo lógico
    view.add(root);
    scene.add(view);

    const step = 3 / n;
    const letters = faceLetters(step);
    view.add(letters.group);
    const off = (n - 1) / 2;
    let cubies: THREE.Mesh[] = [];
    const idx = (v: number) => Math.round(v / step + off);

    const reset = () => {
      root.clear();
      cubies = [];
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++)
          for (let z = 0; z < n; z++) {
            if (x > 0 && x < n - 1 && y > 0 && y < n - 1 && z > 0 && z < n - 1) continue;
            const m = makeCubie(n, x, y, z, scheme.current, mask);
            root.add(m);
            cubies.push(m);
          }
    };

    const grab = (m: Move) => {
      const pivot = new THREE.Group();
      root.add(pivot);
      const group = cubies.filter((c) => m.layers.includes(idx(c.position[m.axis])));
      group.forEach((c) => pivot.attach(c));
      return { pivot, group };
    };
    const release = (pivot: THREE.Group, group: THREE.Mesh[], m: Move) => {
      pivot.rotation[m.axis] = m.angle;
      pivot.updateMatrixWorld(true);
      group.forEach((c) => {
        root.attach(c);
        c.position.set(
          (idx(c.position.x) - off) * step,
          (idx(c.position.y) - off) * step,
          (idx(c.position.z) - off) * step
        );
        // redondea la orientación a giros exactos de 90° para que no se acumulen errores
        const r = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
        r.elements.forEach((v, i) => { if (i % 4 !== 3 && i < 12) r.elements[i] = Math.round(v); });
        c.quaternion.setFromRotationMatrix(r);
      });
      root.remove(pivot);
    };
    const apply = (m: Move) => {
      const { pivot, group } = grab(m);
      release(pivot, group, m);
    };
    const turn = (m: Move, ms: number) =>
      new Promise<void>((resolve) => {
        const { pivot, group } = grab(m);
        const dur = Math.abs(m.angle) > 2 ? ms * 1.4 : ms;
        const t0 = performance.now();
        const tick = (now: number) => {
          const t = Math.min((now - t0) / dur, 1);
          if (t < 1) {
            pivot.rotation[m.axis] = m.angle * (1 - Math.pow(1 - t, 3));
            requestAnimationFrame(tick);
          } else {
            release(pivot, group, m);
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

    engine.current = { reset, turn, apply };

    // Con las caras ocultas reflejadas, el conjunto es más grande: el cubo se ve un poco más pequeño
    const mirror = makeMirrors(view, root, 1.5 - (step * (1 - CUBE_FIT)) / 2, 1.7, step * 0.045);
    renderer.autoClear = false;
    let frame = 0;
    const loop = () => {
      const on = mirrorsOn.current;
      view.scale.setScalar(on ? 0.6 : 1);
      renderer.clear();
      renderer.render(scene, camera);
      if (on) mirror.render(renderer, scene, camera, [letters.group]);
      frame = requestAnimationFrame(loop);
    };
    loop();

    let drag = false, lx = 0, ly = 0;
    const down = (e: PointerEvent) => { drag = true; lx = e.clientX; ly = e.clientY; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      view.rotation.y += (e.clientX - lx) * 0.01;
      view.rotation.x = Math.max(-1.2, Math.min(1.2, view.rotation.x + (e.clientY - ly) * 0.01));
      lx = e.clientX; ly = e.clientY;
    };
    const up = () => { drag = false; };
    renderer.domElement.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    return () => {
      run.current++;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      letters.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      engine.current = null;
    };
  }, [n, mask, colors.key]);

  // Coloca el caso: estado resuelto + setup, y los primeros `k` movimientos del algoritmo
  const show = (k: number) => {
    const e = engine.current;
    if (!e) return;
    e.reset();
    setupMoves.forEach(e.apply);
    moves.slice(0, k).forEach(e.apply);
    setPos(k);
  };

  // Cada vez que cambia el caso o el algoritmo, volver al principio
  useEffect(() => {
    run.current++;
    setPlaying(false);
    show(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, mask, setup, alg, colors.key]);

  const play = async () => {
    const e = engine.current;
    if (!e) return;
    const my = ++run.current;
    let k = pos >= moves.length ? 0 : pos;
    if (k === 0) { show(0); await sleep(400 / SIM_SPEED); }
    setPlaying(true);
    for (; k < moves.length; k++) {
      if (my !== run.current) return;
      await e.turn(moves[k], 300 / (speed * SIM_SPEED));
      if (my !== run.current) return;
      setPos(k + 1);
    }
    setPlaying(false);
  };
  const pause = () => { run.current++; setPlaying(false); };
  const stepTo = (k: number) => {
    run.current++;
    setPlaying(false);
    show(Math.max(0, Math.min(moves.length, k)));
  };

  return (
    <div className="viewer">
      <div className="cube-box">
        <div ref={mount} className="cube" />
        <button
          className={"mirror-toggle" + (mirrors ? " on" : "")} aria-pressed={mirrors}
          title={t("viewer.mirrorsHint")}
          onClick={() => { const v = !mirrors; setMirrors(v); mirrorsOn.current = v; saveMirrors(v); }}
        >
          {t("viewer.mirrors")}
        </button>
      </div>
      {error && <p className="error">{td(error)}</p>}
      <div className="moves">
        {toks.map((t, i) => (
          <button key={i} className={"mv" + (i < pos ? " done" : "") + (i === pos ? " next" : "")} onClick={() => stepTo(i + 1)}>
            {t}
          </button>
        ))}
      </div>
      <div className="controls">
        <button onClick={() => stepTo(0)} title={t("viewer.start")}>⏮</button>
        <button onClick={() => stepTo(pos - 1)} title={t("viewer.back")}>◀</button>
        {playing ? (
          <button className="primary" onClick={pause}>{t("viewer.pause")}</button>
        ) : (
          <button className="primary" onClick={play}>{t("viewer.play")}</button>
        )}
        <button onClick={() => stepTo(pos + 1)} title={t("viewer.fwd")}>▶</button>
        <button onClick={() => stepTo(moves.length)} title={t("viewer.end")}>⏭</button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} title={t("viewer.speed")}>
          <option value={0.5}>{t("viewer.half")}</option>
          <option value={1}>1×</option>
          <option value={2}>2×</option>
        </select>
      </div>
    </div>
  );
}
