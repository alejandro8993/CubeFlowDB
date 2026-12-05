import { useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useBackendStatus } from "./backend";
import { LANGS, useI18n } from "./i18n";
import CasePage from "./pages/CasePage";
import Contact from "./pages/Contact";
import Favorites from "./pages/Favorites";
import Home from "./pages/Home";
import { LegalNotice, Privacy, Terms } from "./pages/Legal";
import Login from "./pages/Login";
import MethodPage from "./pages/MethodPage";
import Puzzle from "./pages/Puzzle";
import Timer from "./pages/Timer";
import Train from "./pages/Train";

// Iconos del encabezado: diana (modo entrenamiento) y cronómetro
function TargetIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

function StopwatchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="14" r="8" />
      <path d="M12 14l3-3" />
      <path d="M9.5 2h5" />
      <path d="M12 2v4" />
      <path d="M19 7l1.5-1.5" />
    </svg>
  );
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="12" height="12" rx="2.5" fill="#0046ad" />
      <rect x="15" y="1" width="12" height="12" rx="2.5" fill="#ffffff" />
      <rect x="1" y="15" width="12" height="12" rx="2.5" fill="#b71234" />
      <rect x="15" y="15" width="12" height="12" rx="2.5" fill="#ffd500" />
    </svg>
  );
}

// Aviso bajo el logo de la página principal mientras el servidor arranca (Render lo duerme si no hay visitas)
function BackendNotice() {
  const status = useBackendStatus();
  const { t } = useI18n();
  if (status !== "waking" && status !== "down") return null;
  return (
    <div className={`backend-status ${status}`} role="status">
      {status === "waking" && <span className="spinner" aria-hidden="true" />}
      {t(status === "waking" ? "backend.waking" : "backend.down")}
    </div>
  );
}

// Nombre del usuario: al pulsarlo se despliega el menú con sus favoritos y la salida
function UserMenu({ name }: { name: string }) {
  const { logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Se cierra al pulsar fuera o con Escape
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={box}>
      <button className="user-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        {name} <span className="caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="menu">
          <Link to="/favoritos" onClick={() => setOpen(false)}>★ {t("nav.favorites")}</Link>
          <button onClick={() => { setOpen(false); logout(); }}>{t("nav.logout")}</button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  const { t, lang, setLang } = useI18n();
  const onHome = useLocation().pathname === "/";
  return (
    <>
      <header>
        <Link to="/" className="brand">
          <Logo />
          <span>CubeFlow</span>
        </Link>
        <nav>
          <Link to="/entrenar/" className="icon-link" aria-label={t("nav.train")} title={t("nav.train")}>
            <TargetIcon />
          </Link>
          <Link to="/cronometro/" className="icon-link" aria-label={t("nav.timer")} title={t("nav.timer")}>
            <StopwatchIcon />
          </Link>
          {user ? (
            <UserMenu name={user.name} />
          ) : (
            <Link to="/login">{t("nav.login")}</Link>
          )}
          <div className="lang" role="group" aria-label={t("lang.label")}>
            {LANGS.map((l) => (
              <button key={l} className={l === lang ? "on" : ""} aria-pressed={l === lang} onClick={() => setLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </nav>
      </header>
      {onHome && <BackendNotice />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cubo/:id" element={<Puzzle />} />
          <Route path="/metodo/:id" element={<MethodPage />} />
          <Route path="/metodo/:id/:set" element={<MethodPage />} />
          <Route path="/caso/:id" element={<CasePage />} />
          <Route path="/favoritos" element={<Favorites />} />
          <Route path="/cronometro" element={<Timer />} />
          <Route path="/entrenar" element={<Train />} />
          <Route path="/login" element={<Login />} />
          <Route path="/aviso-legal" element={<LegalNotice />} />
          <Route path="/terminos" element={<Terms />} />
          <Route path="/privacidad" element={<Privacy />} />
          <Route path="/contacto" element={<Contact />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <nav aria-label={t("footer.label")}>
          <Link to="/aviso-legal/">{t("footer.legal")}</Link>
          <Link to="/terminos/">{t("footer.terms")}</Link>
          <Link to="/privacidad/">{t("footer.privacy")}</Link>
          <Link to="/contacto/">{t("footer.contact")}</Link>
        </nav>
        <span>© {new Date().getFullYear()} CubeFlow · {t("footer.rights")}</span>
      </footer>
    </>
  );
}
