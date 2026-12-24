import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { countMoves } from "./algsort";
import { useAuth } from "./AuthContext";
import CaseDiagram from "./CaseDiagram";
import ColorPicker from "./ColorPicker";
import { withLive } from "./content";
import { useI18n } from "./i18n";
import { paths } from "./seo";
import type { CaseSummary, SetInfo } from "./types";

const BIG = 600; // los grupos de casos muy grandes (1LLL) se cargan por subgrupo

interface Props {
  set: SetInfo;
  group: string;                 // subgrupo elegido ("" = todos)
  onGroup: (g: string) => void;
}

export default function SetView({ set, group, onGroup }: Props) {
  const { user } = useAuth();
  const { t, td } = useI18n();
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const big = set.count > BIG;
  const active = group || (big ? set.groups[0] : "");

  useEffect(() => {
    setCases(null);
    setError("");
    // El archivo fijo trae todos los casos del paso; el servidor, solo los del subgrupo pedido
    return withLive<{ cases: CaseSummary[] }>(
      `/sets/${set.id}`,
      `/sets/${set.id}${active ? `?group=${encodeURIComponent(active)}` : ""}`,
      (r) => setCases(r.cases),
      setError
    );
  }, [set.id, active, user]);

  const shown = useMemo(
    () => (cases ?? []).filter((c) =>
      (!active || c.group === active) &&
      (!q || [c.name, c.group, td(c.name), td(c.group)].join(" ").toLowerCase().includes(q.toLowerCase()))),
    [cases, active, q, td]
  );
  const groups = useMemo(() => {
    const m = new Map<string, CaseSummary[]>();
    shown.forEach((c) => m.set(c.group, [...(m.get(c.group) ?? []), c]));
    return [...m.entries()];
  }, [shown]);

  return (
    <>
      <p className="muted">{td(set.description)}</p>
      {set.groups.length > 1 && (
        <div className="chips">
          {!big && (
            <button className={"chip" + (!active ? " on" : "")} onClick={() => onGroup("")}>{t("set.all")}</button>
          )}
          {set.groups.map((g) => (
            <button key={g} className={"chip" + (active === g ? " on" : "")} onClick={() => onGroup(g)}>
              {td(g)}
            </button>
          ))}
        </div>
      )}
      <div className="set-tools">
        <input className="search" placeholder={t("set.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        {/* Los cubos: elegir los colores de arriba y delante */}
        {cases?.some((c) => ["top", "iso", "cube3"].includes(c.diagram.view)) && <ColorPicker />}
      </div>
      {error && <p className="error">{td(error)}</p>}
      {!cases && !error && <p className="muted">{t("loading")}</p>}
      {groups.map(([g, list]) => (
        <section key={g}>
          {(groups.length > 1 || big) && <h2 className="group-title">{td(g)} <span className="muted">({list.length})</span></h2>}
          {set.notes?.[g] && <p className="group-note">{td(set.notes[g])}</p>}
          <div className="case-grid">
            {list.map((c) => {
              const alg = c.favorite ?? c.top;
              return (
                <Link key={c.id} to={paths.case(c.id)} className="case-card">
                  <CaseDiagram d={c.diagram} size={110} />
                  <div className="case-info">
                    <strong>{td(c.name)}</strong>
                    {alg && (
                      <code className="alg-small">
                        {c.favorite && <span title={t("set.yourFav")}>★ </span>}
                        {alg.pre && <span className="auf">({alg.pre}) </span>}
                        {alg.moves}
                      </code>
                    )}
                    <small className="muted">
                      {alg && `${t(countMoves(alg.moves) === 1 ? "moves1" : "movesN", { n: countMoves(alg.moves) })} · `}
                      {t(c.nalgs === 1 ? "algs1" : "algsN", { n: c.nalgs })}
                      {c.top?.votes ? ` · ${t(c.top.votes === 1 ? "votes1" : "votesN", { n: c.top.votes })}` : ""}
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
