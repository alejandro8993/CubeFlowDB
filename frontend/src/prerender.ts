// Páginas para los buscadores: una por puzzle, método, paso y caso, más las fijas. scripts/prerender.mjs
// las escribe en dist/ en cada despliegue con su título, descripción y contenido en inglés (el idioma con
// el que Google ve la web). Al cargar, la web sustituye ese contenido por la aplicación.
import { countMoves, sortAlgs } from "./algsort";
import { makeI18n, setTextOverrides } from "./i18n";
import { PUZZLES } from "./puzzles";
import {
  caseLabel, caseMeta, homeMeta, methodMeta, pageMeta, paths, puzzleMeta, puzzleName, STATIC_PAGES,
  type Meta, type StaticPage,
} from "./seo";
import type { CaseDetail, CaseSummary, Method } from "./types";

export { SITE } from "./seo";

export interface Crumb { name: string; path: string }
export interface Page extends Meta {
  path: string;
  body: string;            // contenido de <main>
  crumbs: Crumb[];         // migas de pan (datos estructurados)
  canonical?: string;      // si la página principal de este contenido es otra
  noindex?: boolean;
  sitemap: boolean;
}
export type Load = <T>(path: string) => T; // lee public/data/<path>.json

const BIG = 600; // en los pasos enormes (1LLL) la lista de casos va sin algoritmos

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const link = (href: string, text: string, cls = "") => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ""}>${esc(text)}</a>`;
const code = (a: { pre: string; moves: string }) => `<code>${a.pre ? `(${esc(a.pre)}) ` : ""}${esc(a.moves)}</code>`;

export function buildPages(load: Load): Page[] {
  // Traducciones de los textos que ha editado el administrador (si los hay)
  try { setTextOverrides(load("texts") as Record<string, string>); } catch { /* sin texts.json */ }
  const i18n = makeI18n("en");
  const { t, td } = i18n;
  const pages: Page[] = [];
  const home: Crumb = { name: "CubeFlowDB", path: "/" };
  const methodsOf = new Map(PUZZLES.map((p) => [p.id, load<Method[]>(`puzzles/${p.id}`)]));

  pages.push({
    path: "/", sitemap: true, crumbs: [], ...homeMeta(i18n),
    body:
      `<h1 class="title">${esc(t("home.title"))}</h1><p class="muted">${esc(t("meta.description"))}</p><ul>` +
      PUZZLES.map((p) => {
        const ms = methodsOf.get(p.id)!.map((m) => link(paths.method(m.id), td(m.name))).join(", ");
        return `<li>${link(paths.puzzle(p.id), p.name)}: ${esc(td(p.description))} ${ms}</li>`;
      }).join("") + "</ul>",
  });

  for (const p of PUZZLES) {
    const ms = methodsOf.get(p.id)!;
    const single = ms.length === 1; // la web entra directamente en su único método
    pages.push({
      path: paths.puzzle(p.id), sitemap: !single, canonical: single ? paths.method(ms[0].id) : undefined,
      crumbs: [home, { name: p.name, path: paths.puzzle(p.id) }], ...puzzleMeta(i18n, p.id, ms),
      body:
        `${link("/", `← ${t("allPuzzles")}`, "crumb")}<h1 class="title">${esc(p.name)}</h1>` +
        `<p class="muted">${esc(td(p.description))} ${esc(t("puzzle.pick"))}</p><ul>` +
        ms.map((m) => `<li>${link(paths.method(m.id), td(m.name))}: ${esc(td(m.description))} (${m.sets.map((s) => esc(td(s.name))).join(", ")})</li>`).join("") +
        "</ul>",
    });

    for (const m of ms) {
      const methodCrumbs = [home, ...(m.alone ? [] : [{ name: p.name, path: paths.puzzle(p.id) }]), { name: td(m.name), path: paths.method(m.id) }];
      for (const s of m.sets) {
        if (s.home) continue; // paso de otro método: su página y sus casos ya salen con ese método
        const path = paths.set(m, s.id);
        const setCrumbs = path === paths.method(m.id) ? methodCrumbs : [...methodCrumbs, { name: td(s.name), path }];
        const { cases } = load<{ cases: CaseSummary[] }>(`sets/${s.id}`);
        const groups = new Map<string, CaseSummary[]>();
        for (const c of cases) {
          if (!groups.has(c.group)) groups.set(c.group, []);
          groups.get(c.group)!.push(c);
        }
        const tabs = m.sets.length > 1
          ? `<nav class="tabs">${m.sets.map((x) => `<a href="${x.home ?? paths.set(m, x.id)}" class="tab${x.id === s.id ? " on" : ""}">${esc(td(x.name))} <span class="tab-count">${x.count}</span></a>`).join("")}</nav>`
          : "";
        pages.push({
          path, sitemap: true, crumbs: setCrumbs, ...methodMeta(i18n, m, s),
          body:
            link(m.alone ? "/" : paths.puzzle(p.id), `← ${m.alone ? t("allPuzzles") : p.name}`, "crumb") +
            `<h1 class="title">${esc(m.alone ? `${p.name} · ${td(m.name)}` : td(m.name))}</h1>` +
            `<p class="muted">${esc(td(m.description))}</p>${tabs}` +
            (s.description ? `<p class="muted">${esc(td(s.description))}</p>` : "") +
            [...groups].map(([g, list]) =>
              `<h2 class="group-title">${esc(td(g))} (${list.length})</h2>` +
              (s.notes?.[g] ? `<p class="muted">${esc(td(s.notes[g]))}</p>` : "") + "<ul>" +
              list.map((c) => `<li>${link(paths.case(c.id), td(c.name))}${s.count <= BIG && c.top ? ` ${code(c.top)}` : ""}</li>`).join("") +
              "</ul>"
            ).join(""),
        });

        for (const { id } of cases) {
          const c = load<CaseDetail>(`cases/${id}`);
          pages.push({
            path: paths.case(c.id), sitemap: true, crumbs: [...setCrumbs, { name: caseLabel(i18n, c), path: paths.case(c.id) }],
            ...caseMeta(i18n, c),
            body:
              link(path, `← ${td(s.name)}`, "crumb") +
              `<h1 class="title">${esc(td(c.name))}</h1>` +
              `<p class="muted">${esc(td(c.group))}${c.description ? ` · ${esc(td(c.description))}` : ""}</p>` +
              (c.note ? `<p class="muted">${esc(td(c.note))}</p>` : "") +
              `<p>${esc(t("case.setup"))}: <code>${esc(c.setup)}</code></p>` +
              `<h2>${esc(t("case.algs"))} (${c.algs.length})</h2><ol>` +
              sortAlgs(c.algs, "moves", null).map((a) => `<li>${code(a)} (${esc(t(countMoves(a.moves) === 1 ? "moves1" : "movesN", { n: countMoves(a.moves) }))})</li>`).join("") + "</ol><p>" +
              [c.prev && link(paths.case(c.prev), t("case.prev")), c.next && link(paths.case(c.next), t("case.next"))].filter(Boolean).join(" · ") +
              "</p>",
          });
        }
      }
    }
  }

  for (const [key, info] of Object.entries(STATIC_PAGES) as [StaticPage, (typeof STATIC_PAGES)[StaticPage]][]) {
    const meta = pageMeta(i18n, key);
    pages.push({
      path: info.path, sitemap: info.index, noindex: !info.index, crumbs: [], ...meta,
      body: `<h1 class="title">${esc(meta.title.replace(/ · CubeFlowDB$/, ""))}</h1><p class="muted">${esc(meta.description)}</p>`,
    });
  }
  return pages;
}

// Encabezado y pie como los de la web, para que se parezca mientras carga. Con JavaScript, el contenido, los
// enlaces del encabezado y el pie se ocultan hasta que arranca la web (clases pre-*, index.css)
export function shell(body: string): string {
  const { t } = makeI18n("en");
  const logo = '<img src="/favicon.svg" width="28" height="28" alt="" aria-hidden="true">';
  const footer = (Object.entries({ legal: "footer.legal", terms: "footer.terms", privacy: "footer.privacy", contact: "footer.contact" }) as [StaticPage, Parameters<typeof t>[0]][])
    .map(([page, key]) => link(STATIC_PAGES[page].path, t(key))).join("");
  return (
    `<header><a href="/" class="brand">${logo}<span>CubeFlowDB</span></a><nav class="pre-hide">${link(STATIC_PAGES.train.path, t("nav.train"))}${link(STATIC_PAGES.timer.path, t("nav.timer"))}</nav></header>` +
    `<main class="pre-main">${body}</main><footer class="site-footer pre-hide"><nav>${footer}</nav><span>© CubeFlowDB · ${esc(t("footer.rights"))}</span></footer>`
  );
}
