"""Empaqueta dist/ en el index.html único con el empaquetador del programa (fabricas/html_unico.py: construir).

html_unico.py no se puede importar tal cual desde la suite: importa `fcntl` (no existe en el Python de Windows que corre
las etapas e2e y unit) y `comun` (rutas del orquestador). Por eso:
1. Se busca fabricas/html_unico.py subiendo desde esta suite, desde APP_DIST y desde FABRICAS_DIR (si está definida),
   y se cargan solo sus piezas puras (ETIQUETA, _local, _data_uri, _embeber_recursos, _shim_fetch, construir) con ast:
   es el mismo código que publica el producto, sin sus efectos de importación.
2. Si no se encuentra (la suite corre fuera del árbol del programa), se usa la copia literal de abajo, tomada de
   html_unico.py el 9 dic 2026. Cualquiera de las dos rutas se informa en ORIGEN.

Sin dependencias de Playwright: lo usan también las pruebas unitarias (tamaño ≤ 200 KB, AC02)."""
import ast
import base64
import json
import mimetypes
import os
from pathlib import Path
import re

_PIEZAS = {"ETIQUETA", "_local", "_data_uri", "_embeber_recursos", "_shim_fetch", "construir"}
ORIGEN = "copia"


def _buscar_html_unico():
    candidatos = []
    if os.environ.get("FABRICAS_DIR"):
        candidatos.append(Path(os.environ["FABRICAS_DIR"]) / "html_unico.py")
    for base in [Path(__file__).resolve()] + ([Path(os.environ["APP_DIST"]).resolve()] if os.environ.get("APP_DIST") else []):
        for padre in base.parents:
            candidatos.append(padre / "fabricas" / "html_unico.py")
    for c in candidatos:
        try:
            if c.is_file():
                return c
        except OSError:
            continue
    return None


def _cargar_del_programa(ruta):
    arbol = ast.parse(ruta.read_text(encoding="utf-8"))
    cuerpo = []
    for nodo in arbol.body:
        if isinstance(nodo, ast.FunctionDef) and nodo.name in _PIEZAS:
            cuerpo.append(nodo)
        elif isinstance(nodo, ast.Assign) and any(isinstance(t, ast.Name) and t.id in _PIEZAS for t in nodo.targets):
            cuerpo.append(nodo)
    nombres = {getattr(n, "name", None) or n.targets[0].id for n in cuerpo}
    if nombres != _PIEZAS:
        raise ImportError(f"html_unico.py no trae todas las piezas: faltan {sorted(_PIEZAS - nombres)}")
    modulo = ast.Module(body=cuerpo, type_ignores=[])
    ns = {"base64": base64, "json": json, "mimetypes": mimetypes, "re": re, "Path": Path}
    exec(compile(modulo, str(ruta), "exec"), ns)  # noqa: S102 — código del propio programa, sin entrada externa
    return ns["construir"]


# ---- copia literal de fabricas/html_unico.py (9 dic 2026), solo para cuando no se encuentra el original ----
ETIQUETA = re.compile(r'<(script|link)\b[^>]*?(?:src|href)="([^"]+)"[^>]*>(?:\s*</script>)?', re.I)


def _local(dist, ref):
    if re.match(r"^[a-z]+:", ref) or ref.startswith("//"):
        return None
    p = dist / ref.split("?")[0].split("#")[0].lstrip("./").lstrip("/")
    return p if p.is_file() else None


def _data_uri(p):
    mime = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
    return f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"


def _embeber_recursos(texto, dist, usados):
    for p in sorted(dist.rglob("*")):
        if not p.is_file() or p.suffix in (".html", ".js", ".css", ".json", ".map"):
            continue
        rel = p.relative_to(dist).as_posix()
        for forma in (f"/{rel}", f"./{rel}", rel):
            if forma in texto:
                texto = texto.replace(forma, _data_uri(p))
                usados.add(rel)
                break
    return texto


def _shim_fetch(dist):
    datos = {p.name: p.read_text(encoding="utf-8") for p in sorted(dist.glob("*.json"))}
    if not datos:
        return ""
    js = ("(()=>{const E=" + json.dumps(datos, ensure_ascii=False) + ";const f=window.fetch.bind(window);"
          "window.fetch=(u,o)=>{const s=typeof u==='string'?u:(u&&u.url)||String(u);"
          "const k=decodeURIComponent(s.split(/[?#]/)[0].split('/').pop());"
          "return Object.prototype.hasOwnProperty.call(E,k)?Promise.resolve(new Response(E[k],{status:200,"
          "headers:{'Content-Type':'application/json'}})):f(u,o)}})();")
    return "<script>" + js.replace("</", "<\\/") + "</script>"


def _construir_copia(dist):
    html = (dist / "index.html").read_text(encoding="utf-8")
    usados = set()
    shim = _shim_fetch(dist)
    if shim:
        html = re.sub(r"<head[^>]*>", lambda m: m.group(0) + shim, html, count=1)

    def sustituir(m):
        tag, ref = m.group(1).lower(), m.group(2)
        if ref.startswith("data:"):
            return m.group(0)
        p = _local(dist, ref)
        if p is None:
            raise SystemExit(f"referencia externa en el build: {ref}")
        usados.add(p.relative_to(dist).as_posix())
        if tag == "script":
            js = _embeber_recursos(p.read_text(encoding="utf-8"), dist, usados)
            return '<script type="module">' + js.replace("</script", "<\\/script") + "</script>"
        rel = re.search(r'rel="([^"]+)"', m.group(0))
        rel = rel.group(1).lower() if rel else ""
        if rel == "stylesheet":
            css = _embeber_recursos(p.read_text(encoding="utf-8"), dist, usados)
            return "<style>" + css.replace("</style", "<\\/style") + "</style>"
        if rel == "modulepreload":
            return ""
        return m.group(0).replace(ref, _data_uri(p))

    html = ETIQUETA.sub(sustituir, html)
    sueltos = [p.relative_to(dist).as_posix() for p in dist.rglob("*.js")
               if p.relative_to(dist).as_posix() not in usados]
    if sueltos:
        raise SystemExit(f"el build tiene chunks adicionales {sueltos}; requiere empaquetado en un solo bundle")
    return html


def _construir():
    global ORIGEN
    ruta = _buscar_html_unico()
    if ruta is not None:
        try:
            f = _cargar_del_programa(ruta)
            ORIGEN = f"programa: {ruta}"
            return f
        except (ImportError, SyntaxError, KeyError, OSError) as e:
            ORIGEN = f"copia (no se pudo cargar {ruta}: {e})"
    return _construir_copia


def empaquetar(dist):
    """Texto del index.html único para `dist`. Lanza AssertionError si el empaquetador rechaza el build."""
    construir = _construir()
    try:
        return construir(Path(dist))
    except SystemExit as e:  # el empaquetador del programa avisa con SystemExit
        raise AssertionError(f"el empaquetado del HTML único falla: {e}") from None
