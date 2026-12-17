"""AC02 y chequeos estáticos · PRD 07 §0.1, §4.5, §7, AC-22.

AC02: TypeScript estricto + Vite 5; `dependencies` vacío o ausente y solo `vite` y `typescript` (5) en devDependencies;
src solo importa módulos propios; un solo archivo .js en dist/ y ningún import() dinámico; el index.html empaquetado
con el empaquetador del programa pesa ≤ 200 KB.
AC03: ningún texto "MICROFERIA" en el build. AC04: sin archivos de audio (ni wasm) en dist/ ni en src/.
AC10: sin canales de red en el código (fetch, XHR, WebSocket, EventSource, sendBeacon, WebRTC, workers aparte) ni
recursos remotos en index.html; el bundle y sus textos no contienen nombres de juegos, personajes, consolas ni empresas
comerciales de videojuegos (lista negra del evaluador, AC-22).

Corre desde la raíz del producto: python -m unittest discover -s tests/unit"""
import json
from pathlib import Path
import re
import sys
import unittest

RAIZ = Path.cwd()
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "e2e"))
import empaquetado  # noqa: E402  (sin Playwright: solo el empaquetador)

AUDIO_WASM = {".mp3", ".wav", ".ogg", ".oga", ".m4a", ".aac", ".flac", ".mid", ".midi", ".opus", ".weba", ".wasm"}
LIMITE_HTML = 200 * 1024

# Lista negra (AC-22): títulos, personajes, consolas y empresas de videojuegos de los 70-90 (y algunas posteriores
# muy conocidas). Se excluyen a propósito palabras comunes en español o en código que darían falsos positivos:
# "Contra", "Defender", "Link", "Square" (forma de onda), "Switch", "Genesis", "Rare", "Amiga", "Ken", "Ryu" y palabras
# inglesas genéricas que un identificador podría usar (Breakout, Joust, Rampage, Carnival, Doom, Scorpion, Renegade).
NEGRA = [
    # empresas
    "Nintendo", "Sega", "Atari", "Capcom", "Konami", "Namco", "Bandai", "Taito", "Midway", "SNK", "Technos", "Irem",
    "Data East", "Hudson Soft", "Tecmo", "Jaleco", "Sunsoft", "Activision", "Ubisoft", "Electronic Arts", "Squaresoft",
    "Square Enix", "Enix", "HAL Laboratory", "Acclaim", "Coleco", "Mattel", "Magnavox", "Epyx", "Sony",
    "Bally", "Williams Electronics", "Gottlieb", "Exidy", "Cinematronics", "Universal Entertainment",
    # consolas y computadoras
    "Famicom", "Super Famicom", "NES", "SNES", "Game Boy", "Gameboy", "Game Gear", "Master System", "Mega Drive",
    "Sega Genesis", "Sega Saturn", "Dreamcast", "Neo Geo", "TurboGrafx", "PC Engine", "ColecoVision", "Intellivision",
    "Atari 2600", "Atari 7800", "Atari Lynx", "PlayStation", "Xbox", "Nintendo 64", "Virtual Boy",
    "Game & Watch", "Game and Watch", "Vectrex", "Commodore", "Amstrad", "ZX Spectrum", "MSX", "Odyssey 2",
    # juegos
    "Pac-Man", "Pacman", "Ms. Pac-Man", "Galaga", "Galaxian", "Space Invaders", "Asteroids", "Centipede", "Millipede",
    "Frogger", "Donkey Kong", "Super Mario", "Mario Bros", "Zelda", "Metroid", "Kid Icarus", "Castlevania", "Mega Man",
    "Megaman", "Double Dragon", "Final Fight", "Streets of Rage", "Bare Knuckle", "River City Ransom", "Kunio-kun",
    "Nekketsu", "Bad Dudes", "Golden Axe", "Ninja Turtles", "Teenage Mutant", "Battletoads",
    "Circus Charlie", "Circus Atari", "Balloon Fight", "Balloon Trip", "Clu Clu Land", "Ice Climber", "Excitebike",
    "Duck Hunt", "Punch-Out", "Tetris", "Arkanoid", "Pong", "Bomberman", "Lode Runner", "Dig Dug", "Q*bert",
    "Robotron", "Missile Command", "Pitfall", "BurgerTime", "Elevator Action", "Bubble Bobble",
    "Rainbow Islands", "Adventure Island", "Wonder Boy", "Alex Kidd", "Shinobi", "Ninja Gaiden", "Street Fighter",
    "Mortal Kombat", "Altered Beast", "Out Run", "OutRun", "Sonic the Hedgehog", "Kirby", "Metal Gear", "Final Fantasy",
    "Dragon Quest", "Pokemon", "Pokémon", "Paperboy", "Marble Madness", "Road Fighter", "Spy Hunter", "Moon Patrol",
    "Xevious", "Gradius", "R-Type", "Snow Bros", "Ghosts 'n Goblins", "Ghouls 'n Ghosts", "Ikari Warriors",
    "Smash TV", "Crossy Road", "Kung-Fu Master", "Spartan X", "Karateka", "Yie Ar Kung-Fu", "Track & Field",
    "Hyper Olympic", "Popeye", "Mappy", "Pooyan", "Crazy Climber", "Burnin' Rubber", "Bump 'n' Jump",
    "Lemmings", "Prince of Persia", "Wolfenstein", "Commander Keen", "Duke Nukem", "Earthworm Jim",
    "Toejam", "Ecco the Dolphin", "Chip 'n Dale", "DuckTales", "Bubsy", "Rocket Knight", "Cool Spot", "Star Fox",
    "F-Zero", "Mario Kart", "Wave Race",
    # personajes
    "Mario", "Luigi", "Yoshi", "Bowser", "Princess Peach", "Toadstool", "Wario", "Waluigi", "Samus", "Pikachu", "Ganon",
    "Simon Belmont", "Robotnik", "Eggman", "Billy Lee", "Jimmy Lee", "Abobo", "Haggar", "Axel Stone", "Blaze Fielding",
    "Ryu Hayabusa", "Chun-Li", "Blanka", "Dhalsim", "Zangief", "Sub-Zero", "Diddy Kong", "Master Chief",
    "Lara Croft", "Crash Bandicoot", "Spyro", "Blinky", "Inky", "Q-bert",
    "Dr. Wily", "Alucard", "Kunio", "Riki", "Cody Travers", "Guy Hinoyama", "Mike Haggar",
]


