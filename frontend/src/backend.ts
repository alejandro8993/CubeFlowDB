import { useSyncExternalStore } from "react";
import { BASE } from "./api";

// Estado del servidor. En el plan gratuito de Render el backend se duerme cuando no tiene visitas y tarda
// hasta un minuto en arrancar: al abrir la web se le hace ping a /health y se reintenta hasta que responde.
//   checking: aún no se sabe (no se muestra nada para que no parpadee si responde enseguida)
//   waking:   tarda en responder, se está despertando
//   ready:    responde
//   down:     lleva demasiado tiempo sin responder (se sigue reintentando, más despacio)
export type BackendStatus = "checking" | "waking" | "ready" | "down";

const SHOW_AFTER = 600; // ms sin respuesta antes de mostrar el aviso
const GIVE_UP = 120_000; // ms hasta dar el servidor por caído
const PING_TIMEOUT = 60_000; // Render retiene la petición mientras arranca

let status: BackendStatus = "checking";
const listeners = new Set<() => void>();
const setStatus = (s: BackendStatus) => {
  status = s;
  listeners.forEach((l) => l());
};

async function ping(): Promise<boolean> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PING_TIMEOUT);
  try {
    const res = await fetch(`${BASE}/health`, { cache: "no-store", signal: ctl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function wake() {
  const start = Date.now();
  const show = setTimeout(() => status === "checking" && setStatus("waking"), SHOW_AFTER);
  while (!(await ping())) {
    const late = Date.now() - start > GIVE_UP;
    if (late && status !== "down") setStatus("down");
    await wait(late ? 10_000 : 3_000);
  }
  clearTimeout(show);
  setStatus("ready");
}

wake();

export function useBackendStatus(): BackendStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status
  );
}
