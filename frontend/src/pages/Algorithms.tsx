import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import CubeViewer from "../CubeViewer";

interface Algo { id: string; name: string; category: string; moves: string; description: string }

export default function Algorithms() {
  const { user } = useAuth();
  const [algos, setAlgos] = useState<Algo[]>([]);
  const [sel, setSel] = useState<Algo | null>(null);
  const [runId, setRunId] = useState(0);
  const [learned, setLearned] = useState<string[]>([]);

  useEffect(() => {
    api<Algo[]>("/algorithms").then((a) => {
      setAlgos(a);
      setSel(a[0] ?? null);
    });
  }, []);

  useEffect(() => {
    if (user) api<string[]>("/progress").then(setLearned);
    else setLearned([]);
  }, [user]);

  const toggle = async (id: string) =>
    setLearned(await api<string[]>(`/progress/${id}`, { method: "POST" }));

  return (
    <div className="layout">
      <aside>
        {algos.map((a) => (
          <button
            key={a.id}
            className={"item" + (sel?.id === a.id ? " active" : "")}
            onClick={() => { setSel(a); setRunId(0); }}
          >
            <span>{a.name}</span>
            <small>{learned.includes(a.id) ? "✓ " : ""}{a.category}</small>
          </button>
        ))}
      </aside>
      <section>
        {sel && (
          <>
            <h2>{sel.name}</h2>
            <p>{sel.description}</p>
            <code>{sel.moves}</code>
            <CubeViewer alg={sel.moves} runId={runId} />
            <div className="row">
              <button onClick={() => setRunId((n) => n + 1)}>▶ Reproducir</button>
              {user && (
                <button onClick={() => toggle(sel.id)}>
                  {learned.includes(sel.id) ? "Quitar de aprendidos" : "Marcar como aprendido"}
                </button>
              )}
            </div>
            {!user && <p className="muted">Inicia sesión para guardar tu progreso.</p>}
          </>
        )}
      </section>
    </div>
  );
}