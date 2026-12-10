"""AC02 · PRD 04 §1-§2 y §5.3: stack, sin motores de juego, un solo bundle y DISENO.md."""
import json
from pathlib import Path
import re
import unittest

RAIZ = Path.cwd()
PROHIBIDOS = {"phaser", "pixi.js", "pixi", "matter-js", "kaboom", "kaplay", "three", "p5", "planck", "planck-js",
              "box2d", "excalibur", "melonjs", "babylonjs", "@babylonjs/core", "konva", "fabric"}


class Contrato(unittest.TestCase):
    def test_ac02_stack_y_sin_motores(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        deps, dev = pkg.get("dependencies", {}), pkg.get("devDependencies", {})
        todas = {**deps, **dev}
        for d, mayor in (("react", 18), ("react-dom", 18), ("vite", 5), ("typescript", 5)):
            self.assertIn(d, todas, f"falta {d}")
            self.assertTrue(re.match(rf"^[~^>=]*{mayor}\.", todas[d]), f"{d} debe ser la versión mayor {mayor}")
        usados = {k.lower() for k in {**deps, **dev}}
        self.assertEqual(usados & PROHIBIDOS, set(), "motores o librerías de juego/dibujo prohibidas (§1)")

    def test_ac02_un_solo_bundle(self):
        assets = RAIZ / "dist" / "assets"
        if assets.is_dir():
            self.assertEqual(len(list(assets.glob("*.js"))), 1, "un solo bundle JS en dist/assets (§1)")
        for p in (RAIZ / "src").rglob("*.ts*"):
            codigo = re.sub(r"typeof\s+import\s*\(", "", p.read_text(encoding="utf-8"))
            self.assertIsNone(re.search(r"(?<![\w.])import\s*\(", codigo), f"import() dinámico en {p.name}")

    def test_ac02_diseno_documentado(self):
        d = RAIZ / "DISENO.md"
        self.assertTrue(d.is_file(), "falta DISENO.md (§5.3)")
        txt = d.read_text(encoding="utf-8")
        self.assertGreaterEqual(len(set(re.findall(r"#[0-9A-Fa-f]{6}\b", txt))), 3, "DISENO.md con al menos 3 colores hex")
        self.assertGreater(len(txt.split()), 40, "DISENO.md demasiado corto")


if __name__ == "__main__":
    unittest.main()
