import asyncio
import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

import bcrypt
import jwt
from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

import cube

SECRET = os.environ["JWT_SECRET"]
client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ.get("DB_NAME", "cubeflow")]

# ---------- Base de datos de algoritmos (fija, se lee del JSON) ----------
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

async def create_indexes():
    try:
        await db.users.create_index("email", unique=True)
        await db.votes.create_index([("user_id", 1), ("alg_id", 1)], unique=True)
        await db.votes.create_index("set_id")
        await db.votes.create_index("case_id")
        await db.favorites.create_index([("user_id", 1), ("case_id", 1)], unique=True)
        await db.times.create_index([("user_id", 1), ("puzzle", 1), ("d", 1)])
        await db.algs.create_index("id", unique=True)
        await db.algs.create_index("case_id")
        await db.algs.create_index("set_id")
        print("MongoDB conectado e índices listos", flush=True)
    except Exception as e:
        print("ERROR conectando con MongoDB:", e, flush=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    asyncio.create_task(create_indexes())  # no bloquea el arranque
    yield

app = FastAPI(title="CubeFlow API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)
api = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)


# ---------- Usuarios ----------
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class FavoriteIn(BaseModel):
    alg_id: str | None = None


def make_token(uid: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=7)
    return jwt.encode({"sub": uid, "exp": exp}, SECRET, algorithm="HS256")


async def optional_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not cred:
        return None
    try:
        uid = jwt.decode(cred.credentials, SECRET, algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        return None
    return await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})


async def current_user(user: dict | None = Depends(optional_user)):
    if not user:
        raise HTTPException(401, "Inicia sesión para hacer esto")
    return user


def public(u: dict) -> dict:
    return {"id": u["id"], "email": u["email"], "name": u["name"]}


@api.get("/health")
async def health():
    return {"ok": True}

@api.get("/health/db")
async def health_db():
    try:
        await client.admin.command("ping")
        return {"db": "ok"}
    except Exception as e:
        return {"db": "error", "detail": str(e)[:300]}

@api.post("/auth/register")
async def register(data: RegisterIn):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(409, "Ese email ya está registrado")
    user = {
        "id": str(uuid.uuid4()),
        "name": data.name,
        "email": email,
        "password_hash": bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode(),
    }
    await db.users.insert_one(user.copy())
    return {"token": make_token(user["id"]), "user": public(user)}


@api.post("/auth/login")
async def login(data: LoginIn):
    user = await db.users.find_one({"email": data.email.lower()}, {"_id": 0})
    if not user or not bcrypt.checkpw(data.password.encode(), user["password_hash"].encode()):
        raise HTTPException(401, "Email o contraseña incorrectos")
    return {"token": make_token(user["id"]), "user": public(user)}


@api.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return public(user)


# ---------- Algoritmos, votos y favoritos ----------
# Cada caso tiene los algoritmos de la base de datos (de más a menos usado) y los que añaden los
# usuarios (colección "algs"), sin límite. Se ordenan por votos y, a igualdad, primero los de la
# base de datos en su orden y después los de los usuarios, del más antiguo al más nuevo.
BIG_SET = 600  # los grupos de casos más grandes (1LLL) se piden por subgrupos
NXN = {"2x2", "3x3", "4x4", "5x5"}
ALG_FIELDS = {"_id": 0, "id": 1, "case_id": 1, "moves": 1, "pre": 1, "post": 1, "user_id": 1, "at": 1}


def shown(a: dict) -> dict:
    """Algoritmo de un usuario tal como se enseña: en los cubos NxN, con los triggers entre paréntesis
    (los guardados antes de que se hiciera al añadirlos)."""
    c = CASES.get(a.get("case_id"))
    if c and SETS[c["set"]]["puzzle"] in NXN:
        a["moves"] = cube.triggers(a["moves"])
    return a


class AlgIn(BaseModel):
    moves: str = Field(min_length=1, max_length=300)


async def vote_counts(**match) -> dict[str, int]:
    rows = await db.votes.aggregate([
        {"$match": match},
        {"$group": {"_id": "$alg_id", "n": {"$sum": 1}}},
    ]).to_list(None)
    return {r["_id"]: r["n"] for r in rows}


async def user_algs(**match) -> dict[str, list[dict]]:
    """Algoritmos añadidos por los usuarios, por caso y del más antiguo al más nuevo."""
    out: dict[str, list[dict]] = {}
    async for a in db.algs.find(match, ALG_FIELDS).sort("at", 1):
        out.setdefault(a["case_id"], []).append(shown(a))
    return out


