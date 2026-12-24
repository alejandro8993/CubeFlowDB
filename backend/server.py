import asyncio
import json
import os
import re
import urllib.error
import urllib.request
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo

import bcrypt
import jwt
from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

import cube
from catalog import (ALG_CASE, BIG_SET, CASE_ORDER, CASES, CASES_BY_SET, EDITS, HIDDEN, METHOD_BY_ID, METHODS, PUZZLE_IDS, SETS,
                     TEXT_FIELDS, TEXT_KINDS, case_info, catalog_algs, method_info, original_text, public_alg,
                     reset_text, set_info, set_text, summary, text_target, train_info)

SECRET = os.environ["JWT_SECRET"]
client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ.get("DB_NAME", "cubeflow")]
# Administradores: los usuarios con estos emails (variable de entorno, separados por comas)
ADMIN_EMAILS = {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}
# Cuentas de administrador: sus votos, favoritos y tiempos se guardan para su uso, pero no cuentan
# en ningún contador ni en las estadísticas, y sus visitas no se apuntan
ADMIN_IDS: set[str] = set()


def not_admin(match: dict | None = None) -> dict:
    """Filtro para contar solo lo de los usuarios, sin lo de los administradores."""
    m = dict(match or {})
    if ADMIN_IDS:
        m["user_id"] = {"$nin": sorted(ADMIN_IDS)}
    return m
BANNED: set[str] = set()              # usuarios bloqueados por el administrador (ids)
TRANSLATIONS: dict[str, str] = {}     # textos editados: español → inglés (la web traduce con esto)

# La base de datos de algoritmos (fija) está en catalog.py; MongoDB guarda usuarios, votos,
# favoritos, algoritmos añadidos y tiempos.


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
        await db.algs.create_index("at")
        await db.removed_algs.create_index("id", unique=True)
        await db.stats_pages.create_index([("day", 1), ("path", 1)], unique=True)
        await db.messages.create_index("at")
        await load_admin_changes()
        if ADMIN_EMAILS:
            ADMIN_IDS.update([u["id"] async for u in db.users.find({"email": {"$in": sorted(ADMIN_EMAILS)}}, {"_id": 0, "id": 1})])
        print("MongoDB conectado e índices listos", flush=True)
    except Exception as e:
        print("ERROR conectando con MongoDB:", e, flush=True)


async def load_admin_changes():
    """Los cambios del administrador, en memoria: algoritmos quitados y editados, textos y bloqueados."""
    HIDDEN.update([r["id"] async for r in db.removed_algs.find({}, {"_id": 0, "id": 1})])
    async for e in db.alg_edits.find({}, {"_id": 0}):
        EDITS[e["id"]] = {k: e[k] for k in ("moves", "pre", "post")}
    async for t in db.text_edits.find({}, {"_id": 0}):
        set_text(t["kind"], t["item_id"], t["field"], t["es"])
    await refresh_translations()
    BANNED.update([u["id"] async for u in db.users.find({"banned": True}, {"_id": 0, "id": 1})])


async def refresh_translations():
    TRANSLATIONS.clear()
    TRANSLATIONS.update({t["es"]: t["en"] async for t in db.text_edits.find({}, {"_id": 0, "es": 1, "en": 1}) if t.get("en")})


async def mark_changed():
    """Apunta que hay cambios que la web publicada aún no tiene (botón "Publicar cambios")."""
    await db.meta.update_one({"_id": "publish"}, {"$set": {"changed_at": datetime.now(timezone.utc)}}, upsert=True)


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


# Foto de perfil: la web la recorta y reduce (160x160) antes de subirla; se guarda en el usuario como data URL
AVATAR_MAX = 200_000


class AvatarIn(BaseModel):
    avatar: str | None = Field(default=None, max_length=AVATAR_MAX,
                               pattern=r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$")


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
    if uid in BANNED:  # bloqueado: como si no hubiera iniciado sesión
        return None
    # Sin la foto: se pide en cada petición y solo hace falta en /auth/me
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0, "avatar": 0})
    if is_admin(u):  # por si la cuenta de administrador se creó después de arrancar
        ADMIN_IDS.add(u["id"])
    return u


