// Cronómetro al estilo csTimer: mezcla WCA, inspección opcional, medias y tiempos guardados
// en este navegador (una sesión por puzzle).
import { useEffect, useMemo, useRef, useState } from "react";
import { Net } from "../CaseDiagram";
import { useI18n } from "../i18n";
import { PUZZLES, type PuzzleId } from "../puzzles";
import { scramble } from "../scramble";
import { getSim } from "../sim";

interface Solve { t: number; p: number; s: string; d: number } // p: 0, 2000 (+2) o -1 (DNF)
type Phase = "idle" | "inspect" | "hold" | "ready" | "running";

const HOLD_MS = 300;
const STORE = (p: string) => `cf-times-${p}`;
const loadTimes = (p: string): Solve[] => {
  try { return JSON.parse(localStorage.getItem(STORE(p)) ?? "[]"); } catch { return []; }
};

const value = (x: Solve) => (x.p < 0 ? Infinity : x.t + x.p);

// Opción sí/no guardada en este navegador
function useFlag(key: string, initial: boolean) {
  const [v, setV] = useState(() => { const s = localStorage.getItem(key); return s === null ? initial : s === "1"; });
  const set = (x: boolean) => { setV(x); localStorage.setItem(key, x ? "1" : "0"); };
  return [v, set] as const;
}

export function fmt(ms: number | null) {
  if (ms === null) return "—";
  if (!Number.isFinite(ms)) return "DNF";
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return (m ? `${m}:${String(s).padStart(2, "0")}` : String(s)) + "." + String(c).padStart(2, "0");
}

// Media WCA de las últimas n (o la que termina en `end`): se quitan el 5 % mejor y peor (1 en ao5 y ao12)
function avg(list: Solve[], n: number, end = list.length): number | null {
  if (end < n) return null;
  const xs = list.slice(end - n, end).map(value).sort((a, b) => a - b);
  const trim = Math.ceil(n * 0.05);
  const mid = xs.slice(trim, n - trim);
  if (mid.some((x) => !Number.isFinite(x))) return Infinity;
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}
function bestAvg(list: Solve[], n: number): number | null {
  let best: number | null = null;
  for (let e = n; e <= list.length; e++) { const a = avg(list, n, e)!; if (best === null || a < best) best = a; }
  return best;
}

