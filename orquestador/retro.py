"""Redacta el encargo de reintento desde un candidato evaluado.

Solo comportamiento observable: criterio, mensaje de la aserción, salida de la etapa que cortó la evaluación y
lo que vio la revisión visual. Nunca código de prueba ni rutas del evaluador. Incluye la lista de criterios que ya
pasan, para que el arreglo no rompa lo que estaba bien (lección del Atlas: cc-sdd encogió el mapa al arreglar zoom)."""
import json
from pathlib import Path
import re

HEADER = re.compile(r"^(FAIL|ERROR): (test_\S+) \(([^)]+)\)$", re.M)
EXC = re.compile(r"^[A-Za-z_.]*(Error|Exception|Exit|Timeout)\w*:", re.M)
MAX_LINES = 40


from comun import cargar_harness  # noqa: E402


def _ac(name):
    found = re.findall(r"ac(\d\d)", name.lower())
    return f"AC{found[0]}" if found else "sin criterio"


def _mensaje(block):
    lines = block.splitlines()
    start = next((i for i, l in enumerate(lines) if EXC.match(l)), None)
    if start is None:
        kept = [l for l in lines if l.strip() and not l.lstrip().startswith(("File \"", "Traceback", "^"))][-8:]
    else:
        kept, calls = [], 0
        for line in lines[start:]:
            if line.startswith("Call log:"):
                calls = 1
                continue
            if calls:
                if calls > 2 or not line.strip():
                    break
                calls += 1
            kept.append(line.rstrip())
    kept = [l for l in kept if not re.match(r"^(Ran \d+ tests?|FAILED \(|OK$)", l)]
    kept = [l for l in kept if 'File "' not in l and "self.assert" not in l and "def test_" not in l]
    return "\n".join(kept[:MAX_LINES]).strip()


def fallos(candidate):
    found = []
    for log in sorted(Path(candidate).glob("*.log")):
        text = log.read_text(encoding="utf-8", errors="replace")
        heads = list(HEADER.finditer(text))
        for i, h in enumerate(heads):
            end = heads[i + 1].start() if i + 1 < len(heads) else len(text)
            block = text[h.end():end].split("\n" + "=" * 70)[0]
            block = "\n".join(l for l in block.splitlines() if set(l.strip()) != {"-"})
            found.append(dict(etapa=log.stem, ac=_ac(h.group(2)), prueba=h.group(2), tipo=h.group(1),
                              mensaje=_mensaje(block)))
    return found


def _etapa_cortada(prod, candidate):
    outcomes = json.loads((candidate / "outcomes.json").read_text(encoding="utf-8")) \
        if (candidate / "outcomes.json").is_file() else {}
    for etapa in prod.etapas:
        rec = outcomes.get(etapa["id"])
        if rec and rec["code"] and not HEADER.search((candidate / f"{etapa['id']}.log").read_text(
                encoding="utf-8", errors="replace")):
            log = candidate / f"{etapa['id']}.log"
            tail = log.read_text(encoding="utf-8", errors="replace").splitlines()[-MAX_LINES:]
            tail = [l for l in tail if "evaluador" not in l and 'File "' not in l and ".fabricas-eval" not in l]
            cmd = etapa.get("cmd") or "pruebas de aceptación"
            return etapa["id"], cmd, rec["code"], "\n".join(tail)
    return None


def redactar(prod, candidate, cambios=True, aclaracion=""):
    candidate = Path(candidate)
    parts = [f"Reintento de {prod.cfg['nombre']}. Tu entrega anterior se empaquetó como ZIP y se probó en una copia "
             f"limpia con la suite independiente. Sigue valiendo todo el encargo original, {prod.cfg['prd']} y "
             f"{prod.cfg['contrato']}. Corrige en este checkout los comportamientos que fallaron, sin romper los que "
             "pasaron. No busques ni modifiques las pruebas externas. Ejecuta tus controles locales antes de cerrar y "
             "registra comandos y resultados observados. No declares aceptación.\n"]
    if not cambios:
        parts.append("Atención: el código del producto no cambió en tu sesión anterior; los mismos fallos siguen "
                     "presentes. Si no logras reproducirlos, escribe primero una reproducción mínima y su resultado, y "
                     "después cambia el producto.\n")
    cut = _etapa_cortada(prod, candidate)
    if cut:
        stage, cmd, code, tail = cut
        parts.append(f"La etapa `{stage}` (`{cmd}`) terminó con código {code} y cortó la evaluación. "
                     f"Salida observada:\n```\n{tail}\n```\n")
    fails = fallos(candidate)
    if fails:
        parts.append(f"Fallaron {len(fails)} comprobaciones:\n")
        for n, f in enumerate(fails, 1):
            parts.append(f"{n}. {f['ac']} · {f['prueba']} ({f['etapa']}, {f['tipo']})\n```\n{f['mensaje']}\n```\n")
    if aclaracion:
        parts.append(f"Aclaración del evaluador, como secuencia observable:\n{aclaracion.strip()}\n")
    extra = cargar_harness().get("reparacion_extra")
    if extra:
        parts.append(extra.strip() + "\n")
    visual = candidate / "revision-visual.md"
    if visual.is_file():
        text = visual.read_text(encoding="utf-8-sig").strip()
        if text.splitlines()[-1].strip() == "VEREDICTO VISUAL: FAIL":
            body = "\n".join(l for l in text.splitlines() if not l.startswith(("#", "VEREDICTO")))
            parts.append(f"La revisión visual de las capturas encontró:\n{body.strip()}\n")
    ac = candidate / "ac-automated.json"
    if ac.is_file():
        verdes = [k for k, v in json.loads(ac.read_text(encoding="utf-8")).items() if v["automated"] == "PASS"]
        if verdes:
            parts.append(f"Estos criterios ya pasan y deben seguir pasando: {', '.join(verdes)}.\n")
    return "\n".join(parts).strip() + "\n"
