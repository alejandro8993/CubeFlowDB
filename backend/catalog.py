# Base de datos de algoritmos (fija, se lee del JSON) y la forma en que se enseña.
# La usan el servidor (server.py) y export_static.py, que publica este contenido como archivos estáticos
# junto a la web: así se ve al instante aunque el servidor esté dormido, y del servidor solo hacen falta
# los votos, los algoritmos que añaden los usuarios y los favoritos.
import json
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "algorithms.json").read_text(encoding="utf-8"))
METHODS = DATA["methods"]
SETS = {s["id"]: s for s in DATA["sets"]}
CASES = {c["id"]: c for c in DATA["cases"]}
CASES_BY_SET: dict[str, list[dict]] = {}
for c in DATA["cases"]:
    CASES_BY_SET.setdefault(c["set"], []).append(c)
ALG_CASE = {a["id"]: c["id"] for c in DATA["cases"] for a in c["algs"]}
# Orden de los casos: método → paso → caso (para listar y exportar favoritos)
_SET_POS = {s: (mi, si) for mi, m in enumerate(METHODS) for si, s in enumerate(m["sets"])}
CASE_ORDER = {c["id"]: (*_SET_POS.get(c["set"], (99, 99)), i) for i, c in enumerate(DATA["cases"])}
PUZZLE_IDS = {"2x2", "3x3", "4x4", "5x5", "pyraminx", "megaminx", "skewb", "square-1"}
BIG_SET = 600  # los grupos de casos más grandes (1LLL) se piden al servidor por subgrupos


# Cada caso tiene los algoritmos de la base de datos (de más a menos usado) y los que añaden los
# usuarios, sin límite. Se ordenan por votos y, a igualdad, primero los de la base de datos en su orden
# y después los de los usuarios, del más antiguo al más nuevo.
def public_alg(a: dict, user: dict | None = None) -> dict:
    out = {"id": a["id"], "moves": a["moves"], "pre": a["pre"], "post": a["post"]}
    if "user_id" in a:  # añadido por un usuario (no se dice quién; solo si es tuyo)
        out["added"] = True
        out["mine"] = bool(user and a["user_id"] == user["id"])
    return out


def ranked(case: dict, counts: dict[str, int], extra=()) -> list[dict]:
    """Algoritmos ordenados por votos; a igualdad, por su posición (base de datos y después usuarios)."""
    algs = [dict(a, votes=counts.get(a["id"], 0), rank=i) for i, a in enumerate([*case["algs"], *extra])]
    return sorted(algs, key=lambda a: (-a["votes"], a["rank"]))


def summary(case: dict, counts: dict[str, int], fav_alg: str | None = None, extra=()) -> dict:
    algs = ranked(case, counts, extra)
    fav = next((a for a in algs if a["id"] == fav_alg), None)
    top = algs[0] if algs else None
    return {
        "id": case["id"], "name": case["name"], "group": case["group"], "diagram": case["diagram"],
        "top": top and {"id": top["id"], "moves": top["moves"], "pre": top["pre"], "votes": top["votes"]},
        "favorite": fav and {"id": fav["id"], "moves": fav["moves"], "pre": fav["pre"]},
        "nalgs": len(algs),
    }


def method_info(m: dict) -> dict:
    sets = [{k: SETS[s][k] for k in ("id", "name", "description", "count", "groups")} for s in m["sets"]]
    alone = sum(1 for x in METHODS if x["puzzle"] == m["puzzle"]) == 1  # único método del cubo
    return {**{k: m[k] for k in ("id", "name", "description", "puzzle")}, "sets": sets, "alone": alone}


def set_info(s: dict, cases: list[dict], counts: dict[str, int], favs: dict[str, str] | None = None,
             extras: dict[str, list[dict]] | None = None) -> dict:
    favs, extras = favs or {}, extras or {}
    return {"set": s, "cases": [summary(c, counts, favs.get(c["id"]), extras.get(c["id"], ())) for c in cases]}


def case_info(c: dict, counts: dict[str, int], extra=(), user: dict | None = None,
              voted: set[str] = frozenset(), fav: str | None = None) -> dict:
    siblings = CASES_BY_SET[c["set"]]
    i = siblings.index(c)
    return {
        **{k: c[k] for k in ("id", "name", "group", "description", "setup", "n", "mask", "diagram")},
        "set": {k: SETS[c["set"]][k] for k in ("id", "name", "puzzle", "method")},
        "algs": [{**public_alg(a, user), "votes": a["votes"], "voted": a["id"] in voted} for a in ranked(c, counts, extra)],
        "favorite": fav,
        "prev": siblings[i - 1]["id"] if i > 0 else None,
        "next": siblings[i + 1]["id"] if i + 1 < len(siblings) else None,
    }


def train_info(s: dict, cases: list[dict], counts: dict[str, int], favs: dict[str, str] | None = None,
               extras: dict[str, list[dict]] | None = None) -> dict:
    """Casos de un paso con lo necesario para practicarlos: la mezcla que crea el caso y el algoritmo
    que se enseña al final (tu favorito o, si no, el más votado)."""
    favs, extras = favs or {}, extras or {}
    out = []
    for c in cases:
        algs = ranked(c, counts, extras.get(c["id"], ()))
        fav = next((a for a in algs if a["id"] == favs.get(c["id"])), None)
        a = fav or (algs[0] if algs else None)
        out.append({
            **{k: c[k] for k in ("id", "name", "group", "diagram", "setup", "n", "mask")},
            "alg": a and {k: a[k] for k in ("id", "moves", "pre", "post")},
            "favorite": fav is not None,
        })
    return {"set": {k: s[k] for k in ("id", "name", "puzzle", "method", "count", "groups")}, "cases": out}