async def find_alg(alg_id: str) -> tuple[dict | None, dict | None]:
    """(caso, algoritmo) de la base de datos o de los usuarios."""
    cid = ALG_CASE.get(alg_id)
    if cid:
        c = CASES[cid]
        return c, next(a for a in c["algs"] if a["id"] == alg_id)
    a = await db.algs.find_one({"id": alg_id}, ALG_FIELDS)
    if a and a["case_id"] in CASES:
        return CASES[a["case_id"]], shown(a)
    return None, None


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


async def user_favs(user: dict | None, set_id: str) -> dict[str, str]:
    favs = {}
    if user:
        async for f in db.favorites.find({"user_id": user["id"], "set_id": set_id}):
            favs[f["case_id"]] = f["alg_id"]
    return favs


def method_info(m: dict) -> dict:
    sets = [{k: SETS[s][k] for k in ("id", "name", "description", "count", "groups")} for s in m["sets"]]
    alone = sum(1 for x in METHODS if x["puzzle"] == m["puzzle"]) == 1  # único método del cubo
    return {**{k: m[k] for k in ("id", "name", "description", "puzzle")}, "sets": sets, "alone": alone}


@api.get("/puzzles/{puzzle}")
async def puzzle_methods(puzzle: str):
    return [method_info(m) for m in METHODS if m["puzzle"] == puzzle]


@api.get("/methods/{method_id}")
async def method_detail(method_id: str):
    m = next((m for m in METHODS if m["id"] == method_id), None)
    if not m:
        raise HTTPException(404, "Método no encontrado")
    return method_info(m)


@api.get("/sets/{set_id}")
async def set_detail(set_id: str, group: str | None = None, user: dict | None = Depends(optional_user)):
    s = SETS.get(set_id)
    if not s:
        raise HTTPException(404, "Grupo de casos no encontrado")
    cases = [c for c in CASES_BY_SET.get(set_id, []) if not group or c["group"] == group]
    counts = await vote_counts(set_id=set_id)
    extras = await user_algs(set_id=set_id)
    favs = await user_favs(user, set_id)
    return {"set": s, "cases": [summary(c, counts, favs.get(c["id"]), extras.get(c["id"], ())) for c in cases]}


@api.get("/cases/{case_id}")
async def case_detail(case_id: str, user: dict | None = Depends(optional_user)):
    c = CASES.get(case_id)
    if not c:
        raise HTTPException(404, "Caso no encontrado")
    counts = await vote_counts(case_id=case_id)
    extra = (await user_algs(case_id=case_id)).get(case_id, [])
    voted, fav = set(), None
    if user:
        async for v in db.votes.find({"user_id": user["id"], "case_id": case_id}):
            voted.add(v["alg_id"])
        f = await db.favorites.find_one({"user_id": user["id"], "case_id": case_id})
        fav = f and f["alg_id"]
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


def _same_key(puzzle: str, pre: str, moves: str) -> str:
    """Para no repetir algoritmos: los movimientos sin paréntesis ni espacios de más."""
    text = f"{pre} {moves}"
    return "".join(text.split()) if puzzle == "square-1" else cube.normalize(text)


@api.post("/cases/{case_id}/algs")
async def add_alg(case_id: str, data: AlgIn, user: dict = Depends(current_user)):
    c = CASES.get(case_id)
    if not c:
        raise HTTPException(404, "Caso no encontrado")
    puzzle = SETS[c["set"]]["puzzle"]
    extra = await db.algs.find({"case_id": case_id}, ALG_FIELDS).to_list(None)
    try:
        if puzzle in NXN:
            moves = cube.triggers(cube.normalize(data.moves))
            refs = tuple(" ".join(x for x in (a["pre"], a["moves"], a["post"]) if x) for a in c["algs"])
            pre = await asyncio.to_thread(cube.find_pre, int(puzzle[0]), c["setup"], moves, c["mask"], refs)
            if pre is None:
                raise HTTPException(400, "Ese algoritmo no resuelve este caso")
        else:
            # Pyraminx, Skewb, Megaminx y Square-1: el navegador ya ha comprobado que resuelve el caso
            moves, pre = cube.normalize_other(puzzle, data.moves), ""
    except cube.BadAlg as e:
        raise HTTPException(400, str(e))
    key = _same_key(puzzle, pre, moves)
    if any(_same_key(puzzle, a["pre"], a["moves"]) == key for a in [*c["algs"], *extra]):
        raise HTTPException(409, "Ese algoritmo ya está en este caso")
    doc = {
        "id": f"{case_id}.u{uuid.uuid4().hex[:10]}", "case_id": case_id, "set_id": c["set"],
        "moves": moves, "pre": pre, "post": "", "user_id": user["id"], "at": datetime.now(timezone.utc),
    }
    await db.algs.insert_one(doc.copy())
    return {**public_alg(doc, user), "votes": 0, "voted": False}