async def current_user(user: dict | None = Depends(optional_user)):
    if not user:
        raise HTTPException(401, "Inicia sesión para hacer esto")
    return user


def is_admin(u: dict | None) -> bool:
    return bool(u and u.get("email", "").lower() in ADMIN_EMAILS)


async def admin_user(user: dict = Depends(current_user)):
    if not is_admin(user):
        raise HTTPException(403, "Solo para administradores")
    return user


def public(u: dict) -> dict:
    out = {"id": u["id"], "email": u["email"], "name": u["name"], "avatar": u.get("avatar")}
    if is_admin(u):
        out["admin"] = True
    return out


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
    if user.get("banned"):
        raise HTTPException(403, "Tu cuenta está bloqueada")
    return {"token": make_token(user["id"]), "user": public(user)}


@api.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return public(await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0}) or user)


@api.put("/auth/avatar")
async def set_avatar(data: AvatarIn, user: dict = Depends(current_user)):
    if data.avatar:
        await db.users.update_one({"id": user["id"]}, {"$set": {"avatar": data.avatar}})
    else:
        await db.users.update_one({"id": user["id"]}, {"$unset": {"avatar": ""}})
    return public({**user, "avatar": data.avatar or None})


# ---------- Algoritmos, votos y favoritos ----------
NXN = {"2x2", "3x3", "4x4", "5x5"}
ALG_FIELDS = {"_id": 0, "id": 1, "case_id": 1, "moves": 1, "pre": 1, "post": 1, "user_id": 1, "at": 1, "official": 1}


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
        {"$match": not_admin(match)},
        {"$group": {"_id": "$alg_id", "n": {"$sum": 1}}},
    ]).to_list(None)
    return {r["_id"]: r["n"] for r in rows}


async def user_algs(**match) -> dict[str, list[dict]]:
    """Algoritmos añadidos por los usuarios, por caso y del más antiguo al más nuevo."""
    out: dict[str, list[dict]] = {}
    if BANNED:  # los de los usuarios bloqueados no se enseñan
        match["user_id"] = {"$nin": list(BANNED)}
    async for a in db.algs.find(match, ALG_FIELDS).sort("at", 1):
        out.setdefault(a["case_id"], []).append(shown(a))
    return out


async def find_alg(alg_id: str) -> tuple[dict | None, dict | None]:
    """(caso, algoritmo) de la base de datos o de los usuarios."""
    cid = ALG_CASE.get(alg_id)
    if cid:
        if alg_id in HIDDEN:  # quitado por el administrador
            return None, None
        c = CASES[cid]
        return c, next(a for a in catalog_algs(c) if a["id"] == alg_id)
    a = await db.algs.find_one({"id": alg_id}, ALG_FIELDS)
    if a and a["case_id"] in CASES and a["user_id"] not in BANNED:
        return CASES[a["case_id"]], shown(a)
    return None, None


async def user_favs(user: dict | None, set_id: str) -> dict[str, str]:
    favs = {}
    if user:
        async for f in db.favorites.find({"user_id": user["id"], "set_id": set_id}):
            favs[f["case_id"]] = f["alg_id"]
    return favs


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
    return set_info(s, cases, counts, favs, extras)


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
    return case_info(c, counts, extra, user, voted, fav)


def _same_key(puzzle: str, pre: str, moves: str) -> str:
    """Para no repetir algoritmos: los movimientos sin paréntesis ni espacios de más."""
    text = f"{pre} {moves}"
    return "".join(text.split()) if puzzle == "square-1" else cube.normalize(text)


