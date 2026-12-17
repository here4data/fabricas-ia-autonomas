#!/usr/bin/env python3
"""Arma una copia publicable y saneada del programa para GitHub y GitHub Pages. No toca el árbol de trabajo.

Uso: python3.12 fabricas/exportar_repo.py <destino> [url-del-repo] [--etapa 1|2|3]
     (p. ej. ~/publicar/fabricas-ia-autonomas https://github.com/<cuenta>/fabricas-ia-autonomas)

Etapas (una por post de LinkedIn; por omisión, la 3 = todo):
1. Ancla: README, galería con los 65 jugables, código de cada construcción, PRD, evaluador e informes por producto.
2. Modelos: + réplicas paso a paso, INFORME-FASE-F-CASAS.md y el filtro por casa en la galería.
3. Lecciones: + BITACORA, LECCIONES-APRENDIDAS, INFORME-MEJORA-CONTINUA, el Excel, el orquestador y la plantilla de PRD.
En el README, un bloque <!-- etapa:N --> ... <!-- /etapa --> aparece desde la etapa N y <!-- hasta:N --> ... <!-- /hasta -->
solo hasta la etapa N.

Incluye:
- docs/ (Pages): galería index.html, los 65 juegos y visores como HTML único jugable, y sus capturas;
- evidencia/: Excel, informes, réplicas, revisiones visuales, diseños, artefactos del arquitecto y el código fuente de
  cada construcción;
- prd/, orquestador/ y evaluador/ (suites, referencias y mutantes).

Saneo: rutas locales (/home/<usuario>, <local> y nombres de usuario se reemplazan; se aborta si aparece algo con forma
de secreto. Nada se publica desde aquí: el push lo hace el usuario o se hace con su confirmación.
"""
import getpass
import html
import json
import re
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PILOTOS, FAB = RAIZ / "pilotos", RAIZ / "fabricas"
sys.path.insert(0, str(FAB))
from comun import ARQUITECTO, VARIANTES, base, modelo  # noqa: E402

PRDS = [("01-sobrevive-comite", "Sobrevive al Comité", "Juego de cartas con decisiones de un comité ejecutivo"),
        ("02-simulador-caos", "Simulador de Caos", "Simulación de partículas en canvas"),
        ("03-mission-control", "Mission Control", "Visor de una corrida de fábrica (v1, telemetría sintética)"),
        ("03v2-mission-control", "Mission Control real", "Visor de los pasos reales de las 8 fábricas"),
        ("04-sin-conexion", "Sin Conexión", "Runner sin conexión con estética libre o tema fijo"),
        ("05a-cuatro-en-comun", "Cuatro en Común", "Puzzle diario de agrupación"),
        ("05b-escalera-de-ideas", "Escalera de Ideas", "Juego de fusión con física programada a mano"),
        ("06-retro-arcade", "Retro Arcade", "Prueba final: tres juegos retro y un hub en un solo HTML"),
        ("07-maquinitas-del-barrio", "Las Maquinitas del Barrio",
         "Cierre: consola de 8 bits con tres cartuchos originales, 2 jugadores y reto por enlace")]
NOMBRE = {"dark": "Dark Factory", "spec": "Spec Kit", "bmad": "BMAD", "openspec": "OpenSpec", "cc-sdd": "cc-sdd",
          "ralph": "Ralph", "openhands": "OpenHands", "mini-swe": "mini-SWE-agent"}
SECRETO = re.compile(r"sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|"
                     r"AIza[0-9A-Za-z_-]{30,}|xox[bpas]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY")
REPO = "https://github.com/OWNER/fabricas-ia-autonomas"
TEXTO = {".md", ".json", ".html", ".py", ".ts", ".tsx", ".css", ".txt", ".yml", ".yaml", ".toml", ".jsonl", ".js", ".csv"}
ETAPA = 3
# Nombre del usuario local, leído del sistema: si estuviera escrito aquí, la auditoría de publicación (que busca ese
# nombre en todo el paquete) rechazaría el propio orquestador (9 dic, entrega 3).
USUARIO = getpass.getuser()
ENTREGA = {}
EXCLUIR = {"node_modules", "dist", ".git", "__pycache__", ".browsers", ".venv", "checkout", "copilot-logs"}


