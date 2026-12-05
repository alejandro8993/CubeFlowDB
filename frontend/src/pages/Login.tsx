import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useI18n } from "../i18n";
import { pageMeta } from "../seo";
import { useMeta } from "../useMeta";

export default function Login() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const i18n = useI18n();
  const { t, td } = i18n;
  useMeta(pageMeta(i18n, "login"));
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (mode === "login") await login(email, password);
      else await register(name, email, password);
      nav(-1);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
    }
  };

  return (
    <form className="auth" onSubmit={submit}>
      <h2>{mode === "login" ? t("login.title") : t("register.title")}</h2>
      {mode === "register" && (
        <input placeholder={t("form.name")} value={name} onChange={(e) => setName(e.target.value)} required />
      )}
      <input type="email" placeholder={t("form.email")} value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder={t("form.password")} minLength={8} value={password}
             onChange={(e) => setPassword(e.target.value)} required />
      {mode === "register" && (
        <p className="muted small">
          {t("register.accept")}<Link to="/terminos/">{t("legal.termsLink")}</Link>{t("register.and")}<Link to="/privacidad/">{t("legal.privacyLink")}</Link>.
        </p>
      )}
      {error && <p className="error">{td(error)}</p>}
      <button type="submit" className="primary">{mode === "login" ? t("login.submit") : t("register.submit")}</button>
      <button type="button" className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
        {mode === "login" ? t("login.toRegister") : t("register.toLogin")}
      </button>
    </form>
  );
}
