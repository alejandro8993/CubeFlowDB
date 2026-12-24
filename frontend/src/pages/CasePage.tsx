import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { checkOther } from "../algcheck";
import { countMoves, readSort, saveSort, sortAlgs, type AlgSort } from "../algsort";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import ColorPicker from "../ColorPicker";
import { useColors } from "../colors";
import { fixed, withLive } from "../content";
import CubeViewer from "../CubeViewer";
import { useI18n } from "../i18n";
import { caseMeta, paths } from "../seo";
import type { SimId } from "../sim";
import StepViewer from "../StepViewer";
import { TextField } from "../TextEditor";
import type { Alg, CaseDetail, Method } from "../types";
import { useMeta } from "../useMeta";

const AUF = ["", "U", "U2", "U'"];
const DEG = [0, 90, 180, -90]; // U gira la capa de arriba en sentido horario visto desde arriba
// Con el caso girado (rot giros de U), el giro previo de cada algoritmo cambia para compensarlo
const preFor = (pre: string, rot: number) =>
  !rot ? pre : AUF.includes(pre) ? AUF[(4 - rot + AUF.indexOf(pre)) % 4] : `${AUF[(4 - rot) % 4]} ${pre}`.trim();
const fullAt = (a: Alg, rot: number) => `${preFor(a.pre, rot)} ${a.moves} ${a.post}`.trim();
const full = (a: Alg) => fullAt(a, 0);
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
  const [sort, setSort] = useState<AlgSort>(readSort); // orden de la lista (se recuerda en este navegador)
  const sortRef = useRef(sort);
  const [fromSolved, setFromSolved] = useState(false); // el visor crea el caso desde el cubo resuelto
  const [rot, setRot] = useState(0); // giros de U del caso (para verlo como en tu cubo)
  const colors = useColors();
  // Añadir un algoritmo: formulario abierto, texto escrito, si se está probando en el visor y error al comprobarlo
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [trial, setTrial] = useState<string | null>(null);
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);
  // Administrador: algoritmo que se está editando y textos del caso
  const [editing, setEditing] = useState<Alg | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [textsOpen, setTextsOpen] = useState(false);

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
      setSel((s) => (picked.current && s && d.algs.some((a) => a.id === s) ? s : d.favorite ?? sortAlgs(d.algs, sortRef.current, null)[0]?.id ?? null));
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
    setEditing(null);
    setTextsOpen(false);
    setRot(0);
  }, [id]);

  if (error) return <p className="error">{td(error)}</p>;
  if (!c) return <p className="muted">{t("loading")}</p>;

  const algs = sortAlgs(c.algs, sort, c.favorite);
  const alg = algs.find((a) => a.id === sel) ?? algs[0];
  const cube = /^\dx\d$/.test(c.set.puzzle); // los cubos NxN se ven en 3D; el resto, paso a paso en 2D
  // Lo que muestra el visor: desde el cubo resuelto, la mezcla del caso; si no, el algoritmo desde el caso
  // Los casos de la última capa (vista desde arriba) se pueden girar
  const turnable = cube && c.diagram.view === "top";
  const r = turnable ? rot : 0;
  const setup = `${c.setup} ${AUF[r]}`.trim();
  const start = fromSolved ? "" : setup;
  const play = fromSolved ? setup : trial ?? (alg ? fullAt(alg, r) : "");
  // Los primeros y, si está más abajo, el que se está viendo
  const visible = algs.filter((a, i) => allAlgs || i < FIRST || a.id === alg?.id);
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

  const changeSort = (s: AlgSort) => {
    setSort(s);
    sortRef.current = s;
    saveSort(s);
    // Si no has elegido ninguno, el visor enseña tu favorito o el primero de la lista
    if (!picked.current) setSel(c.favorite ?? sortAlgs(c.algs, s, null)[0]?.id ?? null);
  };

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

  // El administrador puede borrar cualquiera: los de la base de datos se quitan de la web (se pueden recuperar)
  const fromCatalog = (a: Alg) => !a.added && !a.official;
  const openEdit = (a: Alg) => {
    setEditing(a);
    setEditDraft(a.moves);
    setEditError("");
    setAddOpen(false);
    pick(a);
  };
  const closeEdit = () => { setEditing(null); setEditError(""); setTrial(null); };

  const saveEdit = async () => {
    const moves = editDraft.trim();
    if (!editing || !moves || saving) return;
    setEditError("");
    if (!cube) {
      const err = checkOther(c.set.puzzle as SimId, c.setup, moves, c.algs.filter((x) => x.id !== editing.id).map(full));
      if (err) { setEditError(err); return; }
    }
    setSaving(true);
    try {
      const a = await api<Alg>(`/algs/${editing.id}`, { method: "PUT", body: { moves } });
      setC((cur) => cur && { ...cur, algs: cur.algs.map((x) => (x.id === a.id ? { ...x, ...a } : x)) });
      picked.current = true;
      setSel(a.id);
      setTrial(null);
      setEditing(null);
    } catch (e) {
      setEditError((e as Error).message);
    } finally { setSaving(false); }
  };

  const remove = async (a: Alg) => {
    if (busy || !window.confirm(t(a.mine ? "case.confirmDelete" : fromCatalog(a) ? "case.confirmRemove" : "admin.confirmDeleteAdded"))) return;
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
        <div className="case-diagram" style={r ? { transform: `rotate(${DEG[r]}deg)` } : undefined}>
          <CaseDiagram d={c.diagram} size={c.diagram.arrows ? 150 : 110} />
        </div>
        <div>
          <h1 className="title">{td(c.name)}</h1>
          <p className="muted">{td(c.group)}{c.description ? ` · ${td(c.description)}` : ""}</p>
          {c.note && <p className="group-note">{td(c.note)}</p>}
          {user?.admin && (
            <button className="link small" onClick={() => setTextsOpen(!textsOpen)}>✎ {t(textsOpen ? "case.textsClose" : "case.texts")}</button>
          )}
        </div>
      </div>
      {user?.admin && textsOpen && (
        <div className="add-box texts-box">
          <TextField kind="case" id={c.id} field="name" label={t("admin.fieldName")} value={c.name}
            onSaved={(es) => setC((cur) => cur && { ...cur, name: es })} />
          <TextField kind="case" id={c.id} field="description" label={t("admin.fieldDesc")} value={c.description} multiline
            onSaved={(es) => setC((cur) => cur && { ...cur, description: es })} />
          <TextField kind="group" id={`${c.set.id}~${c.group}`} field="description" label={t("admin.fieldNote", { group: td(c.group) })} value={c.note ?? ""} multiline
            onSaved={(es) => setC((cur) => cur && { ...cur, note: es })} />
          <p className="muted small">{t("admin.publishNote")}</p>
        </div>
      )}

      <div className="case-layout">
        <div>
          {cube && (
            <div className="view-tools above">
              <ColorPicker />
              {turnable && (
                <button className="rotate-btn" onClick={() => { setRot((x) => (x + 1) % 4); setTrial(null); }} title={t("case.rotateHint")}>
                  ↻ {t("case.rotate")}
                </button>
              )}
            </div>
          )}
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
          {cube && (
            <p className="muted small">
              {t("case.drag", { up: t(`color.${colors.up}`).toLowerCase(), front: t(`color.${colors.front}`).toLowerCase() })}
              {r ? ` ${t("case.rotated")}` : ""}
            </p>
          )}
          <div className="setup-box">
            <div>
              <span className="muted small">{t("case.setup")}</span>
              <code>{setup}</code>
            </div>
            <button className={fromSolved ? "on" : ""} aria-pressed={fromSolved} onClick={() => setFromSolved(!fromSolved)}>
              {fromSolved ? t("case.setupBack") : t("case.setupPlay")}
            </button>
          </div>
        </div>

        <div>
          <h2>{t("case.algs")} <span className="muted">({c.algs.length})</span></h2>
          {c.algs.length > 1 && (
            <div className="chips alg-sort" role="group" aria-label={t("case.sortBy")}>
              <span className="muted small">{t("case.sortBy")}</span>
              {(["moves", "votes"] as const).map((s) => (
                <button key={s} className={"chip" + (sort === s ? " on" : "")} aria-pressed={sort === s} onClick={() => changeSort(s)}>
                  {t(s === "moves" ? "case.sortMoves" : "case.sortVotes")}
                </button>
              ))}
            </div>
          )}
          <p className="muted small">{t(sort === "moves" ? "case.sortedMoves" : "case.sortedVotes")}</p>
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
                  {preFor(a.pre, r) && <span className="auf">({preFor(a.pre, r)}) </span>}
                  {a.moves}
                  <small className="alg-by">
                    {t(countMoves(a.moves) === 1 ? "moves1" : "movesN", { n: countMoves(a.moves) })}
                    {a.added && ` · ${t(a.mine ? "case.byYou" : "case.byUser")}`}
                    {a.official && user?.admin && ` · ${t("admin.official")}`}
                  </small>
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
                  {user?.admin && (
                    <button className="del" onClick={() => openEdit(a)} disabled={!live} title={t("case.editAlg")} aria-label={t("case.editAlg")}>✎</button>
                  )}
                  {(a.mine || user?.admin) && (
                    <button className="del" onClick={() => remove(a)} disabled={!live}
                      title={t(a.mine ? "case.delete" : "case.adminDelete")} aria-label={t(a.mine ? "case.delete" : "case.adminDelete")}>✕</button>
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

          {editing && (
            <div className="add-box">
              <h3>{t("case.editAlg")}</h3>
              <form className="add-alg" onSubmit={(e) => { e.preventDefault(); saveEdit(); }}>
                <input
                  className="alg-input" value={editDraft} maxLength={300} spellCheck={false} autoComplete="off" autoFocus
                  aria-label={t("case.editAlg")}
                  onChange={(e) => { setEditDraft(e.target.value); setEditError(""); }}
                />
                <button type="button" onClick={() => { setTrial(editDraft.trim() || null); setFromSolved(false); }} disabled={!editDraft.trim()}>{t("case.try")}</button>
                <button type="submit" className="primary" disabled={!editDraft.trim() || saving}>{saving ? t("case.saving") : t("case.save")}</button>
                <button type="button" className="link" onClick={closeEdit}>{t("case.cancel")}</button>
              </form>
              <p className="muted small">{t("case.editHint")}</p>
              {editError && <p className="error small">{td(editError)}</p>}
            </div>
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