async def check_alg(c: dict, text: str, skip_id: str | None = None) -> tuple[str, str]:
    """Comprueba un algoritmo nuevo (o editado) para el caso: que sea válido, que lo resuelva (en los cubos
    NxN; en el resto lo comprueba el navegador) y que no esté ya. Devuelve (movimientos, giro previo)."""
    puzzle = SETS[c["set"]]["puzzle"]
    extra = await db.algs.find({"case_id": c["id"]}, ALG_FIELDS).to_list(None)
    known = catalog_algs(c, include_hidden=True)
    try:
        if puzzle in NXN:
            moves = cube.triggers(cube.normalize(text))
            refs = tuple(" ".join(x for x in (a["pre"], a["moves"], a["post"]) if x) for a in known)
            pre = await asyncio.to_thread(cube.find_pre, int(puzzle[0]), c["setup"], moves, c["mask"], refs)
            if pre is None:
                raise HTTPException(400, "Ese algoritmo no resuelve este caso")
        else:
            # Pyraminx, Skewb, Megaminx y Square-1: el navegador ya ha comprobado que resuelve el caso
            moves, pre = cube.normalize_other(puzzle, text), ""
    except cube.BadAlg as e:
        raise HTTPException(400, str(e))
    key = _same_key(puzzle, pre, moves)
    same = next((a for a in [*known, *extra] if a["id"] != skip_id and _same_key(puzzle, a["pre"], a["moves"]) == key), None)
    if same and same["id"] in HIDDEN:
        raise HTTPException(409, "Ese algoritmo se quitó de la web: recupéralo desde el panel de administración")
    if same:
        raise HTTPException(409, "Ese algoritmo ya está en este caso")
    return moves, pre


@api.post("/cases/{case_id}/algs")
async def add_alg(case_id: str, data: AlgIn, user: dict = Depends(current_user)):
    c = CASES.get(case_id)
    if not c:
        raise HTTPException(404, "Caso no encontrado")
    moves, pre = await check_alg(c, data.moves)
    doc = {
        "id": f"{case_id}.u{uuid.uuid4().hex[:10]}", "case_id": case_id, "set_id": c["set"],
        "moves": moves, "pre": pre, "post": "", "user_id": user["id"], "at": datetime.now(timezone.utc),
    }
    if is_admin(user):  # los del administrador se enseñan como los de la base de datos
        doc["official"] = True
        await mark_changed()
    await db.algs.insert_one(doc.copy())
    return {**public_alg(doc, user), "votes": 0, "voted": False}


@api.put("/algs/{alg_id}")
async def edit_alg(alg_id: str, data: AlgIn, user: dict = Depends(admin_user)):
    """El administrador cambia los movimientos de un algoritmo (se quedan sus votos y favoritos). Los de la
    base de datos se pueden volver a dejar como estaban desde el panel."""
    now = datetime.now(timezone.utc)
    if alg_id in ALG_CASE:
        if alg_id in HIDDEN:
            raise HTTPException(400, "Recupera el algoritmo antes de editarlo")
        c = CASES[ALG_CASE[alg_id]]
        moves, pre = await check_alg(c, data.moves, skip_id=alg_id)
        change = {"moves": moves, "pre": pre, "post": ""}
        await db.alg_edits.update_one({"id": alg_id}, {"$set": {**change, "id": alg_id, "case_id": c["id"], "by": user["id"], "at": now}},
                                      upsert=True)
        EDITS[alg_id] = change
        await mark_changed()
        alg = next(a for a in catalog_algs(c) if a["id"] == alg_id)
    else:
        a = await db.algs.find_one({"id": alg_id}, ALG_FIELDS)
        if not a or a["case_id"] not in CASES:
            raise HTTPException(404, "Algoritmo no encontrado")
        moves, pre = await check_alg(CASES[a["case_id"]], data.moves, skip_id=alg_id)
        await db.algs.update_one({"id": alg_id}, {"$set": {"moves": moves, "pre": pre, "edited_at": now}})
        if a.get("official"):
            await mark_changed()
        alg = {**a, "moves": moves, "pre": pre}
    votes = await db.votes.count_documents(not_admin({"alg_id": alg_id}))
    voted = bool(await db.votes.find_one({"alg_id": alg_id, "user_id": user["id"]}))
    return {**public_alg(alg, user), "votes": votes, "voted": voted}


