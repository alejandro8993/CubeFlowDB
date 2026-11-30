import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import CubeViewer from "../CubeViewer";
import { useI18n } from "../i18n";
import type { SimId } from "../sim";
import StepViewer from "../StepViewer";
import type { Alg, CaseDetail } from "../types";

export default function CasePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { t, td } = useI18n();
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

  if (error) return <p className="error">{td(error)}</p>;
  if (!c) return <p className="muted">{t("loading")}</p>;

  const alg = c.algs.find((a) => a.id === sel) ?? c.algs[0];
  const cube = /^\dx\d$/.test(c.set.puzzle); // los cubos NxN se ven en 3D; el resto, paso a paso en 2D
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
        <Link to={`/metodo/${c.set.method}?tab=${c.set.id}`} className="crumb">← {td(c.set.name)}</Link>
        <span>
          {c.prev && <Link to={`/caso/${c.prev}`}>{t("case.prev")}</Link>}
          {c.next && <Link to={`/caso/${c.next}`}>{t("case.next")}</Link>}
        </span>
      </div>
      <div className="case-head">
        <CaseDiagram d={c.diagram} size={c.diagram.arrows ? 150 : 110} />
        <div>
          <h1 className="title">{td(c.name)}</h1>
          <p className="muted">{td(c.group)}{c.description ? ` · ${td(c.description)}` : ""}</p>
        </div>
      </div>

      <div className="case-layout">
        <div>
          {!alg ? (
            <p className="muted">{t("case.noAlgs")}</p>
          ) : cube ? (
            <CubeViewer n={c.n} setup={c.setup} alg={play} mask={c.mask} />
          ) : (
            <StepViewer puzzle={c.set.puzzle as SimId} setup={c.setup} alg={play} />
          )}
          {cube && <p className="muted small">{t("case.drag")}</p>}
        </div>

        <div>
          <h2>{t("case.algs")} <span className="muted">({c.algs.length})</span></h2>
          <p className="muted small">{t("case.sorted")}</p>
          {!user && <p className="muted small"><Link to="/login">{t("case.login")}</Link>{t("case.loginRest")}</p>}
          <ol className="alg-list">
            {c.algs.map((a) => (
              <li key={a.id} className={a.id === alg?.id ? "active" : ""}>
                <button className="alg-text" onClick={() => setSel(a.id)} title={t("case.show")}>
                  {a.pre && <span className="auf">({a.pre}) </span>}
                  {a.moves}
                </button>
                <div className="alg-actions">
                  <button
                    className={"vote" + (a.voted ? " on" : "")}
                    onClick={() => vote(a)}
                    title={a.voted ? t("case.unvote") : t("case.vote")}
                  >
                    ▲ {a.votes}
                  </button>
                  <button
                    className={"star" + (c.favorite === a.id ? " on" : "")}
                    onClick={() => favorite(a)}
                    title={c.favorite === a.id ? t("case.unfav") : t("case.fav")}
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