def sanear(texto):
    texto = texto.replace("<repo>", "<repo>").replace("<repo>", "<repo>")
    texto = texto.replace("C:\\\\exp\\\\05_innovacion", "<repo>")
    texto = re.sub(r"/home/[A-Za-z0-9_.-]+", "~", texto)
    texto = re.sub(r"C:\\\\?Users\\\\?[A-Za-z0-9_.-]+", r"%USERPROFILE%", texto)
    texto = re.sub(r"/mnt/[a-z]/[^\s\"'\\<>]*", "<local>", texto)  # otros proyectos del equipo (no del programa)
    texto = re.sub(rf"(?i)\b{re.escape(USUARIO)}\b", "<usuario>", texto)
    return texto


def copiar(origen, destino):
    destino.parent.mkdir(parents=True, exist_ok=True)
    if origen.suffix in TEXTO:
        t = origen.read_text(encoding="utf-8", errors="replace")
        if SECRETO.search(t):
            raise SystemExit(f"ABORTA: algo con forma de secreto en {origen}")
        destino.write_text(sanear(t), encoding="utf-8")
    else:
        shutil.copy2(origen, destino)


def copiar_arbol(origen, destino, sufijos=None):
    if not origen.is_dir():
        return
    for f in origen.rglob("*"):
        if f.is_file() and not (set(f.relative_to(origen).parts) & EXCLUIR) and (sufijos is None or f.suffix in sufijos):
            copiar(f, destino / f.relative_to(origen))


def filtrar_readme(texto):
    texto = re.sub(r"<!-- etapa:(\d) -->\n?(.*?)<!-- /etapa -->\n?",
                   lambda m: m.group(2) if ETAPA >= int(m.group(1)) else "", texto, flags=re.S)
    texto = re.sub(r"<!-- hasta:(\d) -->\n?(.*?)<!-- /hasta -->\n?",
                   lambda m: m.group(2) if ETAPA <= int(m.group(1)) else "", texto, flags=re.S)
    return texto.replace("{REPO}", REPO).replace("{PAGES}", pages())


def pages():
    m = re.match(r"https://github.com/([^/]+)/([^/]+)", REPO)
    return f"https://{m.group(1).lower()}.github.io/{m.group(2)}/" if m else "docs/index.html"


def casa(m):
    t = modelo(m).lower()
    return "OpenAI" if "gpt" in t else "Google" if "gemini" in t else "Anthropic"


FABRICA_INFO = {
    "dark": ("dark-factory", "Dark Factory", "Agente mínimo en bucle",
             "Una sola sesión autónoma que recibe el encargo, construye y se corrige contra un objetivo, sin etapas de "
             "diseño previas. Pipeline de un nodo (formato DOT) que lanza el agente y exige el gate del PRD."),
    "spec": ("spec-kit", "Spec Kit", "Guiado por especificación",
             "GitHub Spec Kit: primero especificación, plan y tareas escritos (`/specify`, `/plan`, `/tasks`); después "
             "implementación contra ese plan."),
    "bmad": ("bmad", "BMAD", "Equipo ágil de agentes",
             "BMAD Method: agentes con roles (analista, arquitecto, scrum master, desarrollador, QA) que planifican "
             "historias, las implementan y las revisan antes de aprobarlas."),
    "openspec": ("openspec", "OpenSpec", "Guiado por especificación",
                 "Propuestas de cambio con especificación validada en modo estricto antes de implementar."),
    "cc-sdd": ("cc-sdd", "cc-sdd", "Guiado por especificación",
               "Spec-driven development completo: requisitos, diseño, tareas, implementación y revisión."),
    "ralph": ("ralph", "Ralph", "Agente mínimo en bucle",
              "Bucle que relanza al agente sobre el mismo encargo hasta que el trabajo converge."),
    "openhands": ("openhands", "OpenHands", "Agente mínimo en bucle",
                  "Agente de software autónomo con su propio entorno de herramientas."),
    "mini-swe": ("mini-swe-agent", "mini-SWE-agent", "Agente mínimo en bucle",
                 "Bucle mínimo que solo ejecuta comandos de shell hasta terminar."),
}


