"""Animación "las fábricas construyendo" de un producto: réplicas reales (telemetria_v2) cargadas en el visor
Mission Control del PRD 03v2 (el de cc-sdd) y empaquetadas en un solo HTML.

Uso: python3.12 fabricas/mission_control.py <producto> <método> [<método> ...]
Salida: pilotos/<producto>/html-unico/<producto>-mission-control.html

Las esperas humanas largas (> 30 min sin eventos, p. ej. la revisión visual) se comprimen en un evento WAIT de 30 s
para que la animación no quede parada: es lo que se hizo a mano en el PRD 06 (9 dic), ahora como script."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import ENV, PILOTOS  # noqa: E402
import html_unico  # noqa: E402

VISOR = PILOTOS / "03v2-mission-control" / "rutas" / "cc-sdd" / "producto"
HUECO_MS = 30 * 60000


def comprimir(replay):
    ev, corrido, nuevos = replay["events"], 0, []
    for i, e in enumerate(ev):
        if i and e["tMs"] - ev[i - 1]["tMs"] > HUECO_MS:
            hueco = e["tMs"] - ev[i - 1]["tMs"]
            corrido += hueco - 60000
            nuevos.append({"etapa": "visual", "tipo": "WAIT", "actor": "revisor humano",
                           "summary": f"Espera humana: {hueco / 60000:.0f} min (comprimida en la animación)",
                           "id": f"w{i:03d}", "tMs": ev[i - 1]["tMs"] + 30000})
        e = dict(e)
        e["tMs"] -= corrido
        nuevos.append(e)
    replay["events"] = nuevos
    replay["totalDurationMs"] = nuevos[-1]["tMs"] + 1000
    return replay


def main(ident, metodos):
    runs = PILOTOS / ident / "runs"
    replays = [comprimir(json.loads((runs / f"replay-{m}.json").read_text(encoding="utf-8"))) for m in metodos]
    w = Path(f"/tmp/mc-{ident}")
    if w.exists():
        shutil.rmtree(w)
    shutil.copytree(VISOR, w, ignore=shutil.ignore_patterns("node_modules", "dist", ".git", ".kiro", ".claude"))
    (w / "public" / "replays.json").write_text(json.dumps(replays, ensure_ascii=False), encoding="utf-8")
    for cmd in ("npm install --no-audit --no-fund", "npx tsc --noEmit", "npm run build"):
        r = subprocess.run(["bash", "-lc", cmd], cwd=w, env=ENV, capture_output=True, text=True, timeout=900)
        if r.returncode:
            raise SystemExit(f"{cmd} falló:\n{r.stdout[-2000:]}{r.stderr[-2000:]}")
    out = PILOTOS / ident / "html-unico" / f"{ident}-mission-control.html"
    out.parent.mkdir(exist_ok=True)
    h = html_unico.construir(w / "dist")
    out.write_text(h if isinstance(h, str) else h.decode(), encoding="utf-8")
    for r in replays:
        print(r.get("factory", {}).get("id", "?") if isinstance(r.get("factory"), dict) else "", round(r["totalDurationMs"] / 60000, 1), "min")
    print(out, round(out.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
