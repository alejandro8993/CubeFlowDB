"""Publica el contenido fijo de la web (métodos, pasos, casos y algoritmos) como archivos JSON estáticos
con la misma forma que las respuestas del servidor, pero sin votos ni datos de usuarios. La web los carga
al instante desde GitHub Pages y después pide al servidor solo lo que cambia: votos, algoritmos añadidos
por los usuarios y tus favoritos.

    python backend/export_static.py frontend/public/data

Se ejecuta en cada despliegue (.github/workflows/deploy.yml); en local, con `npm run data` en frontend/.
Si está la variable API_URL (la dirección del servidor), aplica también los cambios del administrador:
algoritmos quitados, oficiales y editados, y textos editados (con sus traducciones en texts.json). Si el
servidor no responde, sigue sin ellos.
"""
import json
import os
import sys
import urllib.request
from pathlib import Path

from catalog import (CASES, CASES_BY_SET, EDITS, HIDDEN, METHODS, PUZZLE_IDS, SETS, case_info, method_info, set_info,
                     set_text, train_info)

FOLDERS = ("puzzles", "methods", "sets", "cases", "train")


def write(path: Path, obj) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def admin_changes() -> tuple[dict[str, list[dict]], dict[str, str]]:
    """Aplica los cambios del administrador a la base de datos; devuelve los algoritmos oficiales por caso
    y las traducciones al inglés de los textos editados."""
    api = os.environ.get("API_URL", "").rstrip("/")
    if not api:
        return {}, {}
    try:
        with urllib.request.urlopen(f"{api}/api/catalog-changes", timeout=60) as r:
            data = json.load(r)
    except Exception as e:
        print(f"AVISO: sin los cambios del administrador ({e})")
        return {}, {}
    HIDDEN.update(data["removed"])
    for e in data.get("edited", []):
        EDITS[e["id"]] = {k: e[k] for k in ("moves", "pre", "post")}
    translations = {}
    for t in data.get("texts", []):
        if set_text(t["kind"], t["item_id"], t["field"], t["es"]) and t.get("en"):
            translations[t["es"]] = t["en"]
    extras: dict[str, list[dict]] = {}
    for a in data["official"]:
        if a["case_id"] in CASES:
            extras.setdefault(a["case_id"], []).append({**a, "official": True})
    print(f"Cambios del administrador: {len(data['removed'])} quitados, {len(data['official'])} oficiales, "
          f"{len(data.get('edited', []))} editados y {len(data.get('texts', []))} textos")
    return extras, translations


def main(out: Path) -> None:
    extras, translations = admin_changes()
    out.mkdir(parents=True, exist_ok=True)
    write(out / "texts.json", translations)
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
        write(out / "sets" / f"{sid}.json", set_info(s, cases, {}, extras=extras))
        write(out / "train" / f"{sid}.json", train_info(s, cases, {}, extras=extras))
    for cid, c in CASES.items():
        write(out / "cases" / f"{cid}.json", case_info(c, {}, extras.get(cid, ())))
    print(f"{len(CASES)} casos, {len(SETS)} pasos y {len(METHODS)} métodos en {out}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Uso: python export_static.py <carpeta de salida>")
    main(Path(sys.argv[1]))
