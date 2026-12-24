import type { Diagram } from "./CaseDiagram";
import type { Mask } from "./puzzleStyle";

export interface AlgRef { id: string; moves: string; pre: string; votes?: number }
// added: lo añadió un usuario (mine: tú)
export interface Alg extends AlgRef { post: string; votes: number; voted: boolean; added?: boolean; mine?: boolean; official?: boolean }
// home: el paso es de otro método (PLL en ZZ es la de CFOP) y esta es su dirección
export interface SetInfo { id: string; name: string; description: string; count: number; groups: string[]; puzzle?: string; home?: string; notes?: Record<string, string> }
export interface Method { id: string; name: string; description: string; puzzle: string; sets: SetInfo[]; alone?: boolean }
export interface CaseSummary {
  id: string; name: string; group: string; diagram: Diagram;
  top: AlgRef | null; favorite: AlgRef | null; nalgs: number;
}
export interface CaseDetail {
  id: string; name: string; group: string; description: string; note?: string; // note: explicación de su grupo
  setup: string; n: number; mask: Mask; diagram: Diagram;
  set: { id: string; name: string; puzzle: string; method: string };
  algs: Alg[]; favorite: string | null; prev: string | null; next: string | null;
}
export interface FavItem {
  case: CaseSummary; set: string; puzzle: string; method: string; order: number[]; alg: AlgRef;
}