// Cantidad de movimientos de un algoritmo y orden de la lista de algoritmos de un caso
import type { Alg } from "./types";

// Cada giro cuenta 1 (R2, Rw y M también) y los giros del cubo entero (x, y, z), 0. En el Square-1 cuentan
// 1 cada (x,y) y cada corte /. El giro de U del principio (pre) va aparte y no se cuenta.
export function countMoves(moves: string): number {
  if (moves.includes("/")) return (moves.match(/\/|-?\d+\s*,\s*-?\d+/g) ?? []).length;
  return moves.replace(/[()]/g, " ").split(/\s+/).filter((m) => m && !/^[xyz]/.test(m)).length;
}

export type AlgSort = "moves" | "votes";
const STORE = "cf-alg-sort";
export const readSort = (): AlgSort => (localStorage.getItem(STORE) === "votes" ? "votes" : "moves");
export const saveSort = (s: AlgSort) => localStorage.setItem(STORE, s);

// moves: de menos a más movimientos y, a igualdad, por votos. votes: tu favorito y después por votos.
// Lo que siga empatado se queda en el orden en que llega (más usados primero y los de los usuarios al final)
export function sortAlgs<A extends Pick<Alg, "id" | "moves" | "votes">>(algs: A[], sort: AlgSort, favorite: string | null): A[] {
  if (sort === "votes") {
    const fav = (a: A) => (a.id === favorite ? 1 : 0);
    return [...algs].sort((a, b) => fav(b) - fav(a) || b.votes - a.votes);
  }
  const n = new Map(algs.map((a) => [a.id, countMoves(a.moves)]));
  return [...algs].sort((a, b) => n.get(a.id)! - n.get(b.id)! || b.votes - a.votes);
}
