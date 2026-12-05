"""Publica el contenido fijo de la web (métodos, pasos, casos y algoritmos) como archivos JSON estáticos
con la misma forma que las respuestas del servidor, pero sin votos ni datos de usuarios. La web los carga
al instante desde GitHub Pages y después pide al servidor solo lo que cambia: votos, algoritmos añadidos
por los usuarios y tus favoritos.

    python backend/export_static.py frontend/public/data

Se ejecuta en cada despliegue (.github/workflows/deploy.yml); en local, con `npm run data` en frontend/.
"""
import json
import sys
from pathlib import Path

from catalog import CASES, CASES_BY_SET, METHODS, PUZZLE_IDS, SETS, case_info, method_info, set_info, train_info

FOLDERS = ("puzzles", "methods", "sets", "cases", "train")


def write(path: Path, obj) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main(out: Path) -> None:
    for name in FOLDERS:  # solo se borran los .json que genera este script
        (out / name).mkdir(parents=True, exist_ok=True)
        for old in (out / name).glob("*.json"):
            old.unlink()
    for puzzle in sorted(PUZZLE_IDS | {m["puzzle"] for m in METHODS}):
        write(out / "puzzles" / f"{puzzle}.json", [method_info(m) for m in METHODS if m["puzzle"] == puzzle])
    for m in METHODS:
        write(out / "methods" / f"{m['id']}.json", method_info(m))
    # Pasos y entrenamiento: todos los casos del paso (la web filtra por grupos)
    for sid, s in SETS.items():
        cases = CASES_BY_SET.get(sid, [])
        write(out / "sets" / f"{sid}.json", set_info(s, cases, {}))
        write(out / "train" / f"{sid}.json", train_info(s, cases, {}))
    for cid, c in CASES.items():
        write(out / "cases" / f"{cid}.json", case_info(c, {}))
    print(f"{len(CASES)} casos, {len(SETS)} pasos y {len(METHODS)} métodos en {out}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Uso: python export_static.py <carpeta de salida>")
    main(Path(sys.argv[1]))
