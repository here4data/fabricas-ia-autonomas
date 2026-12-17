`efecto()` ya no consulta `mute`: el mute baja la ganancia maestra y cambia el icono, pero los efectos siguen creando e iniciando osciladores.
Debe fallar AC04 `test_ac04_mute_silencia_y_sin_audio_antes_del_gesto` (la cuenta de `start()` sube con mute).
