// Modo entrenamiento: eliges puzzle, método y paso, se abre la selección de sus casos para elegir
// cuáles practicar y van saliendo al azar con una mezcla. Haces la mezcla en tu cubo, resuelves el
// caso y miras la solución (tu algoritmo favorito o, si no, el más votado). Cada vuelta pasa una vez
// por todos los casos elegidos, en orden aleatorio. Un entrenamiento puede juntar casos de varios
// pasos y métodos del mismo puzzle: cada paso guarda su propia selección.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { countMoves } from "../algsort";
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
  scrambles?: { s: string; a: string[] }[]; // mezclas que crean el caso, con los algoritmos de los que salen
}
type PoolCase = TrainCase & { set: string }       // con el paso al que pertenece
interface Card { c: PoolCase; auf: number; scr: string } // auf: giro de U añadido a la mezcla (índice de AUF)
interface Result { key: number; id: string; name: string; ms: number | null }
// hold: se mantiene pulsado (rojo); ready: ya se puede soltar para empezar (verde), como en el cronómetro
type Phase = "idle" | "hold" | "ready" | "running" | "done";
const HOLD_MS = 300;

const BIG = 600; // como en SetView: los pasos enormes (1LLL) se piden por grupos
const AUF = ["", "U", "U2", "U'"];
const DEG = [0, 90, 180, -90]; // U gira la capa de arriba en sentido horario visto desde arriba
const STORE = "cf-train";
const OFF = "cf-train-off"; // casos quitados de cada paso: { [paso]: [ids] } (los nuevos entran solos)
const MIX = "cf-train-mix"; // pasos que se entrenan juntos en cada puzzle: { [puzzle]: [pasos] }
const GROUPS = "cf-train-groups"; // grupos elegidos en los pasos enormes: { [paso]: [grupos] }
const OPEN_UP_TO = 80; // con más casos, los grupos de la selección empiezan cerrados
// Sesión en curso: se recupera al volver a la página (o al abrir la app) si los casos elegidos no han cambiado
const SESSION = "cf-train-session";
interface Saved { puzzle: string; order: string[]; pos: number; auf: number; scr?: string; done: boolean; results: Result[] }
function readSession(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION) ?? "null");
    return s && Array.isArray(s.order) && s.order.length && Array.isArray(s.results) ? s : null;
  } catch { return null; }
}

function readAll(key: string): Record<string, string[]> {
  try { return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {}; } catch { return {}; }
}
// Guarda (o borra, si la lista está vacía) una entrada en el almacén y devuelve el almacén nuevo
function saveEntry(key: string, all: Record<string, string[]>, id: string, list: string[]) {
  const next = { ...all };
  if (list.length) next[id] = list; else delete next[id];
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}

// Mezcla de un caso: una de las más cortas que no sea el algoritmo que se enseña al revés y, si se puede,
// distinta de la última vez
function pickScramble(c: TrainCase, last?: string) {
  const all = c.scrambles ?? [];
  const other = all.filter((x) => !c.alg || !x.a.includes(c.alg.id));
  if (!other.length) return c.setup;
  const len = (s: string) => s.split(" ").length;
  const short = Math.min(...other.map((x) => len(x.s)));
  let near = other.filter((x) => len(x.s) <= short + 2).map((x) => x.s);
  if (near.length > 1) near = near.filter((s) => s !== last);
  return near[Math.floor(Math.random() * near.length)];
}
// La mezcla con un giro de U al final, juntándolo con los giros de U con los que ya acaba
function withAuf(scr: string, auf: number) {
  const ws = scr.split(" ").filter(Boolean);
  let k = auf;
  while (ws.length && AUF.includes(ws[ws.length - 1])) k += AUF.indexOf(ws.pop()!);
  return [...ws, AUF[k % 4]].filter(Boolean).join(" ");
}

