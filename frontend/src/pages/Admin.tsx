// Panel de administración (solo para los emails de ADMIN_EMAILS en el servidor):
// - Actividad: visitas anónimas por día, usuarios nuevos, algoritmos, votos y tiempos.
// - Algoritmos: los añadidos (de usuarios y oficiales) para borrarlos, y los quitados de la base de datos
//   para recuperarlos. Quitar o añadir algoritmos se hace en la página de cada caso.
// - Usuarios: lista con lo que ha guardado cada uno, para bloquearlos o borrarlos.
// - Mensajes: los del formulario de contacto.
// - Textos: nombre y descripción de métodos y pasos (los de los casos, en su página).
// Arriba, "Publicar cambios": vuelve a generar la web publicada con los cambios del administrador.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { useI18n } from "../i18n";
import { PUZZLES } from "../puzzles";
import { pageMeta, paths, puzzleName } from "../seo";
import { TextField, type TextKind } from "../TextEditor";
import type { Method } from "../types";
import { useMeta } from "../useMeta";

interface Day { day: string; visits: number; views: number; app_visits: number; users: number; algs: number; votes: number; solves: number }
interface CaseRef { case_id: string; case: string; set: string; puzzle: string }
interface Stats {
  days: Day[];
  totals: { users: number; added_algs: number; official_algs: number; removed_algs: number; votes: number; favorites: number; solves: number };
  pages: { path: string; n: number }[];
  recent_users: { name: string; email: string; created: string | null }[];
  recent_algs: (CaseRef & { id: string; moves: string; pre: string; at: string; official: boolean; user: string })[];
}
interface AdminAlg extends CaseRef { id: string; moves: string; pre: string; at: string; official?: boolean; user?: string; email?: string; votes?: number; original?: string; hidden?: boolean }
interface AdminUser { id: string; name: string; email: string; created: string | null; admin: boolean; banned: boolean; algs: number; votes: number; favorites: number; solves: number }
interface Message { id: string; name: string; email: string; message: string; at: string; read: boolean }
interface PublishState {
  configured: boolean; pending: boolean; published_at: string | null; error?: string;
  run: { status: string; conclusion: string | null; html_url: string; created_at: string } | null;
}
interface TextEdit { kind: TextKind; item_id: string; field: "name" | "description"; es: string; en: string; original: string; at: string }

// El servidor da las fechas de MongoDB sin zona horaria: son UTC
const toDate = (s: string) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : s + "Z");

type Tab = "activity" | "algs" | "users" | "messages" | "texts";
const TABS: [Tab, Parameters<ReturnType<typeof useI18n>["t"]>[0]][] = [
  ["activity", "admin.tabActivity"], ["algs", "admin.tabAlgs"], ["users", "admin.tabUsers"],
  ["messages", "admin.tabMessages"], ["texts", "admin.tabTexts"],
];

export default function Admin() {
  const { user } = useAuth();
  const i18n = useI18n();
  const { t } = i18n;
  const [tab, setTab] = useState<Tab>("activity");
  const [unread, setUnread] = useState(0);
  const [changes, setChanges] = useState(0); // cada cambio del administrador: la barra de publicar se actualiza
  const changed = useCallback(() => setChanges((n) => n + 1), []);
  useMeta(pageMeta(i18n, "admin"));
  useEffect(() => {
    if (user?.admin) api<{ unread: number }>("/admin/messages").then((r) => setUnread(r.unread)).catch(() => {});
  }, [user]);

  if (!user) {
    return localStorage.getItem("token")
      ? <p className="muted">{t("loading")}</p>
      : <p className="muted"><Link to="/login/">{t("nav.login")}</Link></p>;
  }
  if (!user.admin) return <p className="muted">{t("admin.forbidden")}</p>;

  return (
    <div className="admin">
      <h1 className="title">{t("admin.title")}</h1>
      <PublishBar changes={changes} />
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={"tab" + (tab === k ? " on" : "")} onClick={() => setTab(k)}>
            {t(label)}
            {k === "messages" && unread > 0 && <span className="tab-count">{unread}</span>}
          </button>
        ))}
      </div>
      {tab === "activity" && <Activity />}
      {tab === "algs" && <Algorithms onChange={changed} />}
      {tab === "users" && <Users />}
      {tab === "messages" && <Messages onUnread={setUnread} />}
      {tab === "texts" && <Texts onChange={changed} />}
    </div>
  );
}

// ---------- Actividad ----------
const PERIODS = [7, 30, 90, 365];

