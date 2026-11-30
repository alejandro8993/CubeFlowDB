// Visor 3D de los puzzles de pegatinas (Pyraminx...): anima cada giro moviendo las pegatinas
// de la capa que gira y, al acabar, pinta el estado que da el simulador (así coincide con la vista 2D).
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { addLights, DARK, facelet, LETTER_COLORS, mat, MASK } from "./puzzleStyle";
import { sticker, type SimId } from "./sim";
import { centroid, cross, dot, sub, unit, type V3 } from "./sim/geom";

interface Props {
  puzzle: SimId;
  keys: string[];  // colores (letras) de cada pegatina tras cada movimiento
  toks: string[];  // movimientos del algoritmo
  pos: number;     // movimientos ya hechos
  speed: number;
}

interface Api { paint: (k: string) => void; turn: (tok: string, ms: number, to: string) => void }

export default function Viewer3D({ puzzle, keys, toks, pos, speed }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const last = useRef({ pos, keys });

  useEffect(() => {
    const P = sticker(puzzle);
    const el = mount.current!;
    const w = el.clientWidth || 300, h = el.clientHeight || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.touchAction = "none";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 100);
    camera.position.set(0, 0, 7.5);
    addLights(scene);

    const view = new THREE.Group(); // giro con el ratón; al empezar se ven la cara de delante y la de la derecha
    view.rotation.set(0.3, -0.9, 0);
    scene.add(view);
    const root = new THREE.Group();
    view.add(root);

    // Cada hueco: un fondo oscuro un poco hundido y la pegatina de color encima
    const slots = P.facelets.map((f) => {
      const g = new THREE.Group();
      let n = unit(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0])) as V3);
      if (dot(n, centroid(f.pts)) < 0) n = [-n[0], -n[1], -n[2]];
      const back = facelet(f.pts.map((p) => new THREE.Vector3(...p)), DARK, 1, 0);
      back.position.set(-n[0] * 0.03, -n[1] * 0.03, -n[2] * 0.03);
      const front = facelet(f.pts.map((p) => new THREE.Vector3(...p)), MASK);
      g.add(back, front);
      root.add(g);
      return { g, front };
    });
    const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    root.scale.setScalar((1.75 * Math.min(1, w / h)) / sphere.radius);

    const paint = (k: string) => slots.forEach((s, i) => { s.front.material = mat(LETTER_COLORS[k[i]] ?? MASK); });
    let anim = 0;
    let pending: (() => void) | null = null;
    const turn = (tok: string, ms: number, to: string) => {
      pending?.(); // si había un giro a medias, se termina de golpe
      const t = P.turn(tok);
      const axis = new THREE.Vector3(...t.axis).normalize();
      const pivot = new THREE.Group();
      root.add(pivot);
      const moving = slots.filter((_, i) => t.sel(P.facelets[i], i));
      moving.forEach((s) => pivot.attach(s.g));
      const finish = () => {
        cancelAnimationFrame(anim);
        pivot.quaternion.identity();
        pivot.updateMatrixWorld(true);
        moving.forEach((s) => root.attach(s.g));
        root.remove(pivot);
        paint(to);
        pending = null;
      };
      pending = finish;
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min((now - t0) / ms, 1);
        pivot.quaternion.setFromAxisAngle(axis, t.angle * (1 - Math.pow(1 - k, 3)));
        if (k < 1) anim = requestAnimationFrame(tick);
        else finish();
      };
      anim = requestAnimationFrame(tick);
    };
    api.current = { paint, turn };
    paint(last.current.keys[last.current.pos] ?? "");

    let frame = 0;
    const loop = () => { renderer.render(scene, camera); frame = requestAnimationFrame(loop); };
    loop();

    let drag = false, lx = 0, ly = 0;
    const down = (e: PointerEvent) => { drag = true; lx = e.clientX; ly = e.clientY; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      view.rotation.y += (e.clientX - lx) * 0.01;
      view.rotation.x = Math.max(-1.3, Math.min(1.3, view.rotation.x + (e.clientY - ly) * 0.01));
      lx = e.clientX; ly = e.clientY;
    };
    const up = () => { drag = false; };
    renderer.domElement.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(anim);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, [puzzle]);

  // Un paso adelante se anima; cualquier otro salto se pinta directamente
  useEffect(() => {
    const prev = last.current;
    last.current = { pos, keys };
    const a = api.current;
    if (!a || !keys.length) return;
    if (prev.keys === keys && pos === prev.pos + 1 && toks[prev.pos]) a.turn(toks[prev.pos], 450 / speed, keys[pos]);
    else a.paint(keys[pos]);
  }, [pos, keys, toks, speed]);

  return <div ref={mount} className="solid" />;
}
