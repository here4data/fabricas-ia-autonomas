"""Piezas comunes del orquestador genérico de fábricas: configuración del producto, rutas y entorno.

Un producto vive en pilotos/<id>/ con fabrica.json. Las rutas de construcción quedan en
pilotos/<id>/rutas/<método>/{producto,evidencia,estado.json}. Sin API keys: Claude y Copilot usan el login
del usuario."""
import json
import os
from pathlib import Path
import subprocess
import sys

FAB = Path(__file__).resolve().parent
RAIZ = FAB.parent  # <repo>
PILOTOS = RAIZ / "pilotos"
METODOS = ("dark", "spec", "bmad", "openspec", "cc-sdd", "ralph", "openhands", "mini-swe")
CLIENTE = {"dark": "copilot", "spec": "copilot", "bmad": "copilot", "openspec": "claude", "cc-sdd": "claude",
           "ralph": "claude", "openhands": "claude", "mini-swe": "claude"}
# Variantes de modelo (PRD 04, brazo "fábrica vs modelo"): misma fábrica, otro modelo. La ruta se llama como la
# variante; la lógica nativa es la de la fábrica base. Un producto las activa con "variantes": [...] en fabrica.json.
VARIANTES = {"dark-gpt": ("dark", "gpt-6.2-sol"), "spec-gpt": ("spec", "gpt-6.2-sol"),
             "spec-openai": ("spec", "gpt-6.2-sol"), "spec-google": ("spec", "gemini-4-hydrogen"),
             "spec-google-neon": ("spec", "gemini-4-neon")}
# Variantes con arquitecto separado (Spec Kit en dos pasos: el arquitecto deja spec/plan/tasks sin código y el
# constructor, el modelo de VARIANTES, implementa y repara) y tema visual fijo (fabricas/temas/<tema>.md -> TEMA.md).
ARQUITECTO = {"spec-openai": "gpt-6.2-astra", "spec-google": "gemini-4-carbon", "spec-google-neon": "gemini-4-carbon"}
TEMA_FIJO = {"spec-openai": "invernadero", "spec-google": "invernadero", "spec-google-neon": "invernadero"}
CLIENTE.update({v: CLIENTE[b] for v, (b, _) in VARIANTES.items()})
TODOS = METODOS + tuple(VARIANTES)
MODELO_POR_DEFECTO = {"copilot": "claude-sonnet-5.5", "claude": "sonnet"}


# Piloto de mejora continua (método Harness², 9 dic): una ruta "<método>__h-<etiqueta>" corre el mismo método en su propia
# carpeta y con el harness de fabricas/harness/candidatos/<etiqueta>.json (sin archivo = harness base). Así bases y
# candidatos no se pisan y la lógica de cada fábrica no cambia.
def registrar_alias(alias):
    if "__h-" not in alias or alias in VARIANTES:
        return
    origen = alias.split("__h-", 1)[0]
    if origen in VARIANTES:
        VARIANTES[alias] = VARIANTES[origen]
    elif origen in METODOS:
        VARIANTES[alias] = (origen, MODELO_POR_DEFECTO[CLIENTE[origen]])
    else:
        return
    CLIENTE[alias] = CLIENTE[origen]
    for d in (ARQUITECTO, TEMA_FIJO):
        if origen in d:
            d[alias] = d[origen]


def etiqueta_harness(metodo):
    return metodo.split("__h-", 1)[1] if "__h-" in metodo else ""


def cargar_harness(etiqueta=None):
    """Ranuras de texto del harness candidato (encargo_extra, lecciones, nota_entorno, arquitecto_extra,
    constructor_extra, reparacion_extra). Sin etiqueta o sin archivo: {} (harness base)."""
    etiqueta = os.environ.get("FABRICA_HARNESS", "") if etiqueta is None else etiqueta
    if not etiqueta:
        return {}
    ruta = Path(__file__).resolve().parent / "harness" / "candidatos" / f"{etiqueta}.json"
    return json.loads(ruta.read_text(encoding="utf-8")) if ruta.is_file() else {}


for _t in sys.argv[1:]:
    registrar_alias(_t)
TODOS = METODOS + tuple(VARIANTES)


def base(metodo):
    """Fábrica base de una ruta: 'dark-gpt' -> 'dark'; las 8 fábricas se devuelven a sí mismas."""
    return VARIANTES[metodo][0] if metodo in VARIANTES else metodo


