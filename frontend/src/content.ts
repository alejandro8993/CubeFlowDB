import { api, ApiError } from "./api";

// El contenido fijo (métodos, pasos, casos y algoritmos) se publica como archivos estáticos junto a la
// web (backend/export_static.py), con la misma forma que las respuestas del servidor pero sin votos ni
// datos de usuarios. Se enseña al instante y, cuando el servidor responde (en el plan gratuito de Render
// puede tardar en despertar), se sustituye por su versión con votos, algoritmos añadidos y tus favoritos.
const DATA = `${import.meta.env.BASE_URL}data`;
const cache = new Map<string, Promise<unknown>>();

export function staticData<T>(path: string): Promise<T> {
  let p = cache.get(path);
  if (!p) {
    // Si falta el archivo, el servidor de desarrollo devuelve la página: json() falla y cuenta como error
    p = fetch(`${DATA}${path}.json`).then((r) => {
      if (!r.ok) throw new ApiError(r.status, "No encontrado");
      return r.json();
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p as Promise<T>;
}

// Contenido que no cambia (métodos de cada puzzle): el archivo estático o, si falta, el servidor
export const fixed = <T>(path: string) => staticData<T>(path).catch(() => api<T>(path));

// Primero el contenido fijo y después el del servidor: on(datos, delServidor). Si el servidor no
// responde, se queda el fijo; fail solo si fallan los dos (con el mensaje del servidor si lo hay).
// Devuelve la función que cancela la carga.
export function withLive<T>(
  staticPath: string,
  livePath: string,
  on: (data: T, live: boolean) => void,
  fail: (msg: string) => void
): () => void {
  let alive = true;
  let live = false;
  let failures = 0;
  let msg = "";
  const failed = (e: unknown, fromServer: boolean) => {
    if (fromServer || !msg) msg = (e as Error).message;
    if (++failures === 2 && alive) fail(msg);
  };
  staticData<T>(staticPath).then((d) => { if (alive && !live) on(d, false); }, (e) => failed(e, false));
  api<T>(livePath).then((d) => { live = true; if (alive) on(d, true); }, (e) => failed(e, true));
  return () => { alive = false; };
}
