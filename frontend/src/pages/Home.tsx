import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES, type Puzzle } from "../puzzles";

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
      <Link to="/entrenar" className="home-banner">
        <span className="home-banner-icon" aria-hidden="true">🎯</span>
        <span>
          <strong>{t("home.train")}</strong>
          <small>{t("home.trainSub")}</small>
        </span>
      </Link>
      <h1 className="title">{t("home.title")}</h1>
      <p className="muted">{t("home.sub")}</p>
      <div className="grid">
        {PUZZLES.map((p) => (
          <Card key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}