def modelo(metodo):
    """Modelo de la ruta: el de la variante, o el por defecto de su cliente."""
    if metodo in ARQUITECTO:
        return f"{ARQUITECTO[metodo]} → {VARIANTES[metodo][1]}"
    return VARIANTES[metodo][1] if metodo in VARIANTES else MODELO_POR_DEFECTO[CLIENTE[metodo]]

PY = "~/.local/bin/python3.12"
NODE_BIN = "~/.nvm/versions/node/v24.18.0/bin"
BIN = {
    "copilot": "~/.local/bin/copilot",
    "claude": "~/.local/bin/claude",
    "specify": str(Path.home() / ".cache/uv/environments-v2/df74162caebca218/895636b18f5f4b0f/bin/specify"),
    "bmad_bin": str(Path.home() / ".cache/uv/environments-v2/df74162caebca218/5190fa9a4bd96787/bin"),
    "openspec": str(Path.home() / ".npm/_npx/49178790830b1a11/node_modules/.bin/openspec"),
    "cc-sdd": str(Path.home() / ".npm/_npx/0f6f7ebe58a6e157/node_modules/.bin/cc-sdd"),
    "dark_python": "~/factory-dark-runtime/venv/bin/python",
    "dark_vendor": str(PILOTOS / "fabrica-autonoma-v2/vendor/dark-factory"),
    "mini": "~/.venvs/mini-swe-agent/bin/mini",
    "mini_puente": str(FAB / "vendor/mini_puente"),
    "canvas": str(Path.home() / ".npm/_npx/9fe5e41d82c478d8/node_modules/@openhands/agent-canvas/bin/agent-canvas.mjs"),
}
# Evaluador Windows compartido: Python con Playwright 1.56.0 y Chromium fijado del piloto Atlas.
WIN_PY = r"<repo>\pilotos\ai-world-atlas\.venv\Scripts\python.exe"
WIN_BROWSERS = r"<repo>\pilotos\ai-world-atlas\.browsers"
# Marco BMAD (archivos del framework, no de producto) fijado en la ronda 1 del Atlas.
BMAD_SEMILLA = (PILOTOS / "ai-world-atlas/rutas/bmad/producto", "afaaf3f", "2f6c039")

ENV = {**os.environ, "PATH": f"{NODE_BIN}:~/.local/bin:{os.environ['PATH']}"}
ENV.pop("CLAUDECODE", None)  # los clientes hijos no deben creerse anidados en esta sesión

OBLIGATORIOS = ("id", "nombre", "prd", "contrato", "criterios", "etapas")


def win(path):
    """<local> -> C:\\x\\y"""
    p = str(Path(path).resolve())
    assert p.startswith("/mnt/") and len(p) > 6, f"ruta fuera de una unidad Windows: {p}"
    return p[5].upper() + ":" + p[6:].replace("/", "\\")


class Producto:
    """fabrica.json validado. Ejemplo mínimo en pilotos/humo-divisas/fabrica.json."""

    def __init__(self, ident):
        self.dir = PILOTOS / ident
        cfg_path = self.dir / "fabrica.json"
        if not cfg_path.is_file():
            raise SystemExit(f"falta {cfg_path}")
        self.cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
        faltan = [k for k in OBLIGATORIOS if k not in self.cfg]
        if faltan:
            raise SystemExit(f"fabrica.json sin {faltan}")
        self.id = self.cfg["id"]
        self.base = self.dir / "base"
        self.suite = self.dir / "evaluador/tests"
        self.sello = self.dir / "evaluador/seal.json"
        for p in (self.base / self.cfg["prd"], self.base / self.cfg["contrato"]):
            if not p.is_file():
                raise SystemExit(f"falta {p}")
        self.criterios = list(self.cfg["criterios"])
        self.etapas = self.cfg["etapas"]  # [{"id","argv","timeout"}], argv relativo al checkout
        self.pruebas_producto = self.cfg.get("pruebas_producto", ["tests/unit", "tests/e2e"])
        self.capturas = self.cfg.get("capturas", "screenshots")
        self.sonda = self.cfg.get("sonda")  # script de sonda de navegador opcional, relativo al producto
        self.preparar_entrega = self.cfg.get("preparar_entrega", [])
        self.claude_bash = self.cfg.get("claude_bash", [])
        self.extra = self.cfg.get("encargo_extra", "")
        self.idioma_ui = self.cfg.get("idioma_ui", "inglés")
        # carpetas que el producto crea al ejecutarse (PRD 06: data/ de SQLite): ni se empaquetan ni cuentan como
        # fuente modificada; la suite las borra entre pruebas
        self.runtime_entradas = list(self.cfg.get("runtime", []))  # carpetas o patrones (huella.es_runtime)
        self.runtime = [tuple(Path(d).parts) for d in self.runtime_entradas if not any(c in d for c in "*?[")]

    def tema(self, metodo):
        """Tema visual fijo de esa variante en este producto, o None. Un producto con "tema_fijo": false da libertad
        visual a todas (PRD 06: las variantes de la fase F no arrastran el invernadero)."""
        return TEMA_FIJO.get(metodo) if self.cfg.get("tema_fijo", True) else None

    @property
    def metodos(self):
        """Las 8 fábricas más las variantes que declare el producto, en orden."""
        return METODOS + tuple(v for v in self.cfg.get("variantes", []) if v in VARIANTES)

    def ruta(self, metodo):
        return self.dir / "rutas" / metodo


