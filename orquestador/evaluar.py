"""Evalúa un candidato congelado con la suite sellada del producto.

Uso (WSL): python3.12 fabricas/evaluar.py <producto> <método> <n>

1. Verifica la huella del producto y el sello de la suite.
2. Empaqueta el producto en un ZIP (sin sus propias pruebas) y le agrega la suite sellada.
3. Descomprime en una copia limpia en disco local de WSL y corre ahí las etapas `wsl` (p. ej. npm install,
   tsc y build).
4. Copia el checkout, sin node_modules, a la evidencia y corre las etapas `windows` con el Python y el
   Chromium fijados del evaluador.
5. Asigna resultados a criterios: una etapa con `criterio` pasa si su código es 0; los tests cuyo nombre contiene
   acNN pasan si todos sus casos dieron ok."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys
import time
from zipfile import ZIP_DEFLATED, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import ENV, WIN_BROWSERS, WIN_PY, Producto, powershell, sh, win, win_python  # noqa: E402
import huella  # noqa: E402

LOCAL = Path.home() / ".fabricas-eval"
NO_COPIAR = {"node_modules", ".git", ".venv", "data", "__pycache__", ".ruff_cache", ".pytest_cache"}  # PRD 07: Python
# "test_x (mod.Clase.test_x) ... ok"; el veredicto puede quedar líneas abajo si algo escribe en medio (warnings)
TEST_LINE = re.compile(r"^(test_\S+) \(([^)]+)\)(?:\n[^\n]*?)?\s*\.\.\.(?:.|\n)*?(?:^|\s)(ok|FAIL|ERROR|skipped)\b", re.M)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def arbol(root, skip=("node_modules", "dist", ".git", "__pycache__", ".venv", ".ruff_cache", ".pytest_cache")):
    """Fuentes del checkout; excluye artefactos que la propia evaluación genera (lockfile, build, caché)."""
    return {p.relative_to(root).as_posix(): digest(p) for p in sorted(root.rglob("*"))
            if p.is_file() and not any(s in p.relative_to(root).parts for s in skip)
            and p.name != "package-lock.json" and not p.name.endswith(".tsbuildinfo")}


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")


def sello_ok(prod, espera=5400):
    """Las rutas de sellado (_referencia, _vacio, _mutante-*) usan el sello provisional; las fábricas esperan al
    sello definitivo, para no ser evaluadas con una suite que todavía puede cambiar."""
    t0 = time.time()
    while not getattr(prod, "sellando", False):
        seal = json.loads(prod.sello.read_text(encoding="utf-8")) if prod.sello.is_file() else {"provisional": True}
        if not seal.get("provisional"):
            break
        assert time.time() - t0 < espera, "la suite no quedó sellada a tiempo"
        time.sleep(30)
    seal = json.loads(prod.sello.read_text(encoding="utf-8"))
    actual = {p.relative_to(prod.suite).as_posix(): digest(p) for p in sorted(prod.suite.rglob("*"))
              if p.is_file() and "__pycache__" not in p.parts}
    assert actual == seal["files"], "La suite sellada cambió desde su sello"


def empaquetar(prod, metodo, product, package):
    excluir = [tuple(Path(d).parts) for d in prod.pruebas_producto]
    with ZipFile(package, "x", compression=ZIP_DEFLATED) as archive:
        for p in sorted(product.rglob("*")):
            rel = p.relative_to(product)
            if any(part in huella.IGNORED for part in rel.parts) or p.is_symlink() or not p.is_file():
                continue
            if metodo == "ralph" and rel.parts[:2] == ("scripts", "ralph"):
                continue
            if any(rel.parts[:len(e)] == e for e in excluir) or huella.es_runtime(rel, prod.runtime_entradas):
                continue
            archive.write(p, rel.as_posix())
        for p in sorted(prod.suite.rglob("*")):
            if p.is_file() and "__pycache__" not in p.parts:
                archive.write(p, "tests/" + p.relative_to(prod.suite).as_posix())


def criterios(prod, out, outcomes):
    tests = {c: [] for c in prod.criterios}
    for etapa in prod.etapas:
        if etapa.get("criterio") and etapa["id"] in outcomes:
            tests[etapa["criterio"]].append(dict(test=f"etapa:{etapa['id']}", log=f"{etapa['id']}.log",
                                                 status="ok" if outcomes[etapa["id"]]["code"] == 0 else "FAIL"))
    for etapa in prod.etapas:
        log = out / f"{etapa['id']}.log"
        if etapa.get("criterio") or not log.is_file():
            continue
        for m in TEST_LINE.finditer(log.read_text(encoding="utf-8", errors="replace")):
            method, name, verdict = m.groups()
            for num in re.findall(r"ac(\d\d)", method.lower()):
                key = f"AC{num}"
                if key in tests:
                    tests[key].append(dict(test=name, status=verdict, log=log.name))
    ac = {k: dict(automated="PASS" if v and all(t["status"] == "ok" for t in v) else "FAIL" if v else "BLOCKED",
                  tests=v) for k, v in tests.items()}
    write_json(out / "ac-automated.json", ac)
    return ac


def main(ident, metodo, n):
    prod = Producto(ident)
    route = prod.ruta(metodo)
    product, report = route / "producto", route / "evidencia"
    out = report / f"candidato-{n:02d}"
    out.mkdir()
    huella.verificar(route)
    prod.sellando = metodo.startswith("_")
    sello_ok(prod)
    package = out / f"{prod.id}.zip"
    empaquetar(prod, metodo, product, package)
    local = LOCAL / prod.id / metodo / f"candidato-{n:02d}"
    if local.exists():
        shutil.rmtree(local)
    local.mkdir(parents=True)
    with ZipFile(package) as archive:
        archive.extractall(local)
    antes = {k: v for k, v in arbol(local).items() if not huella.es_runtime(k, prod.runtime_entradas)}
    outcomes = {}
    capturas = out / prod.capturas
    capturas.mkdir()
    win_checkout = None
    gate = {e["id"] for e in prod.etapas if e.get("criterio")}
    for etapa in prod.etapas:
        if any(v["code"] for k, v in outcomes.items() if k in gate):  # sin gate verde no hay build que probar
            break
        start = time.monotonic()
        log = out / f"{etapa['id']}.log"
        log.touch()
        if etapa.get("host", "wsl") == "wsl":
            env = {**ENV, "APP_DIST": str(local / "dist"), "EVIDENCIA": str(capturas), "CI": "1"}
            code = sh(["bash", "-lc", etapa["cmd"]], cwd=local, log=log, env=env, timeout=etapa.get("timeout", 600))
        else:
            if win_checkout is None:  # copia accesible desde Windows, con dist pero sin node_modules
                win_checkout = out / "checkout"
                shutil.copytree(local, win_checkout, ignore=shutil.ignore_patterns(*NO_COPIAR))
            env_win = {"PYTHONWARNINGS": "ignore::ResourceWarning", "APP_DIST": win(win_checkout / "dist"),
                       "EVIDENCIA": win(capturas)}
            import fcntl  # una sola suite de navegador a la vez en Windows: evita timeouts y saturar la RAM
            with open("/tmp/fabricas-windows.lock", "w") as candado:
                fcntl.flock(candado, fcntl.LOCK_EX)
                code = win_python(["-B", win(Path(__file__).parent / "correr_win.py"), win(log), *etapa["argv"]],
                                  cwd=win_checkout, env=env_win, timeout=etapa.get("timeout", 600))
        outcomes[etapa["id"]] = dict(code=code, seconds=round(time.monotonic() - start, 2), host=etapa.get("host", "wsl"))
        write_json(out / "outcomes.json", outcomes)
        print(f"{metodo} {etapa['id']} {code}", flush=True)
    despues = arbol(local)  # una sola pasada: recalcularlo por archivo era cuadrático (PRD 06, venv de Python)
    cambiados = sorted(k for k, v in antes.items() if despues.get(k) != v)
    ac = criterios(prod, out, outcomes)
    todo = all(v["automated"] == "PASS" for v in ac.values())
    write_json(out / "evaluacion.json", dict(archive_sha256=digest(package), source_changed=cambiados,
                                             outcomes=outcomes, automated_all_pass=todo, visual_review="PENDING"))
    filas = [f"# Aceptación de {prod.cfg['nombre']}", "", "| Criterio | Estado automatizado | Evidencia |", "|---|---|---|"]
    filas += [f"| {k} | {v['automated']} | {', '.join(sorted({t['log'] for t in v['tests']})) or 'Etapa pendiente'} |"
              for k, v in ac.items()]
    filas += ["", "Revisión visual pendiente. Esta tabla no concede aceptación integral.", ""]
    (out / "RESULTADO.md").write_text("\n".join(filas), encoding="utf-8")
    return 0 if todo and not cambiados else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1], sys.argv[2], int(sys.argv[3])))
