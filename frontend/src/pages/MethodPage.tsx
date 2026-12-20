import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { fixed } from "../content";
import { useI18n } from "../i18n";
import { methodMeta, paths } from "../seo";
import MoveGuide from "../MoveGuide";
import SetView from "../SetView";
import type { Method } from "../types";
import { useMeta } from "../useMeta";

// Método y sus pasos: el primero se ve en /metodo/<método>/ y cada uno de los demás en
// /metodo/<método>/<paso>/ (cada uno con su página para los buscadores). El subgrupo va en ?g=.
export default function MethodPage() {
  const { id, set: setId } = useParams();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [method, setMethod] = useState<Method | null>(null);
  const [error, setError] = useState("");
  const i18n = useI18n();
  const { t, td } = i18n;

  useEffect(() => {
    setMethod(null);
    setError("");
    fixed<Method>(`/methods/${id}`).then(setMethod).catch((e) => setError(e.message));
  }, [id]);

  // ?tab= es de los enlaces antiguos. Los pasos de otro método no se enseñan aquí: llevan a su página
  const asked = method?.sets.find((s) => s.id === (setId ?? params.get("tab")));
  const tab = method && (asked && !asked.home ? asked : method.sets[0]);
  useMeta(method && tab ? methodMeta(i18n, method, tab) : null);

  if (error) return <p className="error">{td(error)}</p>;
  if (asked?.home) return <Navigate to={asked.home} replace />;
  if (!method || !tab) return <p className="muted">{t("loading")}</p>;

  const group = params.get("g") ?? "";
  const here = paths.set(method, tab.id);
  const withGroup = (g: string) => here + (g ? `?${new URLSearchParams({ g })}` : "");
  // Cada paso en su dirección (sin la barra final, con ?tab= o con el primer paso repetido se corrige)
  if (pathname !== here) return <Navigate to={withGroup(group)} replace />;

  return (
    <>
      <Link to={method.alone ? "/" : paths.puzzle(method.puzzle)} className="crumb">
        ← {method.alone ? t("allPuzzles") : method.puzzle}
      </Link>
      <h1 className="title">{method.alone ? `${method.puzzle} · ${td(method.name)}` : td(method.name)}</h1>
      <p className="muted">{td(method.description)}</p>
      {/* La explicación de los movimientos, solo en los métodos para principiantes de cada cubo */}
      {method.id.startsWith("principiantes") && <MoveGuide puzzle={method.puzzle} />}
      <Link
        className="train-link"
        to={`/entrenar/?${new URLSearchParams({ p: method.puzzle, m: method.id, s: tab.id, ...(group ? { g: group } : {}) })}`}
      >
        {t("train.thisStep")}
      </Link>

      {method.sets.length > 1 && (
        <div className="tabs" role="tablist">
          {method.sets.map((s) => (
            <Link
              key={s.id}
              to={s.home ?? paths.set(method, s.id)}
              replace={!s.home}
              role="tab"
              aria-selected={s.id === tab.id}
              className={"tab" + (s.id === tab.id ? " on" : "") + (s.home ? " tab-shared" : "")}
              title={s.home ? t("method.sharedStep") : undefined}
            >
              {td(s.name)}
              <span className="tab-count">{s.count}</span>
              {s.home && <span className="tab-go" aria-hidden="true">↗</span>}
            </Link>
          ))}
        </div>
      )}

      <SetView key={tab.id} set={tab} group={group} onGroup={(g) => nav(withGroup(g), { replace: true })} />
    </>
  );
}
