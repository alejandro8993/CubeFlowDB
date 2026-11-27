import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import type { AlgRef, CaseSummary } from "../types";

interface Fav { case: CaseSummary; set: string; alg: AlgRef }
interface Top { case: CaseSummary; set: string; alg: AlgRef; votes: number }

function Row({ c, set, alg, extra }: { c: CaseSummary; set: string; alg: AlgRef; extra?: string }) {
  return (
    <Link to={`/caso/${c.id}`} className="fav-row">
      <CaseDiagram d={c.diagram} size={64} />
      <div>
        <strong>{c.name}</strong> <span className="muted small">· {set}{extra ? ` · ${extra}` : ""}</span>
        <code className="alg-small">{alg.pre && <span className="auf">({alg.pre}) </span>}{alg.moves}</code>
      </div>
    </Link>
  );
}

export default function Favorites() {
  const { user } = useAuth();
  const [favs, setFavs] = useState<Fav[] | null>(null);
  const [top, setTop] = useState<Top[] | null>(null);

  useEffect(() => {
    api<Top[]>("/top?limit=30").then(setTop).catch(() => setTop([]));
    if (user) api<Fav[]>("/favorites").then(setFavs).catch(() => setFavs([]));
  }, [user]);

  return (
    <div className="two-col">
      <section>
        <h1 className="title">Mis favoritos</h1>
        {!user && <p className="muted"><Link to="/login">Inicia sesión</Link> para guardar tu algoritmo favorito de cada caso.</p>}
        {user && favs?.length === 0 && <p className="muted">Aún no tienes favoritos. Pulsa ☆ junto a un algoritmo para guardarlo.</p>}
        {favs?.map((f) => <Row key={f.case.id} c={f.case} set={f.set} alg={f.alg} />)}
      </section>
      <section>
        <h1 className="title">Más votados</h1>
        {top?.length === 0 && <p className="muted">Todavía no hay votos.</p>}
        {top?.map((t) => (
          <Row key={t.alg.id} c={t.case} set={t.set} alg={t.alg} extra={`▲ ${t.votes}`} />
        ))}
      </section>
    </div>
  );
}
