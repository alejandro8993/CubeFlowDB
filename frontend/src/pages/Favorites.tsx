import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import { PUZZLES } from "../puzzles";
import type { AlgRef, CaseSummary, FavItem } from "../types";

interface Top { case: CaseSummary; set: string; alg: AlgRef; votes: number }

// Orden: cubo (como en la página principal) → método → paso → caso
const puzzleIndex = (p: string) => { const i = PUZZLES.findIndex((x) => x.id === p); return i < 0 ? 99 : i; };
const byOrder = (a: FavItem, b: FavItem) => {
  if (puzzleIndex(a.puzzle) !== puzzleIndex(b.puzzle)) return puzzleIndex(a.puzzle) - puzzleIndex(b.puzzle);
  for (let i = 0; i < Math.max(a.order.length, b.order.length); i++) {
    const d = (a.order[i] ?? 0) - (b.order[i] ?? 0);
    if (d) return d;
  }
  return 0;
};

function Row({ c, set, alg, extra }: { c: CaseSummary; set: string; alg: AlgRef; extra?: string }) {
  return (
    <Link to={`/caso/${c.id}`} className="fav-row">
      <CaseDiagram d={c.diagram} size={64} />
      <div>
        <strong>{c.name}</strong> <span className="muted small">· {set}{extra ? ` · ${extra}` : ""}</span>
        <code className="alg-small">{alg.pre && <span className="auf">({alg.pre}) </span>}{alg.moves}</code>
      </div>
    </Link>
  );
}

export default function Favorites() {
  const { user } = useAuth();
  const [favs, setFavs] = useState<FavItem[] | null>(null);
  const [top, setTop] = useState<Top[] | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    api<Top[]>("/top?limit=30").then(setTop).catch(() => setTop([]));
    if (user) api<FavItem[]>("/favorites").then((f) => setFavs([...f].sort(byOrder))).catch(() => setFavs([]));
  }, [user]);

  const downloadPdf = async () => {
    if (!favs?.length || !user) return;
    setPdfBusy(true);
    setPdfError("");
    try {
      const { downloadFavoritesPdf } = await import("../pdf"); // se carga solo al pulsar el botón
      await downloadFavoritesPdf(favs, user.name);
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : "No se pudo crear el PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  // Agrupa en pantalla igual que en el PDF: cubo → método
  const groups: [string, FavItem[]][] = [];
  favs?.forEach((f) => {
    const key = `${PUZZLES.find((p) => p.id === f.puzzle)?.name ?? f.puzzle} · ${f.method}`;
    const last = groups[groups.length - 1];
    if (last && last[0] === key) last[1].push(f); else groups.push([key, [f]]);
  });

  return (
    <div className="two-col">
      <section>
        <div className="fav-head">
          <h1 className="title">Mis favoritos</h1>
          {!!favs?.length && (
            <button className="primary" onClick={downloadPdf} disabled={pdfBusy}>
              {pdfBusy ? "Creando PDF…" : "⬇ Descargar PDF"}
            </button>
          )}
        </div>
        {pdfError && <p className="error">{pdfError}</p>}
        {!user && <p className="muted"><Link to="/login">Inicia sesión</Link> para guardar tu algoritmo favorito de cada caso.</p>}
        {user && favs?.length === 0 && <p className="muted">Aún no tienes favoritos. Pulsa ☆ junto a un algoritmo para guardarlo.</p>}
        {groups.map(([g, list]) => (
          <div key={g}>
            <h2 className="group-title">{g}</h2>
            {list.map((f) => <Row key={f.case.id} c={f.case} set={f.set} alg={f.alg} />)}
          </div>
        ))}
      </section>
      <section>
        <h1 className="title">Más votados</h1>
        {top?.length === 0 && <p className="muted">Todavía no hay votos.</p>}
        {top?.map((t) => (
          <Row key={t.alg.id} c={t.case} set={t.set} alg={t.alg} extra={`▲ ${t.votes}`} />
        ))}
      </section>
    </div>
  );
}
