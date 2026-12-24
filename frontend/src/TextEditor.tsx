// Editar un texto de la base de datos (nombre o descripción de un método, paso o caso) en español y en
// inglés. Solo para el administrador; la web lo enseña cambiado al momento y en las páginas publicadas,
// después de "Publicar cambios".
import { useState } from "react";
import { api } from "./api";
import { makeI18n, refreshTexts, useI18n } from "./i18n";

// group: explicación de un grupo de casos (id "<paso>~<grupo>"), se ve en el paso y en todos sus casos
export type TextKind = "method" | "set" | "case" | "group";
const english = makeI18n("en").td;

export function TextField({ kind, id, field, label, value, multiline, onSaved }: {
  kind: TextKind; id: string; field: "name" | "description"; label: string; value: string;
  multiline?: boolean; onSaved?: (es: string) => void;
}) {
  const { t, td } = useI18n();
  const [es, setEs] = useState(value);
  const [en, setEn] = useState(() => english(value));
  const [saved, setSaved] = useState({ es: value, en: english(value) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed = es.trim() !== saved.es || en.trim() !== saved.en;

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ es: string; en: string }>(`/admin/texts/${kind}/${id}/${field}`, { method: "PUT", body: { es, en } });
      setSaved({ es: r.es, en: r.en });
      await refreshTexts();
      onSaved?.(r.es);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  const Input = multiline ? "textarea" : "input";
  return (
    <div className="text-field">
      <span className="text-label">{label}</span>
      <div className="text-langs">
        <label><span>ES</span><Input value={es} rows={multiline ? 3 : undefined} maxLength={field === "name" ? 120 : 2000} onChange={(e) => setEs(e.target.value)} /></label>
        <label><span>EN</span><Input value={en} rows={multiline ? 3 : undefined} maxLength={field === "name" ? 120 : 2000} onChange={(e) => setEn(e.target.value)} /></label>
      </div>
      <div className="text-actions">
        <button className="primary" disabled={!changed || busy || !es.trim() || !en.trim()} onClick={save}>{busy ? t("case.saving") : t("case.save")}</button>
        {error && <span className="error small">{td(error)}</span>}
      </div>
    </div>
  );
}
