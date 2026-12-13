import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useAuth, type User } from "./AuthContext";
import { useBackendStatus } from "./backend";
import { LANGS, useI18n } from "./i18n";
import InstallButton from "./InstallButton";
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
import { trackPage } from "./track";

// El panel de administración solo lo abre el administrador: se carga aparte
const Admin = lazy(() => import("./pages/Admin"));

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

// Muñeco de "Entrar" (sin sesión iniciada)
function PersonIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
}

// Foto de perfil cuadrada o, si no hay, la primera letra del nombre
function Avatar({ name, src }: { name: string; src?: string | null }) {
  if (src) return <img className="avatar" src={src} alt="" />;
  return <span className="avatar" aria-hidden="true">{(Array.from(name.trim())[0] ?? "?").toUpperCase()}</span>;
}

// La foto elegida se recorta al cuadrado del centro y se reduce a 160x160 (unos 10-20 KB) antes de subirla
const AVATAR_SIZE = 160;
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#1f1f1f"; // Fondo para las imágenes con transparencia
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Logo() {
  return <img src="/favicon.svg" width={28} height={28} alt="" aria-hidden="true" />;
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

// Foto (o inicial) del usuario: al pulsarla se despliega el menú con su nombre, favoritos, foto y salida
function UserMenu({ user }: { user: User }) {
  const { logout, setAvatar } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const changeAvatar = async (avatar: string | null | Promise<string>) => {
    setBusy(true);
    try {
      await setAvatar(await avatar);
      setOpen(false);
    } catch {
      alert(t("avatar.error"));
    } finally {
      setBusy(false);
    }
  };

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
      <button className="user-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}
        aria-label={`${t("nav.account")}: ${user.name}`} title={user.name}>
        <Avatar name={user.name} src={user.avatar} />
      </button>
      {open && (
        <div className="menu">
          <div className="menu-user">
            <Avatar name={user.name} src={user.avatar} />
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <Link to="/favoritos/" onClick={() => setOpen(false)}>★ {t("nav.favorites")}</Link>
          {user.admin && <Link to="/admin/" onClick={() => setOpen(false)}>⚙ {t("nav.admin")}</Link>}
          <button disabled={busy} onClick={() => file.current?.click()}>
            {t(user.avatar ? "avatar.change" : "avatar.add")}
          </button>
          {user.avatar && (
            <button disabled={busy} onClick={() => changeAvatar(null)}>{t("avatar.remove")}</button>
          )}
          <button onClick={() => { setOpen(false); logout(); }}>{t("nav.logout")}</button>
        </div>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) changeAvatar(shrinkPhoto(f));
      }} />
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { pathname } = useLocation();
  const onHome = pathname === "/";
  useEffect(() => trackPage(pathname), [pathname]);
  return (
    <>
      <header>
        <Link to="/" className="brand">
          <Logo />
          <span>CubeFlowDB</span>
        </Link>
        <nav>
          <Link to="/entrenar/" className="icon-link" aria-label={t("nav.train")} title={t("nav.train")}>
            <TargetIcon />
          </Link>
          <Link to="/cronometro/" className="icon-link" aria-label={t("nav.timer")} title={t("nav.timer")}>
            <StopwatchIcon />
          </Link>
          <InstallButton />
          {user ? (
            <UserMenu user={user} />
          ) : (
            <Link to="/login/" className="icon-link" aria-label={t("nav.login")} title={t("nav.login")}>
              <PersonIcon />
            </Link>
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
          <Route path="/admin" element={<Suspense fallback={<p className="muted">{t("loading")}</p>}><Admin /></Suspense>} />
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
        <span>© {new Date().getFullYear()} CubeFlowDB · {t("footer.rights")}</span>
      </footer>
    </>
  );
}
