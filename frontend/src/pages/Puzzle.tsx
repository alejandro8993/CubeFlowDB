import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "../api";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES } from "../puzzles";
import type { Method } from "../types";

export default function Puzzle() {
  const { id } = useParams();
  const puzzle = PUZZLES.find((p) => p.id === id);
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setMethods(null);
    if (puzzle) api<Method[]>(`/puzzles/${puzzle.id}`).then(setMethods).catch((e) => setError(e.message));
  }, [puzzle]);

  if (!puzzle) {
    return (
      <>
        <p>Cubo no encontrado.</p>
        <Link to="/">← Volver</Link>
      </>
    );
  }

    // Si el cubo solo tiene un método (4x4, 5x5), se entra directamente en él
  if (methods?.length === 1) return <Navigate to={`/metodo/${methods[0].id}`} replace />;
  return (
    <>
      <Link to="/" className="crumb">← Todos los cubos</Link>
      <div className="puzzle-head">
        <div className="puzzle-thumb"><PuzzlePreview id={puzzle.id} /></div>
        <div>
          <h1 className="title">{puzzle.name}</h1>
          <p className="muted">Elige un método.</p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {methods === null && !error && <p className="muted">Cargando…</p>}
      {methods?.length === 0 && <p className="muted">Los algoritmos de este puzzle estarán disponibles próximamente.</p>}
      <div className="method-grid">
        {methods?.map((m) => (
          <Link key={m.id} to={`/metodo/${m.id}`} className="method-card">
            <h2>{m.name}</h2>
            <p>{m.description}</p>
            <div className="method-steps">
              {m.sets.length > 1
                ? m.sets.map((s) => <span key={s.id} className="badge">{s.name}</span>)
                : <span className="badge">{m.sets[0].count} casos</span>}
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
