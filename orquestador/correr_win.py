"""Ejecutor del lado Windows: corre argv con este Python y escribe stdout+stderr crudos en el log.
Evita que PowerShell envuelva stderr como ErrorRecord ("python.exe : ...")."""
import subprocess
import sys

log, argv = sys.argv[1], sys.argv[2:]
with open(log, "w", encoding="utf-8", newline="\n") as out:
    code = subprocess.run([sys.executable, "-B", *argv], stdout=out, stderr=subprocess.STDOUT).returncode
sys.exit(code)