// Si el servidor aún no manda las mezclas (una versión anterior), se quedan las del archivo fijo
function keepScrambles(cases: TrainCase[], before?: TrainCase[]) {
  if (!before || cases.every((c) => c.scrambles)) return cases;
  const old = new Map(before.map((c) => [c.id, c.scrambles]));
  return cases.map((c) => (c.scrambles ? c : { ...c, scrambles: old.get(c.id) }));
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
  const [data, setData] = useState<Record<string, TrainCase[]>>({}); // casos de cada paso (clave: paso y grupos)
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(true); // selección de casos abierta
  const [offAll, setOffAll] = useState(() => readAll(OFF));
  const [mixAll, setMixAll] = useState(() => readAll(MIX));
  const [groupsAll, setGroupsAll] = useState(() => readAll(GROUPS));
  const [flip, setFlip] = useState<Set<string>>(new Set()); // grupos abiertos o cerrados a mano

  // Selección: la de la URL o, si no hay, la última que se usó en este navegador
  const q = useMemo(() => (params.get("p") ? params : new URLSearchParams(localStorage.getItem(STORE) ?? "")), [params]);
  // La que llega en la dirección (por ejemplo, desde "Entrenar este paso") pasa a ser la última usada
  useEffect(() => { if (params.get("p")) localStorage.setItem(STORE, params.toString()); }, [params]);
  const puzzle = (PUZZLES.some((x) => x.id === q.get("p")) ? q.get("p") : "3x3") as PuzzleId;
  const method = methods?.find((m) => m.id === q.get("m"))
    ?? methods?.find((m) => m.sets.some((s) => s.id === q.get("s"))) ?? methods?.[0];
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
  const off = useMemo(() => new Set(offAll[setId] ?? []), [offAll, setId]);

  // Todos los pasos del puzzle, con su método
  const allSets = useMemo(() => methods?.flatMap((m) => m.sets.map((s) => ({ m, s }))) ?? [], [methods]);
  // Un paso puede salir en varios métodos (PLL en CFOP y en ZZ): mejor el método que se está viendo y si no, el suyo
  const findSet = (id: string) => allSets.find((x) => x.s.id === id && x.m.id === method?.id)
    ?? allSets.find((x) => x.s.id === id && !x.s.home) ?? allSets.find((x) => x.s.id === id);
  const nSets = useMemo(() => new Set(allSets.map((x) => x.s.id)).size, [allSets]);
  // Pasos de este entrenamiento: los guardados para el puzzle; si el paso que se está viendo no está entre
  // ellos (por ejemplo, al llegar desde "Entrenar este paso"), se entrena solo
  const mix = useMemo(() => {
    if (!set) return [];
    const ids = (mixAll[puzzle] ?? []).filter((id) => allSets.some((x) => x.s.id === id));
    return ids.includes(set.id) ? ids : [set.id];
  }, [mixAll, puzzle, set, allSets]);
  const saveMix = (ids: string[]) => setMixAll((a) => saveEntry(MIX, a, puzzle, ids));
  // Grupos que se cargan de cada paso: solo en los enormes (en el que se está viendo, los de la dirección)
  const groupsFor = (id: string): string[] => {
    if (id === setId) return groups;
    const x = findSet(id);
    if (!x || x.s.count <= BIG) return [];
    const g = (groupsAll[id] ?? []).filter((y) => x.s.groups.includes(y));
    return g.length ? g : [x.s.groups[0]];
  };
  const keyOf = (id: string) => [id, ...groupsFor(id)].join("\n");
  const keys = mix.map(keyOf);
  const cases = setId ? data[keyOf(setId)] ?? null : null;

  const select = (p: string, m?: string, s?: string, g: string[] = []) => {
    const next = new URLSearchParams({ p });
    if (m) next.set("m", m);
    if (s) next.set("s", s);
    g.forEach((x) => next.append("g", x));
    localStorage.setItem(STORE, next.toString());
    setParams(next, { replace: true });
  };
  // Ver (y elegir los casos de) un paso del puzzle, con sus grupos si es enorme
  const selectSet = (id: string) => {
    const x = findSet(id);
    if (x) select(puzzle, x.m.id, id, x.s.count > BIG ? groupsFor(id) : []);
  };
  // Los selectores de método y paso cambian el paso que se está viendo, que sustituye al anterior
  // en el entrenamiento (si ya estaba en él, solo se pasa a verlo)
  const goStep = (id: string) => {
    if (set && id !== set.id && !mix.includes(id)) saveMix(mix.map((x) => (x === set.id ? id : x)));
    selectSet(id);
  };
  // Añade otro paso (el siguiente que falte, empezando por el método actual) y lo abre para elegirlo
  const addStep = () => {
    const free = [...(method?.sets ?? []), ...allSets.map((x) => x.s)].find((s) => !mix.includes(s.id));
    if (!free) return;
    saveMix([...mix, free.id]);
    selectSet(free.id);
  };
  const removeStep = (id: string) => {
    const rest = mix.filter((x) => x !== id);
    if (!rest.length) return;
    saveMix(rest);
    if (id === setId) selectSet(rest[0]);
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

  // Casos de cada paso: al instante, los del archivo fijo (todo el paso, con el algoritmo más usado) y, cuando
  // responde el servidor, los suyos (en los enormes, solo los grupos elegidos) con el más votado o tu favorito.
  // Cada paso se pide una vez; al iniciar o cerrar sesión, otra vez todos (por los favoritos).
  const uid = user?.id ?? "";
  const fetched = useRef({ uid, stops: new Map<string, () => void>() });
  const keysJoined = keys.join("|");
  useEffect(() => {
    const f = fetched.current;
    if (f.uid !== uid) { f.stops.forEach((stop) => stop()); f.stops.clear(); f.uid = uid; }
    for (const k of keys) {
      if (f.stops.has(k)) continue;
      const [id, ...g] = k.split("\n");
      const qs = g.length ? "?" + g.map((x) => "group=" + encodeURIComponent(x)).join("&") : "";
      f.stops.set(k, withLive<{ cases: TrainCase[] }>(`/train/${id}`, `/train/${id}${qs}`, (r) => setData((d) => ({ ...d, [k]: keepScrambles(r.cases, d[k]) })), setError));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysJoined, uid]);
  useEffect(() => () => fetched.current.stops.forEach((stop) => stop()), []);

  // Los grupos elegidos de un paso enorme se recuerdan para cuando no es el que se está viendo
  useEffect(() => {
    if (big && set && (groupsAll[set.id] ?? []).join("\n") !== groupKey) setGroupsAll((a) => saveEntry(GROUPS, a, set.id, groups));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [big, setId, groupKey]);

  // Al cambiar de paso se abre la selección de casos con lo que elegiste la última vez
  useEffect(() => {
    setFlip(new Set());
    setPicking(true);
  }, [setId]);

  // Si se llega con grupos en la dirección (desde "Entrenar este paso") en un paso normal, se eligen
  // los casos de esos grupos
  useEffect(() => {
    if (!cases || big || !chosen.length || !method || !set) return;
    const next = cases.filter((c) => !chosen.includes(c.group)).map((c) => c.id);
    setOffAll((a) => saveEntry(OFF, a, set.id, next));
    select(puzzle, method.id, set.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases]);

  const loaded = useMemo(
    () => (cases ?? []).filter((c) => !groups.length || groups.includes(c.group)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases, groupKey]
  );
  const picked = useMemo(() => loaded.filter((c) => !off.has(c.id)), [loaded, off]); // del paso que se ve
  // Casos de todo el entrenamiento (todos sus pasos) y cuántos de cada paso; null: aún cargando
  const { pool, perStep } = useMemo(() => {
    const pool: PoolCase[] = [];
    const perStep: Record<string, number | null> = {};
    for (const id of mix) {
      const cs = data[keyOf(id)];
      if (!cs) { perStep[id] = null; continue; }
      const g = groupsFor(id), o = new Set(offAll[id] ?? []);
      const mine = cs.filter((c) => (!g.length || g.includes(c.group)) && !o.has(c.id)).map((c) => ({ ...c, set: id }));
      perStep[id] = mine.length;
      pool.push(...mine);
    }
    return { pool, perStep };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysJoined, data, offAll]);
  const allLoaded = mix.every((id) => perStep[id] !== null);
  const byGroup = useMemo(() => {
    const m = new Map<string, TrainCase[]>();
    loaded.forEach((c) => m.set(c.group, [...(m.get(c.group) ?? []), c]));
    return [...m.entries()];
  }, [loaded]);
  const isOpen = (g: string) => (byGroup.length === 1 || loaded.length <= OPEN_UP_TO) !== flip.has(g);

  const turn = (list: TrainCase[], on: boolean) => {
    if (!set) return;
    setOffAll((a) => {
      const next = new Set(a[set.id] ?? []);
      list.forEach((c) => (on ? next.delete(c.id) : next.add(c.id)));
      return saveEntry(OFF, a, set.id, [...next]);
    });
  };
  const flipGroup = (g: string) => {
    const next = new Set(flip);
    if (!next.delete(g)) next.add(g);
    setFlip(next);
  };

  // Baraja de la vuelta actual
  const [deck, setDeck] = useState<{ order: PoolCase[]; pos: number; card: Card | null }>({ order: [], pos: 0, card: null });
  const [phase, setPhaseState] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle"); // la fase al momento, para el temporizador de "mantener pulsado"
  const holdTimer = useRef(0);
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const [shown, setShown] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const startAt = useRef(0);
  const cube = /^\dx\d$/.test(puzzle);

  const lastScr = useRef(new Map<string, string>()); // la última mezcla de cada caso, para no repetirla
  const cardOf = (c: PoolCase): Card => {
    const scr = pickScramble(c, lastScr.current.get(c.id));
    lastScr.current.set(c.id, scr);
    return { c, auf: cube && c.diagram.view === "top" ? Math.floor(Math.random() * 4) : 0, scr };
  };

  const newRound = (avoid?: string) => {
    const order = shuffle(pool);
    if (order.length > 1 && order[0].id === avoid) [order[0], order[1]] = [order[1], order[0]];
    setDeck({ order, pos: 0, card: order[0] ? cardOf(order[0]) : null });
    setPhase("idle");
    setShown(0);
  };

  const poolKey = pool.map((c) => c.id).join(",");
  const restore = useRef(readSession()); // sesión guardada, hasta que se cargan los casos y se recupera
  const [learned, setLearned] = useState<{ id: string; set: string; name: string } | null>(null);
  useEffect(() => {
    const saved = restore.current;
    if (saved) {
      if (!mix.length || !allLoaded) return; // se espera a tener los casos de todos los pasos
      restore.current = null;
      const byId = new Map(pool.map((c) => [c.id, c]));
      // Se sigue donde se dejó solo si se entrenan los mismos casos
      if (saved.puzzle === puzzle && saved.order.length === pool.length && saved.order.every((id) => byId.has(id))) {
        const order = saved.order.map((id) => byId.get(id)!);
        const pos = Math.min(saved.pos, order.length - 1);
        setResults(saved.results);
        setPicking(false);
        // Si ya se había resuelto el caso que se estaba viendo, se sigue con el siguiente
        if (saved.done && pos + 1 >= order.length) newRound(order[pos].id);
        else if (saved.done) setDeck({ order, pos: pos + 1, card: cardOf(order[pos + 1]) });
        else setDeck({ order, pos, card: { c: order[pos], auf: saved.auf, scr: saved.scr ?? pickScramble(order[pos]) } });
        setPhase("idle");
        setShown(0);
        return;
      }
    }
    if (picking || !deck.order.length) { newRound(); return; }
    // Durante el entrenamiento (un caso aprendido, o los datos del servidor) la vuelta sigue igual: se quitan
    // los casos que ya no están y los nuevos van al final
    const byId = new Map(pool.map((c) => [c.id, c]));
    const kept = deck.order.filter((c) => byId.has(c.id));
    const keptIds = new Set(kept.map((c) => c.id));
    const order = [...kept, ...shuffle(pool.filter((c) => !keptIds.has(c.id)))].map((c) => byId.get(c.id)!);
    const pos = deck.order.slice(0, deck.pos).filter((c) => byId.has(c.id)).length;
    const cur = deck.card;
    if (!order.length) { setDeck({ order: [], pos: 0, card: null }); return; }
    if (cur && byId.has(cur.c.id)) { setDeck({ order, pos, card: { ...cur, c: byId.get(cur.c.id)! } }); return; }
    if (pos >= order.length) { newRound(cur?.c.id); return; }
    setDeck({ order, pos, card: cardOf(order[pos]) });
    setPhase("idle");
    setShown(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey, allLoaded]);

  // Se guarda la sesión mientras se entrena (al elegir otros casos, al empezar se sustituye)
  useEffect(() => {
    if (restore.current || picking) return;
    if (!deck.card) { localStorage.removeItem(SESSION); return; }
    const saved: Saved = {
      puzzle, order: deck.order.map((c) => c.id), pos: deck.pos, auf: deck.card.auf, scr: deck.card.scr,
      done: phase === "done", results: results.slice(-500),
    };
    localStorage.setItem(SESSION, JSON.stringify(saved));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, results, phase, picking]);

  // Aprendido: se quita de los casos elegidos de su paso (se puede volver a añadir en "Cambiar casos")
  const markLearned = () => {
    if (!card) return;
    const { id, set: s, name } = card.c;
    setOffAll((a) => saveEntry(OFF, a, s, [...new Set([...(a[s] ?? []), id])]));
    setLearned({ id, set: s, name });
  };
  const undoLearned = () => {
    if (!learned) return;
    setOffAll((a) => saveEntry(OFF, a, learned.set, (a[learned.set] ?? []).filter((x) => x !== learned.id)));
    setLearned(null);
  };

  const card = deck.card;
  const next = () => {
    setLearned(null);
    if (!deck.order.length) return;
    if (deck.pos + 1 >= deck.order.length) { newRound(card?.c.id); return; }
    const pos = deck.pos + 1;
    setDeck({ ...deck, pos, card: cardOf(deck.order[pos]) });
    setPhase("idle");
    setShown(0);
  };

  const record = (ms: number | null) => {
    if (!card) return;
    setResults((r) => [...r, { key: (r[r.length - 1]?.key ?? -1) + 1, id: card.c.id, name: card.c.name, ms }]);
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
  const scramble = card ? withAuf(card.scr, card.auf) : "";
  // datos al día del caso (por ejemplo, el favorito si se inicia sesión a mitad de la vuelta)
  const live = card && (data[keyOf(card.c.set)]?.find((x) => x.id === card.c.id) ?? card.c);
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
    setLearned(null);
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
            <select value={puzzle} onChange={(e) => select(e.target.value, undefined, mixAll[e.target.value]?.[0])}>
              {PUZZLES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {method && methods!.length > 1 && (
            <label>
              <span className="muted small">{t("train.method")}</span>
              <select value={method.id} onChange={(e) => goStep(methods!.find((m) => m.id === e.target.value)!.sets[0].id)}>
                {methods!.map((m) => <option key={m.id} value={m.id}>{td(m.name)}</option>)}
              </select>
            </label>
          )}
          {method && set && method.sets.length > 1 && (
            <label>
              <span className="muted small">{t("train.step")}</span>
              <select value={set.id} onChange={(e) => goStep(e.target.value)}>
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
          <div className="train-steps">
            <span className="muted small">{t("train.steps")}</span>
            {mix.map((id) => {
              const x = findSet(id);
              if (!x) return null;
              const n = perStep[id];
              return (
                <span key={id} className={"chip step-chip" + (id === setId ? " on" : "")}>
                  <button onClick={() => selectSet(id)} aria-current={id === setId}>
                    {methods!.length > 1 && td(x.m.name) !== td(x.s.name) && <span className="step-method">{td(x.m.name)} · </span>}
                    {td(x.s.name)} <span className="step-n">({n ?? "…"})</span>
                  </button>
                  {mix.length > 1 && (
                    <button className="step-x" title={t("train.removeStep")} aria-label={t("train.removeStep")} onClick={() => removeStep(id)}>✕</button>
                  )}
                </span>
              );
            })}
            {mix.length < nSets && <button className="chip add-step" onClick={addStep}>{t("train.addStep")}</button>}
          </div>
          <p className="muted small">{t(mix.length > 1 ? "train.stepsHintMany" : "train.stepsHint")}</p>
          <div className="picker-head">
            <h2>{mix.length > 1 ? t("train.pickStep", { step: td(set.name) }) : t("train.pickTitle")}</h2>
            {cases && (
              <span className="picker-count">
                <span className="muted small">{t("train.picked", { k: picked.length, n: loaded.length })}</span>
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
              <button className="primary" disabled={!pool.length || !allLoaded} onClick={startTraining}>{t("train.start", { n: pool.length })}</button>
            </div>
          )}
        </section>
      )}
      {!error && !methods && <p className="muted">{t("loading")}</p>}

      {!picking && (pool.length > 0 || !allLoaded) && (
        <div className="train-bar hide-busy">
          <span className="muted small">{mix.length > 1 ? t("train.trainingSteps", { n: pool.length, k: mix.length }) : t("train.training", { n: pool.length })}</span>
          <button className="link" onClick={changeCases}>{t("train.change")}</button>
        </div>
      )}
      {!picking && !allLoaded && !error && <p className="muted">{t("loading")}</p>}
      {!picking && allLoaded && !pool.length && (
        <section className="train-done" role="status">
          <svg className="done-check" viewBox="0 0 52 52" aria-hidden="true">
            <circle cx="26" cy="26" r="24" />
            <path d="M15 27 l8 8 l15 -17" />
          </svg>
          <h2>{t("train.doneTitle")}</h2>
          <p className="muted">{t("train.doneText")}</p>
          {results.length > 0 && (
            <p className="muted small">
              {t(results.length === 1 ? "train.doneStats1" : "train.doneStats", { n: results.length })}
              {mean !== null && ` · ${t("train.mean")}: ${fmt(mean)}`}
            </p>
          )}
          <div className="train-actions">
            {learned && <button onClick={undoLearned}>{t("train.undo")}</button>}
            <button className="primary" onClick={changeCases}>{t("train.doneNew")}</button>
          </div>
        </section>
      )}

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
                  <span className="muted small"> · {mix.length > 1 && findSet(card.c.set) ? `${td(findSet(card.c.set)!.s.name)} · ` : ""}{td(card.c.group)}</span>
                </div>
                {alg ? (
                  <>
                    <code className="train-alg">
                      {pre && <span className="auf">({pre}) </span>}
                      {alg.moves}
                      {alg.post && <span className="auf"> ({alg.post})</span>}
                    </code>
                    <small className="muted">{t(countMoves(alg.moves) === 1 ? "moves1" : "movesN", { n: countMoves(alg.moves) })} · {t(live?.favorite ? "train.yourFav" : "train.topAlg")}</small>
                  </>
                ) : (
                  <p className="muted">{t("train.noAlg")}</p>
                )}
              </div>
            )}
            <div className="train-actions hide-busy">
              {phase === "idle" && <button onClick={reveal}>{t("train.reveal")}</button>}
              {revealed && <button className="learned-btn" title={t("train.learnedHint")} onClick={markLearned}>{t("train.learned")}</button>}
              <button className="primary" onClick={next}>{t("train.next")}</button>
            </div>
            {learned && (
              <p className="muted small center hide-busy train-note">
                {t("train.learnedDone", { name: td(learned.name) })} <button className="link" onClick={undoLearned}>{t("train.undo")}</button>
              </p>
            )}
            {revealed && !learned && <p className="muted small center hide-busy">{t("train.learnedExplain")}</p>}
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
