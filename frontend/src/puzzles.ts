export type PuzzleId =
  | "2x2" | "3x3" | "4x4" | "5x5"
  | "pyraminx" | "megaminx" | "skewb" | "square-1";

export interface Puzzle {
  id: PuzzleId;
  name: string;
  description: string;
}

export const PUZZLES: Puzzle[] = [
  { id: "2x2", name: "2x2", description: "El cubo de bolsillo, con 2 capas." },
  { id: "3x3", name: "3x3", description: "El cubo de Rubik clásico." },
  { id: "4x4", name: "4x4", description: "Cubo Revenge, con paridades." },
  { id: "5x5", name: "5x5", description: "Professor's Cube, con centros móviles." },
  { id: "pyraminx", name: "Pyraminx", description: "Tetraedro de cuatro caras." },
  { id: "megaminx", name: "Megaminx", description: "Dodecaedro de doce caras." },
  { id: "skewb", name: "Skewb", description: "Cubo con giros en diagonal." },
  { id: "square-1", name: "Square-1", description: "El cubo que cambia de forma." },
];
