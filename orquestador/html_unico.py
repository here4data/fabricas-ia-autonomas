"""Un solo archivo HTML por fábrica aceptada: JS, CSS y recursos embebidos, para abrirlo con doble clic (file://),
adjuntarlo en un repositorio o publicarlo en GitHub Pages sin levantar servidor.

Uso: python3.12 fabricas/html_unico.py <producto> [métodos...]
Lee pilotos/<producto>/rutas/<método>/entrega/dist (el build entregado, sin tocar el código de la fábrica) y escribe
pilotos/<producto>/html-unico/<producto>-<método>.html. Después lo abre desde disco en el Chromium del evaluador y
verifica que arranca sin red ni errores (flujo en fabrica.json → "html_unico": {"empezar": testid, "vista": testid}).
Solo aplica a productos con "html_unico" en fabrica.json. Los JSON que el build carga por fetch (Mission Control:
demo-run.json) se embeben como data: URI, que fetch sí resuelve desde file://. "condicion" (opcional) es una expresión
JS que debe volverse verdadera tras cargar; {projectName} se reemplaza por el de dist/demo-run.json."""
import base64
import fcntl
import json
import mimetypes
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import FAB, METODOS, Producto, WIN_BROWSERS, WIN_PY, powershell, win, win_python  # noqa: E402

NOMBRE_WIN_LOCK = "/tmp/fabricas-windows.lock"  # el mismo candado que evaluar.py

ETIQUETA = re.compile(r'<(script|link)\b[^>]*?(?:src|href)="([^"]+)"[^>]*>(?:\s*</script>)?', re.I)


def _local(dist, ref):
    """Ruta dentro de dist para una referencia del build ('/assets/x.js', './x.svg'); None si es externa."""
    if re.match(r"^[a-z]+:", ref) or ref.startswith("//"):
        return None
    p = dist / ref.split("?")[0].split("#")[0].lstrip("./").lstrip("/")
    return p if p.is_file() else None


def _data_uri(p):
    mime = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
    return f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"


def _embeber_recursos(texto, dist, usados):
    """Reemplaza referencias a otros archivos del build (fuentes, imágenes) por data URIs."""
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
    """Los JSON de la raíz del build (Mission Control: demo-run.json) se sirven a fetch desde memoria, sea cual sea la
    forma de la ruta ('demo-run.json', './demo-run.json', '/demo-run.json'): desde file:// fetch no puede leer disco.
    Reemplazar el texto de la ruta en el JS fallaba con './x' y con mensajes de error que la mencionan."""
    datos = {p.name: p.read_text(encoding="utf-8") for p in sorted(dist.glob("*.json"))}
    if not datos:
        return ""
    js = ("(()=>{const E=" + json.dumps(datos, ensure_ascii=False) + ";const f=window.fetch.bind(window);"
          "window.fetch=(u,o)=>{const s=typeof u==='string'?u:(u&&u.url)||String(u);"
          "const k=decodeURIComponent(s.split(/[?#]/)[0].split('/').pop());"
          "return Object.prototype.hasOwnProperty.call(E,k)?Promise.resolve(new Response(E[k],{status:200,"
          "headers:{'Content-Type':'application/json'}})):f(u,o)}})();")
    return "<script>" + js.replace("</", "<\\/") + "</script>"


def construir(dist):
    html = (dist / "index.html").read_text(encoding="utf-8")
    usados = set()
    shim = _shim_fetch(dist)
    if shim:  # script clásico al inicio de <head>: corre antes que el módulo de la app
        html = re.sub(r"<head[^>]*>", lambda m: m.group(0) + shim, html, count=1)

    def sustituir(m):
        tag, ref = m.group(1).lower(), m.group(2)
        if ref.startswith("data:"):  # ya va embebido (p. ej. <link rel="icon" href="data:,"> para evitar el favicon)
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
            return ""  # el chunk ya va dentro del script principal o en su propio <script>
        return m.group(0).replace(ref, _data_uri(p))  # icono, manifest, etc.

    html = ETIQUETA.sub(sustituir, html)
    sueltos = [p.relative_to(dist).as_posix() for p in dist.rglob("*.js")
               if p.relative_to(dist).as_posix() not in usados]
    if sueltos:  # chunks por import dinámico: no se pueden cargar desde file:// con <script type=module> inline
        raise SystemExit(f"el build tiene chunks adicionales {sueltos}; requiere empaquetado en un solo bundle")
    return html


def verificar(prod, archivo, cfg, dist=None):
    cond = cfg.get("condicion", "")
    if "{projectName}" in cond:
        nombre = json.loads((dist / "demo-run.json").read_text(encoding="utf-8"))["projectName"]
        cond = cond.replace("{projectName}", json.dumps(nombre))
    (archivo.parent / ".condicion.js").write_text(cond, encoding="utf-8")
    salida = archivo.with_suffix(".verificacion.json")
    captura = archivo.with_suffix(".png")
    args = ["-B", win(FAB / "verificar_html_win.py"), win(archivo), win(salida), win(captura), cfg.get("empezar") or "-",
            cfg.get("vista") or "-", win(archivo.parent / ".condicion.js")]
    with open(NOMBRE_WIN_LOCK, "w") as candado:  # una sola sesión de navegador a la vez en Windows
        fcntl.flock(candado, fcntl.LOCK_EX)
        win_python(args, timeout=180)
    return json.loads(salida.read_text(encoding="utf-8")) if salida.is_file() else {"ok": False, "error": "sin salida"}


def main(ident, metodos):
    prod = Producto(ident)
    cfg = prod.cfg.get("html_unico")
    if cfg is None:
        raise SystemExit(f"{ident} no declara html_unico en fabrica.json (no es juego/interactivo autocontenido)")
    destino = prod.dir / "html-unico"
    destino.mkdir(exist_ok=True)
    informe = {}
    for m in metodos or prod.metodos:
        est = prod.ruta(m) / "estado.json"
        if not est.is_file() or json.loads(est.read_text(encoding="utf-8"))["fase"] != "aceptada":
            continue
        dist = prod.ruta(m) / "entrega" / "dist"
        archivo = destino / f"{ident}-{m}.html"
        archivo.write_text(construir(dist), encoding="utf-8")
        res = verificar(prod, archivo, cfg, dist)
        informe[m] = {"archivo": archivo.name, "kb": round(archivo.stat().st_size / 1024), **res}
        print(f"{m}: {informe[m]['kb']} KB · {'OK' if res.get('ok') else 'FALLA ' + str(res)}", flush=True)
    (destino / "verificacion.json").write_text(json.dumps(informe, indent=2, ensure_ascii=False), encoding="utf-8")
    return 0 if informe and all(v.get("ok") for v in informe.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1], sys.argv[2:]))