function Activity() {
  const { t, lang } = useI18n();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    api<Stats>(`/admin/stats?days=${days}`).then(setData).catch(() => setError(true));
  }, [days]);

  if (error) return <p className="error">{t("admin.error")}</p>;
  if (!data) return <p className="muted">{t("loading")}</p>;

  const sum = (k: keyof Omit<Day, "day">) => data.days.reduce((n, d) => n + d[k], 0);
  const fmt = (n: number) => n.toLocaleString(lang);
  const tiles: [string, number][] = [
    [t("admin.visits"), sum("visits")], [t("admin.views"), sum("views")], [t("admin.appVisits"), sum("app_visits")],
    [t("admin.newUsers"), sum("users")], [t("admin.newAlgs"), sum("algs")], [t("admin.votes"), sum("votes")], [t("admin.solves"), sum("solves")],
  ];
  const all: [string, number][] = [
    [t("admin.users"), data.totals.users], [t("admin.userAlgs"), data.totals.added_algs], [t("admin.officialAlgs"), data.totals.official_algs],
    [t("admin.removedAlgs"), data.totals.removed_algs], [t("admin.votes"), data.totals.votes], [t("admin.favorites"), data.totals.favorites],
    [t("admin.solves"), data.totals.solves],
  ];

  return (
    <>
      <div className="admin-filters">
        <label>
          {t("admin.period")}{" "}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {PERIODS.map((n) => <option key={n} value={n}>{t("admin.lastDays", { n })}</option>)}
          </select>
        </label>
      </div>

      <div className="kpis">
        {tiles.map(([label, n]) => (
          <div className="kpi" key={label}>
            <span className="kpi-value">{fmt(n)}</span>
            <span className="kpi-label">{label}</span>
          </div>
        ))}
      </div>

      <section className="admin-card">
        <h2>{t("admin.chartTitle")}</h2>
        <VisitsChart days={data.days} />
        <p className="muted small">{t("admin.chartNote")}</p>
        <details>
          <summary>{t("admin.tableToggle")}</summary>
          <div className="admin-scroll">
            <table className="stats admin-table">
              <thead>
                <tr>
                  <th>{t("admin.day")}</th><th>{t("admin.visits")}</th><th>{t("admin.views")}</th><th>{t("admin.appVisits")}</th>
                  <th>{t("admin.newUsers")}</th><th>{t("admin.newAlgs")}</th><th>{t("admin.votes")}</th><th>{t("admin.solves")}</th>
                </tr>
              </thead>
              <tbody>
                {[...data.days].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{shortDay(d.day, lang)}</td><td>{d.visits}</td><td>{d.views}</td><td>{d.app_visits}</td>
                    <td>{d.users}</td><td>{d.algs}</td><td>{d.votes}</td><td>{d.solves}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <div className="admin-grid">
        <section className="admin-card">
          <h2>{t("admin.topPages")}</h2>
          {data.pages.length === 0 ? <p className="muted">{t("admin.none")}</p> : (
            <ol className="admin-list">
              {data.pages.map((p) => (
                <li key={p.path}><Link to={p.path}>{p.path}</Link><span className="num">{fmt(p.n)}</span></li>
              ))}
            </ol>
          )}
        </section>
        <section className="admin-card">
          <h2>{t("admin.recentUsers")}</h2>
          {data.recent_users.length === 0 ? <p className="muted">{t("admin.none")}</p> : (
            <ul className="admin-list">
              {data.recent_users.map((u) => (
                <li key={u.email}>
                  <span className="ellipsis"><strong>{u.name}</strong> <span className="muted small">{u.email}</span></span>
                  <span className="muted small num">{u.created ? toDate(u.created).toLocaleDateString(lang) : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="admin-card">
          <h2>{t("admin.recentAlgs")}</h2>
          {data.recent_algs.length === 0 ? <p className="muted">{t("admin.none")}</p> : (
            <ul className="admin-list">
              {data.recent_algs.map((a) => (
                <li key={a.id}>
                  <span className="ellipsis">
                    <Link to={paths.case(a.case_id)}>{a.case}</Link> <code>{a.pre && `(${a.pre}) `}{a.moves}</code>
                    <span className="muted small"> · {a.official ? t("admin.official") : t("admin.by", { name: a.user })}</span>
                  </span>
                  <span className="muted small num">{toDate(a.at).toLocaleDateString(lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="admin-card">
        <h2>{t("admin.allTime")}</h2>
        <div className="kpis small-kpis">
          {all.map(([label, n]) => (
            <div className="kpi" key={label}>
              <span className="kpi-value">{fmt(n)}</span>
              <span className="kpi-label">{label}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const shortDay = (day: string, lang: string) =>
  new Date(day + "T12:00:00").toLocaleDateString(lang, { day: "numeric", month: "short" });

// Columnas de visitas por día (una serie: sin leyenda; el título dice qué es). Al pasar el ratón o con el
// teclado, el día con sus visitas y páginas vistas.
// Se dibuja al ancho real del recuadro, para que los textos tengan siempre su tamaño
const H = 210, L = 36, R = 8, T = 10, B = 24;

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v)!;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function VisitsChart({ days }: { days: Day[] }) {
  const { t, lang } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const max = niceMax(Math.max(...days.map((d) => d.visits)));
  const plotW = W - L - R, plotH = H - T - B;
  const band = plotW / days.length;
  const barW = band >= 3 ? Math.min(24, band - 2) : band;
  const y = (v: number) => T + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labels = [0, Math.floor((days.length - 1) / 2), days.length - 1];

  // Columna con la parte de arriba redondeada (4px) y la base recta
  const bar = (i: number, v: number) => {
    const x = L + i * band + (band - barW) / 2;
    const h = (v / max) * plotH;
    if (h <= 0) return "";
    const r = Math.min(4, barW / 2, h);
    const top = T + plotH - h, base = T + plotH;
    return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + barW - r}Q${x + barW},${top} ${x + barW},${top + r}V${base}Z`;
  };

  const d = hover === null ? null : days[hover];
  return (
    <div className="chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={t("admin.chartTitle")} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "axis" : "grid"} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="tick">{Number.isInteger(v) ? v : v.toFixed(1)}</text>
          </g>
        ))}
        {days.map((day, i) => (
          <path key={day.day} d={bar(i, day.visits)} className={"bar" + (hover === i ? " on" : "")} />
        ))}
        {labels.map((i) => (
          <text key={i} x={L + i * band + band / 2} y={H - 6} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} className="tick">
            {shortDay(days[i].day, lang)}
          </text>
        ))}
        {/* Zonas para pasar el ratón: toda la altura de cada día, más ancha que la columna */}
        {days.map((day, i) => (
          <rect key={day.day} x={L + i * band} y={T} width={band} height={plotH} fill="transparent" tabIndex={0}
            aria-label={`${shortDay(day.day, lang)}: ${day.visits} ${t("admin.visits").toLowerCase()}`}
            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
        ))}
      </svg>
      {d && hover !== null && (
        <div className="chart-tip" style={{ left: `${((L + hover * band + band / 2) / W) * 100}%` }}>
          <strong>{shortDay(d.day, lang)}</strong>
          <span>{t("admin.visits")}: {d.visits}</span>
          <span>{t("admin.views")}: {d.views}</span>
          {d.app_visits > 0 && <span>{t("admin.appVisits")}: {d.app_visits}</span>}
        </div>
      )}
    </div>
  );
}

// ---------- Algoritmos ----------
const PAGE = 50;

type AlgKind = "added" | "removed" | "edited";

function Algorithms({ onChange }: { onChange: () => void }) {
  const { t, td, lang } = useI18n();
  const [kind, setKind] = useState<AlgKind>("added");
  const [items, setItems] = useState<AdminAlg[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = (skip: number) => {
    setLoading(true);
    setError("");
    api<{ total: number; items: AdminAlg[] }>(`/admin/algs?kind=${kind}&skip=${skip}&limit=${PAGE}`)
      .then((r) => { setTotal(r.total); setItems((cur) => (skip ? [...cur, ...r.items] : r.items)); })
      .catch(() => setError(t("admin.error")))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setItems([]); load(0); }, [kind]);

  const act = async (a: AdminAlg) => {
    if (kind === "added" && !window.confirm(t("admin.confirmDeleteAdded"))) return;
    if (kind === "edited" && !window.confirm(t("admin.confirmRevert"))) return;
    setBusy(a.id);
    try {
      if (kind === "added") await api(`/algs/${a.id}`, { method: "DELETE" });
      else if (kind === "removed") await api(`/admin/algs/${a.id}/restore`, { method: "POST" });
      else await api(`/admin/edits/${a.id}`, { method: "DELETE" });
      setItems((cur) => cur.filter((x) => x.id !== a.id));
      setTotal((n) => n - 1);
      if (kind !== "added" || a.official) onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(null); }
  };

  return (
    <>
      <p className="muted small">{t("admin.algsHint")} {t("admin.publishNote")}</p>
      <div className="lang admin-switch" role="group">
        {(["added", "edited", "removed"] as const).map((k) => (
          <button key={k} className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {t(k === "added" ? "admin.added" : k === "edited" ? "admin.edited" : "admin.removed")}
          </button>
        ))}
      </div>
      {kind === "removed" && <p className="muted small">{t("admin.removedHint")}</p>}
      {kind === "edited" && <p className="muted small">{t("admin.editedHint")}</p>}
      {error && <p className="error small">{td(error)}</p>}
      {!loading || items.length ? <p className="muted small">{t("admin.count", { n: total })}</p> : null}
      <ul className="alg-list admin-algs">
        {items.map((a) => (
          <li key={a.id}>
            <div className="admin-alg">
              <span className="muted small">{puzzleName(a.puzzle)} · {td(a.set)} · <Link to={paths.case(a.case_id)}>{td(a.case)}</Link></span>
              <code>{a.pre && <span className="auf">({a.pre}) </span>}{a.moves}</code>
              {kind === "edited" && a.original && <span className="muted small">{t("admin.originalWas")} <code>{a.original}</code></span>}
              <span className="muted small">
                {kind === "added" && (a.official ? t("admin.official") : t("admin.by", { name: `${a.user} (${a.email})` }))}
                {kind === "added" && " · "}
                {toDate(a.at).toLocaleDateString(lang)}
                {kind === "added" && ` · ▲ ${a.votes ?? 0}`}
              </span>
            </div>
            <button className={kind === "added" ? "del" : ""} disabled={busy === a.id} onClick={() => act(a)}>
              {t(kind === "added" ? "admin.delete" : kind === "removed" ? "admin.restore" : "admin.revert")}
            </button>
          </li>
        ))}
      </ul>
      {loading && <p className="muted">{t("loading")}</p>}
      {!loading && items.length === 0 && !error && <p className="muted">{t("admin.none")}</p>}
      {!loading && items.length < total && <button className="link alg-more" onClick={() => load(items.length)}>{t("admin.more")}</button>}
    </>
  );
}

// ---------- Usuarios ----------
function Users() {
  const { t, td, lang } = useI18n();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api<AdminUser[]>("/admin/users").then(setUsers).catch(() => setError(true)); }, []);

  const run = async (u: AdminUser, action: "ban" | "unban" | "delete") => {
    const ask = action === "ban" ? "admin.confirmBan" : action === "delete" ? "admin.confirmDeleteUser" : null;
    if (ask && !window.confirm(t(ask, { name: u.name }))) return;
    setBusy(u.id);
    setActionError("");
    try {
      if (action === "delete") {
        await api(`/admin/users/${u.id}`, { method: "DELETE" });
        setUsers((cur) => cur && cur.filter((x) => x.id !== u.id));
      } else {
        await api(`/admin/users/${u.id}/ban`, { method: "PUT", body: { banned: action === "ban" } });
        setUsers((cur) => cur && cur.map((x) => (x.id === u.id ? { ...x, banned: action === "ban" } : x)));
      }
    } catch (e) {
      setActionError((e as Error).message);
    } finally { setBusy(null); }
  };

  if (error) return <p className="error">{t("admin.error")}</p>;
  if (!users) return <p className="muted">{t("loading")}</p>;
  return (
    <>
      <p className="muted small">{t("admin.count", { n: users.length })} · {t("admin.usersHint")}</p>
      {actionError && <p className="error small">{td(actionError)}</p>}
      <div className="admin-scroll">
        <table className="stats admin-table">
          <thead>
            <tr>
              <th>{t("admin.name")}</th><th className="left">{t("admin.email")}</th><th>{t("admin.registered")}</th>
              <th>{t("admin.algs")}</th><th>{t("admin.votes")}</th><th>{t("admin.favs")}</th><th>{t("admin.solves")}</th><th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.banned ? "banned" : ""}>
                <td>
                  {u.name}
                  {u.admin && <small className="alg-by">{t("admin.you")}</small>}
                  {u.banned && <small className="alg-by banned-tag">{t("admin.bannedTag")}</small>}
                </td>
                <td className="left">{u.email}</td>
                <td>{u.created ? toDate(u.created).toLocaleDateString(lang) : ""}</td>
                <td>{u.algs}</td><td>{u.votes}</td><td>{u.favorites}</td><td>{u.solves}</td>
                <td className="user-actions">
                  {!u.admin && (
                    <>
                      <button disabled={busy === u.id} onClick={() => run(u, u.banned ? "unban" : "ban")}>
                        {t(u.banned ? "admin.unban" : "admin.ban")}
                      </button>
                      <button className="del" disabled={busy === u.id} onClick={() => run(u, "delete")}>{t("admin.delete")}</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---------- Publicar cambios ----------
// Avisa si hay cambios del administrador que la web publicada aún no tiene y lanza la publicación; mientras
// dura (2-3 minutos), consulta cómo va.
function PublishBar({ changes }: { changes: number }) {
  const { t, td, lang } = useI18n();
  const [st, setSt] = useState<PublishState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => api<PublishState>("/admin/publish").then(setSt).catch(() => {}), []);
  useEffect(() => { load(); }, [load, changes]);
  const running = st?.run && st.run.status !== "completed";
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [running, load]);

  const publish = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/admin/publish", { method: "POST" });
      // GitHub tarda unos segundos en apuntar la publicación nueva
      setTimeout(load, 4000);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  if (!st) return null;
  const run = st.run;
  return (
    <div className={"publish-bar" + (st.pending ? " pending" : "")} role="status">
      <div>
        <strong>{t(st.pending ? "admin.pubPending" : "admin.pubUpToDate")}</strong>
        <span className="muted small">
          {running ? ` · ${t("admin.pubRunning")}`
            : run ? ` · ${t(run.conclusion === "success" ? "admin.pubLastOk" : "admin.pubLastFail", { date: toDate(run.created_at).toLocaleString(lang, { dateStyle: "short", timeStyle: "short" }) })}`
            : ""}
          {run && <> · <a href={run.html_url} target="_blank" rel="noreferrer">GitHub</a></>}
        </span>
        {!st.configured && <p className="muted small">{t("admin.pubNoToken")}</p>}
        {error && <p className="error small">{td(error)}</p>}
      </div>
      <button className="primary" disabled={!st.configured || busy || !!running} onClick={publish}>
        {running ? t("admin.pubRunningBtn") : t("admin.publish")}
      </button>
    </div>
  );
}

// ---------- Mensajes de contacto ----------
function Messages({ onUnread }: { onUnread: (n: number) => void }) {
  const { t, td, lang } = useI18n();
  const [items, setItems] = useState<Message[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ unread: number; items: Message[] }>("/admin/messages")
      .then((r) => { setItems(r.items); onUnread(r.unread); })
      .catch(() => setError(t("admin.error")));
  }, [onUnread, t]);

  const update = (next: Message[]) => { setItems(next); onUnread(next.filter((m) => !m.read).length); };
  const setRead = async (m: Message, read: boolean) => {
    try {
      await api(`/admin/messages/${m.id}/read`, { method: "PUT", body: { read } });
      if (items) update(items.map((x) => (x.id === m.id ? { ...x, read } : x)));
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (m: Message) => {
    if (!window.confirm(t("admin.confirmDeleteMsg"))) return;
    try {
      await api(`/admin/messages/${m.id}`, { method: "DELETE" });
      if (items) update(items.filter((x) => x.id !== m.id));
    } catch (e) { setError((e as Error).message); }
  };

  if (!items && !error) return <p className="muted">{t("loading")}</p>;
  return (
    <>
      <p className="muted small">{t("admin.messagesHint")}</p>
      {error && <p className="error small">{td(error)}</p>}
      {items && items.length === 0 && <p className="muted">{t("admin.noMessages")}</p>}
      <ul className="messages">
        {items?.map((m) => (
          <li key={m.id} className={m.read ? "" : "unread"}>
            <div className="msg-head">
              <span className="ellipsis">
                {!m.read && <span className="dot" aria-label={t("admin.unread")} />}
                <strong>{m.name}</strong> <span className="muted small">{m.email}</span>
              </span>
              <span className="muted small num">{toDate(m.at).toLocaleString(lang, { dateStyle: "short", timeStyle: "short" })}</span>
            </div>
            <p className="msg-body">{m.message}</p>
            <div className="msg-actions">
              <a className="button-link" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: CubeFlowDB")}`} onClick={() => !m.read && setRead(m, true)}>
                {t("admin.reply")}
              </a>
              <button onClick={() => setRead(m, !m.read)}>{t(m.read ? "admin.markUnread" : "admin.markRead")}</button>
              <button className="del" onClick={() => remove(m)}>{t("admin.delete")}</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---------- Textos ----------
// Nombre y descripción de cada método y de sus pasos (se piden al servidor, que ya tiene los cambios)
function Texts({ onChange }: { onChange: () => void }) {
  const { t, td } = useI18n();
  const [puzzle, setPuzzle] = useState("3x3");
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [methodId, setMethodId] = useState("");
  const [edits, setEdits] = useState<TextEdit[]>([]);
  const [error, setError] = useState("");

  const loadEdits = useCallback(() => api<TextEdit[]>("/admin/texts").then(setEdits).catch(() => {}), []);
  useEffect(() => { loadEdits(); }, [loadEdits]);
  useEffect(() => {
    setMethods(null);
    api<Method[]>(`/puzzles/${puzzle}`).then((m) => { setMethods(m); setMethodId(m[0]?.id ?? ""); }).catch(() => setError(t("admin.error")));
  }, [puzzle, t]);

  const saved = () => { loadEdits(); onChange(); };
  const revert = async (e: TextEdit) => {
    if (!window.confirm(t("admin.confirmRevertText"))) return;
    try {
      await api(`/admin/texts/${e.kind}/${e.item_id}/${e.field}`, { method: "DELETE" });
      saved();
      // Los campos se vuelven a pintar con el texto original
      api<Method[]>(`/puzzles/${puzzle}`).then(setMethods).catch(() => {});
    } catch (err) { setError((err as Error).message); }
  };

  const method = methods?.find((m) => m.id === methodId);
  return (
    <>
      <p className="muted small">{t("admin.textsHint")} {t("admin.publishNote")}</p>
      {error && <p className="error small">{td(error)}</p>}
      <div className="admin-filters left">
        <label>{t("admin.puzzle")}{" "}
          <select value={puzzle} onChange={(e) => setPuzzle(e.target.value)}>
            {PUZZLES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {methods && (
          <label>{t("admin.method")}{" "}
            <select value={methodId} onChange={(e) => setMethodId(e.target.value)}>
              {methods.map((m) => <option key={m.id} value={m.id}>{td(m.name)}</option>)}
            </select>
          </label>
        )}
      </div>
      {!methods && !error && <p className="muted">{t("loading")}</p>}
      {method && (
        <div key={method.id + JSON.stringify(method)}>
          <section className="admin-card">
            <h2>{t("admin.method")}: {td(method.name)}</h2>
            <TextField kind="method" id={method.id} field="name" label={t("admin.fieldName")} value={method.name} onSaved={saved} />
            <TextField kind="method" id={method.id} field="description" label={t("admin.fieldDesc")} value={method.description} multiline onSaved={saved} />
          </section>
          {method.sets.map((s) => (
            <section className="admin-card" key={s.id}>
              <h2>{t("admin.step")}: {td(s.name)}</h2>
              <TextField kind="set" id={s.id} field="name" label={t("admin.fieldName")} value={s.name} onSaved={saved} />
              <TextField kind="set" id={s.id} field="description" label={t("admin.fieldDesc")} value={s.description} multiline onSaved={saved} />
              {/* Explicación de cada grupo (en los pasos con muchos grupos, solo las que ya hay; el resto, desde un caso) */}
              {s.groups.length > 1 && s.groups.filter((g) => s.groups.length <= 15 || s.notes?.[g]).map((g) => (
                <TextField key={g} kind="group" id={`${s.id}~${g}`} field="description" label={t("admin.fieldNote", { group: td(g) })}
                  value={s.notes?.[g] ?? ""} multiline onSaved={saved} />
              ))}
            </section>
          ))}
        </div>
      )}
      <section className="admin-card">
        <h2>{t("admin.editedTexts")}</h2>
        {edits.length === 0 ? <p className="muted">{t("admin.none")}</p> : (
          <ul className="admin-list texts-list">
            {edits.map((e) => (
              <li key={`${e.kind}:${e.item_id}:${e.field}`}>
                <span className="admin-alg">
                  <span className="muted small">
                    {t(e.kind === "method" ? "admin.method" : e.kind === "set" ? "admin.step" : e.kind === "group" ? "admin.group" : "admin.case")} · {e.item_id.replace("~", " · ")} · {t(e.field === "name" ? "admin.fieldName" : e.kind === "group" ? "admin.fieldNoteShort" : "admin.fieldDesc")}
                    {e.kind === "case" && <> · <Link to={paths.case(e.item_id)}>{t("admin.open")}</Link></>}
                  </span>
                  <span>{e.es}</span>
                  <span className="muted small">{t("admin.originalWas")} {e.original || "—"}</span>
                </span>
                <button onClick={() => revert(e)}>{t("admin.revert")}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
