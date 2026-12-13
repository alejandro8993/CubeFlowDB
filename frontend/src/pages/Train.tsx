// Modo entrenamiento: eliges puzzle, método y paso, se abre la selección de sus casos para elegir
// cuáles practicar y van saliendo al azar con una mezcla. Haces la mezcla en tu cubo, resuelves el
// caso y miras la solución (tu algoritmo favorito o, si no, el más votado). Cada vuelta pasa una vez
// por todos los casos elegidos, en orden aleatorio.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../AuthContext";
import CaseDiagram, { type Diagram } from "../CaseDiagram";
import { fixed, withLive } from "../content";
import CubeViewer from "../CubeViewer";
import { useI18n } from "../i18n";
import { PUZZLES, type PuzzleId } from "../puzzles";
import { pageMeta, paths } from "../seo";
import type { SimId } from "../sim";
import StepViewer from "../StepViewer";
import type { Method } from "../types";
import { useMeta } from "../useMeta";
import { fmt, useFlag } from "./Timer";

interface TrainCase {
  id: string; name: string; group: string; diagram: Diagram; setup: string; n: number;
  alg: { id: string; moves: string; pre: string; post: string } | null; favorite: boolean;
}
interface Card { c: TrainCase; auf: number } // auf: giro de U añadido a la mezcla (índice de AUF)
interface Result { key: number; id: string; name: string; ms: number | null }
// hold: se mantiene pulsado (rojo); ready: ya se puede soltar para empezar (verde), como en el cronómetro
type Phase = "idle" | "hold" | "ready" | "running" | "done";
const HOLD_MS = 300;

const BIG = 600; // como en SetView: los pasos enormes (1LLL) se piden por grupos
const AUF = ["", "U", "U2", "U'"];
const DEG = [0, 90, 180, -90]; // U gira la capa de arriba en sentido horario visto desde arriba
const STORE = "cf-train";
const OFF = "cf-train-off"; // casos quitados de cada paso: { [paso]: [ids] } (los nuevos entran solos)
const OPEN_UP_TO = 80; // con más casos, los grupos de la selección empiezan cerrados

function readOff(setId: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(OFF) ?? "{}")[setId] ?? []); } catch { return new Set(); }
}
function writeOff(setId: string, off: Set<string>) {
  let all: Record<string, string[]> = {};
  try { all = JSON.parse(localStorage.getItem(OFF) ?? "{}"); } catch { /* se empieza de cero */ }
  if (off.size) all[setId] = [...off]; else delete all[setId];
  localStorage.setItem(OFF, JSON.stringify(all));
}

