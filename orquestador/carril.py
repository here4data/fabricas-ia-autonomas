"""Bucle autónomo de una fábrica sobre un producto: sembrar → construir → evaluar → visual → cerrar.

Uso (WSL):  python3.12 fabricas/carril.py <producto> <método> [--aclaracion archivo]
Salida: 0 aceptada · 10 espera revisión visual · 20 pausa por no converger · 30 bloqueada/error nativo ·
        40 entorno del evaluador roto. El estado vive en rutas/<método>/estado.json; relanzar retoma.

Lecciones del Atlas aplicadas: huella sellada tras cada sesión; error nativo en <60 s no se retroalimenta;
evaluador verificado antes de cada candidato; BMAD con framework sembrado, worktree limpio y rearme automático
de historias bloqueadas; OpenSpec con validación estricta realimentada; tiempo de espera humana medido aparte."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import (WIN_BROWSERS, cargar_harness, etiqueta_harness, ARQUITECTO, BIN, BMAD_SEMILLA, TEMA_FIJO, CLIENTE, ENV, FAB, METODOS, TODOS, VARIANTES, base, PY, WIN_PY, Producto, powershell, sh, win_python,  # noqa: E402
                   win)
import huella  # noqa: E402
import retro  # noqa: E402

BLOCKERS = re.compile(r"out of credits|insufficient credits|quota exceeded|apiKeyHelper|Not logged in|"
                      r"rate limit|401 Unauthorized|authentication failed", re.I)
GIT = ["git", "-c", "user.name=Factory Pilot", "-c", "user.email=factory-pilot@localhost"]

NOTA_ENTORNO = ("Construyes en WSL. El navegador fijado para aceptación vive en Windows y la suite independiente se "
                "ejecuta después sobre el paquete congelado: no instales navegadores ni paquetes del sistema, no uses "
                "MCP Chrome. Puedes instalar en este checkout solo las dependencias que el PRD declara.")
LECCIONES = ("Lecciones de construcciones anteriores con este mismo método de evaluación:\n"
             "- Usa exactamente los selectores y textos del contrato de interfaz; el evaluador no adivina.\n"
             "- Antes de cerrar ejecuta el gate del PRD y registra comandos y salidas reales.\n"
             "- No declares aceptación ni inventes pruebas realizadas; la aceptación la decide el evaluador.\n"
             "- Un estado interno que la interfaz restablece (por ejemplo, un nivel de zoom o un temporizador) debe "
             "restablecerse también en la lógica, no solo en lo que se ve.")
NATIVO = {
    "spec": "Flujo Spec Kit: antes de escribir código deja specs/{id}/spec.md, plan.md y tasks.md como artefactos "
            "distintos. Traza requisitos y criterios de aceptación y conserva el alcance del PRD. Verifica las tareas "
            "con comandos y registra lo que solo verificará el evaluador. Avanza hasta una entrega completa.",
    "openspec": "Usa las skills de OpenSpec para proponer y aplicar el cambio {id}. Crea bajo openspec/changes/{id}/ "
                "proposal.md, design.md, tasks.md y specs/<capacidad>/spec.md. Cada spec.md de delta debe tener el "
                "formato estricto:\n\n## ADDED Requirements\n\n### Requirement: <nombre>\nThe system SHALL <conducta>."
                "\n\n#### Scenario: <nombre>\n- **WHEN** <acción>\n- **THEN** <resultado>\n\nCada requisito lleva al "
                "menos un escenario. Ejecuta el cambio vertical completo y mantén los artefactos.",
}


def encargo(prod, metodo):
    c = prod.cfg
    texto = [f"Implementa {c['nombre']} usando {c['prd']}, que es la especificación completa entregada, y "
             f"{c['contrato']}, que fija la interfaz observable del evaluador. Lee todo el PRD antes de escribir. "
             "Trabaja solo dentro de este checkout. Implementa todo lo que el PRD exige al producto, sin ampliar el "
             f"alcance. Mantén la UI en {prod.idioma_ui}. No hagas push ni publiques. El revisor tiene su propia suite "
             "y no debes buscarla ni modificarla. Puedes producir pruebas propias sin cambiar el contrato."]
    if c.get("gate"):
        texto.append(f"Gate obligatorio antes de cerrar, desde la raíz del checkout: `{c['gate']}`. Corrige hasta "
                     "que termine limpio.")
    if metodo in NATIVO:
        texto.append(NATIVO[metodo].format(id=prod.id))
    h = cargar_harness()
    texto += [h.get("nota_entorno", NOTA_ENTORNO), h.get("lecciones", LECCIONES)]
    if prod.extra:
        texto.append(prod.extra)
    if h.get("encargo_extra"):
        texto.append(h["encargo_extra"])
    return "\n\n".join(texto) + "\n"


TEMA_NOTA = ("Tema visual fijo: TEMA.md, en la raíz del checkout, fija el tema, la paleta y los motivos. Prevalece "
             "sobre cualquier libertad visual del PRD; donde el PRD fija algo explícito (colores de grupos, textos, "
             "tamaños), manda el PRD. Si el PRD pide DISENO.md, explica en él cómo aplicaste TEMA.md.")
LIBERTAD_NOTA = ("Libertad visual: el tema, la paleta, los personajes y el sonido los decides tú, dentro de lo que exige el "
                 "PRD y sin imitar personajes, escenarios ni marcas de obras existentes.")


def nota_tema(prod, metodo):
    return TEMA_NOTA if prod.tema(metodo) else LIBERTAD_NOTA


def con_tema(prod, metodo, texto):
    return texto if prod.tema(metodo) else texto.replace("el PRD, el contrato y TEMA.md", "el PRD y el contrato").replace(
        ", TEMA.md y", " y").replace(" y TEMA.md", "").replace(
        ", cómo se aplica TEMA.md", ", la dirección visual elegida")


def encargo_arquitecto(prod, metodo):
    c = prod.cfg
    return con_tema(prod, metodo, "\n\n".join([
        f"Eres el ARQUITECTO de {c['nombre']}. La especificación completa es {c['prd']} y {c['contrato']} fija la "
        "interfaz observable del evaluador. Lee todo el PRD, el contrato y TEMA.md antes de escribir.",
        f"Tu entrega son solo artefactos de diseño, en specs/{prod.id}/: spec.md (requisitos del PRD trazados a sus "
        "criterios de aceptación y al contrato), plan.md (la arquitectura: módulos y archivos con su responsabilidad, "
        "modelo de estado, motor o lógica, render, entrada, persistencia, cómo se cumple cada regla exacta del PRD, "
        "cómo se aplica TEMA.md, decisiones tomadas y alternativas descartadas) y tasks.md (tareas ordenadas y "
        "verificables, cada una con el archivo destino y cómo comprobarla, incluido el gate).",
        "No escribas código de la aplicación (nada en src/ ni configuración del build), no instales dependencias y no "
        "ejecutes el build. El CONSTRUCTOR es otro modelo: solo leerá el PRD, el contrato, TEMA.md y tus artefactos, "
        "así que deben bastar para implementar sin adivinar. Mantén el stack que exige el PRD y su alcance exacto.",
        "Escribe cada artefacto en su propia llamada de escritura, empezando por spec.md, y deja cada archivo en disco "
        "antes de pasar al siguiente. Si un artefacto pasa de unas 150 líneas, créalo con sus secciones principales y "
        "amplíalo luego por partes: las respuestas muy largas se cortan (PRD 04: el arquitecto perdió 30 min así).",
        nota_tema(prod, metodo), cargar_harness().get("nota_entorno", NOTA_ENTORNO)] + ([prod.extra] if prod.extra else [])
        + ([cargar_harness()["arquitecto_extra"]] if cargar_harness().get("arquitecto_extra") else []))) + "\n"


def encargo_constructor(prod, metodo):
    return (encargo(prod, metodo).replace(NATIVO["spec"].format(id=prod.id), "") + "\n" + nota_tema(prod, metodo) + "\n\n"
            f"Eres el CONSTRUCTOR. Un arquitecto ya dejó specs/{prod.id}/spec.md, plan.md y tasks.md: impleméntalos "
            "fielmente, tarea por tarea. No los reescribas; si una decisión del plan contradice el PRD, manda el PRD: "
            "corrígelo en el código y anótalo al final de tasks.md. Avanza hasta una entrega completa.\n"
            + (cargar_harness()["constructor_extra"] + "\n" if cargar_harness().get("constructor_extra") else ""))


def rol(metodo, intento):
    if intento == 1:
        return "build"
    return f"repair-{intento - 1}" if CLIENTE[metodo] == "copilot" and metodo != "openhands" else f"build-{intento}"


def decidir(evals, repeticion_de, n):
    """Qué hacer tras evaluar el candidato n. evals: fallidos de cada evaluación en orden (la última es la de n).
    - verde dos veces seguidas sobre el mismo código (n repite a n-1) -> "visual"
    - verde una vez -> "repetir" (se evalúa otra vez para descartar azar)
    - tres rondas sin bajar de fallos desde una ronda que ya fallaba -> "pausa"
    - cualquier otro fallo, incluida una regresión tras rondas verdes -> "reparar"
    Pruebas en fabricas/pruebas/test_carril.py (el 2 dic la regla de pausa trató una regresión como no convergencia)."""
    if not evals[-1]:
        return "visual" if len(evals) >= 2 and not evals[-2] and repeticion_de == n - 1 else "repetir"
    if len(evals) >= 3 and evals[-3] and len(evals[-1]) >= len(evals[-3]) and len(evals[-2]) >= len(evals[-3]):
        return "pausa"
    return "reparar"


class Carril:
    def __init__(self, prod, metodo):
        self.p, self.m = prod, metodo
        os.environ["FABRICA_HARNESS"] = etiqueta_harness(metodo)  # ruta "<método>__h-<etiqueta>": harness candidato
        self.f = base(metodo)  # lógica nativa de la fábrica; self.m nombra la ruta (puede ser una variante)
        if metodo in VARIANTES:  # el puente lee el modelo del entorno: atraviesa el pipeline Dark y el workflow Spec Kit
            ENV["FABRICA_MODELO"] = VARIANTES[metodo][1]
        self.route = prod.ruta(metodo)
        self.ev, self.product = self.route / "evidencia", self.route / "producto"
        self.state_path = self.route / "estado.json"

    # estado ----------------------------------------------------------------------------------------------------
    def load(self):
        if self.state_path.is_file():
            return json.loads(self.state_path.read_text(encoding="utf-8"))
        return dict(producto=self.p.id, metodo=self.m, fase="sembrar", intento=1, candidato=0, historial=[],
                    inicio=time.time())

    def save(self, st):
        self.route.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text(json.dumps(st, indent=2, ensure_ascii=False), encoding="utf-8")

    def log(self, st, **rec):
        rec["ts"] = time.time()
        st["historial"].append(rec)
        self.save(st)
        print(json.dumps(rec, ensure_ascii=False), flush=True)

    def esperar(self, st, motivo):
        st["espera_desde"], st["espera_motivo"] = time.time(), motivo
        self.save(st)

    # sembrar ---------------------------------------------------------------------------------------------------
    def sembrar(self, st):
        self.route.mkdir(parents=True, exist_ok=True)
        shutil.copytree(self.p.base, self.product)
        if self.p.tema(self.m):
            shutil.copy(FAB / "temas" / f"{self.p.tema(self.m)}.md", self.product / "TEMA.md")
        fuente = self.p.cfg.get("reusar_arquitectura", {}).get(self.m)
        if fuente:  # mismo diseño del arquitecto, otro constructor: aísla el efecto del constructor
            origen = self.p.ruta(fuente)
            shutil.copytree(origen / "producto" / "specs" / self.p.id, self.product / "specs" / self.p.id)
        self.ev.mkdir()
        subprocess.run(["git", "-c", "init.defaultBranch=main", "init", "-q"], cwd=self.product, check=True)
        subprocess.run(["git", "config", "--local", "core.autocrlf", "false"], cwd=self.product, check=True)
        (self.product / ".gitignore").write_text("node_modules/\ndist/\n*.tsbuildinfo\n", encoding="utf-8")
        subprocess.run(["git", "add", "."], cwd=self.product, check=True)
        subprocess.run(GIT + ["commit", "-qm", "Freeze supplied PRD and inputs"], cwd=self.product, check=True)
        texto = encargo(self.p, self.f)
        if self.f == "cc-sdd":
            (self.ev / "plan.prompt.txt").write_text(
                texto + f"\nEn esta fase carga kiro-spec-quick y ejecuta su flujo --auto solo de requisitos, diseño y "
                f"tareas para {self.p.id}. Crea los artefactos nativos en .kiro/specs/{self.p.id}/. Mantén el alcance "
                "como historia vertical y deja la implementación para la ejecución siguiente. Trabaja editando "
                "archivos y evita comandos exploratorios que pidan autorización.\n", encoding="utf-8")
            texto = f"/kiro-impl {self.p.id} --review required\n\n" + texto
        if self.f == "ralph":
            texto += ("\nSigue la historia activa en scripts/ralph/prd.json. Lee scripts/ralph/progress.txt si existe. "
                      "Deja progreso verificable y un commit local. Marca passes true solo al completar la historia "
                      "con el gate en verde; si falta trabajo deja passes false. Cuando la historia quede completa, "
                      "escribe como última línea de tu respuesta exactamente: <promise>COMPLETE</promise>\n")
            self.preparar_ralph()
        if fuente:
            for f in (origen / "evidencia").glob("arquitectura.*"):
                if f.is_file():
                    shutil.copy(f, self.ev / f.name)
            (self.ev / "arquitectura.reutilizada.json").write_text(json.dumps({"de": fuente}), encoding="utf-8")
        if self.m in ARQUITECTO:
            (self.ev / "arquitectura.prompt.txt").write_text(encargo_arquitecto(self.p, self.f), encoding="utf-8")
            texto = encargo_constructor(self.p, self.f)
        elif self.p.tema(self.m):
            texto += "\n" + TEMA_NOTA + "\n"
        (self.ev / "build.prompt.txt").write_text(texto, encoding="utf-8")
        if self.f == "bmad":
            self.preparar_bmad(texto)

    def preparar_ralph(self):
        dest = self.product / "scripts/ralph"
        dest.mkdir(parents=True)
        for f in ("ralph.sh", "claude-benchmark.sh"):
            shutil.copy2(FAB / "vendor/ralph" / f, dest / f)
        (dest / "prd.json").write_text(json.dumps({
            "project": self.p.cfg["nombre"], "branchName": f"ralph/{self.p.id}",
            "description": f"Entrega completa de {self.p.cfg['prd']}.",
            "userStories": [{"id": "US-001", "title": f"Deliver {self.p.cfg['nombre']}",
                             "description": "One vertical story covering the whole PRD and its interface contract.",
                             "acceptanceCriteria": ["Every requirement of the PRD is implemented.",
                                                    "The PRD gate passes locally."],
                             "priority": 1, "passes": False, "notes": ""}]}, indent=2), encoding="utf-8")
        subprocess.run(["git", "add", "scripts/ralph"], cwd=self.product, check=True)
        subprocess.run(GIT + ["commit", "-qm", "Seed Ralph loop"], cwd=self.product, check=True)

    def preparar_bmad(self, texto):
        repo, framework, _ = BMAD_SEMILLA
        archive = subprocess.run(["git", "-C", repo, "archive", framework, "_bmad", ".agents"], check=True,
                                 capture_output=True).stdout
        subprocess.run(["tar", "-x", "-C", self.product], input=archive, check=True)
        spec = self.product / f"specs/{self.p.id}"
        (spec / "stories").mkdir(parents=True)
        c = self.p.cfg
        (spec / "SPEC.md").write_text(f"# {c['nombre']}\n\nAuthoritative specification is {c['prd']} at the checkout "
                                      f"root, with the interface contract {c['contrato']}. Do not publish.\n",
                                      encoding="utf-8")
        (spec / "stories.yaml").write_text(
            f'- id: "1"\n  title: "{c["nombre"]}"\n  description: "Deliver {c["prd"]} in one vertical story."\n'
            '  spec_checkpoint: false\n  done_checkpoint: false\n  invoke_dev_with: "Implement the complete product '
            f'from {c["prd"]} and {c["contrato"]}. Do not widen the scope or inspect other folders. Run the PRD gate. '
            'The independent evaluator runs the browser afterward."\n', encoding="utf-8")
        self.historia_bmad(1, c["nombre"], "feature", texto)

    def historia_bmad(self, n, titulo, tipo, brief):
        c = self.p.cfg
        (self.product / f"specs/{self.p.id}/stories/{n}-{'feature' if n == 1 else 'acceptance-fixes'}.md").write_text(
            f"---\ntitle: '{titulo}'\ntype: '{tipo}'\nstatus: 'ready-for-dev'\nfollowup_review_recommended: true\n"
            f"context: ['{{project-root}}/{c['prd']}', '{{project-root}}/{c['contrato']}']\n---\n<intent-contract>\n\n"
            f"## Intent\n\n{brief}\n</intent-contract>\n", encoding="utf-8")

    # construir -------------------------------------------------------------------------------------------------
    def puente(self, cliente, role, log, segundos=2400, extra_env=None):
        env = {**ENV, "FABRICA_CLAUDE_BASH": json.dumps(self.p.claude_bash), **(extra_env or {})}
        return sh([PY, FAB / "puentes.py", cliente, self.route, role, "--segundos", str(segundos)], log=log, env=env)

    def construir(self, role):
        log = self.ev / f"nativo-{role}.log"
        if self.f == "dark":
            dot = self.ev / f"pipeline-{role}.dot"
            dot.write_text(f'digraph Factory {{\n start [shape=Mdiamond]\n worker [type="tool", command="{PY} '
                           f'{FAB}/puentes.py copilot {self.route} {role}", timeout=2420, max_visits=1, '
                           'goal_gate=true]\n exit [shape=Msquare]\n start -> worker\n worker -> exit\n}\n',
                           encoding="utf-8")
            vendor = BIN["dark_vendor"]
            env = {**ENV, "PYTHONPATH": vendor, "DARK_FACTORY_HOME": vendor,
                   "DARK_FACTORY_HOLDOUTS": str(self.p.dir / "evaluador")}
            return sh([BIN["dark_python"], "-m", "runner", "--goal", f"Implement {self.p.cfg['prd']} and deliver "
                       "locally", "--pipeline", dot, "--backend", "echo", "--workdir", self.product, "--max-steps", "4",
                       "--checkpoint", self.ev / f"checkpoint-{role}.json", "--events",
                       self.ev / f"dark-events-{role}.jsonl"], cwd=self.product, log=log, env=env)
        if self.f == "spec":
            yml = self.ev / f"spec-kit-{role}.yml"
            pasos = ""
            if self.m in ARQUITECTO and role == "build" and not self.arquitectura_ok():
                pasos = (f"  - id: architecture\n    type: shell\n    strict: true\n    timeout: 2420\n"
                         f"    run: env FABRICA_MODELO={ARQUITECTO[self.m]} {PY} {FAB}/puentes.py copilot {self.route} "
                         f"arquitectura --segundos 2400\n")
            yml.write_text(f"schema_version: '1.0'\nworkflow:\n  id: {self.p.id}-spec-kit\n  name: {self.p.id} from "
                           f"frozen PRD\n  version: 1.0.0\nsteps:\n{pasos}  - id: implement\n    type: shell\n"
                           f"    strict: true\n    timeout: 2420\n    run: {PY} {FAB}/puentes.py copilot {self.route} "
                           f"{role}\n", encoding="utf-8")
            return sh([BIN["specify"], "workflow", "run", yml, "--json"], cwd=self.product, log=log)
        if self.f == "bmad":
            return self.bmad(role, log)
        if self.f == "openspec":
            if role == "build" and not (self.product / "openspec").is_dir():
                sh([BIN["openspec"], "init", "--tools", "claude", "--scope", "project", "--language", "English",
                    "--no-animation", "--no-copilot-cloud"], cwd=self.product, log=log)
            code = self.puente("claude", role, log)
            val = sh([BIN["openspec"], "validate", self.p.id, "--strict", "--no-interactive"], cwd=self.product,
                     log=self.ev / f"openspec-validate-{role}.log")
            (self.ev / f"openspec-validate-{role}.json").write_text(json.dumps({"code": val}), encoding="utf-8")
            return code
        if self.f == "cc-sdd":
            plan_ok = (self.ev / "plan.result.json").is_file() and not json.loads(
                (self.ev / "plan.result.json").read_text()).get("exit_code")
            if role == "build" and not plan_ok:
                sh([BIN["cc-sdd"], "--claude-skills", "--lang", "en", "--overwrite", "force", "--yes"],
                   cwd=self.product, log=log)
                sh(["git", "add", "--", ".claude", ".kiro"], cwd=self.product, log=log)
                sh(GIT + ["commit", "-qm", "Seed cc-sdd skills"], cwd=self.product, log=log)
                self.puente("claude", "plan", log)
            return self.puente("claude", role, log)
        if self.f == "ralph":
            env = {"RALPH_RUTA": str(self.route), "RALPH_ROL": role, "RALPH_FABRICAS": str(FAB)}
            code = sh(["bash", "scripts/ralph/ralph.sh", "--tool", "claude", "3"], cwd=self.product, log=log,
                      env={**ENV, "FABRICA_CLAUDE_BASH": json.dumps(self.p.claude_bash), **env})
            stories = json.loads((self.product / "scripts/ralph/prd.json").read_text(encoding="utf-8"))["userStories"]
            # ralph.sh sale 0 solo tras <promise>COMPLETE</promise>: es su cierre nativo aunque no vuelva a marcar las
            # historias (en una reparación el carril las reinicia a passes=false)
            return 0 if code == 0 or (stories and all(s.get("passes") is True for s in stories)) else (code or 1)
        if self.f == "openhands":
            return self.puente("openhands", role, log, segundos=2400)
        if self.f == "mini-swe":
            return self.mini_swe(role, log)
        raise SystemExit(f"método sin construcción: {self.m}")

    def mini_swe(self, role, log):
        """mini-SWE-agent (bucle propio, solo bash) con Claude Code del usuario como modelo puro vía
        vendor/mini_puente (sin API keys). Recibos por llamada en <rol>.mini-recibos.jsonl."""
        recibos = self.ev / f"{role}.mini-recibos.jsonl"
        started = time.time()
        (self.ev / f"{role}.start.json").write_text(json.dumps({"started": started, "cliente": "claude-cli"}))
        env = {**ENV, "MSWEA_CONFIGURED": "true", "MSWEA_COST_TRACKING": "ignore_errors", "MSWEA_SILENT_STARTUP": "1",
               "PYTHONPATH": BIN["mini_puente"], "MINI_PUENTE_LOG": str(recibos)}
        tarea = (self.ev / f"{role}.prompt.txt").read_text(encoding="utf-8")
        code = sh([BIN["mini"], "-c", "mini_textbased.yaml", "-c", "model.model_class=claude_cli_model.ClaudeCliModel",
                   "-c", "agent.mode=yolo", "-c", "agent.confirm_exit=false", "-c", "agent.cost_limit=6",
                   "-c", "agent.step_limit=250", "-c", "environment.timeout=600", "-m", "claude-cli/sonnet",
                   "-t", tarea, "-y", "-o", str(self.ev / f"{role}.trayectoria.json")],
                  cwd=self.product, log=log, env=env, timeout=3600)
        filas = [json.loads(l) for l in recibos.read_text().splitlines()] if recibos.is_file() else []
        keys = (("input", "input_tokens"), ("cache_read", "cache_read_input_tokens"),
                ("cache_write", "cache_creation_input_tokens"), ("output", "output_tokens"))
        (self.ev / f"{role}.usage.json").write_text(json.dumps({
            "referenceUsd": round(sum(f.get("usd") or 0 for f in filas), 4), "llamadas": len(filas),
            "tokenDetails": {k: {"tokenCount": sum(f["usage"].get(u, 0) for f in filas)} for k, u in keys}}))
        (self.ev / f"{role}.result.json").write_text(json.dumps({"exit_code": code, "seconds": time.time() - started,
                                                                 "llamadas": len(filas)}))
        return code

    def bmad(self, role, log):
        env = {**ENV, "PATH": f"{ENV['PATH']}:{BIN['bmad_bin']}"}
        if role == "build":
          if not (self.product / ".bmad-loop/policy.toml").is_file():
            sh(["bmad-loop", "init", "--cli", "copilot", "--no-skills"], cwd=self.product, log=log, env=env)
            repo, _, policy_commit = BMAD_SEMILLA
            policy = subprocess.check_output(["git", "-C", repo, "show", f"{policy_commit}:.bmad-loop/policy.toml"],
                                             text=True)
            # La semilla viene del piloto ai-world-atlas y verifica con `scripts/prepare_data.py`, que en los demás
            # productos no existe (03v2-05b: BMAD lo inventaba o se bloqueaba). Se verifica con el gate del PRD.
            if self.p.cfg.get("gate"):
                policy = re.sub(r'(?m)^commands = \[.*\]$',
                                lambda _: "commands = " + json.dumps(["bash -lc " + json.dumps(self.p.cfg["gate"])]),
                                policy, count=1).replace("command_timeout_min = 3", "command_timeout_min = 6")
            (self.product / ".bmad-loop/policy.toml").write_text(policy, encoding="utf-8")
            sh(["git", "add", "--", ".gitignore", ".github", f"specs/{self.p.id}", "_bmad", ".agents"],
               cwd=self.product, log=log)
            sh(["git", "add", "-f", "--", ".bmad-loop/policy.toml"], cwd=self.product, log=log)
            sh(GIT + ["commit", "-qm", "Prepare BMAD story and project hooks"], cwd=self.product, log=log)
        else:
            n = int(role.split("-")[1]) + 1
            self.cerrar_historias_previas(n, role)
            brief = (self.ev / f"{role}.prompt.txt").read_text(encoding="utf-8")
            self.historia_bmad(n, f"Acceptance fixes {n - 1}", "bugfix", brief)
            ys = self.product / f"specs/{self.p.id}/stories.yaml"
            if f'id: "{n}"' not in ys.read_text(encoding="utf-8"):  # idempotente ante reintentos del carril
                with ys.open("a", encoding="utf-8") as y:
                    y.write(f'- id: "{n}"\n  title: "Acceptance fixes {n - 1}"\n  description: "Fix the behaviours '
                            'reported by the independent evaluation."\n  spec_checkpoint: false\n  done_checkpoint: '
                            'false\n  invoke_dev_with: "Fix every observed failure listed in the story brief without '
                            'breaking passing behaviour."\n')
            self.commitear_sueltos(role, log)
            sh(["git", "add", "--", f"specs/{self.p.id}"], cwd=self.product, log=log)
            sh(GIT + ["commit", "-qm", f"Queue acceptance fixes story {n}"], cwd=self.product, log=log)
        code = sh(["bmad-loop", "run", "--spec", f"specs/{self.p.id}", "--max-stories", "1"], cwd=self.product,
                  log=log, env=env, timeout=3600)
        # bmad-loop sale con 0 aunque deje la corrida en pausa (historia escalada): eso también se rearma
        return self.rearmar_bmad(role, log, env) if code or self.bmad_en_pausa() else code

    def bmad_en_pausa(self):
        runs = sorted((self.product / ".bmad-loop/runs").glob("*/state.json"))
        return bool(runs and json.loads(runs[-1].read_text(encoding="utf-8")).get("paused_reason"))

    def cerrar_historias_previas(self, n, role):
        """Una historia anterior que el subagente dejó 'blocked' pero cuyo comportamiento el evaluador independiente ya
        aceptó se marca 'done': si no, bmad-loop se detiene en ella y nunca llega a la historia de corrección."""
        cerradas = []
        for story in (self.product / f"specs/{self.p.id}/stories").glob("*.md"):
            num = re.match(r"(\d+)-", story.name)
            text = story.read_text(encoding="utf-8")
            # cualquier estado distinto de done: bmad-loop puede devolver una historia ya cerrada a 'ready-for-dev' al
            # restaurar su spec (PRD 03, 2 dic) y entonces re-ejecuta la historia 1 en lugar de la de corrección
            m = re.search(r"^status: '?([^'\n]*)'?$", text, re.M)
            if num and int(num.group(1)) < n and m and m.group(1).strip() != "done":
                story.write_text(text[:m.start()] + "status: 'done'" + text[m.end():], encoding="utf-8")
                cerradas.append(f"{story.name}: {m.group(1).strip()} -> done")
        if cerradas:
            (self.ev / f"cierre-historias-{role}.json").write_text(json.dumps(cerradas), encoding="utf-8")

    def commitear_sueltos(self, role, log):
        """bmad-loop exige worktree limpio. Los archivos sin seguimiento son trabajo de la fábrica (BMAD puede dejar
        todo el producto sin commitear si su historia termina 'blocked'): se commitean tal cual, sin moverlos. Antes se
        apartaban y el 2 dic eso vació el producto de BMAD en el PRD 02."""
        sueltos = subprocess.run(["git", "ls-files", "--others", "--exclude-standard"], cwd=self.product,
                                 capture_output=True, text=True).stdout.split()
        if not sueltos:
            return
        sh(["git", "add", "--", *sueltos], cwd=self.product, log=log)
        sh(GIT + ["commit", "-qm", f"Commit factory work left uncommitted before {role}"], cwd=self.product, log=log)
        (self.ev / f"commit-sueltos-{role}.json").write_text(json.dumps(sueltos), encoding="utf-8")

    def apartar_sueltos(self, role):
        """bmad-loop exige worktree limpio; los archivos sueltos sin seguimiento se apartan y se registran."""
        sueltos = subprocess.run(["git", "ls-files", "--others", "--exclude-standard"], cwd=self.product,
                                 capture_output=True, text=True).stdout.split()
        for rel in sueltos:
            dest = self.ev / "apartados" / role / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(self.product / rel), dest)
        if sueltos:
            (self.ev / f"apartados-{role}.json").write_text(json.dumps(sueltos), encoding="utf-8")

    def rearmar_bmad(self, role, log, env):
        """Una vez por rol: una historia escalada como bloqueada vuelve a ready-for-dev y se reanuda sin agente de
        resolución (en el Atlas lo hizo el operador a mano)."""
        runs = sorted((self.product / ".bmad-loop/runs").glob("*/state.json"))
        state = json.loads(runs[-1].read_text(encoding="utf-8")) if runs else {}
        key = str(state.get("paused_story_key") or "")
        num = re.findall(r"(\d+)", key)
        if not (state.get("paused_reason") and num):
            return 1
        for story in (self.product / f"specs/{self.p.id}/stories").glob(f"{num[-1]}-*.md"):
            text = story.read_text(encoding="utf-8")
            text = re.sub(r"status: '[^']*'", "status: 'ready-for-dev'", text, count=1)
            text = text.split("\n## Auto Run Result")[0]
            story.write_text(text.rstrip() + "\n", encoding="utf-8")
        self.commitear_sueltos(role + "-rearme", log)
        sh(["git", "add", "--", f"specs/{self.p.id}"], cwd=self.product, log=log)
        sh(GIT + ["commit", "-qm", f"Re-arm blocked story {num[-1]}"], cwd=self.product, log=log)
        (self.ev / f"rearme-{role}.json").write_text(json.dumps({"run": runs[-1].parent.name, "story": num[-1],
                                                                 "paused_reason": state.get("paused_reason")}),
                                                     encoding="utf-8")
        return sh(["bmad-loop", "resolve", runs[-1].parent.name, "--story", num[-1], "--no-interactive", "--resume"],
                  cwd=self.product, log=log, env=env, timeout=3600)

    # evaluar ---------------------------------------------------------------------------------------------------
    def entorno_evaluador(self):
        return win_python(["-c", "import playwright; print(1)"], timeout=120) == 0 and shutil.which("node", path=ENV[
            "PATH"]) is not None

    def fallidos(self, n):
        cases = json.loads((self.ev / f"candidato-{n:02d}" / "ac-automated.json").read_text(encoding="utf-8"))
        return sorted(k for k, v in cases.items() if v["automated"] != "PASS")

    def capturas_visual(self, cand):
        """Capturas para la revisión visual si la suite no dejó ninguna (9 dic, PRD 06: la suite no guardaba capturas y
        la revisión quedó sin material). El producto declara el script en fabrica.json: "capturas_visual"."""
        script = self.p.cfg.get("capturas_visual")
        destino = cand / self.p.capturas
        if not script or any(destino.glob("*.png")) or not (cand / "checkout" / "dist").is_dir():
            return
        destino.mkdir(exist_ok=True)
        win_python(["-B", win(self.p.dir / script), win(cand / "checkout" / "dist"), win(destino)],
                   log=self.ev / "evaluaciones.log", timeout=600)

    def preparar_reintento(self, st, n, aclaracion=""):
        cand = self.ev / f"candidato-{n:02d}"
        last = [h for h in st["historial"] if h["evento"] == "construccion"][-1]
        st["intento"] += 1
        role = rol(self.m, st["intento"])
        prompt = retro.redactar(self.p, cand, cambios=last["cambio_producto"], aclaracion=aclaracion)
        val = sorted(self.ev.glob("openspec-validate-*.json"))
        if self.f == "openspec" and val and json.loads(val[-1].read_text())["code"]:
            out = (self.ev / val[-1].name.replace(".json", ".log")).read_text(encoding="utf-8", errors="replace")
            prompt += ("\nAdemás, `openspec validate --strict` del cambio falló; corrige los artefactos de OpenSpec "
                       f"con el formato indicado. Salida:\n```\n{out[-2500:]}\n```\n")
        if self.f == "cc-sdd":
            prompt = f"/kiro-impl {self.p.id} --review required\n\n" + prompt
        if self.f == "ralph":
            prompt += "\nCuando quede completo, última línea exacta: <promise>COMPLETE</promise>\n"
            prd = self.product / "scripts/ralph/prd.json"
            d = json.loads(prd.read_text(encoding="utf-8"))
            for s in d["userStories"]:
                s["passes"] = False
            prd.write_text(json.dumps(d, indent=2), encoding="utf-8")
        (self.ev / f"{role}.prompt.txt").write_text(prompt, encoding="utf-8")
        st["fase"] = "construir"
        st.pop("repeticion_de", None)
        self.save(st)

    # bucle -----------------------------------------------------------------------------------------------------
    def arquitectura_ok(self):
        r = self.ev / "arquitectura.result.json"
        return r.is_file() and not json.loads(r.read_text()).get("exit_code") and \
            (self.product / f"specs/{self.p.id}/plan.md").is_file()

    def apartar_interrumpido(self, st):
        """Una sesión o evaluación cortada (reinicio del equipo/sesión) deja archivos que bloquean el reintento.
        Se mueven a evidencia/interrumpido/<ts>/ y se registra; el producto queda como lo dejó la fábrica."""
        mover = []
        if st["fase"] == "construir":
            role = rol(self.m, st["intento"])
            mover += [p for p in self.ev.glob(f"{role}.*") if not p.name.endswith(".prompt.txt")]
            mover += [p for p in self.ev.glob(f"{role}-i*.*")]
            if not (self.ev / "plan.result.json").is_file() or json.loads(
                    (self.ev / "plan.result.json").read_text()).get("exit_code"):
                mover += [p for p in self.ev.glob("plan.*") if not p.name.endswith(".prompt.txt")] if role == "build" else []
            if role == "build" and self.m in ARQUITECTO and not self.arquitectura_ok():
                mover += [p for p in self.ev.glob("arquitectura.*") if not p.name.endswith(".prompt.txt")]
        if st["fase"] == "evaluar":
            cand = self.ev / f"candidato-{st['candidato'] + 1:02d}"
            if cand.is_dir() and not (cand / "evaluacion.json").is_file():
                mover.append(cand)
        if not mover:
            return
        dest = self.ev / "interrumpido" / str(int(time.time()))
        dest.mkdir(parents=True)
        for p in mover:
            shutil.move(str(p), dest / p.name)
        self.log(st, evento="interrupcion", fase=st["fase"], apartados=[p.name for p in mover])

    def run(self, aclaracion=""):
        st = self.load()
        self.apartar_interrumpido(st)
        if "espera_desde" in st:  # el tiempo de espera humana se mide aparte del activo
            self.log(st, evento="espera", motivo=st.pop("espera_motivo", ""),
                     segundos=round(time.time() - st.pop("espera_desde"), 1))
        if st["fase"] in ("sembrar", "construir", "evaluar"):
            import preflight
            problemas = preflight.revisar(self.p, [self.m])
            if problemas:  # no se gasta construcción con el entorno roto; la fase no cambia y relanzar reintenta
                self.log(st, evento="preflight", problemas=problemas)
                return 30
        if st["fase"] == "pausa" and aclaracion:
            self.log(st, evento="intervencion_operador", tipo="operativa", detalle="aclaración tras pausa")
            self.preparar_reintento(st, st["candidato"], aclaracion=aclaracion)
        while True:
            fase = st["fase"]
            if fase == "sembrar":
                self.sembrar(st)
                st["fase"] = "construir"
                self.save(st)
            elif fase == "construir":
                role = rol(self.m, st["intento"])
                t0 = time.time()
                code = self.construir(role)
                previa = huella.ultima(self.route)
                sello = huella.sellar(self.route, role)
                cambio = previa is None or previa["huella"] != sello["huella"]
                text = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in self.ev.glob(f"*{role}*")
                                 if p.is_file() and p.suffix in (".log", ".txt", ".json") and p.stat().st_size < 5e6)
                self.log(st, evento="construccion", rol=role, codigo=code, segundos=round(time.time() - t0, 1),
                         cambio_producto=cambio)
                if self.m in ARQUITECTO and role == "build" and not self.arquitectura_ok():
                    # Sin diseño no hay construcción que evaluar: evaluar un producto vacío y "repararlo" haría que el
                    # constructor construya sin arquitecto. Se aparta el intento y se reintenta el arquitecto (máx. 3).
                    previos = sum(1 for h in st["historial"] if h["evento"] == "arquitectura_fallida")
                    destino = self.ev / "interrumpido" / f"arquitectura-{int(time.time())}"
                    destino.mkdir(parents=True)
                    for f in [*self.ev.glob("arquitectura.*"), *self.ev.glob("build.*"), *self.ev.glob("*-build.*")]:
                        if not f.name.endswith(".prompt.txt"):
                            shutil.move(str(f), destino / f.name)
                    self.log(st, evento="arquitectura_fallida", intento_arquitecto=previos + 1,
                             motivo=text[-300:].strip(), apartado=str(destino.relative_to(self.route)))
                    if previos + 1 >= 3:
                        st["fase"] = "pausa"
                        self.esperar(st, "el arquitecto falló 3 veces")
                        return 20
                    hechos = sorted(f.name for f in (self.product / "specs" / self.p.id).glob("*.md"))
                    prompt = self.ev / "arquitectura.prompt.txt"
                    nota = "\nREANUDACIÓN: "
                    if hechos and nota not in prompt.read_text(encoding="utf-8"):
                        # el intento anterior se cortó (errores de servidor): continuar sin reescribir lo ya escrito
                        prompt.write_text(prompt.read_text(encoding="utf-8") + nota + "un intento anterior se cortó "
                                          f"y dejó en specs/{self.p.id}/: {', '.join(hechos)}. Revísalos y completa solo "
                                          "lo que falte (en particular los artefactos ausentes), sin reescribirlos.\n",
                                          encoding="utf-8")
                    continue
                if code and time.time() - t0 < 60:
                    st["fase"], st["motivo"] = "error_nativo", f"sesión {role} salió {code} en {time.time() - t0:.0f} s"
                    self.save(st)
                    return 30
                if code and not cambio and BLOCKERS.search(text):
                    st["fase"], st["motivo"] = "bloqueada", BLOCKERS.search(text).group(0)
                    self.save(st)
                    return 30
                st["fase"] = "evaluar"
                self.save(st)
            elif fase == "evaluar":
                if not self.entorno_evaluador():
                    st["fase"] = "error_evaluador"
                    self.save(st)
                    return 40
                st["candidato"] += 1
                n = st["candidato"]
                t0 = time.time()
                sh([PY, FAB / "evaluar.py", self.p.id, self.m, str(n)], log=self.ev / "evaluaciones.log")
                fails = self.fallidos(n)
                self.log(st, evento="evaluacion", candidato=n, fallidos=fails, segundos=round(time.time() - t0, 1))
                evals = [h["fallidos"] for h in st["historial"] if h["evento"] == "evaluacion"]
                decision = decidir(evals, st.get("repeticion_de"), n)
                if decision in ("visual", "repetir"):
                    if decision == "visual":
                        st["fase"] = "visual"
                    else:
                        st["repeticion_de"], st["fase"] = n, "evaluar"
                    self.save(st)
                    continue
                if decision == "pausa":
                    st["fase"] = "pausa"
                    self.esperar(st, "pausa por no convergencia")
                    return 20
                self.preparar_reintento(st, n)
            elif fase == "visual":
                cand = self.ev / f"candidato-{st['candidato']:02d}"
                review = cand / "revision-visual.md"
                if self.p.sonda and not (cand / "sonda.json").is_file():
                    win_python(["-B", win(self.p.dir / self.p.sonda), win(cand)], cwd=cand / "checkout",
                               env={"APP_DIST": win(cand / "checkout/dist")}, log=self.ev / "evaluaciones.log")
                self.capturas_visual(cand)
                if not review.is_file():
                    print(f"REVISION VISUAL PENDIENTE: {cand}", flush=True)
                    self.esperar(st, "revisión visual")
                    return 10
                verdict = review.read_text(encoding="utf-8-sig").strip().splitlines()[-1].strip()
                self.log(st, evento="revision_visual", candidato=st["candidato"], veredicto=verdict)
                if verdict == "VEREDICTO VISUAL: PASS":
                    code = sh([PY, FAB / "cerrar.py", self.p.id, self.m, str(st["candidato"])],
                              log=self.ev / "evaluaciones.log")
                    st["fase"] = "aceptada" if code == 0 else "visual"
                    st["fin"] = time.time()
                    self.save(st)
                    return 0 if code == 0 else 10
                self.preparar_reintento(st, st["candidato"])
            else:
                print(f"{self.m}: {fase}", flush=True)
                return {"aceptada": 0, "pausa": 20, "bloqueada": 30, "error_evaluador": 40, "error_nativo": 30}[fase]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("producto")
    ap.add_argument("metodo", choices=TODOS)
    ap.add_argument("--aclaracion", type=Path, help="secuencia observable que el operador agrega tras una pausa")
    a = ap.parse_args()
    # un solo proceso por carril: el 2 dic un waiter olvidado lanzó un 2.º carril mini-swe que pisó evidencia.
    # El candado vive en /tmp (flock sobre /mnt/c no es fiable) y se libera solo cuando el proceso muere.
    import fcntl
    candado = open(f"/tmp/fabricas-carril-{a.producto}-{a.metodo}.lock", "w")
    try:
        fcntl.flock(candado, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit(f"{a.metodo}: ya hay otro carril.py corriendo para {a.producto}; no se lanza un duplicado")
    raise SystemExit(Carril(Producto(a.producto), a.metodo).run(
        a.aclaracion.read_text(encoding="utf-8") if a.aclaracion else ""))
