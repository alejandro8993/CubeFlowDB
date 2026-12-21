import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { countMoves } from "../algsort";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CaseDiagram from "../CaseDiagram";
import { useI18n } from "../i18n";
import { pageMeta, paths } from "../seo";
import { useMeta } from "../useMeta";
import { PUZZLES } from "../puzzles";
import type { AlgRef, CaseSummary, FavItem } from "../types";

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

function Row({ c, set, alg }: { c: CaseSummary; set: string; alg: AlgRef }) {
  const { t, td } = useI18n();
  return (
    <Link to={paths.case(c.id)} className="fav-row">
      <CaseDiagram d={c.diagram} size={64} />
      <div>
        <strong>{td(c.name)}</strong> <span className="muted small">· {td(set)}</span>
        <code className="alg-small">{alg.pre && <span className="auf">({alg.pre}) </span>}{alg.moves}</code>
        <small className="muted">{t(countMoves(alg.moves) === 1 ? "moves1" : "movesN", { n: countMoves(alg.moves) })}</small>
      </div>
    </Link>
  );
}

export default function Favorites() {
  const { user } = useAuth();
  const i18n = useI18n();
  useMeta(pageMeta(i18n, "favorites"));
  const { t, td } = i18n;
  const [favs, setFavs] = useState<FavItem[] | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    if (user) api<FavItem[]>("/favorites").then((f) => setFavs([...f].sort(byOrder))).catch(() => setFavs([]));
  }, [user]);

  const downloadPdf = async () => {
    if (!favs?.length || !user) return;
    setPdfBusy(true);
    setPdfError("");
    try {
      const { downloadFavoritesPdf } = await import("../pdf"); // se carga solo al pulsar el botón
      await downloadFavoritesPdf(favs, user.name, i18n);
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : t("fav.pdfError"));
    } finally {
      setPdfBusy(false);
    }
  };

  // Agrupa en pantalla igual que en el PDF: cubo → método
  const groups: [string, FavItem[]][] = [];
  favs?.forEach((f) => {
    const key = `${PUZZLES.find((p) => p.id === f.puzzle)?.name ?? f.puzzle} · ${td(f.method)}`;
    const last = groups[groups.length - 1];
    if (last && last[0] === key) last[1].push(f); else groups.push([key, [f]]);
  });

  return (
    <section className="favorites">
      <div className="fav-head">
        <h1 className="title">{t("fav.title")}</h1>
        {!!favs?.length && (
          <button className="primary" onClick={downloadPdf} disabled={pdfBusy}>
            {pdfBusy ? t("fav.pdfBusy") : t("fav.pdf")}
          </button>
        )}
      </div>
      {pdfError && <p className="error">{pdfError}</p>}
      {!user && <p className="muted"><Link to="/login/">{t("case.login")}</Link>{t("fav.loginRest")}</p>}
      {user && favs?.length === 0 && <p className="muted">{t("fav.empty")}</p>}
      {groups.map(([g, list]) => (
        <div key={g}>
          <h2 className="group-title">{g}</h2>
          {list.map((f) => <Row key={f.case.id} c={f.case} set={f.set} alg={f.alg} />)}
        </div>
      ))}
    </section>
  );
}
