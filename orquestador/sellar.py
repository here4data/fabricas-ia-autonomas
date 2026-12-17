"""Sella la suite de un producto solo si discrimina: la implementación de referencia pasa todo, un producto vacío
falla todo y cada mutante (referencia con un defecto plantado) hace fallar al menos un criterio.
Lección de Segundo Cerebro: dos defectos de CA19 costaron dos sesiones a la fábrica.

Uso: python3.12 fabricas/sellar.py <producto> [--paralelo N] [--reusar]

evaluador/referencia/ es un producto completo que cumple el PRD; evaluador/mutantes/<nombre>/ son archivos que se
superponen a la referencia. Los mutantes se evalúan en paralelo, cada uno en su ruta. Con --reusar, la referencia y el
vacío no se reevalúan si ya tienen resultado con exactamente la misma suite (huella de los archivos)."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import FAB, PY, Producto  # noqa: E402
import huella  # noqa: E402


def _ruta(prod, nombre, fuente, superponer=None):
    route = prod.dir / "rutas" / nombre
    if route.exists():
        shutil.rmtree(route)
    (route / "evidencia").mkdir(parents=True)
    shutil.copytree(fuente, route / "producto")
    if superponer:
        shutil.copytree(superponer, route / "producto", dirs_exist_ok=True)
    huella.sellar(route, "sellado")
    return route


def _resultado(prod, nombre):
    ac = prod.ruta(nombre) / "evidencia/candidato-01/ac-automated.json"
    return {k: v["automated"] for k, v in json.loads(ac.read_text(encoding="utf-8")).items()} if ac.is_file() else None


def _evaluar(prod, nombre, fuente, superponer=None, firma=None, reusar=False):
    marca = prod.ruta(nombre) / "evidencia/suite.sha256"
    if reusar and marca.is_file() and marca.read_text() == firma and _resultado(prod, nombre):
        print(f"{nombre}: reutilizado", flush=True)
        return _resultado(prod, nombre)
    _ruta(prod, nombre, fuente, superponer)
    with open(prod.dir / f"sellado-{nombre}.log", "w", encoding="utf-8") as log:
        subprocess.run([PY, FAB / "evaluar.py", prod.id, nombre, "1"], stdout=log, stderr=subprocess.STDOUT, check=False)
    marca.write_text(firma)
    res = _resultado(prod, nombre) or {c: "BLOCKED" for c in prod.criterios}
    print(f"{nombre}: {sum(v == 'PASS' for v in res.values())}/{len(res)} PASS", flush=True)
    return res


def main(ident, paralelo, reusar):
    prod = Producto(ident)
    files = {p.relative_to(prod.suite).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
             for p in sorted(prod.suite.rglob("*")) if p.is_file() and "__pycache__" not in p.parts}
    firma = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
    # Respaldo del último sello válido antes de tocarlo (9 dic: un --solo sin respaldo falló y borró el registro de los
    # 12 mutantes). --solo lo necesita y se niega a empezar sin él.
    anterior = prod.sello.with_name("seal.json.anterior")
    try:
        actual = json.loads(prod.sello.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        actual = {}
    if "validacion" in actual:
        anterior.write_text(json.dumps(actual, indent=2), encoding="utf-8")
    if SOLO and not anterior.is_file():
        raise SystemExit("--solo necesita un sello válido previo (seal.json o seal.json.anterior); corre el sello completo")
    prod.sello.write_text(json.dumps({"files": files, "provisional": True}, indent=2), encoding="utf-8")
    ref_dir = prod.dir / "evaluador/referencia"
    trabajos = {"_referencia": (ref_dir, None), "_vacio": (prod.base, None)}
    for mut in sorted(p for p in (prod.dir / "evaluador/mutantes").glob("*") if p.is_dir()):
        trabajos[f"_mutante-{mut.name}"] = (ref_dir, mut)
    previo = {}
    if SOLO:  # revalidación acotada tras corregir pruebas puntuales: el resto conserva su resultado anterior
        val = json.loads(prod.sello.with_name("seal.json.anterior").read_text())["validacion"]
        previo = {f"_mutante-{k}": {c: ("FAIL" if c in v else "PASS") for c in prod.criterios}
                  for k, v in val["mutantes_detectados_por"].items()}
        trabajos = {k: v for k, v in trabajos.items() if k in SOLO}
    with ThreadPoolExecutor(max_workers=paralelo) as pool:
        futuros = {n: pool.submit(_evaluar, prod, n, f, s, firma, reusar and n in ("_referencia", "_vacio"))
                   for n, (f, s) in trabajos.items()}
        res = {**previo, **{n: fu.result() for n, fu in futuros.items()}}
    ref, vacio = res.pop("_referencia"), res.pop("_vacio")
    mutantes = {n.removeprefix("_mutante-"): [k for k, v in r.items() if v != "PASS"] for n, r in res.items()}
    informe = dict(referencia=ref, vacio=vacio, fallan_con_referencia=[k for k, v in ref.items() if v != "PASS"],
                   pasan_con_vacio=[k for k, v in vacio.items() if v == "PASS"], mutantes_detectados_por=mutantes,
                   mutantes_sobrevivientes=[m for m, fallos in mutantes.items() if not fallos])
    print(json.dumps(informe, indent=2), flush=True)
    if informe["fallan_con_referencia"] or informe["pasan_con_vacio"] or informe["mutantes_sobrevivientes"]:
        prod.sello.unlink()
        raise SystemExit("suite NO sellada: debe pasar con la referencia, fallar con el vacío y detectar cada mutante")
    prod.sello.write_text(json.dumps({"files": files, "sellado": time.time(), "validacion": informe}, indent=2),
                          encoding="utf-8")
    print(f"suite sellada: {len(files)} archivos")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("--paralelo", type=int, default=5)
    ap.add_argument("--reusar", action="store_true")
    ap.add_argument("--solo", nargs="*", default=[], help="revalidar solo estas rutas (además de _referencia y _vacio)")
    a = ap.parse_args()
    SOLO = set(a.solo) | ({"_referencia", "_vacio"} if a.solo else set())
    main(a.producto, a.paralelo, a.reusar)
