"""Modelo independiente del PRD 03 v2 §4 (sin mirar ninguna implementación) y réplicas sintéticas de prueba."""
import copy

ORDEN = ["dark", "spec", "bmad", "openspec", "cc-sdd", "ralph", "openhands", "mini-swe"]
COMPRESION = 60
INVALIDO = "JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas."


def vista(r, t):
    vis = [e for e in r["events"] if e["tMs"] <= t]
    ultimo = vis[-1] if vis else None
    terminada = t >= r["totalDurationMs"]
    activa = None if terminada else (ultimo["etapa"] if ultimo else r["factory"]["etapas"][0]["id"])
    cuentas = {s["id"]: 0 for s in r["factory"]["etapas"]}
    for e in vis:
        cuentas[e["etapa"]] = cuentas.get(e["etapa"], 0) + 1
    estados = {s["id"]: "activa" if s["id"] == activa else "hecha" if cuentas[s["id"]] else "pendiente"
               for s in r["factory"]["etapas"]}
    return dict(
        visibles=vis, ultimo=ultimo, activa=activa, cuentas=cuentas, estados=estados,
        tokens=sum(e.get("tokensDelta", 0) for e in vis), usd=sum(e.get("usdDelta", 0) for e in vis),
        archivos=len({e["filePath"] for e in vis if e["tipo"] == "FILE" and e.get("filePath")}),
        reparaciones=sum(e["tipo"] == "REPAIR" for e in vis),
        fallos=sum(1 for e in vis if e["tipo"] == "EVAL" and e.get("fallidos")),
        rechazos=sum(1 for e in vis if e["tipo"] == "VISUAL" and e.get("veredicto") == "FAIL"),
        log=[e["id"] for e in reversed(vis[-50:])],
        progreso=min(100, round_half_away(t / r["totalDurationMs"] * 100)), terminada=terminada)


def round_half_away(x):
    """Math.round de JS para valores >= 0."""
    import math
    return math.floor(x + 0.5)


def ordenar(rs):
    rank = lambda i: ORDEN.index(i) if i in ORDEN else len(ORDEN)  # noqa: E731
    return sorted(rs, key=lambda r: (rank(r["factory"]["id"]), r["factory"]["id"]))