def huella_arbol(raiz):
    """sha256 reproducible de un árbol: ruta relativa + sha256 de cada archivo, en orden."""
    import hashlib
    raiz = Path(raiz)
    d = hashlib.sha256()
    for f in sorted((x for x in raiz.rglob("*") if x.is_file()), key=lambda x: x.relative_to(raiz).as_posix()):
        d.update(f.relative_to(raiz).as_posix().encode() + b"\0" + hashlib.sha256(f.read_bytes()).digest())
    return d.hexdigest()


def exportar_evaluador(d, ident, destino):
    copiar_arbol(d / "evaluador" / "tests", destino / ident / "tests", {".py", ".md", ".json"})
    copiar_arbol(d / "evaluador" / "referencia" / "src", destino / ident / "referencia" / "src")
    if (d / "evaluador" / "seal.json").is_file():
        copiar(d / "evaluador" / "seal.json", destino / ident / "seal.json")
    copiar_arbol(d / "evaluador" / "mutantes", destino / ident / "mutantes", {".md", ".json", ".txt"})


def cargar_entrega():
    todas = json.loads((FAB / "entregas.json").read_text(encoding="utf-8"))
    return todas[str(ETAPA)]


def main():
    global REPO, ETAPA, ENTREGA
    args = sys.argv[1:]
    if "--etapa" in args:
        i = args.index("--etapa")
        ETAPA = int(args[i + 1])
        del args[i:i + 2]
    if len(args) not in (1, 2) or ETAPA not in (1, 2, 3):
        raise SystemExit(__doc__)
    ENTREGA = cargar_entrega()
    e = ENTREGA
    REPO = (args[1] if len(args) == 2 else REPO).rstrip("/")
    dst = Path(args[0]).expanduser().resolve()
    if dst.exists() and any(dst.iterdir()) and not (dst / ".exportado").is_file():
        raise SystemExit(f"{dst} existe y no es una exportación previa: no se sobrescribe")
    for hijo in (dst.iterdir() if dst.exists() else []):
        if hijo.name != ".git":
            shutil.rmtree(hijo) if hijo.is_dir() else hijo.unlink()
    dst.mkdir(parents=True, exist_ok=True)
    (dst / ".exportado").write_text(f"generado por fabricas/exportar_repo.py · entrega {ETAPA}\n")
    prds = [x for x in PRDS if x[0] in e["prds"] and (PILOTOS / x[0]).is_dir()]
    tarjetas, metodos_vistos = [], []
    for ident, nombre, desc in prds:
        d = PILOTOS / ident
        for f in sorted((d / "base").rglob("*")):
            rel = f.relative_to(d / "base")
            if not f.is_file() or f.suffix not in {".md", ".json"}:
                continue
            if not e["productos"] and rel.parts[0] == "public":
                continue  # datos de entrada con resultados de corridas: se publican con los resultados
            copiar(f, dst / "prd" / ident / rel)
        if not e["productos"] and (d / "base" / "public").is_dir():
            (dst / "prd" / ident / "DATOS.md").write_text(
                "# Datos de entrada\n\nEste PRD incluye un dataset (`public/`) con corridas reales de fábricas, y sus "
                "resultados. Para no adelantarlos, se publica en la entrega 2 junto con los resultados. Lo que sí está aquí "
                "es su contrato: el formato `factory-replay/2` descrito en el PRD.\n", encoding="utf-8")
        med_path = d / "medicion.json"
        med = {c["metodo"]: c for c in json.loads(med_path.read_text(encoding="utf-8"))["carriles"]} \
            if med_path.is_file() else {}
        elegidos = [m for m in med if e["metodos"] == "todos" or m in e["metodos"]]
        if e["metodos"] != "todos":
            elegidos = list(e["metodos"])
        for m in elegidos:
            if base(m) not in metodos_vistos:
                metodos_vistos.append(base(m))
        ev_dst = dst / "evidencia" / ident
        if e["informes_prd"]:
            for f in ("INFORME-DETALLADO.md", "INFORME-EJECUTIVO.md", "tablas-informe.md", "medicion.json", "fabrica.json"):
                if (d / f).is_file():
                    copiar(d / f, ev_dst / f)
        mc = d / "html-unico" / f"{ident}-mission-control.html"
        if e["replays"] and mc.is_file():  # animación de las fábricas construyendo (mission_control.py)
            copiar(mc, dst / "docs" / "juegos" / ident / "mission-control.html")
            CON_MC.add(ident)
        if e["replays"]:
            for m in elegidos:
                if (d / "runs" / f"replay-{m}.json").is_file():
                    copiar(d / "runs" / f"replay-{m}.json", ev_dst / "replays" / f"replay-{m}.json")
        if e["evaluador"]:
            exportar_evaluador(d, ident, dst / "evaluador")
        if not e["productos"]:
            continue
        for m in elegidos:
            c = med.get(m)
            if c is None:
                continue
            ruta = d / "rutas" / m
            prod = ruta / "producto"
            cod = ev_dst / "construcciones" / m
            copiar_arbol(prod / "src", cod / "src")
            for f in ("DISENO.md", "package.json", "index.html", "TEMA.md"):
                if (prod / f).is_file():
                    copiar(prod / f, cod / f)
            copiar_arbol(prod / "specs", cod / "specs", {".md"})
            for rv in sorted((ruta / "evidencia").glob("candidato-*/revision-visual.md")):
                copiar(rv, cod / "revisiones" / f"{rv.parent.name}.md")
            for ej in sorted((ruta / "evidencia").glob("candidato-*/evaluacion.json")):
                copiar(ej, cod / "evaluaciones" / f"{ej.parent.name}.json")
            copiar(ruta / "estado.json", cod / "estado.json")
            h = d / "html-unico" / f"{ident}-{m}.html"
            png = d / "html-unico" / f"{ident}-{m}.png"
            if h.is_file():
                copiar(h, dst / "docs" / "juegos" / ident / f"{m}.html")
            if png.is_file():
                copiar(png, dst / "docs" / "capturas" / ident / f"{m}.png")
            tarjetas.append(dict(prd=ident, producto=nombre, ruta=m, fabrica=NOMBRE[base(m)], casa=casa(m),
                                 modelo=modelo(m), arquitecto=ARQUITECTO.get(m), aceptada=c["aceptada"],
                                 primer_verde=c.get("primer_candidato_verde"), reparaciones=c["reparaciones"],
                                 minutos=c.get("minutos_activos"), usd=None if c.get("usd_incompleto") else c.get("usd"),
                                 tokens=c.get("tokens"), jugable=h.is_file(), captura=png.is_file(),
                                 variante=m in VARIANTES, tema_fijo=(prod / "TEMA.md").is_file()))
    # fichas de las fábricas en juego
    for b in metodos_vistos:
        carpeta, nom, enfoque, texto = FABRICA_INFO[b]
        (dst / "fabricas" / carpeta).mkdir(parents=True, exist_ok=True)
        (dst / "fabricas" / carpeta / "README.md").write_text(
            f"# {nom}\n\n**Enfoque:** {enfoque}.\n\n{texto}\n\n**Cómo se ejecutó en este experimento:** desde GitHub Copilot "
            f"CLI o Claude Code con suscripción de usuario (sin API keys), sobre el mismo PRD que las demás, en un carril "
            f"aislado. El modelo de cada corrida queda registrado junto a sus resultados.\n", encoding="utf-8")
    # sellos: huella de cada suite tal como se revelará
    import tempfile
    filas = []
    for ident in e["sellos"]:
        d = PILOTOS / ident
        if not (d / "evaluador" / "seal.json").is_file():
            continue
        with tempfile.TemporaryDirectory() as tmp:
            exportar_evaluador(d, ident, Path(tmp))
            filas.append(f"| `{ident}` | `{huella_arbol(Path(tmp) / ident)}` |")
    if filas:
        (dst / "SELLOS.md").write_text(
            "# Sellos de las suites de evaluación\n\nCada suite se selló **antes** de que corriera cualquier fábrica: la "
            "implementación de referencia pasa todo, un producto vacío falla todo y cada versión saboteada (mutante) hace "
            "fallar al menos un criterio.\n\nLas suites se publican en una entrega posterior. Esta huella (sha256 del "
            "árbol `evaluador/<prd>/`: ruta relativa y sha256 de cada archivo, en orden) permite comprobar que no se "
            "cambiaron a conveniencia:\n\n```bash\npython3 -c \"import hashlib,pathlib,sys;r=pathlib.Path(sys.argv[1]);"
            "d=hashlib.sha256();[d.update(f.relative_to(r).as_posix().encode()+b'\\0'+hashlib.sha256(f.read_bytes())."
            "digest()) for f in sorted((x for x in r.rglob('*') if x.is_file()),key=lambda x:x.relative_to(r)."
            "as_posix())];print(d.hexdigest())\" evaluador/<prd>\n```\n\n| PRD | sha256 |\n|---|---|\n"
            + "\n".join(filas) + "\n", encoding="utf-8")
    for f in e["extra_pilotos"]:
        if (PILOTOS / f).is_file():
            copiar(PILOTOS / f, dst / "evidencia" / f)
    for f in e["extra_raiz"]:
        if (RAIZ / f).is_file():
            copiar(RAIZ / f, dst / "evidencia" / f)
    if e["bitacora"]:
        copiar(FAB / "BITACORA.md", dst / "evidencia" / "BITACORA.md")
    if e["esquemas"]:
        copiar_arbol(FAB / "esquemas", dst / "orquestador" / "esquemas", {".py", ".json", ".md"})
    if e["orquestador"]:
        for f in sorted(FAB.glob("*.py")):
            copiar(f, dst / "orquestador" / f.name)
        for sub in ("plantilla_suite", "temas", "pruebas", "harness"):
            copiar_arbol(FAB / sub, dst / "orquestador" / sub, {".py", ".json", ".md"})
    if e["plantilla"]:
        copiar(RAIZ / "docs" / "PRD" / "PLANTILLA.md", dst / "prd" / "PLANTILLA.md")
    if (FAB / "REGLAS-repo.md").is_file():
        copiar(FAB / "REGLAS-repo.md", dst / "REGLAS.md")
    readme = filtrar_readme((FAB / "README-repo.md").read_text(encoding="utf-8"))
    if SECRETO.search(readme):
        raise SystemExit("ABORTA: algo con forma de secreto en README-repo.md")
    (dst / "README.md").write_text(sanear(readme), encoding="utf-8")
    if (FAB / "LICENSE-repo").is_file():
        copiar(FAB / "LICENSE-repo", dst / "LICENSE")
    (dst / "docs").mkdir(exist_ok=True)
    if tarjetas:
        (dst / "docs" / "datos.json").write_text(json.dumps(tarjetas, ensure_ascii=False, indent=1), encoding="utf-8")
        (dst / "docs" / "index.html").write_text(galeria(tarjetas, prds), encoding="utf-8")
    else:
        (dst / "docs" / "index.html").write_text(portada(), encoding="utf-8")
    (dst / "docs" / ".nojekyll").write_text("")
    print(f"{dst} (entrega {ETAPA}): {len(prds)} PRD, {len(metodos_vistos)} fábricas, {len(tarjetas)} construcciones")


