// Después de `vite build`: escribe en dist/ una página HTML por puzzle, método, paso y caso (y las fijas)
// para que los buscadores puedan indexarlas, con su título, descripción, dirección canónica, migas de pan
// y contenido (src/prerender.ts). Cada una es una carpeta con su index.html (/caso/pll-5/). También
// genera sitemap.xml y 404.html (para cualquier otra dirección: arranca la web igualmente).
// Necesita el contenido de public/data (npm run data).
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const load = (path) => JSON.parse(readFileSync(join(root, "public", "data", `${path}.json`), "utf8"));
const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// El código de src/ (TypeScript) se carga con Vite, sin servidor
const vite = await createServer({ root, logLevel: "error", appType: "custom", server: { middlewareMode: true, hmr: false } });
let mod, pages;
try {
  mod = await vite.ssrLoadModule("/src/prerender.ts");
  pages = mod.buildPages(load);
} finally {
  await vite.close();
}
const { SITE, shell } = mod;

const template = readFileSync(join(dist, "index.html"), "utf8");
function sub(html, re, value) {
  if (!re.test(html)) throw new Error(`index.html no tiene ${re}`);
  return html.replace(re, () => value);
}
const VIEWPORT = /<meta name="viewport"[^>]*>/;
const noindex = (html) => sub(html, VIEWPORT, `${html.match(VIEWPORT)?.[0]}\n    <meta name="robots" content="noindex" />`);

function render(page) {
  const url = SITE + (page.canonical ?? page.path);
  const title = attr(page.title);
  const desc = attr(page.description);
  let h = template;
  h = sub(h, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  h = sub(h, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${desc}" />`);
  h = sub(h, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`);
  h = sub(h, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`);
  h = sub(h, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`);
  h = sub(h, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${desc}" />`);
  h = sub(h, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`);
  h = sub(h, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${desc}" />`);
  if (page.noindex) h = noindex(h);
  if (page.crumbs.length > 1) {
    const ld = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: page.crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: SITE + c.path })),
    };
    h = sub(h, /<\/head>/, `    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n  </head>`);
  }
  return sub(h, /<div id="root"><\/div>/, `<div id="root">${shell(page.body)}</div>`);
}

for (const page of pages) {
  const dir = join(dist, ...page.path.split("/").filter(Boolean));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), render(page));
}

// Cualquier otra dirección: la web arranca y muestra lo que corresponda (o el inicio), sin indexarse
writeFileSync(join(dist, "404.html"), noindex(template));

const urls = pages.filter((p) => p.sitemap).map((p) => `  <url><loc>${SITE}${p.path}</loc></url>`);
writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
);
// Service worker (app instalable y sin conexión): guarda de antemano la portada, el JS/CSS de esta versión
// y los iconos; el nombre de la versión cambia con los archivos, así se borra la caché de la anterior
const precache = ["/", "/manifest.webmanifest", "/favicon.svg", "/app-icon-192.png", ...readdirSync(join(dist, "assets")).map((f) => `/assets/${f}`)];
const build = createHash("sha256").update(template).update(precache.join(" ")).digest("hex").slice(0, 12);
const swPath = join(dist, "sw.js");
let sw = readFileSync(swPath, "utf8");
sw = sub(sw, /const BUILD = "__BUILD__";/, `const BUILD = ${JSON.stringify(build)};`);
sw = sub(sw, /const PRECACHE = __PRECACHE__;/, `const PRECACHE = ${JSON.stringify(precache)};`);
writeFileSync(swPath, sw);

console.log(`${pages.length} páginas generadas, ${urls.length} en sitemap.xml`);