def _patron(nombre):
    """Insensible a mayúsculas, con separadores opcionales (espacio, guion, guion bajo) entre palabras y sin tocar
    identificadores más largos; si una parte es de una letra (R-Type) el separador es obligatorio, para no confundir
    `r.type` del código minificado."""
    crudas = [p for p in re.split(r"[\s\-]+", nombre) if p]
    sep = r"[\s\-]+" if any(len(p) == 1 for p in crudas) else r"[\s_\-]*"
    cuerpo = sep.join(re.escape(p) for p in crudas)
    return re.compile(r"(?<![A-Za-z0-9_$])" + cuerpo + r"(?![A-Za-z0-9_$])", re.I)


PATRONES = [(n, _patron(n)) for n in dict.fromkeys(NEGRA)]


def _codigo(p):
    """Código sin comentarios de línea ni de bloque (para no penalizar menciones en comentarios)."""
    t = p.read_text(encoding="utf-8", errors="replace")
    t = re.sub(r"/\*.*?\*/", "", t, flags=re.S)
    return re.sub(r"(?m)(^|[^:'\"`\\])//.*$", r"\1", t)


def _fuentes():
    src = RAIZ / "src"
    return [p for p in src.rglob("*") if p.is_file() and p.suffix in (".ts", ".tsx", ".js", ".mjs", ".mts", ".jsx")]


def _dist_texto():
    dist = RAIZ / "dist"
    return [p for p in dist.rglob("*") if p.is_file() and p.suffix.lower() in (".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt")]


