// Títulos, descripciones y direcciones de cada página para los buscadores. Los usan la web (useMeta) y
// scripts/prerender.mjs, que en cada despliegue genera una página HTML por puzzle, método, paso y caso
// con estos mismos textos (en inglés, el idioma con el que Google ve la web) y su contenido.
import type { I18n } from "./i18n";
import { PUZZLES } from "./puzzles";
import type { CaseDetail, Method, SetInfo } from "./types";

export const SITE = "https://www.cubeflowdb.com";
export interface Meta { title: string; description: string }
type Tr = Pick<I18n, "t" | "td" | "lang">;

// Direcciones con barra final: en GitHub Pages cada página es una carpeta con su index.html.
// En los métodos con varios pasos, el primero se ve en la página del método y el resto tiene la suya.
export const paths = {
  puzzle: (id: string) => `/cubo/${id}/`,
  method: (id: string, set?: string) => `/metodo/${id}/${set ? `${set}/` : ""}`,
  set: (m: Pick<Method, "id" | "sets">, setId: string) => paths.method(m.id, m.sets[0]?.id === setId ? undefined : setId),
  case: (id: string) => `/caso/${id}/`,
};
export const canonical = (pathname: string) => SITE + (pathname.endsWith("/") ? pathname : `${pathname}/`);

export const puzzleName = (id: string) => PUZZLES.find((p) => p.id === id)?.name ?? id;
const count = (n: number, lang: string) => n.toLocaleString(lang === "es" ? "es-ES" : "en-US");

export const homeMeta = ({ t }: Tr): Meta => ({ title: t("meta.title"), description: t("meta.description") });

export function puzzleMeta({ t, td }: Tr, puzzleId: string, methods: Method[]): Meta {
  const p = PUZZLES.find((x) => x.id === puzzleId);
  const list = methods.map((m) => td(m.name)).join(", ");
  return {
    title: t("seo.puzzle.title", { puzzle: puzzleName(puzzleId), methods: list }),
    description: t("seo.puzzle.desc", { desc: p ? td(p.description) : "", methods: list }),
  };
}

// Método (con su primer paso) o uno de sus pasos
export function methodMeta({ t, td, lang }: Tr, m: Method, set: SetInfo): Meta {
  const puzzle = puzzleName(m.puzzle);
  const single = m.sets.length === 1;
  if (!single && set.id === m.sets[0].id) {
    const sets = m.sets.map((s) => td(s.name)).join(", ");
    return {
      title: t("seo.method.title", { method: td(m.name), puzzle, sets }),
      description: t("seo.method.desc", { desc: td(m.description), sets }),
    };
  }
  const n = count(set.count, lang);
  return {
    title: t("seo.set.title", { set: td(set.name), puzzle, method: single ? "" : `, ${td(m.name)}`, n }),
    description: single
      ? t("seo.single.desc", { desc: td(m.description), n })
      : t("seo.set.desc", { set: td(set.name), method: td(m.name), puzzle, n }),
  };
}

// Nombre del caso con su paso delante si no lo lleva ya ("PLL Ua", "OLL 27", "White cross: …")
export function caseLabel({ td }: Pick<Tr, "td">, c: Pick<CaseDetail, "name" | "group" | "set">): string {
  const name = td(c.name);
  if (c.set.id.startsWith("principiantes")) return `${td(c.group)}: ${name}`;
  const set = td(c.set.name);
  return name.toLowerCase().startsWith(set.toLowerCase()) ? name : `${set} ${name}`;
}

export function caseMeta(tr: Tr, c: CaseDetail): Meta {
  const { t, td } = tr;
  const label = caseLabel(tr, c);
  const puzzle = puzzleName(c.set.puzzle);
  const group = td(c.group);
  const first = label.includes(group) ? `${label}.` : `${label} (${group}).`;
  const desc = c.description ? ` ${td(c.description).replace(/\.?$/, ".")}` : "";
  return {
    title: t("seo.case.title", { case: label, puzzle }),
    description: `${first}${desc} ${t("seo.case.desc", { puzzle })}`,
  };
}

// Páginas sin datos: entrenamiento, cronómetro, cuenta y textos legales
export const STATIC_PAGES = {
  train: { path: "/entrenar/", index: true },
  timer: { path: "/cronometro/", index: true },
  legal: { path: "/aviso-legal/", index: true },
  terms: { path: "/terminos/", index: true },
  privacy: { path: "/privacidad/", index: true },
  contact: { path: "/contacto/", index: true },
  login: { path: "/login/", index: false },
  favorites: { path: "/favoritos/", index: false },
  admin: { path: "/admin/", index: false },
} as const;
export type StaticPage = keyof typeof STATIC_PAGES;

export function pageMeta({ t }: Tr, page: StaticPage): Meta {
  const named = (key: Parameters<Tr["t"]>[0], desc: Parameters<Tr["t"]>[0]) => ({ title: `${t(key)} · CubeFlowDB`, description: t(desc) });
  switch (page) {
    case "train": return { title: t("seo.train.title"), description: t("seo.train.desc") };
    case "timer": return { title: t("seo.timer.title"), description: t("seo.timer.desc") };
    case "legal": return named("footer.legal", "seo.legal.desc");
    case "terms": return named("footer.terms", "seo.terms.desc");
    case "privacy": return named("footer.privacy", "seo.privacy.desc");
    case "contact": return named("footer.contact", "seo.contact.desc");
    case "login": return named("nav.login", "meta.description");
    case "favorites": return named("nav.favorites", "meta.description");
    case "admin": return named("admin.title", "meta.description");
  }
}
