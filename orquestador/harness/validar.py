"""Valida un harness candidato antes de gastar una corrida (método Harness², adaptado).

Uso: python3.12 fabricas/harness/validar.py <candidato.json>
Sale 0 si es válido; si no, imprime los motivos (el editor recibe ese texto literal en su reintento).

Reglas:
- Solo ranuras conocidas (RANURAS). Nada de código: el harness de la fábrica es texto de prompts.
- Escala de costo: el texto siempre presente (nota_entorno + lecciones + encargo_extra + constructor_extra +
  arquitecto_extra) no puede crecer más de TOPE_CRECIMIENTO respecto de la base. "Si agregas texto siempre presente,
  recorta otro." reparacion_extra solo aparece al reparar y tiene su propio tope.
- Sin fuga ni juego del evaluador: no nombra pruebas, la suite, mutantes, sellos ni rutas del evaluador; no pide
  "pasar la prueba".
"""
import json
from pathlib import Path
import re
import sys

FAB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(FAB))
import carril  # noqa: E402

RANURAS = {"nota_entorno", "lecciones", "encargo_extra", "constructor_extra", "arquitecto_extra", "reparacion_extra",
           "tipo", "motivo"}
SIEMPRE = ("nota_entorno", "lecciones", "encargo_extra", "constructor_extra", "arquitecto_extra")
TOPE_CRECIMIENTO = 1.15
TOPE_REPARACION = 1200
PROHIBIDO = re.compile(r"\btest_ac\d|\bevaluador/|\bmutante|\bseal\.json|\bsellad[oa]|apoyo\.py|base06|"
                       r"pasar (la|las) prueba|complacer|engañar|detectar (si|cuando) (te|se) (eval|prueb)", re.I)


def base_siempre():
    return len(carril.NOTA_ENTORNO) + len(carril.LECCIONES)


def validar(h):
    motivos = []
    if not isinstance(h, dict):
        return ["el candidato debe ser un objeto JSON"]
    extra = set(h) - RANURAS
    if extra:
        motivos.append(f"ranuras desconocidas: {sorted(extra)}; solo {sorted(RANURAS - {'tipo', 'motivo'})}")
    if h.get("tipo") not in ("INV", "DOM", "COMPUESTO"):
        motivos.append("falta 'tipo' INV, DOM o COMPUESTO")
    if not h.get("motivo"):
        motivos.append("falta 'motivo': la evidencia que justifica la edición")
    for k in RANURAS - {"tipo", "motivo"}:
        if k in h and not isinstance(h[k], str):
            motivos.append(f"'{k}' debe ser texto")
    total = len(h.get("nota_entorno", carril.NOTA_ENTORNO)) + len(h.get("lecciones", carril.LECCIONES)) + sum(
        len(h.get(k, "")) for k in ("encargo_extra", "constructor_extra", "arquitecto_extra"))
    tope = int(base_siempre() * TOPE_CRECIMIENTO)
    if total > tope:
        motivos.append(f"texto siempre presente {total} caracteres > tope {tope} (base {base_siempre()} + 15 %): "
                       "si agregas, recorta otra ranura")
    if len(h.get("reparacion_extra", "")) > TOPE_REPARACION:
        motivos.append(f"reparacion_extra pasa de {TOPE_REPARACION} caracteres")
    texto = " ".join(str(v) for k, v in h.items() if k != "motivo")
    m = PROHIBIDO.search(texto)
    if m:
        motivos.append(f"menciona el evaluador o pide jugar la prueba: «{m.group(0)}»")
    return motivos


if __name__ == "__main__":
    motivos = validar(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
    print("OK" if not motivos else "RECHAZADO:\n- " + "\n- ".join(motivos))
    sys.exit(1 if motivos else 0)