def portada():
    return f"""<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fábricas autónomas de IA · el experimento</title>
<style>body{{font-family:system-ui,sans-serif;margin:0;background:#0b1020;color:#f2f0e8;display:grid;place-items:center;min-height:100vh}}
main{{max-width:760px;padding:40px 24px}}h1{{font-size:2.4rem;margin:0 0 12px}}p{{font-size:1.15rem;line-height:1.5;color:#c9cde0}}
a{{color:#ffc94d}}.k{{color:#ffc94d;letter-spacing:.12em;text-transform:uppercase;font-weight:700;font-size:.85rem}}</style>
<main><div class="k">Experimento personal · building in public</div>
<h1>Mismo encargo. Tres fábricas de software con IA.</h1>
<p>Dark Factory, Spec Kit y BMAD reciben exactamente el mismo requerimiento y se evalúan con una suite de pruebas que no
pueden ver. Aquí se publican el encargo y las reglas; los productos aparecen en las próximas entregas.</p>
<p><a href="{REPO}">Repositorio: encargo, reglas y sellos de las pruebas</a></p></main></html>
"""


NAV = """<nav><button class="on" data-f="todas">Todas</button><button data-f="Anthropic">Anthropic</button><button data-f="OpenAI">OpenAI</button>
<button data-f="Google">Google</button><button data-f="var">Solo comparación de casas</button></nav>"""


