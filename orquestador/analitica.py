#!/usr/bin/env python3
"""Analítica del programa de fábricas en un Excel: qué pasó, cómo pasó, problemas, costos y tiempos.

Uso: ~/.venvs/analitica/bin/python fabricas/analitica.py [--salida pilotos/ANALITICA-FABRICAS.xlsx]

Fuentes, todas locales: pilotos/<prd>/medicion.json, rutas/<m>/estado.json, evidencia/*.usage.json y *.result.json,
incluidas las sesiones apartadas en evidencia/interrumpido/ y pilotos/<prd>/invalidado/, que se cuentan como costo
desperdiciado, candidato-*/e2e.log, revision-visual.md, runs/replay-*.json y fabricas/BITACORA.md.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

RAIZ = Path(__file__).resolve().parents[1]
PILOTOS, FAB = RAIZ / "pilotos", RAIZ / "fabricas"
sys.path.insert(0, str(FAB))
from comun import ARQUITECTO, CLIENTE, VARIANTES, base, historial_valido, modelo as modelo_de  # noqa: E402

PRDS = [("01-sobrevive-comite", "01", "Sobrevive al Comité", "Fase 1"),
        ("02-simulador-caos", "02", "Simulador de Caos", "Fase 2"),
        ("03-mission-control", "03", "Mission Control", "Fase 3"),
        ("03v2-mission-control", "03v2", "Mission Control real", "Fase B"),
        ("04-sin-conexion", "04", "Sin Conexión", "Fase C"),
        ("05a-cuatro-en-comun", "05a", "Cuatro en Común", "Fase D"),
        ("05b-escalera-de-ideas", "05b", "Escalera de Ideas", "Fase D"),
        ("06-retro-arcade", "06", "Retro Arcade", "Prueba final"),
        ("07-maquinitas-del-barrio", "07", "Las Maquinitas del Barrio", "Cierre")]
FASE_F = {"spec-openai", "spec-google", "spec-google-neon"}
NOMBRE = {"dark": "Dark Factory", "spec": "Spec Kit", "bmad": "BMAD", "openspec": "OpenSpec", "cc-sdd": "cc-sdd",
          "ralph": "Ralph", "openhands": "OpenHands", "mini-swe": "mini-SWE-agent"}

AZUL, GRIS = PatternFill("solid", fgColor="1F3A5F"), PatternFill("solid", fgColor="EEF2F7")
BLANCO = Font(color="FFFFFF", bold=True)


def casa(modelo):
    m = (modelo or "").lower()
    return "OpenAI" if "gpt" in m else "Google" if "gemini" in m else "Anthropic"


def jload(p, defecto=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return defecto


def uso(d):
    """(tokens, usd, modelo) de un *.usage.json de cualquier cliente."""
    if not d:
        return 0, 0.0, ""
    td = d.get("tokenDetails") or {}
    tokens = sum((v or {}).get("tokenCount", 0) for v in td.values()) if isinstance(td, dict) else 0
    if d.get("totalNanoAiu") is not None:
        usd = d["totalNanoAiu"] / 1e11
    else:
        usd = d.get("referenceUsd") or d.get("reportedUsd") or 0.0
    modelo = d.get("currentModel") or next(iter(d.get("modelMetrics") or {}), "")
    return tokens, float(usd or 0), modelo


def lineas(carpeta, sufijos=(".ts", ".tsx", ".css")):
    if not carpeta.is_dir():
        return 0
    return sum(len(f.read_text(encoding="utf-8", errors="ignore").splitlines())
               for f in carpeta.rglob("*") if f.is_file() and f.suffix in sufijos)


def sesiones_de(prd, m, ev, estado_sesion):
    filas = []
    for r in sorted(ev.glob("*.result.json")):
        rol = r.name[: -len(".result.json")]
        res, u = jload(r, {}), jload(ev / f"{rol}.usage.json")
        tokens, usd, modelo = uso(u)
        modelo = modelo or res.get("model_requested") or res.get("model_observed") or ""
        filas.append(dict(prd=prd, ruta=m, rol=rol, tipo=("arquitecto" if rol == "arquitectura" else "constructor"
                                                          if rol.startswith(("build", "repair")) else rol),
                          modelo=modelo, casa=casa(modelo), minutos=round(res.get("seconds", 0) / 60, 2),
                          codigo=res.get("exit_code"), tokens=tokens, usd=round(usd, 4), estado=estado_sesion,
                          reutilizada=rol == "arquitectura" and (ev / "arquitectura.reutilizada.json").is_file()))
    return filas


def recolectar():
    corridas, sesiones, eventos, fallos, visuales, pasos = [], [], [], [], [], []
    for ident, corto, nombre, fase in PRDS:
        d = PILOTOS / ident
        med = jload(d / "medicion.json", {"carriles": []})
        for c in med["carriles"]:
            m = c["metodo"]
            c = {"modelo": modelo_de(m), "fabrica": base(m), "cliente": CLIENTE[m], "usd_incompleto": False,
                 "intervenciones_operador": 0, "minutos_reloj": None, **c}
            if m in ARQUITECTO:
                c["modelo"] = VARIANTES[m][1]
            ruta = d / "rutas" / m
            ev = ruta / "evidencia"
            st = jload(ruta / "estado.json", {"historial": []})
            h = historial_valido(st["historial"])
            arquitecto = ARQUITECTO.get(m, "")
            constructor = VARIANTES[m][1] if m in VARIANTES else c["modelo"]
            if m not in VARIANTES:
                arquitecto = c["modelo"]  # una sola sesión diseña e implementa
            ses = sesiones_de(corto, m, ev, "válida")
            for x in sorted(ev.glob("interrumpido/*")):
                ses += sesiones_de(corto, m, x, f"desperdiciada ({x.name})")
            if (d / "invalidado").is_dir():
                rutas = sorted((p.name for p in (d / "rutas").iterdir()), key=len, reverse=True)
                for x in sorted((d / "invalidado").iterdir()):
                    duena = next((r for r in rutas if x.name.startswith(r + "-")), None)
                    if x.is_dir() and duena == m:  # el nombre más largo que lo prefija: 'spec-google-…' no es de 'spec'
                        ses += sesiones_de(corto, m, x / "evidencia", f"desperdiciada ({x.name})")
            sesiones += ses
            arq = [s for s in ses if s["tipo"] == "arquitecto" and s["estado"] == "válida"]
            desp = [s for s in ses if s["estado"].startswith("desperdiciada")]
            plan = ruta / "producto" / "specs" / ident
            vis = []
            for rv in sorted(ev.glob("candidato-*/revision-visual.md")):
                t = rv.read_text(encoding="utf-8-sig")
                ver = t.strip().splitlines()[-1].replace("VEREDICTO VISUAL:", "").strip()
                defectos = [l.split(":", 1)[1].strip() for l in t.splitlines() if l.startswith("Defecto:")]
                obs = " ".join(l for l in t.split("\n\n") if l.startswith(("Observación", "Hallazgo", "Nota",
                                                                              "**Hallazgo")))[:600]
                vis.append(ver)
                visuales.append(dict(prd=corto, ruta=m, candidato=rv.parent.name, veredicto=ver,
                                     defecto=" | ".join(defectos)[:900], observacion=obs))
            corridas.append(dict(
                prd=corto, producto=nombre, fase=fase, fase_f=m in FASE_F, ruta=m,
                fabrica=NOMBRE.get(c["fabrica"], c["fabrica"]), cliente=c["cliente"], casa=casa(constructor),
                arquitecto=arquitecto, constructor=constructor, aceptada=c["aceptada"], sesiones=c["sesiones"],
                candidatos=c["candidatos"], primer_verde=c["primer_candidato_verde"],
                curva=" → ".join(map(str, c["curva_fallidos"])), reparaciones=c["reparaciones"],
                rechazos_visuales=c["rechazos_visuales"],
                min_arquitecto=round(sum(s["minutos"] for s in arq), 1),
                arquitectura_reutilizada=any(s["reutilizada"] for s in arq),
                min_construccion=c["minutos_construccion"],
                min_constructor=round(sum(s["minutos"] for s in ses if s["tipo"] == "constructor"
                                          and s["estado"] == "válida"), 1), min_evaluacion=c["minutos_evaluacion"],
                min_activos=c["minutos_activos"], min_espera=c["minutos_espera_humana"], min_reloj=c["minutos_reloj"],
                tokens=c["tokens"], usd=c["usd"], usd_incompleto=c["usd_incompleto"],
                sesiones_desperdiciadas=len(desp), min_desperdiciados=round(sum(s["minutos"] for s in desp), 1),
                usd_desperdiciado=round(sum(s["usd"] for s in desp), 3),
                lineas_diseno=lineas(plan, (".md",)), lineas_codigo=lineas(ruta / "producto" / "src"),
                kb_html=round((d / "html-unico" / f"{ident}-{m}.html").stat().st_size / 1024)
                if (d / "html-unico" / f"{ident}-{m}.html").is_file() else None,
                intervenciones=c["intervenciones_operador"]))
            for x in h:
                eventos.append(dict(prd=corto, ruta=m, ts=x.get("ts"), evento=x["evento"], rol=x.get("rol", ""),
                                    candidato=x.get("candidato"), codigo=x.get("codigo"), segundos=x.get("segundos"),
                                    fallidos=", ".join(x.get("fallidos", []) or []),
                                    detalle=str(x.get("veredicto") or x.get("motivo") or x.get("problemas") or "")[:300]))
            for x in h:
                if x["evento"] == "evaluacion" and x["fallidos"]:
                    log = ev / f"candidato-{x['candidato']:02d}" / "e2e.log"
                    msgs = re.findall(r"AssertionError: (.+)", log.read_text(encoding="utf-8", errors="ignore")) \
                        if log.is_file() else []
                    fallos.append(dict(prd=corto, ruta=m, candidato=x["candidato"], criterios=", ".join(x["fallidos"]),
                                       mensajes=" | ".join(msgs)[:900]))
            rp = d / "runs" / f"replay-{m}.json"
            if rp.is_file():
                r = jload(rp, {})
                for e in r.get("events", []):
                    pasos.append(dict(prd=corto, ruta=m, t_min=round(e.get("tMs", 0) / 60000, 2),
                                      etapa=e.get("etapa"), tipo=e.get("tipo"), actor=e.get("actor"),
                                      rol=e.get("rol", ""), resumen=(e.get("summary") or "")[:200],
                                      archivo=e.get("filePath") or "", comando=(e.get("command") or "")[:200],
                                      tokens=e.get("tokensDelta"), usd=e.get("usdDelta")))
    incidentes = []
    t = (FAB / "BITACORA.md").read_text(encoding="utf-8")
    for bloque in re.split(r"\n(?=## )", t):
        if not bloque.startswith("## "):
            continue
        titulo, _, cuerpo = bloque.partition("\n")
        cuerpo = re.sub(r"\s+", " ", cuerpo).strip()
        tipo = ("defecto del orquestador" if "orquestador" in titulo.lower() or "carril" in titulo.lower()
                else "defecto del evaluador" if "evaluador" in titulo.lower() or "suite" in titulo.lower()
                else "defecto del PRD" if "prd y de la referencia" in titulo.lower()
                else "proveedor" if "servidor" in titulo.lower() else "operación / decisión")
        incidentes.append(dict(titulo=titulo[3:].strip(), tipo=tipo, resumen=cuerpo[:1200]))
    return corridas, sesiones, eventos, fallos, visuales, pasos, incidentes


def hoja(wb, titulo, filas, columnas, anchos=None, nota=None):
    ws = wb.create_sheet(titulo[:31])
    fila0 = 1
    if nota:
        ws.cell(1, 1, nota).font = Font(italic=True, color="555555")
        fila0 = 3
    for j, (clave, etiqueta) in enumerate(columnas, 1):
        c = ws.cell(fila0, j, etiqueta)
        c.fill, c.font = AZUL, BLANCO
        c.alignment = Alignment(wrap_text=True, vertical="center")
    for i, f in enumerate(filas, fila0 + 1):
        for j, (clave, _) in enumerate(columnas, 1):
            v = f.get(clave)
            ws.cell(i, j, "sí" if v is True else "no" if v is False else v)
    for j, (clave, _) in enumerate(columnas, 1):
        ws.column_dimensions[get_column_letter(j)].width = (anchos or {}).get(clave, 14)
    if filas:
        ref = f"A{fila0}:{get_column_letter(len(columnas))}{fila0 + len(filas)}"
        tb = Table(displayName=re.sub(r"\W", "", titulo.title())[:30] or "T", ref=ref)
        tb.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
        ws.add_table(tb)
    ws.freeze_panes = ws.cell(fila0 + 1, 3)
    return ws


def agrupar(corridas, clave, filtro=lambda c: True):
    g = {}
    for c in corridas:
        if filtro(c):
            g.setdefault(c[clave], []).append(c)
    filas = []
    for k, cs in g.items():
        con_precio = [c for c in cs if not c["usd_incompleto"]]
        filas.append(dict(grupo=k, corridas=len(cs), aceptadas=sum(c["aceptada"] for c in cs),
                          verdes_1er=sum(c["primer_verde"] == 1 for c in cs),
                          reparaciones=sum(c["reparaciones"] for c in cs),
                          rechazos=sum(c["rechazos_visuales"] for c in cs),
                          min_constr_prom=round(sum(c["min_construccion"] for c in cs) / len(cs), 1),
                          min_activos_total=round(sum(c["min_activos"] for c in cs), 1),
                          tokens_m=round(sum(c["tokens"] for c in cs) / 1e6, 2),
                          usd=round(sum(c["usd"] for c in con_precio), 2), rutas_con_precio=len(con_precio),
                          usd_desperdiciado=round(sum(c["usd_desperdiciado"] for c in cs), 2)))
    return filas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--salida", type=Path, default=PILOTOS / "ANALITICA-FABRICAS.xlsx")
    a = ap.parse_args()
    corridas, sesiones, eventos, fallos, visuales, pasos, incidentes = recolectar()
    wb = Workbook()
    ws = wb.active
    ws.title = "Leeme"
    texto = [
        ("Analítica del programa de fábricas autónomas de IA", True),
        ("Generado por fabricas/analitica.py a partir de la evidencia local de cada corrida (no se tipea a mano).", False),
        ("", False),
        ("Hojas", True),
        ("Resumen: totales del programa por PRD, por fábrica y por casa de modelos.", False),
        ("Corridas: una fila por construcción (PRD × fábrica/variante), con resultado, tiempos, tokens, costo, "
         "desperdicio y tamaño de diseño y código.", False),
        ("Casas (fase F): la misma fábrica (Spec Kit vía Copilot CLI) y el mismo problema, con modelos de Anthropic, "
         "OpenAI y Google.", False),
        ("Sesiones: cada sesión de modelo (arquitecto, constructor, reparación) con minutos, tokens y USD. Las "
         "'desperdiciadas' son intentos apartados por cortes o defectos: costo real que no produjo entrega.", False),
        ("Eventos: el historial de cada carril (construcción, evaluación, revisión visual, incidentes).", False),
        ("Fallos de suite: cada candidato rojo con los criterios y el mensaje exacto de la prueba.", False),
        ("Revisión visual: veredicto, defecto (si lo hubo) y observaciones de cada revisión.", False),
        ("Incidentes: cada entrada de la BITACORA (defectos del orquestador, del evaluador, del PRD, del proveedor y "
         "decisiones), con su resumen.", False),
        ("Pasos reales: cada paso de cada fábrica (lectura, archivo, comando, gate, evaluación), desde las réplicas "
         "factory-replay/2.", False),
        ("", False),
        ("Definiciones", True),
        ("USD ref.: costo de referencia reportado por el cliente (Copilot: AI credits / 100; Claude: total_cost_usd). "
         "BMAD vía Copilot no reporta precio (usd_incompleto).", False),
        ("Min. construcción: minutos de sesiones de fábrica válidas. Min. activos: construcción + evaluación. "
         "Min. espera: tiempo esperando revisión humana.", False),
        ("Primer verde: número del primer candidato sin fallos de suite (1 = verde al primer intento).", False),
        ("Arquitectura reutilizada: spec-google-neon del PRD 04 usa el diseño de Carbon de spec-google (aísla el "
         "efecto del constructor); su costo de arquitecto aparece en ambas rutas.", False),
    ]
    for i, (t, negrita) in enumerate(texto, 1):
        c = ws.cell(i, 1, t)
        c.font = Font(bold=negrita, size=14 if i == 1 else 11)
    ws.column_dimensions["A"].width = 140

    # Resumen
    rs = wb.create_sheet("Resumen")
    base = [c for c in corridas]
    tot = agrupar(base, "fase_f", lambda c: True)
    filas_k = [("Construcciones", len(base)), ("Aceptadas", sum(c["aceptada"] for c in base)),
               ("Verdes al primer candidato", sum(c["primer_verde"] == 1 for c in base)),
               ("Reparaciones", sum(c["reparaciones"] for c in base)),
               ("Rechazos visuales", sum(c["rechazos_visuales"] for c in base)),
               ("Minutos activos (suma)", round(sum(c["min_activos"] for c in base), 1)),
               ("Tokens (millones)", round(sum(c["tokens"] for c in base) / 1e6, 1)),
               ("USD de referencia (rutas con precio)", round(sum(c["usd"] for c in base if not c["usd_incompleto"]), 2)),
               ("USD desperdiciado (intentos apartados)", round(sum(c["usd_desperdiciado"] for c in base), 2)),
               ("Incidentes registrados en la BITACORA", len(incidentes))]
    rs.cell(1, 1, "Programa completo").font = Font(bold=True, size=14)
    for i, (k, v) in enumerate(filas_k, 2):
        rs.cell(i, 1, k).fill = GRIS
        rs.cell(i, 2, v).font = Font(bold=True)
    rs.column_dimensions["A"].width = 42
    del tot
    cols = [("grupo", "Grupo"), ("corridas", "Corridas"), ("aceptadas", "Aceptadas"), ("verdes_1er", "Verdes 1.er"),
            ("reparaciones", "Reparaciones"), ("rechazos", "Rechazos visuales"),
            ("min_constr_prom", "Min. constr. promedio"), ("min_activos_total", "Min. activos total"),
            ("tokens_m", "Tokens (M)"), ("usd", "USD ref."), ("rutas_con_precio", "Rutas con precio"),
            ("usd_desperdiciado", "USD desperdiciado")]
    fila = len(filas_k) + 4
    for titulo, filas in (("Por PRD", agrupar(base, "prd")), ("Por fábrica (8 fábricas, Claude Sonnet)",
                                                              agrupar(base, "fabrica", lambda c: c["ruta"] not in VARIANTES)),
                          ("Por casa de modelos (todas las corridas)", agrupar(base, "casa"))):
        rs.cell(fila, 1, titulo).font = Font(bold=True, size=12)
        fila += 1
        for j, (_, e) in enumerate(cols, 1):
            c = rs.cell(fila, j, e)
            c.fill, c.font = AZUL, BLANCO
        inicio = fila + 1
        for f in filas:
            fila += 1
            for j, (k, _) in enumerate(cols, 1):
                rs.cell(fila, j, f[k])
        if titulo.startswith("Por fábrica"):
            ch = BarChart()
            ch.title, ch.y_axis.title = "Tokens (M) por fábrica, 7 productos", "M tokens"
            ch.add_data(Reference(rs, min_col=9, min_row=inicio - 1, max_row=fila), titles_from_data=True)
            ch.set_categories(Reference(rs, min_col=1, min_row=inicio, max_row=fila))
            ch.height, ch.width = 7, 16
            rs.add_chart(ch, f"N{inicio}")
        fila += 2
    for j in range(2, 13):
        rs.column_dimensions[get_column_letter(j)].width = 14

    col_corr = [("prd", "PRD"), ("producto", "Producto"), ("fase", "Fase"), ("ruta", "Ruta"), ("fabrica", "Fábrica"),
                ("casa", "Casa"), ("arquitecto", "Arquitecto"), ("constructor", "Constructor"), ("cliente", "Cliente"),
                ("aceptada", "Aceptada"), ("primer_verde", "Primer verde"), ("curva", "Curva de fallos"),
                ("sesiones", "Sesiones"), ("reparaciones", "Reparaciones"), ("rechazos_visuales", "Rechazos visuales"),
                ("min_arquitecto", "Min. arquitecto"), ("arquitectura_reutilizada", "Arq. reutilizada"),
                ("min_construccion", "Min. construcción"), ("min_constructor", "Min. constructor"),
                ("min_evaluacion", "Min. evaluación"),
                ("min_activos", "Min. activos"), ("min_espera", "Min. espera humana"), ("min_reloj", "Min. reloj"),
                ("tokens", "Tokens"), ("usd", "USD ref."), ("usd_incompleto", "Sin precio"),
                ("sesiones_desperdiciadas", "Sesiones desperdiciadas"), ("min_desperdiciados", "Min. desperdiciados"),
                ("usd_desperdiciado", "USD desperdiciado"), ("lineas_diseno", "Líneas de diseño"),
                ("lineas_codigo", "Líneas de código"), ("kb_html", "KB HTML único"), ("intervenciones", "Intervenciones")]
    hoja(wb, "Corridas", corridas, col_corr, {"producto": 20, "arquitecto": 26, "constructor": 22, "fabrica": 30})

    # Casas (fase F): Spec Kit con cada casa, por PRD
    casas = []
    for c in corridas:
        if c["prd"] in ("04", "05a", "05b") and c["ruta"] in {"spec", "spec-gpt"} | FASE_F:
            casas.append({**c, "config": {"spec": "Anthropic · Sonnet (1 sesión, tema libre)",
                                          "spec-gpt": "OpenAI · Sol (1 sesión, tema libre)",
                                          "spec-openai": "OpenAI · Astra → Sol (tema fijo)",
                                          "spec-google": "Google · Carbon → Hydrogen (tema fijo)",
                                          "spec-google-neon": "Google · Carbon → Neon (tema fijo)"}[c["ruta"]]})
    hoja(wb, "Casas (fase F)", casas, [("prd", "PRD"), ("config", "Configuración"), ("aceptada", "Aceptada"),
                                         ("primer_verde", "Primer verde"), ("reparaciones", "Reparaciones"),
                                         ("rechazos_visuales", "Rechazos visuales"), ("min_arquitecto", "Min. arquitecto"),
                                         ("arquitectura_reutilizada", "Arq. reutilizada"),
                                         ("min_constructor", "Min. constructor (build + reparaciones)"),
                                         ("min_activos", "Min. activos"),
                                         ("tokens", "Tokens"), ("usd", "USD ref."),
                                         ("sesiones_desperdiciadas", "Cortes / intentos apartados"),
                                         ("usd_desperdiciado", "USD desperdiciado"), ("lineas_diseno", "Líneas de diseño"),
                                         ("lineas_codigo", "Líneas de código"), ("kb_html", "KB HTML")],
         {"config": 40}, nota="Misma fábrica (Spec Kit) y mismo problema; cambia la casa de modelos. Anthropic y "
                              "'OpenAI · Sol' son corridas previas con tema libre: comparables en proceso, costo y "
                              "tiempo, no en aspecto.")
    hoja(wb, "Sesiones", sesiones, [("prd", "PRD"), ("ruta", "Ruta"), ("rol", "Rol"), ("tipo", "Tipo"),
                                     ("modelo", "Modelo"), ("casa", "Casa"), ("minutos", "Minutos"),
                                     ("codigo", "Código salida"), ("tokens", "Tokens"), ("usd", "USD ref."),
                                     ("estado", "Estado"), ("reutilizada", "Reutilizada")],
         {"modelo": 22, "estado": 44})
    hoja(wb, "Eventos", eventos, [("prd", "PRD"), ("ruta", "Ruta"), ("ts", "Epoch"), ("evento", "Evento"),
                                   ("rol", "Rol"), ("candidato", "Candidato"), ("codigo", "Código"),
                                   ("segundos", "Segundos"), ("fallidos", "Criterios fallidos"), ("detalle", "Detalle")],
         {"detalle": 70, "fallidos": 30})
    hoja(wb, "Fallos de suite", fallos, [("prd", "PRD"), ("ruta", "Ruta"), ("candidato", "Candidato"),
                                          ("criterios", "Criterios"), ("mensajes", "Mensaje de la prueba")],
         {"mensajes": 120, "criterios": 26})
    hoja(wb, "Revisión visual", visuales, [("prd", "PRD"), ("ruta", "Ruta"), ("candidato", "Candidato"),
                                            ("veredicto", "Veredicto"), ("defecto", "Defecto"),
                                            ("observacion", "Observaciones")], {"defecto": 80, "observacion": 90})
    hoja(wb, "Incidentes", incidentes, [("titulo", "Incidente / entrada"), ("tipo", "Tipo"), ("resumen", "Resumen")],
         {"titulo": 60, "tipo": 22, "resumen": 160})
    hoja(wb, "Pasos reales", pasos, [("prd", "PRD"), ("ruta", "Ruta"), ("t_min", "Minuto"), ("etapa", "Etapa"),
                                      ("tipo", "Tipo"), ("actor", "Actor"), ("rol", "Rol"), ("resumen", "Resumen"),
                                      ("archivo", "Archivo"), ("comando", "Comando"), ("tokens", "Tokens"),
                                      ("usd", "USD")], {"resumen": 60, "archivo": 40, "comando": 50})
    a.salida.parent.mkdir(parents=True, exist_ok=True)
    wb.save(a.salida)
    print(f"{a.salida}: {len(corridas)} corridas, {len(sesiones)} sesiones, {len(eventos)} eventos, "
          f"{len(fallos)} fallos, {len(visuales)} revisiones, {len(incidentes)} incidentes, {len(pasos)} pasos")


if __name__ == "__main__":
    main()
