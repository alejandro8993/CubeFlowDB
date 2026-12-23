// Caras que no se ven (izquierda, atrás y abajo) reflejadas fuera del cubo, como en un espejo: el cubo se
// vuelve a dibujar reflejado al otro lado de cada una de esas caras y recortado para que de él solo quede
// la capa de fuera de esa cara. Así siguen los giros y los colores sin piezas aparte.
import * as THREE from "three";

const KEY = "cf-mirrors";
export const readMirrors = () => localStorage.getItem(KEY) !== "0";
export const saveMirrors = (on: boolean) => localStorage.setItem(KEY, on ? "1" : "0");

// view: grupo que gira con el ratón · root: el cubo, hijo de view · half: media arista del cubo (sin escalar)
// gap: separación entre el cubo y cada reflejo · depth: grosor de la capa que se deja de cada cara
export function makeMirrors(view: THREE.Object3D, root: THREE.Object3D, half: number, gap: number, depth: number) {
  const mirror = new THREE.Group();
  mirror.matrixAutoUpdate = false;
  view.add(mirror);
  const plane = new THREE.Plane();
  const faces = [0, 1, 2].map((axis) => {
    const m = new THREE.Matrix4();
    m.elements[axis * 5] = -1; // la diagonal: invierte ese eje
    return { axis, m };
  });

  // Después del dibujo normal: un dibujo más por cara, con el cubo reflejado y recortado
  const render = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, hide: THREE.Object3D[] = []) => {
    const s = root.scale.x;
    const k = s * (half + gap / 2); // el espejo está en el plano eje = -k
    hide.forEach((o) => (o.visible = false));
    mirror.add(root);
    for (const { axis, m } of faces) {
      m.elements[12] = m.elements[13] = m.elements[14] = 0;
      m.elements[12 + axis] = -2 * k;
      mirror.matrix.copy(m);
      mirror.matrixWorldNeedsUpdate = true;
      // Se queda lo que, reflejado, está más allá del plano eje = -2k + (half - depth): la cara de ese lado
      const n = new THREE.Vector3().setComponent(axis, 1);
      plane.set(n, 2 * k - s * (half - depth)).applyMatrix4(view.matrixWorld);
      renderer.clippingPlanes = [plane];
      renderer.render(scene, camera);
    }
    renderer.clippingPlanes = [];
    view.add(root);
    hide.forEach((o) => (o.visible = true));
  };
  return { render };
}