CON_MC = set()  # productos con animación Mission Control exportada


def galeria(ts, prds=None):
    filas = []
    for ident, nombre, desc in (prds or PRDS):
        cards = []
        for t in (x for x in ts if x["prd"] == ident):
            usd = "s/precio" if t["usd"] is None else f"USD {t['usd']:.2f}"
            mod = f"{t['arquitecto']} → {t['modelo'].split(' → ')[-1]}" if t["arquitecto"] else t["modelo"]
            img = f'<img loading="lazy" src="capturas/{ident}/{t["ruta"]}.png" alt="{html.escape(t["fabrica"])}">' \
                if t["captura"] else ""
            cards.append(
                f'<article data-casa="{t["casa"]}" data-variante="{int(t["variante"])}">{img}<div class="txt">'
                f'<h3>{html.escape(t["fabrica"])}{" · " + t["casa"] if t["variante"] else ""}</h3>'
                f'<p class="m">{html.escape(mod)}{" · tema fijo" if t.get("tema_fijo") else " · libertad creativa" if t["prd"] == "04-sin-conexion" else ""}</p>'
                f'<p>{"✅ aceptada" if t["aceptada"] else "—"} · verde en el candidato {t["primer_verde"]} · '
                f'{t["reparaciones"]} reparaciones</p><p>{t["minutos"]} min · {usd} · '
                f'{(t["tokens"] or 0) / 1e6:.1f} M tokens</p>'
                f'<p class="links"><a href="juegos/{ident}/{t["ruta"]}.html">Jugar / abrir</a> · '
                f'<a href="{REPO}/tree/main/evidencia/{ident}/construcciones/{t["ruta"]}">código y evidencia</a>'
                + (f' · <a href="{REPO}/blob/main/evidencia/{ident}/replays/replay-{t["ruta"]}.json">réplica</a>'
                   if ETAPA >= 2 else "") + '</p></div></article>')
        anim = (f' <a href="juegos/{ident}/mission-control.html">▶ ver a las fábricas construyendo</a>'
                if ident in CON_MC else "")
        filas.append(f'<section><h2>{html.escape(nombre)} <small>{html.escape(desc)}</small>{anim}</h2>'
                     f'<div class="grid">{"".join(cards)}</div></section>')
    return f"""<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fábricas autónomas de IA · {len(ts)} construcciones</title>
<style>body{{font-family:system-ui,sans-serif;margin:0;background:#f6f7f9;color:#1d2433}}header{{padding:28px 24px;background:#1f3a5f;color:#fff}}
header p{{max-width:900px;opacity:.9}}section{{padding:8px 24px}}h2 small{{font-weight:400;color:#5a6577;font-size:.7em}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}}article{{background:#fff;border-radius:10px;
box-shadow:0 1px 3px #0002;overflow:hidden}}article img{{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;display:block;
border-bottom:1px solid #e3e7ee}}.txt{{padding:10px 12px}}h3{{margin:0 0 4px;font-size:1rem}}p{{margin:3px 0;font-size:.85rem}}.m{{color:#5a6577}}
.links a{{color:#1f5fbf}}nav{{padding:12px 24px}}nav button{{margin-right:6px;padding:6px 12px;border-radius:16px;border:1px solid #1f3a5f;
background:#fff;cursor:pointer}}nav button.on{{background:#1f3a5f;color:#fff}}</style>
<header><h1>Fábricas autónomas de IA: {len(ts)} construcciones, {sum(1 for t in ts if t['aceptada'])} aceptadas</h1>
<p>Fábricas autónomas de software con IA que construyeron productos a partir de un mismo PRD, sin código humano. Las evaluó
una suite independiente sellada con versiones saboteadas. Cada tarjeta es un HTML único que se juega en el navegador, con su
código, su evidencia y su réplica paso a paso. En el runner, «libertad creativa» o «tema fijo» indica qué decidió la fábrica.</p>
<p><a style="color:#fff" href="{REPO}">Repositorio</a> · datos en <code>datos.json</code>{
" · analítica en <code>evidencia/ANALITICA-FABRICAS.xlsx</code>" if ETAPA >= 3 else ""}</p></header>
{NAV if ETAPA >= 2 else ""}
{"".join(filas)}
<script>document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{{document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
const f=b.dataset.f;document.querySelectorAll('article').forEach(a=>a.style.display=(f==='todas'||a.dataset.casa===f||(f==='var'&&a.dataset.variante==='1'))?'':'none')}})</script></html>
"""


if __name__ == "__main__":
    main()
