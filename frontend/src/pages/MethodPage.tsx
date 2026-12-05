import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { fixed } from "../content";
import { useI18n } from "../i18n";
import SetView from "../SetView";
import type { Method } from "../types";

export default function MethodPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [method, setMethod] = useState<Method | null>(null);
  const [error, setError] = useState("");
  const { t, td } = useI18n();

  useEffect(() => {
    setMethod(null);
    setError("");
    fixed<Method>(`/methods/${id}`).then(setMethod).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{td(error)}</p>;
  if (!method) return <p className="muted">{t("loading")}</p>;

  const tab = method.sets.find((s) => s.id === params.get("tab")) ?? method.sets[0];
  const group = params.get("g") ?? "";

  return (
    <>
            <Link to={method.alone ? "/" : `/cubo/${method.puzzle}`} className="crumb">
        ← {method.alone ? t("allPuzzles") : method.puzzle}
      </Link>
      <h1 className="title">{method.alone ? `${method.puzzle} · ${td(method.name)}` : td(method.name)}</h1>
      <p className="muted">{td(method.description)}</p>
      <Link
        className="train-link"
        to={`/entrenar?${new URLSearchParams({ p: method.puzzle, m: method.id, s: tab.id, ...(group ? { g: group } : {}) })}`}
      >
        {t("train.thisStep")}
      </Link>

      {method.sets.length > 1 && (
        <div className="tabs" role="tablist">
          {method.sets.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === tab.id}
              className={"tab" + (s.id === tab.id ? " on" : "")}
              onClick={() => setParams({ tab: s.id }, { replace: true })}
            >
              {td(s.name)}
              <span className="tab-count">{s.count}</span>
            </button>
          ))}
        </div>
      )}

      <SetView
        key={tab.id}
        set={tab}
        group={group}
        onGroup={(g) => setParams(g ? { tab: tab.id, g } : { tab: tab.id }, { replace: true })}
      />
    </>
  );
}
