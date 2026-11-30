import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useI18n } from "./i18n";
import { parse, tokens, type Move } from "./moves";
import { ALG_SCHEME, SIM_SPEED, addLights, makeCubie, type Mask } from "./puzzleStyle";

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

export default function CubeViewer({ n, setup, alg, mask = "" }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const run = useRef(0);
  const [pos, setPos] = useState(0); // movimientos ya hechos
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const { t, td } = useI18n();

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
            const m = makeCubie(n, x, y, z, ALG_SCHEME, mask);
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

    let frame = 0;
    const loop = () => {
      renderer.render(scene, camera);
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
      renderer.dispose();
      el.removeChild(renderer.domElement);
      engine.current = null;
    };
  }, [n, mask]);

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
  }, [n, mask, setup, alg]);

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
      <div ref={mount} className="cube" />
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
