// Service worker: permite instalar CubeFlowDB como app y usarla sin conexión.
// scripts/prerender.mjs sustituye __BUILD__ y __PRECACHE__ al compilar (en desarrollo no se registra).
// - Páginas: primero la red (siempre lo último publicado, sin la caché de 10 min de GitHub Pages);
//   sin conexión, la copia guardada o la portada.
// - /assets/ (JS y CSS con huella en el nombre): de la caché, no cambian nunca.
// - Lo demás de la web (datos de /data, iconos...): la copia guardada al instante y se renueva por detrás.
// - El servidor (API) no pasa por aquí: votos, favoritos e inicio de sesión siempre van a la red.
const BUILD = "__BUILD__";
const PRECACHE = __PRECACHE__;
const SHELL = `cubeflow-shell-${BUILD}`;
const RUNTIME = "cubeflow-runtime";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cubeflow-shell-") && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function put(cacheName, req, res) {
  if (res.ok && res.type === "basic") await (await caches.open(cacheName)).put(req, res.clone());
  return res;
}

async function page(req) {
  try {
    return await put(RUNTIME, req, await fetch(req, { cache: "no-cache" }));
  } catch (e) {
    return (await caches.match(req)) || (await caches.match("/")) || Response.error();
  }
}

async function asset(req) {
  return (await caches.match(req)) || put(SHELL, req, await fetch(req));
}

async function staleWhileRevalidate(event, req) {
  const cached = await caches.match(req);
  const fresh = fetch(req).then((res) => put(RUNTIME, req, res));
  if (cached) {
    event.waitUntil(fresh.catch(() => {}));
    return cached;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if (req.mode === "navigate") event.respondWith(page(req));
  else if (url.pathname.startsWith("/assets/")) event.respondWith(asset(req));
  else event.respondWith(staleWhileRevalidate(event, req));
});
