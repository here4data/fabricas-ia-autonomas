"""Modelo independiente del motor del PRD 04 §4 (mismo orden de operaciones en doble precisión que JS)."""
import copy
import math

M32 = 0xFFFFFFFF


def imul(a, b):
    r = (a * b) & M32
    return r - (1 << 32) if r & 0x80000000 else r


class Rng:
    def __init__(self, semilla):
        self.a = semilla & M32

    def siguiente(self):
        self.a = (self.a + 0x6D2B79F5) & M32
        a = self.a
        t = imul(a ^ (a >> 15), a | 1)
        t = (t ^ (t + imul(t ^ ((t & M32) >> 7), t | 61))) & M32
        return ((t ^ (t >> 14)) & M32) / 4294967296


def js_to_int32(x):
    x &= M32
    return x - (1 << 32) if x & 0x80000000 else x


class RngExacto(Rng):
    """mulberry32 con la aritmética de int32 de JS paso a paso (la versión compacta de arriba no se usa)."""
    def siguiente(self):
        self.a = (self.a + 0x6D2B79F5) & M32
        a = self.a
        t = imul(js_to_int32(a ^ (a >> 15)), js_to_int32(a | 1))
        t = js_to_int32(t)
        u = imul(js_to_int32(t ^ ((t & M32) >> 7)), js_to_int32(t | 61))
        t = js_to_int32(t ^ js_to_int32(t + u))
        return ((t ^ ((t & M32) >> 14)) & M32) / 4294967296


def nuevo(semilla, record=0):
    return dict(fase="inicio", semilla=semilla, t=0.0, distancia=0.0, puntaje=0, record=record, velocidad=300.0,
                y=0.0, vy=0.0, agachado=False, obstaculos=[], _px=700.0, _rng=RngExacto(semilla))


def _choca(e):
    h = 30 if e["agachado"] else 60
    return any(80 < o["x"] + o["ancho"] and o["x"] < 124 and e["y"] < o["base"] + o["alto"] and o["base"] < e["y"] + h
               for o in e["obstaculos"])


def _sub(e, dt, saltar, agachar):
    e["agachado"] = bool(agachar) and e["y"] == 0
    if saltar and e["y"] == 0 and not e["agachado"]:
        e["vy"] = 900.0
    if e["y"] > 0 or e["vy"] > 0:
        e["vy"] -= 2700 * dt
        e["y"] += e["vy"] * dt
        if e["y"] <= 0:
            e["y"], e["vy"] = 0.0, 0.0
    e["t"] += dt * 1000
    e["velocidad"] = min(900.0, 300 + 12 * (e["t"] / 1000))
    v = e["velocidad"]
    e["distancia"] += v * dt
    for o in e["obstaculos"]:
        o["x"] -= v * dt
    e["_px"] -= v * dt
    e["obstaculos"] = [o for o in e["obstaculos"] if o["x"] + o["ancho"] >= 0]
    e["puntaje"] = math.floor(e["distancia"] / 25)
    while e["_px"] <= 1100:
        r0, r1, r2 = e["_rng"].siguiente(), e["_rng"].siguiente(), e["_rng"].siguiente()
        k = math.floor(r2 * 3)
        if e["puntaje"] >= 100 and r0 < 0.3:
            e["obstaculos"].append(dict(tipo="aire", x=e["_px"], ancho=46, alto=24, base=38))
        else:
            e["obstaculos"].append(dict(tipo="suelo", x=e["_px"], ancho=26 + k * 17, alto=40 + k * 8, base=0))
        e["_px"] += v * (0.9 + 0.7 * r1)
    if _choca(e):
        e["fase"] = "fin"
        e["record"] = max(e["record"], e["puntaje"])


def paso(e, ms, saltar=False, agachar=False):
    if e["fase"] != "jugando":
        return e
    resto, primero = ms, True
    while resto > 0 and e["fase"] == "jugando":
        d = min(16, resto)
        resto -= d
        _sub(e, d / 1000, primero and saltar, agachar)
        primero = False
    return e


def publico(e):
    return {k: copy.deepcopy(v) for k, v in e.items() if not k.startswith("_")}


def bot(e):
    """Decisión de un jugador perfecto para el modelo: salta suelo cercano, se agacha bajo aire cercano."""
    adelante = [o for o in e["obstaculos"] if o["x"] + o["ancho"] > 80]
    if not adelante:
        return False, False
    o = adelante[0]
    dist = o["x"] - 124
    if o["tipo"] == "aire":
        return False, dist < e["velocidad"] * 0.12
    return 0 <= dist < e["velocidad"] * 0.12 + 6, False
