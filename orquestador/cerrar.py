"""Cierra un candidato aceptado: 100 % de criterios automáticos, revisión visual PASS y huella intacta.

Uso: python3.12 fabricas/cerrar.py <producto> <método> <n>

La entrega (rutas/<método>/entrega) es un repo git propio con el producto del ZIP, el build ya generado por la
evaluación (dist/) y la evidencia, para poder servirla sin pasos extra."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import Producto  # noqa: E402
import huella  # noqa: E402
from evaluar import LOCAL  # noqa: E402


def main(ident, metodo, n):
    prod = Producto(ident)
    route = prod.ruta(metodo)
    ev = route / "evidencia"
    cand = ev / f"candidato-{n:02d}"
    auto = json.loads((cand / "evaluacion.json").read_text(encoding="utf-8"))
    review = (cand / "revision-visual.md").read_text(encoding="utf-8-sig").strip().splitlines()[-1].strip()
    assert auto["automated_all_pass"] and not auto["source_changed"], "candidato sin 100 % automático"
    assert review == "VEREDICTO VISUAL: PASS", "revisión visual no aprobada"
    huella.verificar(route)
    entrega = route / "entrega"
    assert not entrega.exists(), "ya existe una entrega"
    local = LOCAL / prod.id / metodo / f"candidato-{n:02d}"
    shutil.copytree(local, entrega, ignore=shutil.ignore_patterns("node_modules", ".git", "__pycache__", ".venv", ".ruff_cache",
                                                                     ".pytest_cache"))
    dest = entrega / "evidence"
    dest.mkdir(exist_ok=True)
    for f in ("RESULTADO.md", "revision-visual.md", "ac-automated.json", "outcomes.json"):
        if (cand / f).is_file():
            shutil.copy2(cand / f, dest / f)
    if (cand / prod.capturas).is_dir():
        shutil.copytree(cand / prod.capturas, dest / prod.capturas, dirs_exist_ok=True)
    git = ["git", "-c", "user.name=Factory Pilot", "-c", "user.email=factory-pilot@localhost"]
    subprocess.run(["git", "-c", "init.defaultBranch=main", "init", "-q"], cwd=entrega, check=True)
    subprocess.run(["git", "config", "--local", "core.autocrlf", "false"], cwd=entrega, check=True)
    subprocess.run(["git", "add", "-A", "-f", "."], cwd=entrega, check=True)  # repo nuevo y propio: incluye dist/
    subprocess.run(git + ["commit", "-qm", f"Deliver accepted {prod.id} built by {metodo}"], cwd=entrega, check=True)
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=entrega, text=True).strip()
    with (cand / "cierre.json").open("x", encoding="utf-8") as out:
        json.dump(dict(accepted=True, archive_sha256=auto["archive_sha256"], finished=time.time(),
                       local_commit=commit, entrega=str(entrega)), out, indent=2)
    print(f"{prod.id} {metodo} ACCEPTED {commit[:7]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1], sys.argv[2], int(sys.argv[3])))
