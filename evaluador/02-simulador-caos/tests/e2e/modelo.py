"""Modelo de referencia de PRD-02 §4.1, con la aritmética de doble precisión de JS."""
import math

REGIMENES = {
    "caos": ("Teatro de IA y Alucinaciones", "Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.", "#EF4444"),
    "silos": ("Parálisis por Silos y Burocracia", "Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.", "#F59E0B"),
    "root": ("Arquitectura ROOT Equilibrada", "Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.", "#10B981"),
    "pilotos": ("Pilotos Aislados Sin Escala", "Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.", "#3B82F6"),
}
PRESETS = {"preset-caos": (95, 15, 25), "preset-burocracia": (25, 85, 20), "preset-root": (80, 85, 90)}
PRESET_TEXTO = {"preset-caos": "Caos Hype IA", "preset-burocracia": "Burocracia Lenta", "preset-root": "Equilibrio ROOT"}


def js_round(x):
    """Math.round de JS: el entero más cercano; las mitades suben (también para negativos)."""
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def kpis(hype, gob, ali):
    H, G, A = hype / 100, gob / 100, ali / 100
    raw_chaos = max(0, (H * 1.15 - G * 0.95) * 100)
    hall = js_round(min(95, raw_chaos))
    raw_bottle = max(0, ((1 - A) * 0.65 + max(0, G - H) * 0.45) * 100)
    bottle = js_round(min(90, raw_bottle))
    raw_value = (min(H, G) * 0.55 + A * 0.45) * 100 - (hall * 0.35)
    value = js_round(max(2, min(98, raw_value)))
    if hall >= 45:
        reg = "caos"
    elif bottle >= 50:
        reg = "silos"
    elif value >= 70 and hall <= 15:
        reg = "root"
    else:
        reg = "pilotos"
    return dict(valor=value, alucinacion=hall, friccion=bottle, regimen=reg)


def rgb(hex_):
    h = hex_.lstrip("#")
    return f"rgb({int(h[0:2], 16)}, {int(h[2:4], 16)}, {int(h[4:6], 16)})"
