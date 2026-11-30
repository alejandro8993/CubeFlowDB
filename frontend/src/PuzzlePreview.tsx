import { useEffect, useRef } from "react";
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  COLORS, DARK, MEGA_COLORS, FIT,
  addLights, facelet, makeCubie, mat, roundedShape, v3,
} from "./puzzleStyle";
import type { PuzzleId } from "./puzzles";

// ---------- 2x2, 3x3, 4x4, 5x5 ----------
function buildCube(n: number) {
  const g = new THREE.Group();
  const step = 3 / n;
  const last = n - 1;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(3 - step, 3 - step, 3 - step), mat(DARK)));
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) {
        if (x > 0 && x < last && y > 0 && y < last && z > 0 && z < last) continue;
        g.add(makeCubie(n, x, y, z));
      }
  return g;
}

// ---------- Pyraminx ----------
function buildPyraminx() {
  const g = new THREE.Group();
  const a = 2.4;
  const h = a * Math.sqrt(2 / 3);
  const r = a / Math.sqrt(3);
  const V = [v3(0, 0.75 * h, 0)];
  for (let i = 0; i < 3; i++) {
    const t = (i * 2 * Math.PI) / 3;
    V.push(v3(r * Math.cos(t), -0.25 * h, r * Math.sin(t)));
  }
  g.add(new THREE.Mesh(new ConvexGeometry(V.map((p) => p.clone().multiplyScalar(0.99))), mat(DARK)));

  const colors = [COLORS[3], COLORS[4], COLORS[0], COLORS[5]];
  for (let f = 0; f < 4; f++) {
    const [A, B, C] = V.filter((_, i) => i !== f);
    const P = (i: number, j: number) =>
      A.clone()
        .add(B.clone().sub(A).multiplyScalar(i / 3))
        .add(C.clone().sub(A).multiplyScalar(j / 3));
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3 - i; j++) {
        g.add(facelet([P(i, j), P(i + 1, j), P(i, j + 1)], colors[f]));
        if (i + j <= 1) g.add(facelet([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], colors[f]));
      }
  }
  return g;
}

// ---------- Megaminx ----------
function buildMegaminx() {
  const g = new THREE.Group();
  const phi = (1 + Math.sqrt(5)) / 2;
  const verts: THREE.Vector3[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) verts.push(v3(x, y, z));
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      verts.push(v3(0, a / phi, b * phi), v3(a / phi, b * phi, 0), v3(a * phi, 0, b / phi));
    }
  g.add(new THREE.Mesh(new ConvexGeometry(verts.map((p) => p.clone().multiplyScalar(0.994))), mat(DARK)));

  const normals: THREE.Vector3[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      normals.push(v3(0, a * phi, b), v3(b, 0, a * phi), v3(a * phi, b, 0));
    }

  normals.forEach((nv, idx) => {
    const nn = nv.clone().normalize();
    const max = Math.max(...verts.map((p) => p.dot(nn)));
    const face = verts.filter((p) => p.dot(nn) > max - 1e-6);
    const ref = Math.abs(nn.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
    const u = ref.clone().cross(nn).normalize();
    const w = nn.clone().cross(u);
    face.sort((p, q) => Math.atan2(p.dot(w), p.dot(u)) - Math.atan2(q.dot(w), q.dot(u)));

    const c = face.reduce((s, p) => s.add(p), v3(0, 0, 0)).divideScalar(face.length);
    const W = face.map((p) => c.clone().lerp(p, 0.45));
    const t = 0.34;
    const P = (i: number) => face[i].clone().lerp(face[(i + 1) % 5], t);
    const Q = (i: number) => face[i].clone().lerp(face[(i + 1) % 5], 1 - t);
    const color = MEGA_COLORS[idx];

    g.add(facelet(W, color));
    for (let i = 0; i < 5; i++) {
      g.add(facelet([face[i], P(i), W[i], Q((i + 4) % 5)], color));
      g.add(facelet([P(i), Q(i), W[(i + 1) % 5], W[i]], color));
    }
  });
  return g;
}

// ---------- Skewb ----------
function buildSkewb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new RoundedBoxGeometry(1.99, 1.99, 1.99, 3, 0.07), mat(DARK)));
  for (let k = 0; k < 3; k++)
    for (const s of [1, -1]) {
      const pt = (a: number, b: number) => {
        const c = [0, 0, 0];
        c[k] = s;
        c[(k + 1) % 3] = a;
        c[(k + 2) % 3] = b;
        return v3(c[0], c[1], c[2]);
      };
      const color = COLORS[k * 2 + (s === 1 ? 0 : 1)];
      g.add(facelet([pt(1, 0), pt(0, 1), pt(-1, 0), pt(0, -1)], color));
      for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        g.add(facelet([pt(a, 0), pt(a, b), pt(0, b)], color));
      }
    }
  return g;
}

