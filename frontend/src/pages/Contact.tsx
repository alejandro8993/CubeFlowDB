import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { useI18n } from "../i18n";
import { pageMeta } from "../seo";
import { useMeta } from "../useMeta";
import { CONTACT_ENDPOINT, SUPPORT_EMAIL } from "../site";

type State = "idle" | "sending" | "sent" | "error";

// Formulario de contacto: el mensaje llega por correo a SUPPORT_EMAIL (a través de FormSubmit) y se guarda
// en el servidor para el panel de administración. Basta con que llegue por uno de los dos caminos.
export default function Contact() {
  const { user } = useAuth();
  const i18n = useI18n();
  const { t } = i18n;
  useMeta(pageMeta(i18n, "contact"));
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [message, setMessage] = useState("");
  const [accept, setAccept] = useState(false);
  const [honey, setHoney] = useState(""); // campo oculto: si lo rellena alguien, es un robot
  const [state, setState] = useState<State>("idle");

  useEffect(() => { window.scrollTo(0, 0); }, []);
  // Con la sesión iniciada se rellenan el nombre y el correo (si aún están vacíos)
  useEffect(() => {
    if (!user) return;
    setName((v) => v || user.name);
    setEmail((v) => v || user.email);
  }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (honey) { setState("sent"); return; }
    setState("sending");
    const stored = api("/contact", { method: "POST", body: { name: name.trim(), email: email.trim(), message: message.trim() } });
    const mailed = (async () => {
      const r = await fetch(CONTACT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          _subject: `CubeFlowDB · ${name.trim()}`,
          _replyto: email.trim(),
          _template: "table",
          _honey: "",
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || String(data.success) !== "true") throw new Error(data.message || r.statusText);
    })();
    const results = await Promise.allSettled([stored, mailed]);
    if (results.some((x) => x.status === "fulfilled")) {
      setState("sent");
      setMessage("");
      setAccept(false);
    } else {
      setState("error");
    }
  };

  if (state === "sent") {
    return (
      <div className="contact">
        <h2>{t("contact.title")}</h2>
        <p className="contact-ok">{t("contact.sent")}</p>
        <button onClick={() => setState("idle")}>{t("contact.another")}</button>
      </div>
    );
  }

  return (
    <form className="contact" onSubmit={submit}>
      <h2>{t("contact.title")}</h2>
      <p className="muted">{t("contact.intro")}</p>
      <label>
        {t("contact.name")}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" required />
      </label>
      <label>
        {t("contact.email")}
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" required />
      </label>
      <label>
        {t("contact.message")}
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={8} maxLength={5000} required />
      </label>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={honey} onChange={(e) => setHoney(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} required />
        <span>{t("contact.accept")}<Link to="/privacidad/">{t("legal.privacyLink")}</Link></span>
      </label>
      {state === "error" && <p className="error">{t("contact.error", { email: SUPPORT_EMAIL })}</p>}
      <button type="submit" className="primary" disabled={state === "sending"}>
        {state === "sending" ? t("contact.sending") : t("contact.send")}
      </button>
      <p className="muted small">{t("contact.note", { email: SUPPORT_EMAIL })}</p>
    </form>
  );
}
