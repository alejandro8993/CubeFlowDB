import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES, type Puzzle } from "../puzzles";
import { SOCIAL } from "../site";

// Logos de las redes sociales, con sus colores
const TIKTOK_NOTE = "M16.6 3c.3 2.3 1.9 4 4.2 4.2v3.2c-1.6 0-3-.5-4.2-1.3v6.2a5.8 5.8 0 1 1-5.8-5.8c.3 0 .6 0 .9.1v3.3a2.6 2.6 0 1 0 1.7 2.4V3h3.2Z";

function SocialLogo({ id }: { id: (typeof SOCIAL)[number]["id"] }) {
  const common = { width: 44, height: 44, viewBox: "0 0 48 48", "aria-hidden": true } as const;
  if (id === "instagram")
    return (
      <svg {...common}>
        <defs>
          <radialGradient id="ig-grad" cx="0.3" cy="1.07" r="1.3">
            <stop offset="0" stopColor="#fdf497" />
            <stop offset="0.05" stopColor="#fdf497" />
            <stop offset="0.45" stopColor="#fd5949" />
            <stop offset="0.6" stopColor="#d6249f" />
            <stop offset="0.9" stopColor="#285aeb" />
          </radialGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#ig-grad)" />
        <g fill="none" stroke="#fff" strokeWidth="3.2">
          <rect x="11" y="11" width="26" height="26" rx="8" />
          <circle cx="24" cy="24" r="6.3" />
        </g>
        <circle cx="31.4" cy="16.6" r="1.9" fill="#fff" />
      </svg>
    );
  if (id === "tiktok")
    return (
      <svg {...common}>
        <rect width="48" height="48" rx="12" fill="#000" stroke="#333" />
        <g transform="translate(6.6 7.3) scale(1.35)">
          <path d={TIKTOK_NOTE} fill="#25f4ee" transform="translate(-0.9 -0.9)" />
          <path d={TIKTOK_NOTE} fill="#fe2c55" transform="translate(0.9 0.9)" />
          <path d={TIKTOK_NOTE} fill="#fff" />
        </g>
      </svg>
    );
  return (
    <svg {...common}>
      <rect x="2" y="9" width="44" height="30" rx="9" fill="#ff0000" />
      <path d="M20 16.5 32.5 24 20 31.5Z" fill="#fff" />
    </svg>
  );
}

function Card({ p }: { p: Puzzle }) {
  const [hover, setHover] = useState(false);
  const { td } = useI18n();
  return (
    <Link
      to={`/cubo/${p.id}`}
      className="card"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <PuzzlePreview id={p.id} hover={hover} />
      <h3>{p.name}</h3>
      <p>{td(p.description)}</p>
    </Link>
  );
}

export default function Home() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="title">{t("home.title")}</h1>
      <p className="muted">{t("home.sub")}</p>
      <div className="grid">
        {PUZZLES.map((p) => (
          <Card key={p.id} p={p} />
        ))}
      </div>
      <nav className="social" aria-label={t("home.social")}>
        {SOCIAL.map((s) => (
          <a key={s.id} href={s.url} target="_blank" rel="noreferrer" className="social-link" aria-label={`${s.name} @cubeflowdb`} title={`${s.name} · @cubeflowdb`}>
            <SocialLogo id={s.id} />
          </a>
        ))}
      </nav>
    </>
  );
}
