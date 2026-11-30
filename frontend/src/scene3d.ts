// Escena 3D común de los visores paso a paso: cámara, luces, giro con el ratón y animaciones.
import * as THREE from "three";
import { addLights } from "./puzzleStyle";

export function makeScene(el: HTMLElement, rx: number, ry: number) {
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

  const view = new THREE.Group(); // giro con el ratón
  view.rotation.set(rx, ry, 0);
  scene.add(view);
  const root = new THREE.Group(); // el puzzle
  view.add(root);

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

  // Escala el puzzle para que quepa en el recuadro
  const fit = () => {
    const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    root.scale.setScalar((1.75 * Math.min(1, w / h)) / sphere.radius);
  };

  const dispose = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    renderer.dispose();
    if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
  };

  return { root, fit, dispose };
}

// Animación con frenado al final: step(k) con k de 0 a 1; devuelve una función para terminarla ya
export function animate(ms: number, step: (k: number) => void, done: () => void) {
  let raf = 0, over = false;
  const t0 = performance.now();
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(raf); done(); };
  const tick = (now: number) => {
    const k = Math.min((now - t0) / ms, 1);
    step(1 - Math.pow(1 - k, 3));
    if (k < 1) raf = requestAnimationFrame(tick);
    else finish();
  };
  raf = requestAnimationFrame(tick);
  return finish;
}