function shuffle<T>(xs: T[]) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Train() {
  const i18n = useI18n();
  const { t, td } = i18n;
  useMeta(pageMeta(i18n, "train"));
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [showCase, setShowCase] = useFlag("cf-train-case", true);
  const [useTimer, setUseTimer] = useFlag("cf-train-timer", true);
  // Simulador con la mezcla: se ve de entrada en los métodos de principiantes; en el resto, si se elige
  const [simBeginner, setSimBeginner] = useFlag("cf-train-sim-beginner", true);
  const [simOther, setSimOther] = useFlag("cf-train-sim", false);
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [data, setData] = useState<{ set: string; cases: TrainCase[] } | null>(null);
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(true); // selección de casos abierta
  const [off, setOff] = useState<Set<string>>(new Set());
  const [flip, setFlip] = useState<Set<string>>(new Set()); // grupos abiertos o cerrados a mano

  // Selección: la de la URL o, si no hay, la última que se usó en este navegador
  const q = useMemo(() => (params.get("p") ? params : new URLSearchParams(localStorage.getItem(STORE) ?? "")), [params]);
  const puzzle = (PUZZLES.some((x) => x.id === q.get("p")) ? q.get("p") : "3x3") as PuzzleId;
  const method = methods?.find((m) => m.id === q.get("m")) ?? methods?.[0];
  const set = method?.sets.find((s) => s.id === q.get("s")) ?? method?.sets[0];
  const big = !!set && set.count > BIG;
  const beginner = !!method?.id.startsWith("principiantes");
  const showSim = beginner ? simBeginner : simOther;
  const setShowSim = beginner ? setSimBeginner : setSimOther;
  const chosen = set ? q.getAll("g").filter((g) => set.groups.includes(g)) : [];
  // En los pasos enormes se cargan solo los grupos elegidos (al menos uno)
  const groups = big && set ? (chosen.length ? chosen : [set.groups[0]]) : [];
  const groupKey = groups.join("\n");
  const setId = set?.id ?? "";
  const cases = data && data.set === setId ? data.cases : null;

  const select = (p: string, m?: string, s?: string, g: string[] = []) => {
    const next = new URLSearchParams({ p });
    if (m) next.set("m", m);
    if (s) next.set("s", s);
    g.forEach((x) => next.append("g", x));
    localStorage.setItem(STORE, next.toString());
    setParams(next, { replace: true });
  };

  useEffect(() => {
    setMethods(null);
    setError("");
    let alive = true;
    fixed<Method[]>(`/puzzles/${puzzle}`)
      .then((m) => alive && setMethods(m))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [puzzle]);

  // Casos del paso: al instante, los del archivo fijo (todo el paso, con el algoritmo más usado) y, cuando
  // responde el servidor, los suyos (en los enormes, solo los grupos elegidos) con el más votado o tu favorito.
  const fetchKey = set ? `${set.id}\n${groupKey}` : "";
  useEffect(() => {
    setData(null);
    if (!fetchKey) return;
    const [id] = fetchKey.split("\n");
    setError("");
    const qs = groups.length ? "?" + groups.map((g) => "group=" + encodeURIComponent(g)).join("&") : "";
    return withLive<{ cases: TrainCase[] }>(`/train/${id}`, `/train/${id}${qs}`, (r) => setData({ set: id, cases: r.cases }), setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchKey, user]);

  // Al cambiar de paso se abre la selección de casos con lo que elegiste la última vez
  useEffect(() => {
    setOff(readOff(setId));
    setFlip(new Set());
    setPicking(true);
  }, [setId]);

  // Si se llega con grupos en la dirección (desde "Entrenar este paso") en un paso normal, se eligen
  // los casos de esos grupos
  useEffect(() => {
    if (!cases || big || !chosen.length || !method || !set) return;
    const next = new Set(cases.filter((c) => !chosen.includes(c.group)).map((c) => c.id));
    setOff(next);
    writeOff(set.id, next);
    select(puzzle, method.id, set.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases]);

  const loaded = useMemo(
    () => (cases ?? []).filter((c) => !groups.length || groups.includes(c.group)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases, groupKey]
  );
  const pool = useMemo(() => loaded.filter((c) => !off.has(c.id)), [loaded, off]);
  const byGroup = useMemo(() => {
    const m = new Map<string, TrainCase[]>();
    loaded.forEach((c) => m.set(c.group, [...(m.get(c.group) ?? []), c]));
    return [...m.entries()];
  }, [loaded]);
  const isOpen = (g: string) => (byGroup.length === 1 || loaded.length <= OPEN_UP_TO) !== flip.has(g);

  const turn = (list: TrainCase[], on: boolean) => {
    if (!set) return;
    const next = new Set(off);
    list.forEach((c) => (on ? next.delete(c.id) : next.add(c.id)));
    setOff(next);
    writeOff(set.id, next);
  };
  const flipGroup = (g: string) => {
    const next = new Set(flip);
    if (!next.delete(g)) next.add(g);
    setFlip(next);
  };

  // Baraja de la vuelta actual
  const [deck, setDeck] = useState<{ order: TrainCase[]; pos: number; card: Card | null }>({ order: [], pos: 0, card: null });
  const [phase, setPhaseState] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle"); // la fase al momento, para el temporizador de "mantener pulsado"
  const holdTimer = useRef(0);
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const [shown, setShown] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const startAt = useRef(0);
  const cube = /^\dx\d$/.test(puzzle);

  const cardOf = (c: TrainCase): Card => ({ c, auf: cube && c.diagram.view === "top" ? Math.floor(Math.random() * 4) : 0 });

  const newRound = (avoid?: string) => {
    const order = shuffle(pool);
    if (order.length > 1 && order[0].id === avoid) [order[0], order[1]] = [order[1], order[0]];
    setDeck({ order, pos: 0, card: order[0] ? cardOf(order[0]) : null });
    setPhase("idle");
    setShown(0);
  };

  const poolKey = pool.map((c) => c.id).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => newRound(), [poolKey]);

  const card = deck.card;
  const next = () => {
    if (!deck.order.length) return;
    if (deck.pos + 1 >= deck.order.length) { newRound(card?.c.id); return; }
    const pos = deck.pos + 1;
    setDeck({ ...deck, pos, card: cardOf(deck.order[pos]) });
    setPhase("idle");
    setShown(0);
  };

  const record = (ms: number | null) => {
    if (!card) return;
    setResults((r) => [...r, { key: r.length, id: card.c.id, name: card.c.name, ms }]);
  };
  const reveal = () => {
    if (phaseRef.current !== "idle") return;
    record(null);
    setPhase("done");
  };
  const start = () => {
    startAt.current = performance.now();
    setShown(0);
    setPhase("running");
  };
  const stop = () => {
    if (phaseRef.current !== "running") return;
    const ms = performance.now() - startAt.current;
    setShown(ms);
    record(Math.round(ms));
    setPhase("done");
  };
  // Pulsar (espacio o el tiempo): con cronómetro, mantener pulsado hasta que se ponga verde y soltar para
  // empezar; cualquier pulsación lo para. Después, otra pulsación pasa al siguiente caso.
  const press = () => {
    const ph = phaseRef.current;
    if (ph === "running") stop();
    else if (ph === "done") next();
    else if (ph === "idle" && useTimer) {
      (document.activeElement as HTMLElement | null)?.blur?.();
      setPhase("hold");
      window.clearTimeout(holdTimer.current);
      holdTimer.current = window.setTimeout(() => { if (phaseRef.current === "hold") setPhase("ready"); }, HOLD_MS);
    } else if (ph === "idle") reveal();
  };
  // Soltar: empieza si ya estaba en verde; si se suelta antes, no pasa nada
  const release = () => {
    const ph = phaseRef.current;
    if (ph === "ready") start();
    else if (ph === "hold") { window.clearTimeout(holdTimer.current); setPhase("idle"); }
  };
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  // Tiempo en pantalla mientras corre
  useEffect(() => {
    if (phase !== "running") return;
    let raf = 0;
    const loop = () => { setShown(performance.now() - startAt.current); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Teclado: espacio (mantener y soltar) para empezar, ver la solución o pasar al siguiente; mientras corre,
  // cualquier tecla para
  useEffect(() => {
    const skip = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      return picking || (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA"));
    };
    const down = (e: KeyboardEvent) => {
      if (skip(e)) return;
      if (phaseRef.current === "running") { e.preventDefault(); stop(); return; }
      if (e.code === "Space") { e.preventDefault(); if (!e.repeat) press(); }
    };
    const up = (e: KeyboardEvent) => {
      if (skip(e) || e.code !== "Space") return;
      e.preventDefault();
      release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  });
  // Mientras se mantiene pulsado el tiempo, soltar el dedo en cualquier sitio cuenta (aunque se haya movido)
  useEffect(() => {
    if (phase !== "hold" && phase !== "ready") return;
    const up = () => release();
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  });
  // Mientras corre, un toque en cualquier sitio lo para
  useEffect(() => {
    if (phase !== "running") return;
    const tap = (e: PointerEvent) => { e.preventDefault(); stop(); };
    window.addEventListener("pointerdown", tap);
    return () => window.removeEventListener("pointerdown", tap);
  });

  const timed = results.filter((r) => r.ms !== null).map((r) => r.ms!);
  const mean = timed.length ? timed.reduce((a, b) => a + b, 0) / timed.length : null;
  const revealed = phase === "done";

  // Mezcla con un giro de U al azar y la solución: deshacer ese giro y luego el del algoritmo
  const scramble = card ? `${card.c.setup} ${AUF[card.auf]}`.trim() : "";
  // datos al día del caso (por ejemplo, el favorito si se inicia sesión a mitad de la vuelta)
  const live = card && (cases?.find((x) => x.id === card.c.id) ?? card.c);
  const alg = live?.alg;
  const pre = alg
    ? AUF.includes(alg.pre)
      ? AUF[(4 - card!.auf + AUF.indexOf(alg.pre)) % 4]
      : `${AUF[(4 - card!.auf) % 4]} ${alg.pre}`.trim()
    : "";

  // Grupos que se cargan en los pasos enormes (siempre al menos uno)
  const toggleGroup = (g: string) => {
    if (!method || !set) return;
    const ng = groups.includes(g) ? groups.filter((x) => x !== g) : [...groups, g];
    if (ng.length) select(puzzle, method.id, set.id, ng);
  };

  const startTraining = () => {
    setPicking(false);
    newRound();
    window.scrollTo(0, 0);
  };
  const changeCases = () => {
    setPicking(true);
    setPhase("idle");
  };

  return (
    <div className={"train" + (phase === "running" || phase === "hold" || phase === "ready" ? " busy" : "")}>
      <div className="hide-busy">
        <h1 className="title">{t("train.title")}</h1>
        <p className="muted">{t("train.sub")}</p>
        <div className="train-pick">
          <label>
            <span className="muted small">{t("train.puzzle")}</span>
            <select value={puzzle} onChange={(e) => select(e.target.value)}>
              {PUZZLES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {method && methods!.length > 1 && (
            <label>
              <span className="muted small">{t("train.method")}</span>
              <select value={method.id} onChange={(e) => select(puzzle, e.target.value)}>
                {methods!.map((m) => <option key={m.id} value={m.id}>{td(m.name)}</option>)}
              </select>
            </label>
          )}
          {method && set && method.sets.length > 1 && (
            <label>
              <span className="muted small">{t("train.step")}</span>
              <select value={set.id} onChange={(e) => select(puzzle, method.id, e.target.value)}>
                {method.sets.map((s) => <option key={s.id} value={s.id}>{td(s.name)} ({s.count})</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="timer-options">
          <label className="check">
            <input type="checkbox" checked={showCase} onChange={(e) => setShowCase(e.target.checked)} />
            {t("train.showCase")}
          </label>
          <label className="check">
            <input type="checkbox" checked={useTimer} onChange={(e) => { setUseTimer(e.target.checked); setPhase("idle"); }} />
            {t("train.timer")}
          </label>
          <label className="check">
            <input type="checkbox" checked={showSim} onChange={(e) => setShowSim(e.target.checked)} />
            {t("train.sim")}
          </label>
        </div>
      </div>

      {error && <p className="error">{td(error)}</p>}

      {picking && method && set && (
        <section className="train-picker">
          <div className="picker-head">
            <h2>{t("train.pickTitle")}</h2>
            {cases && (
              <span className="picker-count">
                <span className="muted small">{t("train.picked", { k: pool.length, n: loaded.length })}</span>
                <button className="link" onClick={() => turn(loaded, true)}>{t("train.all")}</button>
                <button className="link" onClick={() => turn(loaded, false)}>{t("train.none")}</button>
              </span>
            )}
          </div>
          {big && (
            <>
              <p className="muted small">{t("train.groupsHint")}</p>
              <div className="chips">
                {set.groups.map((g) => (
                  <button key={g} className={"chip" + (groups.includes(g) ? " on" : "")} aria-pressed={groups.includes(g)} onClick={() => toggleGroup(g)}>
                    {td(g)}
                  </button>
                ))}
              </div>
            </>
          )}
          {!cases && !error && <p className="muted">{t("loading")}</p>}
          {cases && !loaded.length && <p className="muted">{t("train.empty")}</p>}
          {cases && loaded.length > 0 && <p className="muted small">{t("train.pickHint")}</p>}
          {cases && byGroup.map(([g, list]) => {
            const k = list.filter((c) => !off.has(c.id)).length;
            const open = isOpen(g);
            return (
              <div key={g} className="pick-group">
                <div className="pick-head">
                  <label className="check">
                    <input
                      type="checkbox" checked={k === list.length}
                      ref={(el) => { if (el) el.indeterminate = k > 0 && k < list.length; }}
                      onChange={() => turn(list, k < list.length)}
                    />
                    <strong>{td(g)}</strong>
                    <span className="muted small">{k}/{list.length}</span>
                  </label>
                  {byGroup.length > 1 && (
                    <button className="link small" aria-expanded={open} onClick={() => flipGroup(g)}>
                      {open ? t("train.hideGroup") : t("train.showGroup")}
                    </button>
                  )}
                </div>
                {open && (
                  <div className="pick-grid">
                    {list.map((c) => {
                      const on = !off.has(c.id);
                      return (
                        <button key={c.id} className={"pick-case" + (on ? " on" : "")} aria-pressed={on} title={td(c.name)} onClick={() => turn([c], !on)}>
                          <CaseDiagram d={c.diagram} size={64} />
                          <span>{td(c.name)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {cases && loaded.length > 0 && (
            <div className="picker-foot">
              <button className="primary" disabled={!pool.length} onClick={startTraining}>{t("train.start", { n: pool.length })}</button>
            </div>
          )}
        </section>
      )}
      {!error && !methods && <p className="muted">{t("loading")}</p>}

      {!picking && (
        <div className="train-bar hide-busy">
          <span className="muted small">{t("train.training", { n: pool.length })}</span>
          <button className="link" onClick={changeCases}>{t("train.change")}</button>
        </div>
      )}
      {!picking && !cases && !error && <p className="muted">{t("loading")}</p>}

      {!picking && card && (
        <div className="train-layout">
          <section className="train-card">
            <p className="muted small hide-busy">{t("train.progress", { k: deck.pos + 1, n: deck.order.length })}</p>
            <p className="muted small hide-busy train-label">{t("train.scramble")}</p>
            <pre className="scramble train-scramble">{scramble}</pre>
            {showSim && (
              <div className="train-sim hide-busy">
                <p className="muted small">{t(cube ? "train.simHint" : "train.simHintOther")}</p>
                {cube ? (
                  <CubeViewer n={card.c.n} setup="" alg={scramble} />
                ) : (
                  <StepViewer puzzle={puzzle as SimId} setup="" alg={scramble} />
                )}
              </div>
            )}
            {(showCase || revealed) && (
              <div className="train-diagram hide-busy">
                <div style={{ transform: `rotate(${DEG[card.auf]}deg)` }}>
                  <CaseDiagram d={card.c.diagram} size={card.c.diagram.arrows ? 170 : 140} />
                </div>
              </div>
            )}
            {useTimer && (
              <div
                className={"clock train-clock " + phase}
                onPointerDown={(e) => { if (phase !== "running") { e.preventDefault(); press(); } }}
                role="timer"
              >
                {fmt(shown)}
              </div>
            )}
            {revealed && (
              <div className="train-sol">
                <div>
                  <Link to={paths.case(card.c.id)}><strong>{td(card.c.name)}</strong></Link>
                  <span className="muted small"> · {td(card.c.group)}</span>
                </div>
                {alg ? (
                  <>
                    <code className="train-alg">
                      {pre && <span className="auf">({pre}) </span>}
                      {alg.moves}
                      {alg.post && <span className="auf"> ({alg.post})</span>}
                    </code>
                    <small className="muted">{t(live?.favorite ? "train.yourFav" : "train.topAlg")}</small>
                  </>
                ) : (
                  <p className="muted">{t("train.noAlg")}</p>
                )}
              </div>
            )}
            <div className="train-actions hide-busy">
              {phase === "idle" && <button onClick={reveal}>{t("train.reveal")}</button>}
              <button className="primary" onClick={next}>{t("train.next")}</button>
            </div>
            <p className="muted small center hide-busy">{t(useTimer ? "train.hintTimer" : "train.hintNoTimer")}</p>
          </section>

          <section className="train-session hide-busy">
            <h2>{t("train.session")}</h2>
            <p className="muted small">
              {t("cases", { n: results.length })}
              {mean !== null && ` · ${t("train.mean")}: ${fmt(mean)}`}
            </p>
            {results.length > 0 && (
              <>
                <ul className="times">
                  {[...results].reverse().slice(0, 200).map((r) => (
                    <li key={r.key}>
                      <span className="num">{r.key + 1}-</span>
                      <span className="tm">{r.ms === null ? "—" : fmt(r.ms)}</span>
                      <Link to={paths.case(r.id)}>{td(r.name)}</Link>
                    </li>
                  ))}
                </ul>
                <button className="link" onClick={() => { setResults([]); newRound(); }}>{t("train.reset")}</button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
