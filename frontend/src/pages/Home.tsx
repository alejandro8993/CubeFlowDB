import { useState } from "react";
import { Link } from "react-router-dom";
import PuzzlePreview from "../PuzzlePreview";
import { PUZZLES, type Puzzle } from "../puzzles";

function Card({ p }: { p: Puzzle }) {
  const [hover, setHover] = useState(false);
  return (
    <Link
      to={`/cubo/${p.id}`}
      className="card"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <PuzzlePreview id={p.id} hover={hover} />
      <h3>{p.name}</h3>
      <p>{p.description}</p>
    </Link>
  );
}

export default function Home() {
  return (
    <>
      <h1 className="title">Elige tu cubo</h1>
      <p className="muted">Selecciona un puzzle para aprender a resolverlo.</p>
      <div className="grid">
        {PUZZLES.map((p) => (
          <Card key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}
