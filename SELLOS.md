# Sellos de las suites de evaluación

Cada suite se selló **antes** de que corriera cualquier fábrica: la implementación de referencia pasa todo, un producto vacío falla todo y cada versión saboteada (mutante) hace fallar al menos un criterio.

Las suites se publican en una entrega posterior. Esta huella (sha256 del árbol `evaluador/<prd>/`: ruta relativa y sha256 de cada archivo, en orden) permite comprobar que no se cambiaron a conveniencia:

```bash
python3 -c "import hashlib,pathlib,sys;r=pathlib.Path(sys.argv[1]);d=hashlib.sha256();[d.update(f.relative_to(r).as_posix().encode()+b'\0'+hashlib.sha256(f.read_bytes()).digest()) for f in sorted((x for x in r.rglob('*') if x.is_file()),key=lambda x:x.relative_to(r).as_posix())];print(d.hexdigest())" evaluador/<prd>
```

| PRD | sha256 |
|---|---|
| `02-simulador-caos` | `8d8174dae36ca02875101d96bf6b5238176669dbcab212986583c464cba2f625` |
| `03v2-mission-control` | `8abf7c8966e8879354a321ef37e26b522787615cee3838f6f8c2015b8521be55` |
| `04-sin-conexion` | `c143d48dccc0cc6d6505150f301770bb2c4caccf519d51241e1636f71713184c` |
| `06-retro-arcade` | `ef8c895c0dbff396e2f733709b5adfbd8082674dbb359de055266b251939aaea` |
| `07-maquinitas-del-barrio` | `c65c656dca3bc362e103c6abb2fa57360454eaa0d12db47e811750f088652b3a` |
