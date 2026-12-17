"""Huella del árbol de producto: prueba que entre la sesión de la fábrica y la evaluación nadie más editó el código."""
import fnmatch
import hashlib
import json
from pathlib import Path
import sys
import time

IGNORED = {".git", ".venv", ".browsers", "__pycache__", ".claude", ".agents", ".bmad-loop", ".specify", ".kiro",
           "_bmad", "openspec", ".github", ".pytest_cache", "evidence", "node_modules", "dist", ".vite"}


def es_runtime(rel, entradas):
    """`runtime` de fabrica.json: carpetas (`data`) o patrones con comodines (`sites/*/uimap.v*.json`, PRD 09: el
    producto escribe sus mapas en el árbol, como fija el PRD §7.3). Ni se empaquetan ni cuentan como fuente."""
    rel = Path(rel)
    for e in entradas:
        if any(c in e for c in "*?["):
            if fnmatch.fnmatchcase(rel.as_posix(), e):
                return True
        elif rel.parts[:len(Path(e).parts)] == Path(e).parts:
            return True
    return False


def _runtime(route):
    """Entradas `runtime` de fabrica.json (pilotos/<id>/rutas/<m> → pilotos/<id>/fabrica.json). PRD 08: un servidor que
    la sesión dejó vivo escribía en data/ y la huella acusaba un cambio fuera de la fábrica que no tocaba el código."""
    cfg = Path(route).resolve().parents[1] / "fabrica.json"
    try:
        return list(json.loads(cfg.read_text(encoding="utf-8")).get("runtime", []))
    except (OSError, ValueError):
        return []


def huella(route):
    product = Path(route) / "producto"
    runtime = _runtime(route)
    digest = hashlib.sha256()
    for p in sorted(product.rglob("*"), key=lambda q: q.relative_to(product).as_posix()):
        rel = p.relative_to(product)
        if any(part in IGNORED for part in rel.parts) or p.is_symlink() or not p.is_file():
            continue
        if es_runtime(rel, runtime):
            continue
        digest.update(rel.as_posix().encode() + b"\0" + hashlib.sha256(p.read_bytes()).digest())
    return digest.hexdigest()


def _registro(route):
    return Path(route) / "evidencia" / "huellas.jsonl"


def sellar(route, etiqueta):
    rec = dict(etiqueta=etiqueta, huella=huella(route), ts=time.time())
    with _registro(route).open("a", encoding="utf-8") as out:
        out.write(json.dumps(rec) + "\n")
    return rec


def ultima(route):
    path = _registro(route)
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else []
    return json.loads(lines[-1]) if lines else None


def verificar(route):
    sealed = ultima(route)
    assert sealed, f"Sin huella sellada en {route}"
    assert huella(route) == sealed["huella"], f"Producto cambió fuera de la fábrica desde '{sealed['etiqueta']}'"
    return sealed


if __name__ == "__main__":
    action, route = sys.argv[1], sys.argv[2]
    print(json.dumps(sellar(route, sys.argv[3]) if action == "sellar" else verificar(route)))