@api.delete("/algs/{alg_id}")
async def delete_alg(alg_id: str, user: dict = Depends(current_user)):
    # Los de la base de datos solo los puede quitar el administrador, y se pueden recuperar (votos y
    # favoritos se guardan); los añadidos se borran del todo
    if alg_id in ALG_CASE:
        if not is_admin(user):
            raise HTTPException(403, "Solo puedes borrar los algoritmos que has añadido tú")
        c = CASES[ALG_CASE[alg_id]]
        await db.removed_algs.update_one({"id": alg_id}, {"$setOnInsert": {
            "id": alg_id, "case_id": c["id"], "set_id": c["set"], "by": user["id"], "at": datetime.now(timezone.utc)}},
            upsert=True)
        HIDDEN.add(alg_id)
        await mark_changed()
        return {"deleted": alg_id, "restorable": True}
    a = await db.algs.find_one({"id": alg_id}, ALG_FIELDS)
    if not a:
        raise HTTPException(404, "Algoritmo no encontrado")
    if a["user_id"] != user["id"] and not is_admin(user):
        raise HTTPException(403, "Solo puedes borrar los algoritmos que has añadido tú")
    await delete_user_algs({"id": alg_id})
    if a.get("official"):
        await mark_changed()
    return {"deleted": alg_id}


async def delete_user_algs(match: dict) -> int:
    """Borra algoritmos añadidos con sus votos y los favoritos que los tenían."""
    ids = [a["id"] async for a in db.algs.find(match, {"_id": 0, "id": 1})]
    if ids:
        await db.algs.delete_many({"id": {"$in": ids}})
        await db.votes.delete_many({"alg_id": {"$in": ids}})
        await db.favorites.delete_many({"alg_id": {"$in": ids}})
    return len(ids)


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
    return {"voted": voted, "votes": await db.votes.count_documents(not_admin({"alg_id": alg_id}))}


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
    return {a["id"]: shown(a) async for a in db.algs.find({"id": {"$in": ids}}, ALG_FIELDS)
            if a["user_id"] not in BANNED} if ids else {}


@api.get("/favorites")
async def favorites(user: dict = Depends(current_user)):
    favs = await db.favorites.find({"user_id": user["id"]}).to_list(None)
    extra = await algs_by_id(f["alg_id"] for f in favs)
    out = []
    for f in favs:
        c = CASES.get(f["case_id"])
        if not c:
            continue
        alg = next((a for a in catalog_algs(c) if a["id"] == f["alg_id"]), None) or extra.get(f["alg_id"])
        if not alg:  # el algoritmo se quitó
            continue
        method = METHOD_BY_ID.get(SETS[c["set"]]["method"])  # el método propio del paso (PLL es de CFOP aunque salga en ZZ)
        mine = [alg] if alg["id"] in extra else []
        out.append({"case": summary(c, {}, f["alg_id"], mine), "set": SETS[c["set"]]["name"],
                    "puzzle": SETS[c["set"]]["puzzle"], "method": method["name"] if method else "",
                    "order": CASE_ORDER[c["id"]], "alg": public_alg(alg, user)})
    out.sort(key=lambda x: x["order"])
    return out


@api.get("/top")
async def most_voted(set_id: str | None = None, limit: int = 30):
    match = not_admin({"set_id": set_id} if set_id else {})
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
        if not c or r["_id"] in HIDDEN:
            continue
        alg = alg or next(a for a in catalog_algs(c) if a["id"] == r["_id"])
        out.append({"case": summary(c, {}), "set": SETS[c["set"]]["name"], "alg": public_alg(alg), "votes": r["n"]})
    return out


# ---------- Modo entrenamiento ----------
# Casos de un paso (o de algunos de sus grupos) con la mezcla y el algoritmo que se enseña (catalog.train_info)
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
    return train_info(s, cases, counts, favs, extras)


# ---------- Cronómetro: tiempos de cada usuario ----------
# Solo se puede cambiar (+2 / DNF) o borrar el último tiempo de cada puzzle.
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


# ---------- Visitas (anónimas) ----------
# Solo totales por día y por página: sin cookies, IP ni nada que identifique a quien visita.
# La web avisa en cada cambio de página; "visit" es la primera página de cada visita y "app", si se
# abre como app instalada.
try:
    TZ = ZoneInfo("Europe/Madrid")
    TZ_NAME = "Europe/Madrid"
except Exception:  # sin base de datos de zonas horarias (Windows sin tzdata)
    TZ, TZ_NAME = timezone.utc, "UTC"
PATH_RE = re.compile(r"^/[a-z0-9\-/]{0,120}$")