def sh(cmd, cwd=None, log=None, env=None, timeout=None):
    """Ejecuta y devuelve el código; con log, agrega stdout+stderr al archivo."""
    print("$", cmd if isinstance(cmd, str) else " ".join(map(str, cmd)), flush=True)
    out = open(log, "a", encoding="utf-8") if log else None
    try:
        return subprocess.run(cmd, cwd=cwd, env=env or ENV, stdout=out, stderr=subprocess.STDOUT if out else None,
                              shell=isinstance(cmd, str), timeout=timeout).returncode
    except subprocess.TimeoutExpired:
        return 124
    finally:
        if out:
            out.close()


def win_python(args, cwd=None, env=None, log=None, timeout=None):
    """Corre el Python de Windows (WIN_PY) directo por la interoperabilidad de WSL, sin PowerShell.

    9 dic 2026: powershell.exe y pwsh.exe quedaron colgados del lado de Windows (ni `echo x` respondía) y trabaron una
    etapa e2e 75 min; cmd.exe y los .exe directos seguían funcionando. Las variables van por WSLENV con su valor tal
    cual (ya son rutas de Windows); `cwd` es una ruta WSL bajo /mnt/c. Siempre con timeout."""
    extra = {"PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8", "PLAYWRIGHT_BROWSERS_PATH": WIN_BROWSERS,
             **(env or {})}
    entorno = {**ENV, **extra, "WSLENV": ":".join([*extra, *[x for x in ENV.get("WSLENV", "").split(":") if x]])}
    return sh([wsl(WIN_PY), *[str(a) for a in args]], cwd=cwd, env=entorno, log=log, timeout=timeout or 600)


def wsl(ruta_windows):
    """C:\\x\\y -> <local>"""
    unidad, resto = ruta_windows.split(":", 1)
    return f"/mnt/{unidad.lower()}" + resto.replace("\\", "/")


def powershell(script, log=None, timeout=600):
    """Corre PowerShell en Windows. `script` no debe contener comillas dobles. Siempre con timeout (9 dic: una llamada
    sin timeout quedó colgada 75 min); para Python de Windows, preferir win_python()."""
    return sh(["powershell.exe", "-NoProfile", "-c", script], log=log, timeout=timeout or 600)


def historial_valido(h):
    """Historial sin las sesiones de construcción descartadas (reinicio de WSL, defectos del orquestador): no son
    trabajo de la fábrica. Se corta en el último evento de descarte de la fase construir; las evaluaciones se
    conservan (son del evaluador, no de la fábrica)."""
    corte = max((i for i, x in enumerate(h)
                 if (x["evento"] in ("defecto_orquestador", "interrupcion")
                     or ("reinicio" in x.get("detalle", "") and "huella" not in x.get("detalle", "")))
                 and x.get("fase", "construir") == "construir"), default=-1)
    # una construcción seguida de `arquitectura_fallida` fue un intento del arquitecto apartado (corte del proveedor):
    # no es una sesión ni una reparación de la fábrica; su costo se cuenta aparte como desperdicio
    apartadas = {i for i, x in enumerate(h[:-1]) if x["evento"] == "construccion"
                 and h[i + 1]["evento"] == "arquitectura_fallida"}
    return [x for i, x in enumerate(h) if (i > corte or x["evento"] != "construccion") and i not in apartadas]
