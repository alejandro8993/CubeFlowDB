// Botón "Instalar app" del encabezado (PWA). En Chrome, Edge y Android abre el diálogo de instalación
// del navegador; en iPhone/iPad (Safari no tiene ese diálogo) explica cómo añadirla desde Compartir.
// No aparece si la web ya se abre como app instalada ni en navegadores que no permiten instalarla.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "./i18n";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const standalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function DownloadIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

export default function InstallButton() {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (standalone()) return;
    setIos(isIOS());
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPromptEvent); };
    const onInstalled = () => { setPrompt(null); setIos(false); };
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    return () => {
      removeEventListener("beforeinstallprompt", onPrompt);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // La explicación de iPhone se cierra al pulsar fuera o con Escape
  useEffect(() => {
    if (!help) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setHelp(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setHelp(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [help]);

  if (!prompt && !ios) return null;

  const install = async () => {
    if (!prompt) { setHelp(!help); return; }
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null); // El mismo aviso solo se puede usar una vez
  };

  return (
    <div className="user-menu" ref={box}>
      <button className="icon-link install-btn" onClick={install} aria-label={t("install.button")} title={t("install.button")}
        aria-expanded={prompt ? undefined : help}>
        <DownloadIcon />
      </button>
      {help && (
        <div className="menu install-help" role="dialog" aria-label={t("install.button")}>
          <p>{t("install.ios")}</p>
        </div>
      )}
    </div>
  );
}