class HitIn(BaseModel):
    path: str = Field(max_length=121)
    visit: bool = False
    app: bool = False


def today() -> date:
    return datetime.now(TZ).date()


@api.post("/hit", status_code=204)
async def hit(data: HitIn, user: dict | None = Depends(optional_user)):
    if not PATH_RE.match(data.path) or is_admin(user):  # las visitas del administrador no cuentan
        return
    day = today().isoformat()
    inc = {"views": 1}
    if data.visit:
        inc["visits"] = 1
        if data.app:
            inc["app_visits"] = 1
    await db.stats_days.update_one({"_id": day}, {"$inc": inc}, upsert=True)
    await db.stats_pages.update_one({"day": day, "path": data.path}, {"$inc": {"n": 1}}, upsert=True)


# Para publicar la web (export_static.py): los cambios del administrador (algoritmos quitados, oficiales
# y editados, y textos)
@api.get("/catalog-changes")
async def catalog_changes():
    official = await db.algs.find({"official": True}, {"_id": 0, "id": 1, "case_id": 1, "moves": 1, "pre": 1, "post": 1}).sort("at", 1).to_list(None)
    texts = await db.text_edits.find({}, {"_id": 0, "kind": 1, "item_id": 1, "field": 1, "es": 1, "en": 1}).to_list(None)
    return {"removed": sorted(HIDDEN), "official": [shown(a) for a in official],
            "edited": [{"id": k, **v} for k, v in sorted(EDITS.items())], "texts": texts}


# Traducciones al inglés de los textos editados (la web las usa en vez de las suyas)
@api.get("/texts")
async def texts():
    return TRANSLATIONS


# ---------- Formulario de contacto ----------
# El mensaje se guarda para el panel de administración (además, la web lo manda por correo con FormSubmit)
class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    message: str = Field(min_length=1, max_length=5000)


@api.post("/contact")
async def contact(data: ContactIn, user: dict | None = Depends(optional_user)):
    await db.messages.insert_one({"id": str(uuid.uuid4()), "name": data.name.strip(), "email": data.email,
                                  "message": data.message.strip(), "user_id": user and user["id"],
                                  "read": False, "at": datetime.now(timezone.utc)})
    return {"ok": True}


# ---------- Panel de administración ----------
def case_label(case_id: str) -> dict:
    c = CASES.get(case_id)
    if not c:
        return {"case_id": case_id, "case": case_id, "set": "", "puzzle": ""}
    s = SETS[c["set"]]
    return {"case_id": case_id, "case": c["name"], "set": s["name"], "puzzle": s["puzzle"]}


def created(u: dict) -> datetime | None:
    return u["_id"].generation_time if isinstance(u.get("_id"), ObjectId) else None


async def names(ids) -> dict[str, dict]:
    ids = list(set(ids))
    return {u["id"]: u async for u in db.users.find({"id": {"$in": ids}}, {"_id": 0, "id": 1, "name": 1, "email": 1})}


