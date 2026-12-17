// Contador de visitas anónimo: avisa al servidor de cada página que se ve (solo la dirección, sin
// cookies ni nada que identifique a quien visita). La primera página de cada visita cuenta como visita,
// y se apunta si la web se abre como app instalada. No cuenta en desarrollo ni en el dispositivo del
// administrador (AuthContext pone "noTrack"); con la sesión iniciada se manda también, para que el
// servidor descarte las del administrador aunque falte "noTrack" (por ejemplo, la primera página).
import { BASE } from "./api";

export function trackPage(pathname: string) {
  if (!import.meta.env.PROD || localStorage.getItem("noTrack")) return;
  const path = (pathname.endsWith("/") ? pathname : pathname + "/").toLowerCase();
  const visit = !sessionStorage.getItem("visited");
  sessionStorage.setItem("visited", "1");
  const token = localStorage.getItem("token");
  const app = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  fetch(`${BASE}/hit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ path, visit, app }),
    keepalive: true,
  }).catch(() => {});
}
