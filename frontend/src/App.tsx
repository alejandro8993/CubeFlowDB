import { Link, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { LANGS, useI18n } from "./i18n";
import CasePage from "./pages/CasePage";
import Favorites from "./pages/Favorites";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MethodPage from "./pages/MethodPage";
import Puzzle from "./pages/Puzzle";
import Timer from "./pages/Timer";
import Train from "./pages/Train";

// Icono del cronómetro del encabezado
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

export default function App() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  return (
    <>
      <header>
        <Link to="/" className="brand">
          <Logo />
          <span>CubeFlow</span>
        </Link>
        <nav>
          <Link to="/entrenar">{t("nav.train")}</Link>
          <Link to="/favoritos">{t("nav.favorites")}</Link>
          <Link to="/cronometro" className="icon-link" aria-label={t("nav.timer")} title={t("nav.timer")}>
            <StopwatchIcon />
          </Link>
          {user ? (
            <>
              <span>{user.name}</span>
              <button onClick={logout}>{t("nav.logout")}</button>
            </>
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
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cubo/:id" element={<Puzzle />} />
          <Route path="/metodo/:id" element={<MethodPage />} />
          <Route path="/caso/:id" element={<CasePage />} />
          <Route path="/favoritos" element={<Favorites />} />
          <Route path="/cronometro" element={<Timer />} />
          <Route path="/entrenar" element={<Train />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </>
  );
}