async def per_day(coll, date_expr, match: dict) -> dict[str, int]:
    rows = await coll.aggregate([
        {"$match": match},
        {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": date_expr, "timezone": TZ_NAME}}, "n": {"$sum": 1}}},
    ]).to_list(None)
    return {r["_id"]: r["n"] for r in rows}


@api.get("/admin/stats")
async def admin_stats(days: int = Query(30, ge=7, le=365), _: dict = Depends(admin_user)):
    end = today()
    keys = [(end - timedelta(days=days - 1 - i)).isoformat() for i in range(days)]
    since = datetime.combine(end - timedelta(days=days - 1), datetime.min.time(), TZ).astimezone(timezone.utc)
    since_ms = int(since.timestamp() * 1000)
    traffic = {d["_id"]: d async for d in db.stats_days.find({"_id": {"$gte": keys[0]}})}
    users = await per_day(db.users, {"$toDate": "$_id"}, {"_id": {"$gte": ObjectId.from_datetime(since)}})
    algs = await per_day(db.algs, "$at", {"at": {"$gte": since}})
    votes = await per_day(db.votes, "$at", not_admin({"at": {"$gte": since}}))
    solves = await per_day(db.times, {"$toDate": "$d"}, not_admin({"d": {"$gte": since_ms}}))
    series = [{
        "day": k,
        "visits": traffic.get(k, {}).get("visits", 0), "views": traffic.get(k, {}).get("views", 0),
        "app_visits": traffic.get(k, {}).get("app_visits", 0),
        "users": users.get(k, 0), "algs": algs.get(k, 0), "votes": votes.get(k, 0), "solves": solves.get(k, 0),
    } for k in keys]
    pages = await db.stats_pages.aggregate([
        {"$match": {"day": {"$gte": keys[0]}}},
        {"$group": {"_id": "$path", "n": {"$sum": "$n"}}},
        {"$sort": {"n": -1}}, {"$limit": 15},
    ]).to_list(None)
    totals = {
        "users": await db.users.count_documents({}),
        "added_algs": await db.algs.count_documents({"official": {"$ne": True}}),
        "official_algs": await db.algs.count_documents({"official": True}),
        "removed_algs": len(HIDDEN),
        "votes": await db.votes.count_documents(not_admin()),
        "favorites": await db.favorites.count_documents(not_admin()),
        "solves": await db.times.count_documents(not_admin()),
    }
    recent_users = [{"name": u["name"], "email": u["email"], "created": created(u)}
                    async for u in db.users.find({}, {"name": 1, "email": 1}).sort("_id", -1).limit(8)]
    recent = await db.algs.find({}, ALG_FIELDS).sort("at", -1).limit(8).to_list(8)
    who = await names(a["user_id"] for a in recent)
    recent_algs = [{"id": a["id"], "moves": a["moves"], "pre": a["pre"], "at": a["at"], "official": bool(a.get("official")),
                    "user": who.get(a["user_id"], {}).get("name", "?"), **case_label(a["case_id"])} for a in recent]
    return {"days": series, "totals": totals, "pages": [{"path": p["_id"], "n": p["n"]} for p in pages],
            "recent_users": recent_users, "recent_algs": recent_algs}


@api.get("/admin/algs")
async def admin_algs(kind: Literal["added", "removed", "edited"] = "added", skip: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200),
                     _: dict = Depends(admin_user)):
    if kind == "edited":
        rows = await db.alg_edits.find({}, {"_id": 0}).sort("at", -1).skip(skip).limit(limit).to_list(limit)
        total = await db.alg_edits.count_documents({})
        out = []
        for r in rows:
            c = CASES.get(r["case_id"])
            orig = c and next((x for x in c["algs"] if x["id"] == r["id"]), None)
            out.append({"id": r["id"], "moves": r["moves"], "pre": r["pre"], "at": r["at"], "hidden": r["id"] in HIDDEN,
                        "original": orig and " ".join(x for x in (f"({orig['pre']})" if orig["pre"] else "", orig["moves"]) if x),
                        **case_label(r["case_id"])})
        return {"total": total, "items": out}
    if kind == "removed":
        rows = await db.removed_algs.find({}, {"_id": 0}).sort("at", -1).skip(skip).limit(limit).to_list(limit)
        total = await db.removed_algs.count_documents({})
        out = []
        for r in rows:
            c = CASES.get(r["case_id"])
            a = c and next((x for x in c["algs"] if x["id"] == r["id"]), None)
            out.append({"id": r["id"], "moves": a["moves"] if a else "", "pre": a["pre"] if a else "", "at": r["at"], **case_label(r["case_id"])})
        return {"total": total, "items": out}
    rows = await db.algs.find({}, ALG_FIELDS).sort("at", -1).skip(skip).limit(limit).to_list(limit)
    total = await db.algs.count_documents({})
    who = await names(a["user_id"] for a in rows)
    counts = await vote_counts(alg_id={"$in": [a["id"] for a in rows]})
    return {"total": total, "items": [{
        "id": a["id"], "moves": shown(a)["moves"], "pre": a["pre"], "at": a["at"], "official": bool(a.get("official")),
        "user": who.get(a["user_id"], {}).get("name", "?"), "email": who.get(a["user_id"], {}).get("email", ""),
        "votes": counts.get(a["id"], 0), **case_label(a["case_id"]),
    } for a in rows]}


