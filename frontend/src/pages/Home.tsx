import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES, type Puzzle } from "../puzzles";
import { homeMeta, paths } from "../seo";
import { SOCIAL } from "../site";
import { useMeta } from "../useMeta";

// Logos de las redes sociales: siluetas de un solo color (el gris lo pone el CSS con currentColor)
function SocialLogo({ id }: { id: (typeof SOCIAL)[number]["id"] }) {
  const common = { width: 32, height: 32, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (id === "instagram")
    return (
      <svg {...common}>
        <g fill="none" stroke="currentColor" strokeWidth="2.1">
          <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.4" />
          <circle cx="12" cy="12" r="4.4" />
        </g>
        <circle cx="17.5" cy="6.5" r="1.35" fill="currentColor" />
      </svg>
    );
  if (id === "tiktok")
    return (
      <svg {...common}>
        <path fill="currentColor" d="M16.6 2c.3 2.6 1.9 4.3 4.4 4.5v3.4c-1.6.1-3.1-.4-4.4-1.3v6.3a6.1 6.1 0 1 1-6.1-6.1c.3 0 .6 0 1 .1v3.4a2.8 2.8 0 1 0 1.8 2.6V2h3.3Z" />
      </svg>
    );
  return (
    <svg {...common}>
      <path fill="currentColor" fillRule="evenodd" d="M5.6 4.6h12.8A4.6 4.6 0 0 1 23 9.2v5.6a4.6 4.6 0 0 1-4.6 4.6H5.6A4.6 4.6 0 0 1 1 14.8V9.2a4.6 4.6 0 0 1 4.6-4.6ZM9.8 8.6v6.8l5.9-3.4-5.9-3.4Z" />
    </svg>
  );
}

function Card({ p }: { p: Puzzle }) {
  const [hover, setHover] = useState(false);
  const { td } = useI18n();
  return (
    <Link
      to={paths.puzzle(p.id)}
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
  const i18n = useI18n();
  const { t } = i18n;
  useMeta(homeMeta(i18n));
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
