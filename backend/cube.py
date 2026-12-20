# Comprobación de los algoritmos que añaden los usuarios.
# - Cubos NxN (2x2 a 5x5): se simula el cubo con la misma notación que frontend/src/moves.ts y se
#   comprueba que el algoritmo resuelve el caso según su máscara (lo que importa en ese paso).
# - Pyraminx, Skewb, Megaminx y Square-1: solo se comprueba la notación (el navegador comprueba
#   con sus simuladores que el algoritmo hace lo mismo que los que ya tiene el caso).
import re
from functools import lru_cache

TOKEN = re.compile(r"^(\d*)([RLUDFBrludfbMESxyz])(w?)(\d*)('?)(\d*)$")
# cara -> eje, lado (+1 / -1) y sentido del giro horario (como en moves.ts)
FACE = {"R": (0, 1, -1), "L": (0, -1, 1), "U": (1, 1, -1), "D": (1, -1, 1), "F": (2, 1, -1), "B": (2, -1, 1)}
# Orden de caras (y de colores): R, L, U, D, F, B
NORMALS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
U_FACE = 2

MAX_TOKENS = 80


class BadAlg(ValueError):
    pass


def tokens(alg: str) -> list[str]:
    return alg.replace("(", " ").replace(")", " ").split()


def parse(alg: str, n: int) -> list[tuple[int, tuple[int, ...], int]]:
    """Movimientos como (eje, capas, cuartos de vuelta 0-3)."""
    out = []
    for t in tokens(alg):
        m = TOKEN.match(t)
        if not m:
            raise BadAlg(f"Movimiento no válido: {t}")
        pre, letter, wide, s1, prime, s2 = m.groups()
        turns = int(s1 or s2 or "1")
        sign = -1 if prime else 1
        if letter in "xyz":
            axis, d, layers = "xyz".index(letter), -1, tuple(range(n))
        elif letter in "MES":
            axis, _, d = FACE[{"M": "L", "E": "D", "S": "F"}[letter]]
            layers = ((n - 1) // 2,) if n % 2 else tuple(range(1, n - 1))
            if n < 3:
                raise BadAlg(f"Movimiento no válido: {t}")
        else:
            up = letter.upper()
            axis, side, d = FACE[up]
            if letter != up or wide:
                k = int(pre or "2")
                idx = range(1, k + 1)
            elif pre:
                idx = [int(pre)]
            else:
                idx = [1]
            if any(k < 1 or k > n for k in idx):
                raise BadAlg(f"Movimiento no válido: {t}")
            layers = tuple(sorted(n - k if side == 1 else k - 1 for k in idx))
        out.append((axis, layers, (d * sign * turns) % 4))
    return out


def _rot(v, axis, q):
    x, y, z = v
    for _ in range(q):
        if axis == 0:
            x, y, z = x, -z, y
        elif axis == 1:
            x, y, z = z, y, -x
        else:
            x, y, z = -y, x, z
    return (x, y, z)


@lru_cache(maxsize=8)
def stickers(n: int):
    """Pegatinas del cubo: (posición con coordenadas dobles, normal). Las coordenadas van de -(n-1) a n-1."""
    coords = range(-(n - 1), n, 2)
    out = []
    for nv in NORMALS:
        for x in coords:
            for y in coords:
                for z in coords:
                    p = (x, y, z)
                    if all(p[i] == nv[i] * (n - 1) for i in range(3) if nv[i]):
                        out.append((p, nv))
    return out, {s: i for i, s in enumerate(out)}


@lru_cache(maxsize=4096)
def _perm(n: int, axis: int, layers: tuple[int, ...], q: int):
    st, index = stickers(n)
    perm = list(range(len(st)))
    for i, (p, nv) in enumerate(st):
        if (p[axis] + n - 1) // 2 in layers:
            perm[index[(_rot(p, axis, q), _rot(nv, axis, q))]] = i
    return perm


def solved(n: int) -> list[int]:
    st, _ = stickers(n)
    return [NORMALS.index(nv) for _, nv in st]


def apply(state: list[int], moves, n: int) -> list[int]:
    for axis, layers, q in moves:
        if q:
            p = _perm(n, axis, layers, q)
            state = [state[j] for j in p]
    return state


# Giros del cubo entero: cualquier cara arriba y cualquiera de las cuatro delante
ROTATIONS = [f"{a} {b}".strip() for a in ("", "x", "x2", "x'", "z", "z'") for b in ("", "y", "y2", "y'")]
AUF = ["", "U", "U'", "U2"]


UD_COLORS = (2, 3)  # colores de U y D
FB_COLORS = (4, 5)  # colores de F y B


@lru_cache(maxsize=64)
def _plan(n: int, mask: str) -> tuple[tuple[int, int, int], ...]:
    """Qué hay que comparar de cada pegatina según la máscara del caso (como masked() en puzzleStyle.ts):
    (índice, tipo, compañera). Tipo 0: el color exacto. Tipo 1: si es la pegatina principal de su arista
    (la de U/D, o la de F/B si no tiene ninguna; orientación de aristas de Petrus y ZZ); compañera es la otra
    pegatina de la arista. Tipo 2: si es de color U/D (seis últimas aristas de Roux).
    Las pegatinas que no importan no aparecen."""
    st, index = stickers(n)
    m = n - 1
    mid = m // 2
    out = []
    for i, (p, nv) in enumerate(st):
        x, y, z = ((c + m) // 2 for c in p)
        ext = sum(1 for c in (x, y, z) if c in (0, m))  # 1 centro, 2 arista, 3 esquina
        f2b = x in (0, m) and y < m  # los dos bloques de Roux
        u_corner = y == m and ext == 3
        kind = 0
        if mask == "petrus_eo":
            if (x < m and y < m) or ext == 1:
                kind = 0
            elif ext == 3:
                continue
            else:
                kind = 1
        elif mask == "zz_eoline":
            # EOLine de ZZ: centros y las aristas DF y DB en su sitio; el resto de aristas, solo orientadas
            if ext == 3:
                continue
            kind = 0 if ext == 1 or (ext == 2 and y == 0 and x == mid) else 1
        elif mask in ("lse_eo", "lse_ulur"):
            ulur = mask == "lse_ulur" and y == m and ext == 2 and x in (0, m)
            lse = (ext == 1 and x == mid) or (ext == 2 and (y == m or (y == 0 and x == mid)))
            kind = 2 if lse and not (f2b or u_corner or ulur) else 0
        else:
            ok = {
                "": True,
                "f2l": y < m,
                "oll": y < m or nv == NORMALS[U_FACE],
                "cross": ext == 1 or (ext == 2 and y == 0),
                "first_layer": ext == 1 or y == 0,
                "centers": ext == 1,
                "edges": ext <= 2,
                "ll_edges": not (y == m and ext == 3),
                "roux_fb": x == 0 and y < m,
                "roux_f2b": f2b,
                "cmll": f2b or u_corner,
                "coll": not (y == m and ext == 2 and nv != NORMALS[U_FACE]),
                "petrus_222": x < m and y < m and z < m,
                "petrus_223": x < m and y < m,
            }.get(mask, True)
            if not ok:
                continue
        mate = -1
        if kind == 1:
            mate = next(j for j, (q, nq) in enumerate(st) if q == p and j != i)
        out.append((i, kind, mate))
    return tuple(out)


def _primary(a: int, b: int) -> bool:
    """¿Es `a` la pegatina principal de una arista de colores a y b?"""
    if a in UD_COLORS or b in UD_COLORS:
        return a in UD_COLORS
    return a in FB_COLORS


def _signature(state, n: int, mask: str) -> tuple:
    return tuple(
        state[i] if kind == 0 else _primary(state[i], state[j]) if kind == 1 else state[i] in UD_COLORS
        for i, kind, j in _plan(n, mask)
    )


def _good(state, n, mask) -> bool:
    return _signature(state, n, mask) == _signature(solved(n), n, mask)


@lru_cache(maxsize=8)
def _finals(n: int):
    """Lo que se permite al final: cualquier giro de U y del cubo entero."""
    return [parse(f"{u} {r}", n) for u in AUF for r in ROTATIONS]


def check(n: int, alg: str) -> list:
    moves = parse(alg, n)
    if not moves:
        raise BadAlg("El algoritmo está vacío")
    if len(moves) > MAX_TOKENS:
        raise BadAlg(f"El algoritmo es demasiado largo (máximo {MAX_TOKENS} movimientos)")
    for a, b in zip(moves, moves[1:]):
        if a[0] == b[0] and a[1] == b[1]:
            raise BadAlg("El algoritmo tiene dos movimientos seguidos de la misma capa: júntalos")
    return moves


def find_pre(n: int, setup: str, alg: str, mask: str, refs: tuple[str, ...] = (), strict: bool = True) -> str | None:
    """Giro de U que hace falta antes del algoritmo para que resuelva el caso (None si no lo resuelve).
    Vale si deja bien las pegatinas que importan según la máscara o si llega al mismo estado (en esas
    pegatinas) que alguno de los algoritmos de referencia `refs` (los pasos intermedios del método
    principiante no terminan resueltos). Al final se permite cualquier giro de U y del cubo entero.
    strict: rechaza movimientos seguidos que se pueden juntar."""
    moves = check(n, alg) if strict else parse(alg, n)
    start = apply(solved(n), parse(setup, n), n)
    goals = {_signature(solved(n), n, mask)}
    for r in refs:
        goals.add(_signature(apply(start, parse(r, n), n), n, mask))
    for pre in AUF:
        st = apply(start, parse(pre, n) + moves, n)
        for f in _finals(n):
            if _signature(apply(st, f, n), n, mask) in goals:
                return pre
    return None


def normalize(alg: str) -> str:
    return " ".join(tokens(alg))


# Triggers básicos: se escriben entre paréntesis para que el algoritmo se lea mejor
TRIGGERS = [
    "R U R' U'",  # sexy move
    "U R U' R'",  # anti-sexy (el sexy move al revés)
    "R' F R F'",  # sledgehammer
    "F R' F' R",  # hedgeslammer (el sledgehammer al revés)
    "L' U' L U",  # left sexy
    "L F' L' F",  # left sledgehammer
]
_TRIGGER_TOKENS = [t.split() for t in TRIGGERS]
_GROUP = re.compile(r"\([^()]*\)|[^\s()]+")


def triggers(alg: str) -> str:
    """Pone entre paréntesis los triggers básicos (de izquierda a derecha, sin solaparse). Los grupos que ya
    vienen entre paréntesis se dejan como están."""
    parts = _GROUP.findall(alg)
    out, i = [], 0
    while i < len(parts):
        hit = next((t for t in _TRIGGER_TOKENS if parts[i:i + len(t)] == t), None)
        if hit:
            out.append("(" + " ".join(hit) + ")")
            i += len(hit)
        else:
            p = parts[i]
            out.append("(" + " ".join(p[1:-1].split()) + ")" if p.startswith("(") else p)
            i += 1
    return " ".join(out)


# ---------- Otros puzzles: solo la notación ----------
OTHER = {
    "pyraminx": re.compile(r"^[ULRBulrb]'?$"),
    "skewb": re.compile(r"^(?:[RULB]'?|[xyz]2?'?)$"),
    "megaminx": re.compile(r"^(?:[RD](?:\+\+|--)|(?:DBR|DBL|BR|BL|DR|DL|U|F|R|L|B|D|y)2?'?)$"),
}
SQ1 = re.compile(r"\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|/")


def normalize_other(puzzle: str, alg: str) -> str:
    """Comprueba la notación de Pyraminx, Skewb, Megaminx o Square-1 y la deja con un formato uniforme."""
    if puzzle == "square-1":
        toks = []

        def keep(m):
            if m.group(0) == "/":
                toks.append("/")
            else:
                x, y = int(m.group(1)), int(m.group(2))
                if abs(x) > 6 or abs(y) > 6:
                    raise BadAlg(f"Movimiento no válido: {m.group(0)}")
                toks.append(f"({x}, {y})")
            return " "

        rest = SQ1.sub(keep, alg).strip()
        if rest:
            raise BadAlg(f"Movimiento no válido: {rest.split()[0]}")
        out = " ".join(toks)
    else:
        rx = OTHER[puzzle]
        toks = tokens(alg)
        for t in toks:
            if not rx.match(t):
                raise BadAlg(f"Movimiento no válido: {t}")
        out = " ".join(toks)
    if not toks:
        raise BadAlg("El algoritmo está vacío")
    if len(toks) > MAX_TOKENS:
        raise BadAlg(f"El algoritmo es demasiado largo (máximo {MAX_TOKENS} movimientos)")
    return out