@api.post("/admin/algs/{alg_id}/restore")
async def restore_alg(alg_id: str, _: dict = Depends(admin_user)):
    await db.removed_algs.delete_one({"id": alg_id})
    HIDDEN.discard(alg_id)
    await mark_changed()
    return {"restored": alg_id}


@api.delete("/admin/edits/{alg_id}")
async def revert_edit(alg_id: str, _: dict = Depends(admin_user)):
    """Deja un algoritmo de la base de datos como estaba."""
    await db.alg_edits.delete_one({"id": alg_id})
    EDITS.pop(alg_id, None)
    await mark_changed()
    return {"reverted": alg_id}


async def count_by_user(coll) -> dict[str, int]:
    rows = await coll.aggregate([{"$group": {"_id": "$user_id", "n": {"$sum": 1}}}]).to_list(None)
    return {r["_id"]: r["n"] for r in rows}


@api.get("/admin/users")
async def admin_users(_: dict = Depends(admin_user)):
    users = await db.users.find({}, {"password_hash": 0, "avatar": 0}).sort("_id", -1).limit(1000).to_list(1000)
    algs, votes, favs, solves = [await count_by_user(c) for c in (db.algs, db.votes, db.favorites, db.times)]
    return [{"id": u["id"], "name": u["name"], "email": u["email"], "created": created(u), "admin": is_admin(u),
             "banned": bool(u.get("banned")),
             "algs": algs.get(u["id"], 0), "votes": votes.get(u["id"], 0), "favorites": favs.get(u["id"], 0),
             "solves": solves.get(u["id"], 0)} for u in users]


async def target_user(user_id: str) -> dict:
    u = await db.users.find_one({"id": user_id}, {"_id": 0, "id": 1, "email": 1, "name": 1})
    if not u:
        raise HTTPException(404, "Usuario no encontrado")
    if is_admin(u):
        raise HTTPException(400, "No se puede moderar a un administrador")
    return u


class BanIn(BaseModel):
    banned: bool


@api.put("/admin/users/{user_id}/ban")
async def ban_user(user_id: str, data: BanIn, _: dict = Depends(admin_user)):
    """Bloquear: no puede iniciar sesión (la sesión abierta deja de valer) y sus algoritmos no se enseñan."""
    u = await target_user(user_id)
    await db.users.update_one({"id": u["id"]}, {"$set": {"banned": True}} if data.banned else {"$unset": {"banned": ""}})
    (BANNED.add if data.banned else BANNED.discard)(u["id"])
    return {"id": u["id"], "banned": data.banned}


@api.delete("/admin/users/{user_id}")
async def delete_user(user_id: str, _: dict = Depends(admin_user)):
    """Borra la cuenta y todo lo suyo: algoritmos (con sus votos), votos, favoritos y tiempos."""
    u = await target_user(user_id)
    algs = await delete_user_algs({"user_id": u["id"]})
    for coll in (db.votes, db.favorites, db.times):
        await coll.delete_many({"user_id": u["id"]})
    await db.users.delete_one({"id": u["id"]})
    BANNED.discard(u["id"])
    return {"deleted": u["id"], "algs": algs}


# Mensajes del formulario de contacto
@api.get("/admin/messages")
async def admin_messages(_: dict = Depends(admin_user)):
    items = await db.messages.find({}, {"_id": 0}).sort("at", -1).limit(500).to_list(500)
    return {"unread": await db.messages.count_documents({"read": False}), "items": items}


class ReadIn(BaseModel):
    read: bool


@api.put("/admin/messages/{msg_id}/read")
async def mark_message(msg_id: str, data: ReadIn, _: dict = Depends(admin_user)):
    await db.messages.update_one({"id": msg_id}, {"$set": {"read": data.read}})
    return {"id": msg_id, "read": data.read}


@api.delete("/admin/messages/{msg_id}")
async def delete_message(msg_id: str, _: dict = Depends(admin_user)):
    await db.messages.delete_one({"id": msg_id})
    return {"deleted": msg_id}


# Textos de métodos, pasos y casos (nombre y descripción), en español y en inglés
class TextIn(BaseModel):
    es: str = Field(min_length=1, max_length=2000)
    en: str = Field(min_length=1, max_length=2000)


