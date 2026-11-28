import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useI18n } from "../i18n";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES } from "../puzzles";
import type { Method } from "../types";

export default function Puzzle() {
  const { id } = useParams();
  const puzzle = PUZZLES.find((p) => p.id === id);
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [error, setError] = useState("");
  const { t, td } = useI18n();

  useEffect(() => {
    setMethods(null);
    if (puzzle) api<Method[]>(`/puzzles/${puzzle.id}`).then(setMethods).catch((e) => setError(e.message));
  }, [puzzle]);

  if (!puzzle) {
    return (
      <>
        <p>{t("puzzle.notFound")}</p>
        <Link to="/">{t("back")}</Link>
      </>
    );
  }

    // Si el cubo solo tiene un método (4x4, 5x5), se entra directamente en él
  if (methods?.length === 1) return <Navigate to={`/metodo/${methods[0].id}`} replace />;
  return (
    <>
      <Link to="/" className="crumb">← {t("allPuzzles")}</Link>
      <div className="puzzle-head">
        <div className="puzzle-thumb"><PuzzlePreview id={puzzle.id} /></div>
        <div>
          <h1 className="title">{puzzle.name}</h1>
          <p className="muted">{t("puzzle.pick")}</p>
        </div>
      </div>
      {error && <p className="error">{td(error)}</p>}
      {methods === null && !error && <p className="muted">{t("loading")}</p>}
      {methods?.length === 0 && <p className="muted">{t("puzzle.soon")}</p>}
      <div className="method-grid">
        {methods?.map((m) => (
          <Link key={m.id} to={`/metodo/${m.id}`} className="method-card">
            <h2>{td(m.name)}</h2>
            <p>{td(m.description)}</p>
            <div className="method-steps">
              {m.sets.length > 1
                ? m.sets.map((s) => <span key={s.id} className="badge">{td(s.name)}</span>)
                : <span className="badge">{t("cases", { n: m.sets[0].count })}</span>}
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