// ---------- Square-1 ----------
type P2 = [number, number];

function buildSquare1() {
  const g = new THREE.Group();
  const t = Math.tan(Math.PI / 12); // 15°
  const dark = mat(DARK);

  const rot = ([x, z]: P2, k: number): P2 => {
    let a = x;
    let b = z;
    for (let i = 0; i < k; i++) [a, b] = [-b, a];
    return [a, b];
  };

  // Color de una cara lateral; DARK = cara interior (no lleva color)
  const sideColor = (p: P2, q: P2) => {
    if (p[0] > 0.999 && q[0] > 0.999) return COLORS[0];
    if (p[0] < -0.999 && q[0] < -0.999) return COLORS[1];
    if (p[1] > 0.999 && q[1] > 0.999) return COLORS[4];
    if (p[1] < -0.999 && q[1] < -0.999) return COLORS[5];
    return DARK;
  };

  const prism = (pts: P2[], y0: number, y1: number, top: number | null, bottom: number | null) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;

    // Cuerpo con bordes redondeados (se extruye en Y)
    const body = pts.map(
      (p) => new THREE.Vector2(cx + (p[0] - cx) * 0.99, -(cz + (p[1] - cz) * 0.99))
    );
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
    g.add(new THREE.Mesh(geo, dark));

    // Piezas de color
    if (top !== null) g.add(facelet(pts.map((p) => v3(p[0], y1, p[1])), top));
    if (bottom !== null) g.add(facelet(pts.map((p) => v3(p[0], y0, p[1])), bottom));
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      const col = sideColor(pts[i], pts[j]);
      if (col === DARK) continue;
      g.add(
        facelet(
          [
            v3(pts[i][0], y0, pts[i][1]), v3(pts[j][0], y0, pts[j][1]),
            v3(pts[j][0], y1, pts[j][1]), v3(pts[i][0], y1, pts[i][1]),
          ],
          col,
          FIT,
          0.22
        )
      );
    }
  };

  // Capas superior e inferior: 4 aristas (30°) y 4 esquinas (60°)
  const edge: P2[] = [[0, 0], [1, -t], [1, t]];
  const corner: P2[] = [[0, 0], [1, t], [1, 1], [t, 1]];
  for (let k = 0; k < 4; k++)
    for (const piece of [edge, corner]) {
      const pts = piece.map((p) => rot(p, k));
      prism(pts, 0.39, 1, COLORS[2], null);   // capa superior
      prism(pts, -1, -0.39, null, COLORS[3]); // capa inferior
    }

  // Capa del medio: dos mitades separadas por el corte, que pasa por el centro a 15° y coincide
  // con las juntas de las capas de arriba y abajo: en la cara roja queda a un lado y en la naranja, al otro
  prism([[-1, -t], [1, t], [1, 1], [-1, 1]], -0.37, 0.37, null, null);
  prism([[-1, -1], [1, -1], [1, t], [-1, -t]], -0.37, 0.37, null, null);

  g.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 1.8), dark));
  return g;
}

const BUILDERS: Record<PuzzleId, () => THREE.Group> = {
  "2x2": () => buildCube(2),
  "3x3": () => buildCube(3),
  "4x4": () => buildCube(4),
  "5x5": () => buildCube(5),
  pyraminx: buildPyraminx,
  megaminx: buildMegaminx,
  skewb: buildSkewb,
  "square-1": buildSquare1,
};

export default function PuzzlePreview({ id, hover = false }: { id: PuzzleId; hover?: boolean }) {
  const mount = useRef<HTMLDivElement>(null);
  const speed = useRef(0.006);

  useEffect(() => {
    speed.current = hover ? 0.02 : 0.006;
  }, [hover]);

  useEffect(() => {
    const el = mount.current!;
    const w = el.clientWidth || 240;
    const h = el.clientHeight || 200;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 100);
    camera.position.set(0, 0, 7.5);
    addLights(scene);

    const tilt = new THREE.Group();
    tilt.rotation.x = 0.5;
    scene.add(tilt);
    const spin = new THREE.Group();
    spin.rotation.y = 0.6;
    tilt.add(spin);

    const model = BUILDERS[id]();
    const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
    model.position.sub(sphere.center);
    const wrap = new THREE.Group();
    wrap.add(model);
    wrap.scale.setScalar((1.9 * Math.min(1, w / h)) / sphere.radius);
    spin.add(wrap);

    let frame = 0;
    const loop = () => {
      spin.rotation.y += speed.current;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(frame);
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [id]);

  return <div ref={mount} className="preview" />;
}