def reloj(ms):
    s = int(ms // 1000)
    return f"{s // 60:02d}:{s % 60:02d}"


def usd_txt(u):
    return "sin precio" if u is None else f"{u:.2f}"


ETAPAS = [("inicio", "Inicio de sesión", "SESSION"), ("lee", "Lee el contrato de interfaz", "TOOL"),
          ("codigo", "Escribe código fuente", "FILE"), ("gate", "Gate de build y tipos", "GATE"),
          ("evaluador", "Evaluador independiente", "EVAL"), ("visual", "Revisión visual", "VISUAL")]


def replay_prueba(fid="alfa", prd="zz-prueba", dur=600000, nombre=None, desfase=0):
    """Réplica sintética que ejercita todo §4.2: archivos repetidos, reparaciones, fallos, rechazos y log > 50."""
    ev = []

    def add(t, etapa, tipo, summary, **kw):
        ev.append(dict(id=f"{fid}-{len(ev):03d}", tMs=t + desfase, etapa=etapa, actor=kw.pop("actor", "claude:abc12345"),
                       tipo=tipo, summary=summary, **kw))
    add(0, "inicio", "SESSION", "Sesión build (claude, sonnet)", actor="carril", rol="build")
    add(5000, "lee", "TOOL", "Lee PRD-03v2.md", filePath="PRD-03v2.md", tokensDelta=1200, usdDelta=0.0123)
    add(20000, "codigo", "FILE", "Escribe src/App.tsx", filePath="src/App.tsx", tokensDelta=3400, usdDelta=0.0567)
    add(30000, "codigo", "FILE", "Escribe src/App.tsx otra vez", filePath="src/App.tsx", tokensDelta=800, usdDelta=0.0111)
    add(45000, "codigo", "FILE", "Escribe src/utils/replayEngine.ts", filePath="src/utils/replayEngine.ts", tokensDelta=2100, usdDelta=0.0333)
    add(60000, "gate", "GATE", "npm run build", command="npm run build", tokensDelta=500, usdDelta=0.0044)
    add(90000, "evaluador", "EVAL", "Candidato 1: fallan AC03", actor="evaluador", candidato=1, fallidos=["AC03"])
    add(120000, "inicio", "REPAIR", "Sesión build-2 (claude, sonnet)", actor="carril", rol="build-2")
    add(150000, "codigo", "FILE", "Escribe src/components/ControlBar.tsx", filePath="src/components/ControlBar.tsx", tokensDelta=1900, usdDelta=0.0271)
    add(200000, "evaluador", "EVAL", "Candidato 2: todos los criterios en verde", actor="evaluador", candidato=2, fallidos=[])
    add(260000, "visual", "VISUAL", "Revisión visual: FAIL · barra móvil", actor="revisor humano", candidato=2, veredicto="FAIL")
    add(300000, "inicio", "REPAIR", "Sesión build-3 (claude, sonnet)", actor="carril", rol="build-3")
    add(330000, "codigo", "FILE", "Escribe src/index.css", filePath="src/index.css", tokensDelta=700, usdDelta=0.0089)
    add(400000, "evaluador", "EVAL", "Candidato 3: todos los criterios en verde", actor="evaluador", candidato=3, fallidos=[])
    for i in range(60):  # > 50 eventos visibles para el corte del log
        add(410000 + i * 500, "lee", "TOOL", f"Lee salida {i}", command=f"cat registro-{i}.log")
    add(450000, "visual", "VISUAL", "Revisión visual: PASS", actor="revisor humano", candidato=3, veredicto="PASS")
    return {"schema": "factory-replay/2", "prd": {"id": prd, "nombre": "Prueba del evaluador"},
            "factory": {"id": fid, "base": fid, "nombre": nombre or f"Fábrica {fid.title()}", "cliente": "claude",
                        "modelo": "sonnet", "etapas": [dict(id=i, label=l, tipo=t) for i, l, t in ETAPAS]},
            "startedAt": "2026-12-03T10:00:00-05:00", "totalDurationMs": dur + desfase, "events": ev,
            "resultado": {"aceptada": fid != "zeta", "curva": [1, 0, 0], "rechazosVisuales": 1, "minutos": 7.4,
                          "usd": None if fid == "zeta" else 0.15, "tokens": 10600}}


def bundle_prueba():
    """Tres réplicas de un mismo PRD con duraciones distintas e ids que prueban el orden de §4.3."""
    return [replay_prueba("zeta", dur=900000, nombre="Fábrica Zeta"),
            replay_prueba("mini-swe", dur=600000, nombre="mini-SWE de prueba"),
            replay_prueba("dark", dur=480000, nombre="Dark de prueba")]


INSTANTES = [0, 4999, 5000, 20000, 30000, 89999, 90000, 120000, 260000, 330000, 420000, 455000, 599999, 600000]


def invalidos():
    base = replay_prueba()
    malos = {"texto": "{ esto no es json", "vacio": "[]", "sin-schema": dict(base, schema="otra"),
             "duracion-cero": dict(base, totalDurationMs=0), "sin-eventos": dict(base, events=[])}
    r = copy.deepcopy(base)
    r["events"][3]["etapa"] = "inexistente"
    malos["etapa-desconocida"] = r
    r = copy.deepcopy(base)
    r["factory"]["etapas"] = []
    malos["sin-etapas"] = r
    malos["arreglo-con-uno-malo"] = [replay_prueba("beta"), dict(base, schema="factory-replay/1")]
    r = copy.deepcopy(base)
    r["events"][2]["tMs"] = -5
    malos["tms-negativo"] = r
    r = copy.deepcopy(base)
    r["events"][1]["id"] = 7
    malos["id-no-texto"] = r
    malos["eventos-no-arreglo"] = dict(base, events={"a": 1})
    malos["duracion-texto"] = dict(base, totalDurationMs="600000")
    malos["sin-resultado"] = {k: v for k, v in base.items() if k != "resultado"}
    malos["sin-prd"] = {k: v for k, v in base.items() if k != "prd"}
    return malos
