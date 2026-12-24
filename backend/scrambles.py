# Mezclas para el modo entrenamiento: varias maneras cortas de crear cada caso de los cubos NxN, para que
# la mezcla no sea siempre el algoritmo que se aprende al revés.
# Cada algoritmo del caso, al revés, también crea el caso. Se le quitan los giros del cubo entero (se
# reescriben los movimientos que vienen detrás; en el 3x3, también los de las capas del medio y gruesas,
# que quedan como giros de caras), se juntan los giros seguidos de la misma capa y se comprueba con el
# simulador que el caso se ve exactamente igual que con la mezcla original: las mismas pegatinas a color
# y en gris que en su dibujo (como masked() en frontend/src/puzzleStyle.ts). Se quedan las más cortas,
# con los algoritmos de los que salen.
from functools import lru_cache

import cube

KEEP = 4  # mezclas que se guardan de cada caso


@lru_cache(maxsize=None)
def _ident(n: int) -> tuple[int, ...]:
    st, _ = cube.stickers(n)
    return tuple(range(len(st)))


def _run(n: int, moves) -> list[int]:
    """Qué pegatina (por su sitio con el cubo resuelto) acaba en cada sitio."""
    return cube.apply(list(_ident(n)), list(moves), n)


@lru_cache(maxsize=None)
def _conj(n: int, rot: tuple, move: tuple) -> tuple | None:
    """El movimiento m' tal que hacer los giros `rot` y luego `move` es lo mismo que m' y luego `rot`."""
    goal = _run(n, rot + (move,))
    _, layers, _ = move
    for axis in range(3):
        for ls in {layers, tuple(sorted(n - 1 - i for i in layers))}:
            for q in (1, 2, 3):
                m = (axis, ls, q)
                if _run(n, (m,) + rot) == goal:
                    return m
    return None


def _rotation(n: int, m: tuple) -> bool:
    return m[1] == tuple(range(n))


@lru_cache(maxsize=None)
def _rot_table(n: int) -> dict:
    """Los 24 giros del cubo entero, cada uno con una secuencia corta que lo hace (clave: lo que hace)."""
    table: dict[tuple, tuple] = {}
    for r in cube.ROTATIONS:
        ms = tuple(cube.parse(r, n))
        table.setdefault(tuple(_run(n, ms)), ms)
    return table


def _split(moves: list, n: int) -> list:
    """En el 3x3, las capas del medio y las gruesas son un giro del cubo entero y las caras que no se mueven
    en sentido contrario (M = R L' x'): así la mezcla queda solo en giros de caras."""
    out = []
    for m in moves:
        axis, layers, q = m
        if 1 in layers and not _rotation(n, m):
            out.append((axis, (0, 1, 2), q))
            out += [(axis, (i,), (-q) % 4) for i in (0, 2) if i not in layers]
        else:
            out.append(m)
    return out


def without_rotations(moves: list, n: int, faces: bool = False) -> tuple[list, tuple] | None:
    """Los mismos movimientos sin giros del cubo entero (los que siguen a un giro se reescriben) y el giro
    con el que habría quedado el cubo al final. faces: en el 3x3, también sin capas del medio ni gruesas."""
    table = _rot_table(n)
    rot: tuple = ()
    out = []
    for m in (_split(moves, n) if faces else moves):
        if _rotation(n, m):
            rot = table[tuple(_run(n, rot + (m,)))]
            continue
        mm = _conj(n, rot, m) if rot else m
        if mm is None:
            return None
        out.append(mm)
    return out, rot


def merge(moves: list) -> list:
    """Junta los giros seguidos de una misma capa (y los de capas del mismo eje, que se pueden reordenar)."""
    out: list = []
    for m in moves:
        j = len(out) - 1
        while j >= 0 and out[j][0] == m[0] and out[j][1] != m[1]:
            j -= 1
        if j >= 0 and out[j][0] == m[0] and out[j][1] == m[1]:
            q = (out[j][2] + m[2]) % 4
            if q:
                out[j] = (m[0], m[1], q)
            else:
                del out[j]
        else:
            out.append(m)
    return out


# Para escribir los movimientos: cara del lado + y del lado - de cada eje (su sentido, en cube.FACE)
_POS = {0: "R", 1: "U", 2: "F"}
_NEG = {0: "L", 1: "D", 2: "B"}
_SLICE = {0: ("M", 1), 1: ("E", 1), 2: ("S", -1)}
_SUFFIX = {1: "", 2: "2", 3: "'"}


