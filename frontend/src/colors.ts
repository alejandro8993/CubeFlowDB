// Colores del cubo elegidos por el usuario: qué color va arriba y cuál delante, para ver los casos como
// en su cubo. Los casos se guardan con amarillo arriba y verde delante (letras Y, G...); cambiar de
// colores es girar el cubo entero, así que basta con cambiar unas letras por otras al pintarlos.
import { useSyncExternalStore } from "react";
import { LETTER_COLORS } from "./puzzleStyle";

export const SIDES = ["Y", "W", "G", "B", "R", "O"] as const;
export type Side = (typeof SIDES)[number];
const V: Record<Side, [number, number, number]> = { O: [1, 0, 0], R: [-1, 0, 0], Y: [0, 1, 0], W: [0, -1, 0], G: [0, 0, 1], B: [0, 0, -1] };
const at = (v: number[]) => SIDES.find((c) => V[c].every((x, i) => x === v[i]))!;
export const opposite = (c: Side) => at(V[c].map((x) => -x));
export const fronts = (up: Side) => SIDES.filter((c) => c !== up && c !== opposite(up));

const KEY = "cf-colors";
const DEFAULT = "YG";
function read(): [Side, Side] {
  const v = localStorage.getItem(KEY) ?? DEFAULT;
  const up = v[0] as Side, front = v[1] as Side;
  return SIDES.includes(up) && fronts(up).includes(front) ? [up, front] : ["Y", "G"];
}

// Letra con la que se pinta cada letra del caso guardado
function letterMap(up: Side, front: Side): Record<string, string> {
  const u = V[up], f = V[front];
  const r = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]]; // derecha = arriba × delante
  const m: Record<string, string> = {};
  for (const c of SIDES) {
    const [a, b, d] = V[c];
    m[c] = at([0, 1, 2].map((i) => a * r[i] + b * u[i] + d * f[i]));
  }
  return m;
}

let state = read();
let cache = { key: "", map: {} as Record<string, string> };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { state = read(); l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
};
const snapshot = () => state.join("");

export function setColors(up: Side, front: Side) {
  if (!fronts(up).includes(front)) front = fronts(up)[0];
  state = [up, front];
  localStorage.setItem(KEY, up + front);
  listeners.forEach((l) => l());
}

export function useColors() {
  const key = useSyncExternalStore(subscribe, snapshot, () => DEFAULT);
  const up = key[0] as Side, front = key[1] as Side;
  if (cache.key !== key) cache = { key, map: letterMap(up, front) };
  const map = cache.map;
  return {
    up, front, key, custom: key !== DEFAULT,
    recolor: (s: string) => (key === DEFAULT ? s : s.replace(/[YWGBRO]/g, (c) => map[c])),
    // Colores de las caras del cubo 3D en el orden R, L, U, D, F, B
    scheme: (["O", "R", "Y", "W", "G", "B"] as const).map((c) => LETTER_COLORS[map[c]]),
  };
}
