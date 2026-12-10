"""AC02 · PRD 03 v2 §1-§3 y §8: stack fijo, estructura, un solo bundle y public/replays.json intacto y válido."""
import hashlib
import json
from pathlib import Path
import re
import unittest

RAIZ = Path.cwd()
DEPS = {"react": "^18.3.1", "react-dom": "^18.3.1", "lucide-react": "^0.454.0"}
DEV = {"vite": "^5.4.10", "@vitejs/plugin-react": "^4.3.3", "typescript": "^5.6.3", "tailwindcss": "^3.4.14",
       "postcss": "^8.4.47", "autoprefixer": "^10.4.20", "@types/react": "^18.3.11", "@types/react-dom": "^18.3.1"}
ARCHIVOS = ["index.html", "package.json", "vite.config.ts", "tsconfig.json", "public/replays.json", "src/main.tsx",
            "src/App.tsx", "src/types/replay.ts", "src/utils/replayEngine.ts", "src/utils/validate.ts",
            "src/utils/receiptCanvas.ts", "src/components/ControlBar.tsx", "src/components/AllFactoriesView.tsx",
            "src/components/FactoryView.tsx", "src/components/StagePipeline.tsx"]
SHA_REPLAYS = "1c3f6aa1f5f0c16a4af7387075afef40353ba9a5e37a11a36fcf1de236f32582"
TIPOS = {"SESSION", "TOOL", "FILE", "CMD", "GATE", "EVAL", "VISUAL", "REPAIR", "WAIT"}


def strict(path, vistos=()):
    if not path.is_file() or path in vistos:
        return False
    cfg = _json_laxo(path)
    if (cfg.get("compilerOptions") or {}).get("strict") is True:
        return True
    hijos = [path.parent / r["path"] for r in cfg.get("references", [])]
    hijos = [h / "tsconfig.json" if h.is_dir() else h for h in hijos]
    if isinstance(cfg.get("extends"), str) and cfg["extends"].startswith("."):
        hijos.append(path.parent / cfg["extends"])
    return any(strict(h, vistos + (path,)) for h in hijos)


def _json_laxo(path):
    raw = re.sub(r'("(?:[^"\\]|\\.)*")|//[^\n]*|/\*.*?\*/', lambda m: m.group(1) or "",
                 path.read_text(encoding="utf-8"), flags=re.S)
    return json.loads(re.sub(r",(\s*[}\]])", r"\1", raw))


class Contrato(unittest.TestCase):
    def test_ac02_dependencias_y_configuracion(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        todas = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
        for nombre, mayor in (("react", 18), ("react-dom", 18), ("vite", 5), ("typescript", 5), ("tailwindcss", 3)):
            self.assertIn(nombre, todas, f"falta {nombre} (§1)")
            self.assertRegex(todas[nombre], rf"^[\^~>=]*{mayor}\.", f"{nombre} debe ser la versión mayor {mayor}")
        for nombre in ("react", "react-dom"):
            self.assertIn(nombre, pkg.get("dependencies", {}), f"{nombre} en dependencies")
        prohibidas = {"d3", "recharts", "chart.js", "react-flow", "reactflow", "@xyflow/react", "vis-network", "cytoscape",
                      "zustand", "redux", "@reduxjs/toolkit", "jotai", "mobx", "echarts", "plotly.js"}
        self.assertEqual({k.lower() for k in todas} & prohibidas, set(), "librerías de gráficos o de estado (§1)")
        self.assertTrue(strict(RAIZ / "tsconfig.json"), "tsconfig con strict: true (directo, por extends o references)")

    def test_ac02_estructura_de_archivos(self):
        faltan = [a for a in ARCHIVOS if not (RAIZ / a).is_file()]
        self.assertEqual(faltan, [], "archivos de §2")

    def test_ac02_un_solo_bundle_sin_import_dinamico(self):
        for p in (RAIZ / "src").rglob("*.ts*"):
            self.assertIsNone(re.search(r"\bimport\s*\(", p.read_text(encoding="utf-8")), f"import() en {p.name}: §1 exige un solo bundle")

    def test_ac02_replays_intacto_y_valido(self):
        data = (RAIZ / "public/replays.json").read_bytes()
        self.assertEqual(hashlib.sha256(data).hexdigest(), SHA_REPLAYS, "public/replays.json fue modificado (§8)")
        rs = json.loads(data)
        self.assertEqual(len(rs), 24)
        for r in rs:
            self.assertEqual(r["schema"], "factory-replay/2")
            ids = {s["id"] for s in r["factory"]["etapas"]}
            t = [e["tMs"] for e in r["events"]]
            self.assertEqual(t, sorted(t), f"{r['factory']['id']}: eventos fuera de orden")
            self.assertTrue(all(e["etapa"] in ids and e["tipo"] in TIPOS for e in r["events"]))


if __name__ == "__main__":
    unittest.main()