@api.delete("/algs/{alg_id}")
async def delete_alg(alg_id: str, user: dict = Depends(current_user)):
    a = await db.algs.find_one({"id": alg_id}, ALG_FIELDS)
    if not a:
        raise HTTPException(404, "Algoritmo no encontrado")
    if a["user_id"] != user["id"]:
        raise HTTPException(403, "Solo puedes borrar los algoritmos que has añadido tú")
    await db.algs.delete_one({"id": alg_id})
    await db.votes.delete_many({"alg_id": alg_id})
    await db.favorites.delete_many({"alg_id": alg_id})
    return {"deleted": alg_id}


@api.post("/algs/{alg_id}/vote")
async def toggle_vote(alg_id: str, user: dict = Depends(current_user)):
    c, a = await find_alg(alg_id)
    if not a:
        raise HTTPException(404, "Algoritmo no encontrado")
    q = {"user_id": user["id"], "alg_id": alg_id}
    if await db.votes.find_one(q):
        await db.votes.delete_one(q)
        voted = False
    else:
        await db.votes.insert_one({**q, "case_id": c["id"], "set_id": c["set"], "at": datetime.now(timezone.utc)})
        voted = True
    return {"voted": voted, "votes": await db.votes.count_documents({"alg_id": alg_id})}


@api.put("/cases/{case_id}/favorite")
async def set_favorite(case_id: str, data: FavoriteIn, user: dict = Depends(current_user)):
    c = CASES.get(case_id)
    if not c:
        raise HTTPException(404, "Caso no encontrado")
    q = {"user_id": user["id"], "case_id": case_id}
    if data.alg_id is None:
        await db.favorites.delete_one(q)
        return {"favorite": None}
    owner, _ = await find_alg(data.alg_id)
    if not owner or owner["id"] != case_id:
        raise HTTPException(400, "Ese algoritmo no es de este caso")
    await db.favorites.update_one(q, {"$set": {"alg_id": data.alg_id, "set_id": c["set"]}}, upsert=True)
    return {"favorite": data.alg_id}


async def algs_by_id(ids) -> dict[str, dict]:
    """Algoritmos de los usuarios con esos ids (los de la base de datos no hace falta buscarlos)."""
    ids = [i for i in set(ids) if i not in ALG_CASE]
    return {a["id"]: shown(a) async for a in db.algs.find({"id": {"$in": ids}}, ALG_FIELDS)} if ids else {}


@api.get("/favorites")
async def favorites(user: dict = Depends(current_user)):
    favs = await db.favorites.find({"user_id": user["id"]}).to_list(None)
    extra = await algs_by_id(f["alg_id"] for f in favs)
    out = []
    for f in favs:
        c = CASES.get(f["case_id"])
        if not c:
            continue
        alg = next((a for a in c["algs"] if a["id"] == f["alg_id"]), None) or extra.get(f["alg_id"])
        if not alg:  # el algoritmo se quitó
            continue
        method = next((m for m in METHODS if c["set"] in m["sets"]), None)
        mine = [alg] if alg["id"] in extra else []
        out.append({"case": summary(c, {}, f["alg_id"], mine), "set": SETS[c["set"]]["name"],
                    "puzzle": SETS[c["set"]]["puzzle"], "method": method["name"] if method else "",
                    "order": CASE_ORDER[c["id"]], "alg": public_alg(alg, user)})
    out.sort(key=lambda x: x["order"])
    return out


@api.get("/top")
async def most_voted(set_id: str | None = None, limit: int = 30):
    match = {"set_id": set_id} if set_id else {}
    rows = await db.votes.aggregate([
        {"$match": match},
        {"$group": {"_id": "$alg_id", "n": {"$sum": 1}}},
        {"$sort": {"n": -1}},
        {"$limit": min(limit, 100)},
    ]).to_list(None)
    extra = await algs_by_id(r["_id"] for r in rows)
    out = []
    for r in rows:
        alg = extra.get(r["_id"])
        c = CASES.get(alg["case_id"] if alg else ALG_CASE.get(r["_id"], ""))
        if not c:
            continue
        alg = alg or next(a for a in c["algs"] if a["id"] == r["_id"])
        out.append({"case": summary(c, {}), "set": SETS[c["set"]]["name"], "alg": public_alg(alg), "votes": r["n"]})
    return out