def check_text(kind: str, item_id: str, field: str) -> None:
    if kind not in TEXT_KINDS or field not in TEXT_FIELDS or (kind == "group" and field != "description") \
            or text_target(kind, item_id) is None:
        raise HTTPException(404, "Texto no encontrado")


@api.get("/admin/texts")
async def admin_texts(_: dict = Depends(admin_user)):
    rows = await db.text_edits.find({}, {"_id": 0}).sort("at", -1).to_list(None)
    return [{**r, "original": original_text(r["kind"], r["item_id"], r["field"])} for r in rows]


@api.put("/admin/texts/{kind}/{item_id}/{field}")
async def edit_text(kind: str, item_id: str, field: str, data: TextIn, user: dict = Depends(admin_user)):
    check_text(kind, item_id, field)
    if field == "name" and len(data.es) > 120:
        raise HTTPException(400, "El nombre es demasiado largo")
    es, en = data.es.strip(), data.en.strip()
    await db.text_edits.update_one({"_id": f"{kind}:{item_id}:{field}"}, {"$set": {
        "kind": kind, "item_id": item_id, "field": field, "es": es, "en": en, "by": user["id"], "at": datetime.now(timezone.utc)}},
        upsert=True)
    set_text(kind, item_id, field, es)
    await refresh_translations()
    await mark_changed()
    return {"kind": kind, "item_id": item_id, "field": field, "es": es, "en": en}


@api.delete("/admin/texts/{kind}/{item_id}/{field}")
async def revert_text(kind: str, item_id: str, field: str, _: dict = Depends(admin_user)):
    check_text(kind, item_id, field)
    await db.text_edits.delete_one({"_id": f"{kind}:{item_id}:{field}"})
    reset_text(kind, item_id, field)
    await refresh_translations()
    await mark_changed()
    return {"reverted": f"{kind}:{item_id}:{field}", "es": original_text(kind, item_id, field)}


# Publicar cambios: lanza el despliegue de la web en GitHub Actions (el mismo que al subir código), que
# vuelve a generar las páginas con los cambios del administrador. Necesita un token de GitHub con permiso
# para Actions en el repositorio (variable GITHUB_TOKEN).
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "")
GITHUB_REPO = os.environ.get("GITHUB_REPO", "alejandro8993/CubeFlowDB")
WORKFLOW = f"https://api.github.com/repos/{GITHUB_REPO}/actions/workflows/deploy.yml"


def github(method: str, url: str, body: dict | None = None):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None, headers={
        "Authorization": f"Bearer {GITHUB_TOKEN}", "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "cubeflowdb-api", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
    return json.loads(raw) if raw else None


@api.get("/admin/publish")
async def publish_status(_: dict = Depends(admin_user)):
    meta = await db.meta.find_one({"_id": "publish"}) or {}
    changed, published = meta.get("changed_at"), meta.get("published_at")
    out = {"configured": bool(GITHUB_TOKEN), "pending": bool(changed and (not published or changed > published)),
           "changed_at": changed, "published_at": published, "run": None}
    if GITHUB_TOKEN:
        try:
            runs = (await asyncio.to_thread(github, "GET", f"{WORKFLOW}/runs?per_page=1")).get("workflow_runs", [])
            if runs:
                r = runs[0]
                out["run"] = {k: r.get(k) for k in ("status", "conclusion", "html_url", "created_at", "event")}
        except Exception as e:
            out["error"] = str(e)[:200]
    return out


@api.post("/admin/publish")
async def publish(_: dict = Depends(admin_user)):
    if not GITHUB_TOKEN:
        raise HTTPException(400, "Falta configurar GITHUB_TOKEN en el servidor")
    try:
        await asyncio.to_thread(github, "POST", f"{WORKFLOW}/dispatches", {"ref": "main"})
    except urllib.error.HTTPError as e:
        raise HTTPException(502, f"GitHub no aceptó la publicación ({e.code})")
    except Exception:
        raise HTTPException(502, "No se pudo conectar con GitHub")
    await db.meta.update_one({"_id": "publish"}, {"$set": {"published_at": datetime.now(timezone.utc)}}, upsert=True)
    return {"ok": True}


app.include_router(api)