def write(m: tuple, n: int) -> str | None:
    axis, layers, q = m
    ls = set(layers)
    # Caras y capas gruesas desde una cara: R, r (3x3), Rw, 3Rw
    for face, order in ((_POS[axis], list(range(n - 1, -1, -1))), (_NEG[axis], list(range(n)))):
        d = cube.FACE[face][2]
        for k in range(1, n):
            if ls == set(order[:k]):
                name = face if k == 1 else face.lower() if n == 3 else f"{face}w" if k == 2 else f"{k}{face}w"
                return name + _SUFFIX[(q * d) % 4]
            if k > 1 and n > 3 and ls == {order[k - 1]}:  # una capa de dentro: 2R, 3R
                return f"{k}{face}" + _SUFFIX[(q * d) % 4]
    if n % 2 and ls == {(n - 1) // 2}:
        name, d = _SLICE[axis]
        return name + _SUFFIX[(q * d) % 4]
    return None


def _hidden(mask: str, n: int, x: int, y: int, z: int, face: int) -> bool:
    """Las pegatinas en gris del dibujo de un caso (como masked() en puzzleStyle.ts)."""
    if not mask:
        return False
    m = n - 1
    ext = sum(1 for v in (x, y, z) if v in (0, m))
    f2b = x in (0, m) and y < m
    return {
        "f2l": y == m,
        "oll": y == m and face != 2,
        "cross": not (ext == 1 or (ext == 2 and y == 0)),
        "first_layer": not (ext == 1 or y == 0),
        "centers": ext != 1,
        "edges": ext == 3,
        "ll_edges": y == m and ext == 3,
        "roux_fb": not (x == 0 and y < m),
        "roux_f2b": not f2b,
        "cmll": not (f2b or (y == m and ext == 3)),
        "coll": y == m and ext == 2 and face != 2,
        "petrus_222": not (x < m and y < m and z < m),
        "petrus_223": not (x < m and y < m),
        "petrus_eo": ext == 3 and not (x < m and y < m),
        "zz_eoline": ext == 3,
    }.get(mask, False)


@lru_cache(maxsize=None)
def _paint(n: int, mask: str) -> tuple[int, ...]:
    """Color con el que se ve cada pegatina, por su sitio con el cubo resuelto (-1: en gris)."""
    st, _ = cube.stickers(n)
    m = n - 1
    out = []
    for p, nv in st:
        x, y, z = ((c + m) // 2 for c in p)
        face = cube.NORMALS.index(nv)
        out.append(-1 if _hidden(mask, n, x, y, z, face) else face)
    return tuple(out)


def view(n: int, mask: str, moves) -> tuple[int, ...]:
    """Cómo se ve el cubo tras los movimientos: el color (o gris) de cada sitio."""
    paint = _paint(n, mask)
    return tuple(paint[i] for i in _run(n, moves))


def _cost(s: str):
    words = s.split()
    odd = sum(1 for w in words if w[0] in "MESrludfb" or "w" in w)  # mejor sin capas del medio ni gruesas
    return (len(words), odd, s)


@lru_cache(maxsize=20000)
def _for_case(n: int, setup: str, mask: str, algs: tuple) -> tuple:
    try:
        target = view(n, mask, cube.parse(setup, n))
    except cube.BadAlg:
        return ()
    finals = [[], *[[(1, (n - 1,), q)] for q in (1, 2, 3)]]  # se permite un giro de U al final
    found: dict[str, list[str]] = {}
    for aid, moves in ((None, setup), *algs):
        try:
            seq = cube.parse(moves, n)
        except cube.BadAlg:
            continue
        if aid is not None:
            seq = [(a, ls, (-q) % 4) for a, ls, q in reversed(seq)]  # el algoritmo al revés
        # En el 3x3, tal cual (con M, r...) y solo con giros de caras: se queda la que sea más corta
        for faces in ((False, True) if n == 3 else (False,)):
            flat = without_rotations(seq, n, faces)
            if flat is None:
                continue
            ms, rot = flat
            if rot:
                # Si el algoritmo acaba con el cubo girado, la mezcla empieza con ese giro (que luego se quita)
                flat = without_rotations([(a, ls, (-q) % 4) for a, ls, q in reversed(rot)] + seq, n, faces)
                if flat is None or flat[1]:
                    continue
                ms = flat[0]
            for f in finals:
                cand = merge(ms + f)
                if not cand or view(n, mask, cand) != target:
                    continue
                words = [write(m, n) for m in cand]
                if None in words:
                    break
                src = found.setdefault(" ".join(words), [])  # type: ignore[arg-type]
                if aid is not None and aid not in src:
                    src.append(aid)
                break
    best = sorted(found, key=_cost)[:KEEP]
    return tuple((s, tuple(found[s])) for s in best)


def scrambles(case: dict, puzzle: str) -> list[dict]:
    """Mezclas del caso: [{"s": mezcla, "a": [ids de los algoritmos de los que sale]}], la más corta primero."""
    if puzzle not in ("2x2", "3x3", "4x4", "5x5"):
        return []
    algs = tuple((a["id"], f"{a.get('pre', '')} {a['moves']} {a.get('post', '')}") for a in case["algs"])
    return [{"s": s, "a": list(a)} for s, a in _for_case(case["n"], case["setup"], case.get("mask", ""), algs)]