class Contrato(unittest.TestCase):
    def test_ac02_stack_vite5_typescript5_sin_runtime(self):
        pkg = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(pkg.get("dependencies") or {}, {}, "§0.1: sin dependencias de runtime (`dependencies` vacío o ausente)")
        dev = pkg.get("devDependencies") or {}
        self.assertEqual(set(dev), {"vite", "typescript"}, f"§0.1: vite y typescript como únicas dependencias de desarrollo: {sorted(dev)}")
        for d in ("vite", "typescript"):
            self.assertTrue(re.match(r"^[~^>=v ]*5(\.|$|\s)", str(dev[d])), f"{d} debe ser la versión mayor 5: {dev[d]}")
        for sec in ("peerDependencies", "optionalDependencies", "bundledDependencies", "bundleDependencies"):
            self.assertFalse(pkg.get(sec), f"sin {sec}")
        self.assertIn("build", pkg.get("scripts") or {}, "falta el script build")

    def test_ac02_typescript_estricto(self):
        ts = RAIZ / "tsconfig.json"
        self.assertTrue(ts.is_file(), "falta tsconfig.json")
        texto = re.sub(r"/\*.*?\*/|//[^\n]*", "", ts.read_text(encoding="utf-8"), flags=re.S)
        self.assertRegex(texto, r'"strict"\s*:\s*true', "§0.1: TypeScript estricto (strict: true)")

    def test_ac02_src_solo_importa_modulos_propios(self):
        fuentes = _fuentes()
        self.assertTrue(fuentes, "no hay código fuente en src/")
        externos = []
        for p in fuentes:
            c = _codigo(p)
            for s in re.findall(r"""(?m)^\s*(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]""", c):
                if not s.startswith((".", "/")) and not s.startswith("vite"):
                    externos.append(f"{p.name}: {s}")
        self.assertEqual(externos, [], "src importa paquetes externos (sin dependencias de runtime ni motores)")

    def test_ac02_un_solo_bundle_sin_import_dinamico(self):
        dist = RAIZ / "dist"
        self.assertTrue((dist / "index.html").is_file(), "falta dist/index.html (npm run build)")
        js = [p for p in dist.rglob("*") if p.is_file() and p.suffix.lower() in (".js", ".mjs", ".cjs")]
        self.assertEqual(len(js), 1, f"un solo archivo .js en dist/: {[p.name for p in js]}")
        dinamico = re.compile(r"(?<![\w.$])import\s*\(")
        for p in _fuentes():
            c = re.sub(r"typeof\s+import\s*\(", "", _codigo(p))
            self.assertIsNone(dinamico.search(c), f"import() dinámico en {p.name}")
        b = js[0].read_text(encoding="utf-8", errors="replace")
        self.assertIsNone(dinamico.search(b), f"import() dinámico en el bundle {js[0].name}")
        self.assertNotIn("new Worker(", b, "sin workers aparte (el HTML único no puede cargarlos)")

    def test_ac02_html_empaquetado_hasta_200_kb(self):
        html = empaquetado.empaquetar(RAIZ / "dist")
        tam = len(html.encode("utf-8"))
        self.assertLessEqual(tam, LIMITE_HTML, f"§7: index.html final ≤ 200 KB ({tam / 1024:.1f} KB, {empaquetado.ORIGEN})")
        remotos = re.findall(r"""(?:src|href)\s*=\s*["']((?:https?:)?//[^"']+)""", html, flags=re.I)
        self.assertEqual(remotos, [], "el HTML empaquetado no referencia recursos remotos")

    def test_ac03_sin_microferia_en_el_build(self):
        malos = [p.name for p in _dist_texto() if "microferia" in p.read_text(encoding="utf-8", errors="replace").lower()]
        self.assertEqual(malos, [], "ningún texto dice MICROFERIA (el nombre es Las Maquinitas del Barrio)")
        html = (RAIZ / "dist" / "index.html").read_text(encoding="utf-8", errors="replace")
        m = re.search(r"<title>(.*?)</title>", html, flags=re.S | re.I)
        self.assertTrue(m and "Las Maquinitas del Barrio" in m.group(1), "<title> contiene Las Maquinitas del Barrio")

    def test_ac04_sin_archivos_de_audio(self):
        self.assertTrue((RAIZ / "dist" / "index.html").is_file(), "falta dist/index.html (npm run build)")
        self.assertTrue(_fuentes(), "no hay código fuente en src/")
        for raiz in (RAIZ / "dist", RAIZ / "src", RAIZ / "public"):
            if raiz.is_dir():
                malos = [p.name for p in raiz.rglob("*") if p.is_file() and p.suffix.lower() in AUDIO_WASM]
                self.assertEqual(malos, [], f"§4.5: sin archivos de audio ni wasm en {raiz.name}/")

    def test_ac10_sin_canales_de_red_en_el_codigo(self):
        prohibidos = [r"\bfetch\s*\(", r"\bXMLHttpRequest\b", r"\bWebSocket\b", r"\bEventSource\b", r"\bsendBeacon\b",
                      r"\bRTCPeerConnection\b", r"\bimportScripts\b", r"\bnew\s+(?:Shared)?Worker\s*\(", r"\bnavigator\.serviceWorker\b"]
        hallados = []
        for p in _fuentes():
            c = _codigo(p)
            hallados += [f"{p.name}: {x}" for x in prohibidos if re.search(x, c)]
        self.assertEqual(hallados, [], "§7: sin fetch ni red en el código")
        html = (RAIZ / "dist" / "index.html").read_text(encoding="utf-8", errors="replace")
        remotos = re.findall(r"""(?:src|href)\s*=\s*["']((?:https?:)?//[^"']+)""", html, flags=re.I)
        self.assertEqual(remotos, [], "index.html sin recursos remotos (fuentes, scripts, estilos)")
        css = [p for p in (RAIZ / "dist").rglob("*.css")]
        for p in css:
            self.assertIsNone(re.search(r"url\(\s*['\"]?(?:https?:)?//", p.read_text(encoding="utf-8", errors="replace")),
                              f"{p.name}: sin url() remotas")
            self.assertNotIn("@import", p.read_text(encoding="utf-8", errors="replace"), f"{p.name}: sin @import")

    def test_ac10_sin_nombres_comerciales(self):
        archivos = _dist_texto()
        self.assertTrue(archivos, "dist/ vacío")
        hallados = []
        for p in archivos:
            texto = p.read_text(encoding="utf-8", errors="replace")
            for nombre, pat in PATRONES:
                for m in pat.finditer(texto):
                    ctx = texto[max(0, m.start() - 25):m.end() + 25].replace("\n", " ")
                    hallados.append(f"{p.name}: «{nombre}» … {ctx} …")
                    break
        self.assertEqual(hallados, [], "AC-22: el bundle y sus textos no contienen nombres comerciales de videojuegos")


if __name__ == "__main__":
    unittest.main()
