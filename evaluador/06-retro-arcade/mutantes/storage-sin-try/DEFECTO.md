`Almacen` lee y escribe `localStorage` sin try/catch: si el almacenamiento lanza, el arranque (o el registro del récord) revienta.
Deben fallar AC04 `test_ac04_storage_bloqueado_memoria_y_aviso` y `test_ac04_storage_escritura_falla_sin_crash`.