# ---------- Modo entrenamiento ----------
# Casos de un paso (o de algunos de sus grupos) con lo necesario para practicarlos: la mezcla que
# crea el caso y el algoritmo que se enseña al final (tu favorito o, si no, el más votado).
@api.get("/train/{set_id}")
async def train(set_id: str, group: list[str] = Query(default=[]), user: dict | None = Depends(optional_user)):
    s = SETS.get(set_id)
    if not s:
        raise HTTPException(404, "Grupo de casos no encontrado")
    groups = set(group)
    cases = [c for c in CASES_BY_SET.get(set_id, []) if not groups or c["group"] in groups]
    if len(cases) > BIG_SET * 2 or (not groups and s["count"] > BIG_SET):
        raise HTTPException(400, "Hay demasiados casos: elige menos grupos")
    counts = await vote_counts(set_id=set_id)
    extras = await user_algs(set_id=set_id)
    favs = await user_favs(user, set_id)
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


# ---------- Cronómetro: tiempos de cada usuario ----------
# Solo se puede cambiar (+2 / DNF) o borrar el último tiempo de cada puzzle.
PUZZLE_IDS = {"2x2", "3x3", "4x4", "5x5", "pyraminx", "megaminx", "skewb", "square-1"}
DAY_MS = 24 * 3600 * 1000


class SolveIn(BaseModel):
    t: int = Field(gt=0, lt=DAY_MS)          # milisegundos
    p: Literal[0, 2000, -1] = 0               # 2000 = +2, -1 = DNF
    s: str = Field(default="", max_length=2000)  # mezcla


class ImportSolve(SolveIn):
    d: int = Field(gt=0)                      # cuándo se hizo (ms desde 1970)


class ImportIn(BaseModel):
    times: list[ImportSolve] = Field(max_length=5000)


class PenaltyIn(BaseModel):
    p: Literal[0, 2000, -1]


def now_ms() -> int:
    return int(datetime.now(timezone.utc).timestamp() * 1000)


def check_puzzle(puzzle: str):
    if puzzle not in PUZZLE_IDS:
        raise HTTPException(404, "Puzzle no encontrado")


SOLVE_FIELDS = {"_id": 0, "id": 1, "t": 1, "p": 1, "s": 1, "d": 1}


async def last_solve(user: dict, puzzle: str):
    rows = await db.times.find({"user_id": user["id"], "puzzle": puzzle}, SOLVE_FIELDS).sort("d", -1).limit(1).to_list(1)
    if not rows:
        raise HTTPException(404, "No hay tiempos")
    return rows[0]


@api.get("/times/{puzzle}")
async def list_times(puzzle: str, user: dict = Depends(current_user)):
    check_puzzle(puzzle)
    return await db.times.find({"user_id": user["id"], "puzzle": puzzle}, SOLVE_FIELDS).sort("d", 1).to_list(20000)


@api.post("/times/{puzzle}")
async def add_time(puzzle: str, data: SolveIn, user: dict = Depends(current_user)):
    check_puzzle(puzzle)
    # "d" siempre crece, para que el último tiempo sea siempre uno solo
    prev = await db.times.find({"user_id": user["id"], "puzzle": puzzle}, {"_id": 0, "d": 1}).sort("d", -1).limit(1).to_list(1)
    d = max(now_ms(), prev[0]["d"] + 1) if prev else now_ms()
    solve = {"id": str(uuid.uuid4()), **data.model_dump(), "d": d}
    await db.times.insert_one({**solve, "user_id": user["id"], "puzzle": puzzle})
    return solve


@api.put("/times/{puzzle}/last")
async def penalize_last(puzzle: str, data: PenaltyIn, user: dict = Depends(current_user)):
    check_puzzle(puzzle)
    last = await last_solve(user, puzzle)
    await db.times.update_one({"id": last["id"], "user_id": user["id"]}, {"$set": {"p": data.p}})
    return {**last, "p": data.p}


@api.delete("/times/{puzzle}/last")
async def delete_last(puzzle: str, user: dict = Depends(current_user)):
    check_puzzle(puzzle)
    last = await last_solve(user, puzzle)
    await db.times.delete_one({"id": last["id"], "user_id": user["id"]})
    return {"deleted": last["id"]}


@api.delete("/times/{puzzle}")
async def delete_all_times(puzzle: str, user: dict = Depends(current_user)):
    """Borra todos los tiempos del usuario en ese puzzle."""
    check_puzzle(puzzle)
    r = await db.times.delete_many({"user_id": user["id"], "puzzle": puzzle})
    return {"deleted": r.deleted_count}


@api.post("/times/{puzzle}/import")
async def import_times(puzzle: str, data: ImportIn, user: dict = Depends(current_user)):
    """Pasa al perfil los tiempos que se guardaban antes en el navegador."""
    check_puzzle(puzzle)
    limit = now_ms()
    docs = [{"id": str(uuid.uuid4()), "user_id": user["id"], "puzzle": puzzle,
             **x.model_dump(), "d": min(x.d, limit)} for x in data.times]
    if docs:
        await db.times.insert_many(docs)
    return {"imported": len(docs)}


app.include_router(api)
