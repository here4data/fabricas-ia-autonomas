"""AC02 · PRD 06 §0.1 y §3: stack TypeScript + Vite 5, sin dependencias de runtime, sin React ni motores o librerías
de juego, física, audio o dibujo, un solo bundle JS sin import() dinámico, sin eval ni audio/wasm empaquetados.

Corre desde la raíz del producto: python -m unittest discover -s tests/unit"""
import json
from pathlib import Path
import re
import unittest

RAIZ = Path.cwd()

# frameworks de UI (prohibidos como runtime y como dependencia: §0.1 "sin React ni motores")
FRAMEWORKS = {"react", "react-dom", "preact", "vue", "svelte", "solid-js", "lit", "@angular/core", "inferno",
              "mithril", "alpinejs", "jquery", "@pixi/react", "@react-three/fiber", "react-konva"}
# motores y librerías de juego, física, dibujo o audio (reusa la lista de 05b y la amplía)
MOTORES = {"phaser", "phaser-ce", "pixi.js", "pixi", "@pixi/app", "matter-js", "matter", "kaboom", "kaplay", "three",
           "p5", "planck", "planck-js", "box2d", "box2d-wasm", "box2d.js", "@box2d/core", "@dimforge/rapier2d",
           "@dimforge/rapier2d-compat", "p2", "p2-es", "cannon", "cannon-es", "verlet-js", "excalibur", "melonjs",
           "babylonjs", "@babylonjs/core", "konva", "fabric", "detect-collisions", "sat", "sat-js", "littlejsengine",
           "littlejs", "impact", "craftyjs", "createjs", "easeljs", "playcanvas", "gdevelop", "ct.js", "kontra",
           "excaliburjs", "rot-js", "howler", "tone", "zzfx", "jsfxr", "sfxr", "pizzicato", "gsap", "animejs",
           "anime", "popmotion", "@tweenjs/tween.js", "tweenjs", "two.js", "paper", "zdog", "ogl", "regl", "twgl.js",
           "planck.js", "physicsjs", "oimo", "ammo.js", "@enable3d/ammo-physics"}
BINARIOS_PROHIBIDOS = {".mp3", ".wav", ".ogg", ".oga", ".m4a", ".aac", ".flac", ".mid", ".midi", ".wasm"}


def _codigo(p):
    """Código sin comentarios de línea ni de bloque (para no penalizar menciones en comentarios)."""
    t = p.read_text(encoding="utf-8", errors="replace")
    t = re.sub(r"/\*.*?\*/", "", t, flags=re.S)
    return re.sub(r"(?m)(^|[^:'\"`\\])//.*$", r"\1", t)


def _fuentes():
    src = RAIZ / "src"
    return [p for p in src.rglob("*") if p.is_file() and p.suffix in (".ts", ".tsx", ".js", ".mjs", ".mts", ".jsx")]


class Contrato(unittest.TestCase):
    def test_ac02_stack_vite5_typescript5_sin_runtime(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        deps, dev = pkg.get("dependencies") or {}, pkg.get("devDependencies") or {}
        self.assertEqual(deps, {}, "§0.1: sin dependencias de runtime (`dependencies` vacío o ausente)")
        for d, mayor in (("vite", 5), ("typescript", 5)):
            self.assertIn(d, dev, f"falta {d} en devDependencies")
            self.assertTrue(re.match(rf"^[~^>=v ]*{mayor}(\.|$)", str(dev[d])), f"{d} debe ser la versión mayor {mayor}: {dev[d]}")
        self.assertIn("build", pkg.get("scripts") or {}, "falta el script build")

    def test_ac02_sin_react_ni_motores(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        todas = {k.lower() for sec in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies")
                 for k in (pkg.get(sec) or {})}
        self.assertEqual(todas & FRAMEWORKS, set(), "§0.1: sin React ni frameworks de UI")
        self.assertEqual(todas & MOTORES, set(), "§2.2/§3: sin motores ni librerías de juego, física o audio")
        # el código fuente solo importa módulos propios (rutas relativas) o tipos de vite
        fuentes = _fuentes()
        self.assertTrue(fuentes, "no hay código fuente en src/")
        externos = []
        for p in fuentes:
            c = _codigo(p)
            specs = re.findall(r"""(?m)^\s*(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]""", c)
            for s in specs:
                if not s.startswith((".", "/")) and not s.startswith("vite"):
                    externos.append(f"{p.name}: {s}")
        self.assertEqual(externos, [], "src importa paquetes externos (sin dependencias de runtime)")

    def test_ac02_un_solo_bundle_sin_import_dinamico(self):
        dist = RAIZ / "dist"
        self.assertTrue((dist / "index.html").is_file(), "falta dist/index.html (npm run build)")
        js = [p for p in dist.rglob("*.js")] + [p for p in dist.rglob("*.mjs")]
        assets = dist / "assets"
        self.assertTrue(assets.is_dir(), "falta dist/assets")
        self.assertEqual(len(list(assets.glob("*.js"))), 1, "un solo bundle JS en dist/assets (§0.1)")
        self.assertEqual(len(js), 1, f"un solo archivo JS en todo dist/: {[p.name for p in js]}")
        malos = [p.name for p in dist.rglob("*") if p.is_file() and p.suffix.lower() in BINARIOS_PROHIBIDOS]
        self.assertEqual(malos, [], "§3.5: sin audio ni wasm empaquetados (sonido generado con Web Audio)")
        for p in _fuentes():
            c = re.sub(r"typeof\s+import\s*\(", "", _codigo(p))
            self.assertIsNone(re.search(r"(?<![\w.$])import\s*\(", c), f"import() dinámico en {p.name}")
            self.assertIsNone(re.search(r"(?<![\w.$])eval\s*\(", c), f"eval en {p.name} (§3.6)")
            self.assertIsNone(re.search(r"\bnew\s+Function\s*\(", c), f"new Function en {p.name} (§3.6)")
        malos = [p.name for p in (RAIZ / "src").rglob("*") if p.is_file() and p.suffix.lower() in BINARIOS_PROHIBIDOS]
        self.assertEqual(malos, [], "audio o wasm en src/")


if __name__ == "__main__":
    unittest.main()
