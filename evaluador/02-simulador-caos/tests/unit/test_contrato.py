"""AC02 · PRD-02 §1-§2: stack, configuración, estructura exactas; cero red y cero librerías de física/gráficos."""
import json
from pathlib import Path
import re
import unittest

RAIZ = Path.cwd()
DEPS = {"react": "^18.3.1", "react-dom": "^18.3.1", "lucide-react": "^0.454.0"}
DEV = {"vite": "^5.4.10", "@vitejs/plugin-react": "^4.3.3", "typescript": "^5.6.3", "tailwindcss": "^3.4.14",
       "postcss": "^8.4.47", "autoprefixer": "^10.4.20", "@types/react": "^18.3.11", "@types/react-dom": "^18.3.1"}
ARCHIVOS = ["index.html", "package.json", "vite.config.ts", "postcss.config.js", "tailwind.config.js", "tsconfig.json",
            "src/main.tsx", "src/index.css", "src/App.tsx", "src/types/simulation.ts", "src/utils/chaosEngine.ts",
            "src/utils/exportReportPng.ts", "src/components/ParticleCanvas.tsx", "src/components/ControlPanel.tsx",
            "src/components/LiveMetricsBar.tsx"]


def _json_laxo(path):
    raw = re.sub(r'("(?:[^"\\]|\\.)*")|//[^\n]*|/\*.*?\*/', lambda m: m.group(1) or "",
                 path.read_text(encoding="utf-8"), flags=re.S)
    return json.loads(re.sub(r",(\s*[}\]])", r"\1", raw))


class Contrato(unittest.TestCase):
    def test_ac02_dependencias_exactas(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(pkg.get("type"), "module")
        self.assertEqual(pkg.get("dependencies"), DEPS, "dependencies distintas de §1")
        self.assertEqual(pkg.get("devDependencies"), DEV, "devDependencies distintas de §1")

    def test_ac02_configuracion(self):
        co = _json_laxo(RAIZ / "tsconfig.json")
        self.assertNotIn("references", co)
        for k, v in (("target", "es2020"), ("moduleResolution", "bundler"), ("jsx", "react-jsx"), ("strict", True)):
            obs = co["compilerOptions"].get(k)  # TypeScript no distingue mayúsculas en estas opciones
            self.assertEqual(obs.lower() if isinstance(obs, str) else obs, v, f"tsconfig.compilerOptions.{k}")
        tw = re.sub(r"\s+", "", (RAIZ / "tailwind.config.js").read_text(encoding="utf-8").replace("'", '"'))
        self.assertIn('content:["./index.html","./src/**/*.{ts,tsx}"]', re.sub(r",\]", "]", tw))
        for f in ("tailwind.config.js", "postcss.config.js", "vite.config.ts"):
            self.assertIn("export default", (RAIZ / f).read_text(encoding="utf-8"), f"{f} sin export default")
        self.assertRegex((RAIZ / "vite.config.ts").read_text(encoding="utf-8"), r"plugins:\s*\[\s*react\(\)\s*,?\s*\]")

    def test_ac02_estructura_y_prohibiciones(self):
        self.assertEqual([f for f in ARCHIVOS if not (RAIZ / f).is_file()], [], "archivos de §2 ausentes")
        self.assertIn("<title>Simulador de Caos: Datos vs. IA | Laboratorio Interactivo</title>",
                      (RAIZ / "index.html").read_text(encoding="utf-8"))
        for p in [*(RAIZ / "src").rglob("*.ts*"), RAIZ / "index.html"]:
            t = re.sub(r"/\*.*?\*/|(?<![:\"'])//[^\n]*", "", p.read_text(encoding="utf-8"), flags=re.S)
            self.assertNotRegex(t, r"\bfetch\s*\(\s*[`'\"]https?:|new\s+XMLHttpRequest|fonts\.googleapis|"
                                   r"from ['\"](d3|matter-js|three|tsparticles)",
                                f"{p.relative_to(RAIZ)} usa red, fuentes externas o librerías prohibidas")
        canvas = (RAIZ / "src/components/ParticleCanvas.tsx").read_text(encoding="utf-8")
        for k in ("requestAnimationFrame", "ResizeObserver", "devicePixelRatio"):
            self.assertIn(k, canvas, f"ParticleCanvas sin {k}")
        fuentes = " ".join(p.read_text(encoding="utf-8") for p in (RAIZ / "src").rglob("*.ts*"))
        self.assertIn("evaluated", fuentes, "ninguna fuente de src/ usa particle.evaluated")
        tipos = (RAIZ / "src/types/simulation.ts").read_text(encoding="utf-8")
        self.assertRegex(tipos, r"evaluated:\s*boolean", "Particle sin evaluated: boolean")
        self.assertIn("calculateLiveKPIs", (RAIZ / "src/utils/chaosEngine.ts").read_text(encoding="utf-8"))
