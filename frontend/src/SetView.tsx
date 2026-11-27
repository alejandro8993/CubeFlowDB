import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "./api";
import { useAuth } from "./AuthContext";
import CaseDiagram from "./CaseDiagram";
import type { CaseSummary, SetInfo } from "./types";

const BIG = 600; // los grupos de casos muy grandes (1LLL) se cargan por subgrupo

interface Props {
  set: SetInfo;
  group: string;                 // subgrupo elegido ("" = todos)
  onGroup: (g: string) => void;
}

export default function SetView({ set, group, onGroup }: Props) {
  const { user } = useAuth();
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const big = set.count > BIG;
  const active = group || (big ? set.groups[0] : "");

  useEffect(() => {
    setCases(null);
    setError("");
    api<{ cases: CaseSummary[] }>(`/sets/${set.id}${active ? `?group=${encodeURIComponent(active)}` : ""}`)
      .then((r) => setCases(r.cases))
      .catch((e) => setError(e.message));
  }, [set.id, active, user]);

  const shown = useMemo(
    () => (cases ?? []).filter((c) => !q || (c.name + " " + c.group).toLowerCase().includes(q.toLowerCase())),
    [cases, q]
  );
  const groups = useMemo(() => {
    const m = new Map<string, CaseSummary[]>();
    shown.forEach((c) => m.set(c.group, [...(m.get(c.group) ?? []), c]));
    return [...m.entries()];
  }, [shown]);

  return (
    <>
      <p className="muted">{set.description}</p>
      {set.groups.length > 1 && (
        <div className="chips">
          {!big && (
            <button className={"chip" + (!active ? " on" : "")} onClick={() => onGroup("")}>Todos</button>
          )}
          {set.groups.map((g) => (
            <button key={g} className={"chip" + (active === g ? " on" : "")} onClick={() => onGroup(g)}>
              {g}
            </button>
          ))}
        </div>
      )}
      <input className="search" placeholder="Buscar caso…" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p className="error">{error}</p>}
      {!cases && !error && <p className="muted">Cargando…</p>}
      {groups.map(([g, list]) => (
        <section key={g}>
          {(groups.length > 1 || big) && <h2 className="group-title">{g} <span className="muted">({list.length})</span></h2>}
          <div className="case-grid">
            {list.map((c) => {
              const alg = c.favorite ?? c.top;
              return (
                <Link key={c.id} to={`/caso/${c.id}`} className="case-card">
                  <CaseDiagram d={c.diagram} size={110} />
                  <div className="case-info">
                    <strong>{c.name}</strong>
                    {alg && (
                      <code className="alg-small">
                        {c.favorite && <span title="Tu favorito">★ </span>}
                        {alg.pre && <span className="auf">({alg.pre}) </span>}
                        {alg.moves}
                      </code>
                    )}
                    <small className="muted">
                      {c.nalgs} algoritmo{c.nalgs === 1 ? "" : "s"}
                      {c.top?.votes ? ` · ${c.top.votes} voto${c.top.votes === 1 ? "" : "s"}` : ""}
                    </small>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
