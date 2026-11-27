import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import CubeViewer from "../CubeViewer";
import type { Alg, CaseDetail } from "../types";

export default function CasePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [c, setC] = useState<CaseDetail | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError("");
    api<CaseDetail>(`/cases/${id}`)
      .then((d) => {
        setC(d);
        setSel((s) => (s && d.algs.some((a) => a.id === s) ? s : d.favorite ?? d.algs[0]?.id ?? null));
      })
      .catch((e) => setError(e.message));
  }, [id, user]);

  if (error) return <p className="error">{error}</p>;
  if (!c) return <p className="muted">Cargando…</p>;

  const alg = c.algs.find((a) => a.id === sel) ?? c.algs[0];
  const play = alg ? `${alg.pre} ${alg.moves} ${alg.post}`.trim() : "";

  const needLogin = () => {
    if (!user) { nav("/login"); return true; }
    return false;
  };

  const vote = async (a: Alg) => {
    if (needLogin() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ voted: boolean; votes: number }>(`/algs/${a.id}/vote`, { method: "POST" });
      setC({ ...c, algs: c.algs.map((x) => (x.id === a.id ? { ...x, ...r } : x)) });
    } finally { setBusy(false); }
  };

  const favorite = async (a: Alg) => {
    if (needLogin() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ favorite: string | null }>(`/cases/${c.id}/favorite`, {
        method: "PUT", body: { alg_id: c.favorite === a.id ? null : a.id },
      });
      setC({ ...c, favorite: r.favorite });
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="case-nav">
        <Link to={`/metodo/${c.set.method}?tab=${c.set.id}`} className="crumb">← {c.set.name}</Link>
        <span>
          {c.prev && <Link to={`/caso/${c.prev}`}>‹ Anterior</Link>}
          {c.next && <Link to={`/caso/${c.next}`}>Siguiente ›</Link>}
        </span>
      </div>
      <div className="case-head">
        <CaseDiagram d={c.diagram} size={c.diagram.arrows ? 150 : 110} />
        <div>
          <h1 className="title">{c.name}</h1>
          <p className="muted">{c.group}{c.description ? ` · ${c.description}` : ""}</p>
        </div>
      </div>

      <div className="case-layout">
        <div>
          {alg ? (
            <CubeViewer n={c.n} setup={c.setup} alg={play} mask={c.mask} />
          ) : (
            <p className="muted">Este caso aún no tiene algoritmos.</p>
          )}
          <p className="muted small">Arrastra el cubo para girarlo. Amarillo arriba, verde delante.</p>
        </div>

        <div>
          <h2>Algoritmos <span className="muted">({c.algs.length})</span></h2>
          <p className="muted small">Ordenados por votos de la comunidad; a igualdad, de más a menos usados.</p>
          {!user && <p className="muted small"><Link to="/login">Inicia sesión</Link> para votar y guardar tu favorito.</p>}
          <ol className="alg-list">
            {c.algs.map((a) => (
              <li key={a.id} className={a.id === alg?.id ? "active" : ""}>
                <button className="alg-text" onClick={() => setSel(a.id)} title="Ver en el cubo">
                  {a.pre && <span className="auf">({a.pre}) </span>}
                  {a.moves}
                </button>
                <div className="alg-actions">
                  <button
                    className={"vote" + (a.voted ? " on" : "")}
                    onClick={() => vote(a)}
                    title={a.voted ? "Quitar voto" : "Votar"}
                  >
                    ▲ {a.votes}
                  </button>
                  <button
                    className={"star" + (c.favorite === a.id ? " on" : "")}
                    onClick={() => favorite(a)}
                    title={c.favorite === a.id ? "Quitar de favoritos" : "Marcar como favorito"}
                  >
                    {c.favorite === a.id ? "★" : "☆"}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}