export default function Timer() {
  const { t } = useI18n();
  const [puzzle, setPuzzle] = useState<PuzzleId>(() => {
    const p = localStorage.getItem("cf-timer-puzzle");
    return PUZZLES.some((x) => x.id === p) ? (p as PuzzleId) : "3x3";
  });
  const [inspection, setInspection] = useFlag("cf-timer-insp", false);
  const [showScr, setShowScr] = useFlag("cf-timer-scr", true);   // mostrar la mezcla sugerida
  const [showTime, setShowTime] = useFlag("cf-timer-live", true); // ver el tiempo mientras se resuelve
  const [times, setTimes] = useState<Solve[]>(() => loadTimes(puzzle));
  const [scr, setScr] = useState(() => scramble(puzzle));
  const [phase, setPhase] = useState<Phase>("idle");
  const [shown, setShown] = useState(0);
  const [insp, setInsp] = useState(0); // ms de inspección

  // refs para los manejadores de teclado (sin cierres obsoletos)
  const st = useRef({ phase: "idle" as Phase, start: 0, inspStart: 0, inspected: false, hold: 0 });
  const go = (p: Phase) => { st.current.phase = p; setPhase(p); };

  const saveTimes = (list: Solve[]) => {
    setTimes(list);
    localStorage.setItem(STORE(puzzle), JSON.stringify(list));
  };

  const changePuzzle = (p: PuzzleId) => {
    setPuzzle(p);
    localStorage.setItem("cf-timer-puzzle", p);
    setTimes(loadTimes(p));
    setScr(scramble(p));
  };

  // Bucle de pantalla mientras corre el tiempo o la inspección
  useEffect(() => {
    if (phase !== "running" && phase !== "inspect" && !(st.current.inspected && (phase === "hold" || phase === "ready"))) return;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      if (st.current.phase === "running") setShown(now - st.current.start);
      else setInsp(now - st.current.inspStart);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const stop = () => {
    const s = st.current;
    const tm = performance.now() - s.start;
    let p = 0;
    if (s.inspected) {
      const used = s.start - s.inspStart;
      p = used > 17000 ? -1 : used > 15000 ? 2000 : 0;
    }
    s.inspected = false;
    setShown(tm);
    saveTimes([...times, { t: Math.round(tm), p, s: showScr ? scr : "", d: Date.now() }]);
    setScr(scramble(puzzle));
    go("idle");
  };

  const press = () => {
    const s = st.current;
    if (s.phase === "running") { stop(); return; }
    if (s.phase === "idle" && inspection) {
      s.inspStart = performance.now();
      s.inspected = true;
      setInsp(0);
      go("inspect");
      return;
    }
    if (s.phase === "idle" || s.phase === "inspect") {
      (document.activeElement as HTMLElement | null)?.blur?.();
      go("hold");
      window.clearTimeout(s.hold);
      s.hold = window.setTimeout(() => { if (st.current.phase === "hold") go("ready"); }, HOLD_MS);
    }
  };
  // soltar solo hace algo si se estaba preparando la salida
  const release = () => {
    const s = st.current;
    if (s.phase === "ready") { s.start = performance.now(); setShown(0); go("running"); return; }
    if (s.phase === "hold") { window.clearTimeout(s.hold); go(s.inspected ? "inspect" : "idle"); }
  };
  const cancel = () => {
    const s = st.current;
    window.clearTimeout(s.hold);
    s.inspected = false;
    setShown(0);
    go("idle");
  };

  // Teclado: espacio para preparar/arrancar, cualquier tecla para parar, Esc para cancelar
  useEffect(() => {
    const isField = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      return el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA");
    };
    const down = (e: KeyboardEvent) => {
      if (isField(e)) return;
      const ph = st.current.phase;
      if (e.key === "Escape") { if (ph !== "idle") cancel(); return; }
      if (ph === "running") { e.preventDefault(); press(); return; }
      if (e.code === "Space") { e.preventDefault(); if (!e.repeat) press(); }
    };
    const up = (e: KeyboardEvent) => {
      if (isField(e)) return;
      if (e.code === "Space") { e.preventDefault(); release(); }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  });

  // Mientras corre, un toque en cualquier sitio lo para
  useEffect(() => {
    if (phase !== "running") return;
    const tap = (e: PointerEvent) => { e.preventDefault(); press(); };
    window.addEventListener("pointerdown", tap);
    return () => window.removeEventListener("pointerdown", tap);
  });

  const setPenalty = (i: number, p: number) => saveTimes(times.map((x, j) => (j === i ? { ...x, p } : x)));
  const remove = (i: number) => saveTimes(times.filter((_, j) => j !== i));
  const clearAll = () => { if (window.confirm(t("timer.confirmClear"))) saveTimes([]); };

  const preview = useMemo(() => {
    try {
      const sim = getSim(puzzle, "wca");
      return { view: sim.view, s: sim.key(sim.apply(sim.solved(), scr)) };
    } catch { return null; }
  }, [puzzle, scr]);

  const stats = useMemo(() => {
    const ok = times.filter((x) => x.p >= 0).map(value);
    return {
      single: [times.length ? value(times[times.length - 1]) : null, ok.length ? Math.min(...ok) : times.length ? Infinity : null],
      rows: [5, 12, 50, 100].map((n) => [n, avg(times, n), bestAvg(times, n)] as const),
      mean: ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null,
    };
  }, [times]);

  const last = times[times.length - 1];
  const inspLeft = 15 - Math.floor(insp / 1000);
  const display =
    phase === "running" ? (showTime ? fmt(shown) : t("timer.solving"))
      : phase === "inspect" || (st.current.inspected && (phase === "hold" || phase === "ready"))
        ? (insp > 17000 ? "DNF" : insp > 15000 ? "+2" : String(Math.max(1, inspLeft)))
        : last && shown ? (last.p < 0 ? "DNF" : fmt(last.t + last.p) + (last.p ? "+" : "")) : fmt(shown);

  return (
    <div className={"timer" + (phase !== "idle" ? " busy" : "")}>
      <div className="timer-bar hide-busy">
        <h1 className="title">{t("timer.title")}</h1>
        <select value={puzzle} onChange={(e) => changePuzzle(e.target.value as PuzzleId)} aria-label={t("timer.puzzle")}>
          {PUZZLES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {showScr && <button onClick={(e) => { setScr(scramble(puzzle)); e.currentTarget.blur(); }}>{t("timer.new")}</button>}
      </div>
      <div className="timer-options hide-busy">
        <label className="check">
          <input type="checkbox" checked={inspection} onChange={(e) => setInspection(e.target.checked)} />
          {t("timer.inspection")}
        </label>
        <label className="check">
          <input type="checkbox" checked={showScr} onChange={(e) => setShowScr(e.target.checked)} />
          {t("timer.showScr")}
        </label>
        <label className="check">
          <input type="checkbox" checked={showTime} onChange={(e) => setShowTime(e.target.checked)} />
          {t("timer.showTime")}
        </label>
      </div>

      {showScr && <pre className="scramble hide-busy">{scr}</pre>}

      <div
        className={"clock " + phase + (phase === "running" && !showTime ? " words" : "")}
        onPointerDown={(e) => { if (phase !== "running") { e.preventDefault(); press(); } }}
        onPointerUp={(e) => { e.preventDefault(); release(); }}
        role="timer"
      >
        {display}
      </div>
      <p className="muted small center hide-busy">{inspection ? t("timer.hintInspect") : t("timer.hint")}</p>

      <div className="timer-grid hide-busy">
        <section>
          <h2>{t("timer.stats")}</h2>
          <table className="stats">
            <thead><tr><th></th><th>{t("timer.current")}</th><th>{t("timer.best")}</th></tr></thead>
            <tbody>
              <tr><td>{t("timer.single")}</td><td>{fmt(stats.single[0])}</td><td>{fmt(stats.single[1])}</td></tr>
              {stats.rows.map(([n, cur, best]) => (
                <tr key={n}><td>{t("timer.aoN", { n })}</td><td>{fmt(cur)}</td><td>{fmt(best)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">{t("timer.mean")}: {fmt(stats.mean)} · {t("timer.count")}: {times.length}</p>
        </section>

        <section>
          <h2>{t("timer.times")}</h2>
          {times.length === 0 ? (
            <p className="muted">{t("timer.empty")}</p>
          ) : (
            <ol className="times" reversed>
              {[...times].map((x, i) => ({ x, i })).reverse().map(({ x, i }) => (
                <li key={x.d + "-" + i} title={x.s}>
                  <span className="tm">{x.p < 0 ? `DNF (${fmt(x.t)})` : fmt(x.t + x.p) + (x.p ? "+" : "")}</span>
                  <span className="tm-actions">
                    <button className={x.p === 2000 ? "on" : ""} onClick={() => setPenalty(i, x.p === 2000 ? 0 : 2000)}>+2</button>
                    <button className={x.p < 0 ? "on" : ""} onClick={() => setPenalty(i, x.p < 0 ? 0 : -1)}>DNF</button>
                    <button onClick={() => remove(i)} title={t("timer.delete")}>✕</button>
                  </span>
                </li>
              ))}
            </ol>
          )}
          {times.length > 0 && <button className="link" onClick={clearAll}>{t("timer.clear")}</button>}
          <p className="muted small">{t("timer.saved")}</p>
        </section>

        {showScr && (
          <section>
            <h2>{t("timer.previewTitle")}</h2>
            <div className="scramble-img">{preview && <Net view={preview.view} s={preview.s} fluid />}</div>
            <p className="muted small">{t("timer.preview")}</p>
          </section>
        )}
      </div>
    </div>
  );
}
