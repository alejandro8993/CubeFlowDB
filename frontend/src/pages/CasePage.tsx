import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { checkOther } from "../algcheck";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import { fixed, withLive } from "../content";
import CubeViewer from "../CubeViewer";
import { useI18n } from "../i18n";
import { caseMeta, paths } from "../seo";
import type { SimId } from "../sim";
import StepViewer from "../StepViewer";
import type { Alg, CaseDetail, Method } from "../types";
import { useMeta } from "../useMeta";

const full = (a: Alg) => `${a.pre} ${a.moves} ${a.post}`.trim();
const FIRST = 5; // algoritmos que se ven al principio; el resto, con "Mostrar más"

export default function CasePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const i18n = useI18n();
  const { t, td } = i18n;
  const [c, setC] = useState<CaseDetail | null>(null);
  const [method, setMethod] = useState<Method | null>(null); // para enlazar a la página de su paso
  const [live, setLive] = useState(false); // ya han llegado los votos y tus datos del servidor
  const [sel, setSel] = useState<string | null>(null);
  const picked = useRef(false); // has elegido tú un algoritmo de la lista (no se cambia al llegar los votos)
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allAlgs, setAllAlgs] = useState(false);
  const [fromSolved, setFromSolved] = useState(false); // el visor crea el caso desde el cubo resuelto
  // Añadir un algoritmo: formulario abierto, texto escrito, si se está probando en el visor y error al comprobarlo
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [trial, setTrial] = useState<string | null>(null);
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setError("");
    setTrial(null);
    setAddError("");
    // Al cambiar de caso se espera a sus votos; al confirmarse la sesión se recarga sin desactivar nada
    if (c?.id !== id) setLive(false);
    // Primero el caso del archivo fijo y después el del servidor, con los votos y tu favorito
    return withLive<CaseDetail>(`/cases/${id}`, `/cases/${id}`, (d, fromServer) => {
      if (fromServer) setLive(true);
      // Al iniciar sesión se recarga: mientras llega lo del servidor se queda lo que ya se veía
      else if (c?.id === d.id) return;
      setC(d);
      setSel((s) => (picked.current && s && d.algs.some((a) => a.id === s) ? s : d.favorite ?? d.algs[0]?.id ?? null));
    }, setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  const methodId = c?.set.method;
  useEffect(() => {
    if (methodId) fixed<Method>(`/methods/${methodId}`).then(setMethod).catch(() => setMethod(null));
  }, [methodId]);

  useMeta(c && c.id === id ? caseMeta(i18n, c) : null);

  useEffect(() => {
    picked.current = false;
    setAllAlgs(false);
    setFromSolved(false);
    setAddOpen(false);
    setDraft("");
  }, [id]);

  if (error) return <p className="error">{td(error)}</p>;
  if (!c) return <p className="muted">{t("loading")}</p>;

  const alg = c.algs.find((a) => a.id === sel) ?? c.algs[0];
  const cube = /^\dx\d$/.test(c.set.puzzle); // los cubos NxN se ven en 3D; el resto, paso a paso en 2D
  // Lo que muestra el visor: desde el cubo resuelto, la mezcla del caso; si no, el algoritmo desde el caso
  const start = fromSolved ? "" : c.setup;
  const play = fromSolved ? c.setup : trial ?? (alg ? full(alg) : "");
  // Los primeros y, si está más abajo, el que se está viendo
  const visible = c.algs.filter((a, i) => allAlgs || i < FIRST || a.id === alg?.id);
  const hidden = c.algs.length - visible.length;

  const needLogin = () => {
    if (!user) { nav("/login/"); return true; }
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

  const pick = (a: Alg) => { picked.current = true; setSel(a.id); setTrial(null); setFromSolved(false); };

  const openAdd = () => {
    if (needLogin()) return;
    setAddOpen(true);
    setAddError("");
  };
  const closeAdd = () => {
    setAddOpen(false);
    setDraft("");
    setTrial(null);
    setAddError("");
  };

  const tryDraft = () => {
    const moves = draft.trim();
    if (moves) { setTrial(moves); setFromSolved(false); setAddError(""); }
  };

  const add = async () => {
    const moves = draft.trim();
    if (!moves || needLogin() || adding) return;
    setAddError("");
    // Pyraminx, Skewb, Megaminx y Square-1 se comprueban aquí; los cubos NxN, en el servidor
    if (!cube) {
      const err = checkOther(c.set.puzzle as SimId, c.setup, moves, c.algs.map(full));
      if (err) { setAddError(err); return; }
    }
    setAdding(true);
    try {
      const a = await api<Alg>(`/cases/${c.id}/algs`, { method: "POST", body: { moves } });
      setC((cur) => cur && { ...cur, algs: [...cur.algs, a] });
      picked.current = true;
      setSel(a.id);
      setTrial(null);
      setFromSolved(false);
      setDraft("");
      setAddOpen(false);
    } catch (e) {
      setAddError((e as Error).message);
    } finally { setAdding(false); }
  };

  const remove = async (a: Alg) => {
    if (busy || !window.confirm(t("case.confirmDelete"))) return;
    setBusy(true);
    try {
      await api(`/algs/${a.id}`, { method: "DELETE" });
      setC({ ...c, algs: c.algs.filter((x) => x.id !== a.id), favorite: c.favorite === a.id ? null : c.favorite });
      if (sel === a.id) setSel(null);
    } catch (e) {
      setAddError((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="case-nav">
        <Link to={method?.id === c.set.method ? paths.set(method, c.set.id) : paths.method(c.set.method, c.set.id)} className="crumb">← {td(c.set.name)}</Link>
        <span>
          {c.prev && <Link to={paths.case(c.prev)}>{t("case.prev")}</Link>}
          {c.next && <Link to={paths.case(c.next)}>{t("case.next")}</Link>}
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
          {fromSolved ? (
            <p className="trying small">
              {t("case.fromSolved")}
              <button className="link" onClick={() => setFromSolved(false)}>{t("case.setupBack")}</button>
            </p>
          ) : trial !== null && (
            <p className="trying small">
              {t("case.trying")}: <code>{trial}</code>
              <button className="link" onClick={() => setTrial(null)}>{t("case.stopTrying")}</button>
            </p>
          )}
          {!play ? (
            <p className="muted">{t("case.noAlgs")}</p>
          ) : cube ? (
            <CubeViewer n={c.n} setup={start} alg={play} mask={c.mask} />
          ) : (
            <StepViewer puzzle={c.set.puzzle as SimId} setup={start} alg={play} />
          )}
          {cube && <p className="muted small">{t("case.drag")}</p>}
          <div className="setup-box">
            <div>
              <span className="muted small">{t("case.setup")}</span>
              <code>{c.setup}</code>
            </div>
            <button className={fromSolved ? "on" : ""} aria-pressed={fromSolved} onClick={() => setFromSolved(!fromSolved)}>
              {fromSolved ? t("case.setupBack") : t("case.setupPlay")}
            </button>
          </div>
        </div>

        <div>
          <h2>{t("case.algs")} <span className="muted">({c.algs.length})</span></h2>
          <p className="muted small">{t("case.sorted")}</p>
          {!live && (
            <p className="muted small live-wait" role="status">
              <span className="spinner" aria-hidden="true" />
              {t("case.liveLoading")}
            </p>
          )}
          {!user && <p className="muted small"><Link to="/login/">{t("case.login")}</Link>{t("case.loginRest")}</p>}
          <ol className="alg-list">
            {visible.map((a) => (
              <li key={a.id} className={!fromSolved && trial === null && a.id === alg?.id ? "active" : ""}>
                <button className="alg-text" onClick={() => pick(a)} title={t("case.show")}>
                  {a.pre && <span className="auf">({a.pre}) </span>}
                  {a.moves}
                  {a.added && <small className="alg-by">{t(a.mine ? "case.byYou" : "case.byUser")}</small>}
                </button>
                <div className="alg-actions">
                  <button
                    className={"vote" + (a.voted ? " on" : "")}
                    onClick={() => vote(a)}
                    disabled={!live}
                    title={!live ? t("case.liveWait") : a.voted ? t("case.unvote") : t("case.vote")}
                  >
                    ▲ {live ? a.votes : "…"}
                  </button>
                  <button
                    className={"star" + (c.favorite === a.id ? " on" : "")}
                    onClick={() => favorite(a)}
                    disabled={!live}
                    title={!live ? t("case.liveWait") : c.favorite === a.id ? t("case.unfav") : t("case.fav")}
                  >
                    {c.favorite === a.id ? "★" : "☆"}
                  </button>
                  {a.mine && (
                    <button className="del" onClick={() => remove(a)} title={t("case.delete")} aria-label={t("case.delete")}>✕</button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {hidden > 0 && (
            <button className="link alg-more" onClick={() => setAllAlgs(true)}>{t("case.more", { n: hidden })}</button>
          )}
          {allAlgs && c.algs.length > FIRST && (
            <button className="link alg-more" onClick={() => setAllAlgs(false)}>{t("case.less")}</button>
          )}

          {addOpen && user ? (
            <div className="add-box">
              <h3>{t("case.add")}</h3>
              <form className="add-alg" onSubmit={(e) => { e.preventDefault(); add(); }}>
                <input
                  className="alg-input" value={draft} maxLength={300} spellCheck={false} autoComplete="off" autoFocus
                  placeholder={t(c.set.puzzle === "square-1" ? "case.addPlaceholderSq1" : "case.addPlaceholder")}
                  aria-label={t("case.add")}
                  onChange={(e) => { setDraft(e.target.value); setAddError(""); }}
                />
                <button type="button" onClick={tryDraft} disabled={!draft.trim()}>{t("case.try")}</button>
                <button type="submit" className="primary" disabled={!draft.trim() || adding}>
                  {adding ? t("case.adding") : t("case.addBtn")}
                </button>
                <button type="button" className="link" onClick={closeAdd}>{t("case.cancel")}</button>
              </form>
              <p className="muted small">{t(cube ? "case.addHint" : "case.addHintOther")}</p>
            </div>
          ) : (
            <button className="add-open" onClick={openAdd}>{t("case.addOpen")}</button>
          )}
          {addError && <p className="error small">{td(addError)}</p>}
        </div>
      </div>
    </>
  );
}
