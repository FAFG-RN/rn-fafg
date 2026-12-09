# Alta y consulta de tarjetas por DNI

**Estado:** borrador. No activar hasta que un jugador nuevo pruebe la creación real, el acceso y el historial en la app oficial sin afectar cuentas anteriores.

- El correo declarado y la contraseña identifican la cuenta. El DNI junto con el nombre deportivo selecciona únicamente el historial ya publicado; no asocia el perfil privado, no acredita membresía y no otorga acceso a AFO.
- Cobertura cotejada: 18 fuentes deportivas, 314 claves de jugadores con resultados; 304 coincidencias uno a uno presentes en al menos dos de los seis padrones consultados. Diez siguen sin validación suficiente; mantener consulta pública por nombre y revisión de FAFG para esos casos. No hay datos de identidad en esta rama.
- La selección se conserva por cuenta, no en una lista de resultados fija. Incluye todos los tours cargados, Liga 1, Liga Nacional y Copa de la República; la Copa tiene resultados por ronda sin detalle por hoyo.
- Pruebas realizadas: transacción revertida para coincidencia, rechazo, aislamiento por cuenta, límite de intentos y permisos; prueba del agregador con dos jugadores, una tarjeta, una Copa por rondas y homónimo descartado.

## Antes de publicar
1. Revisar mecanismos de alta en un entorno separado. Hoy Supabase solicita confirmación de correo para cuentas nuevas; no desactivar ese ajuste global sin revisar recuperación, altas simultáneas, abuso y permisos basados en correo. El registro de esta rama sigue usando el mecanismo existente.
2. Cargar únicamente coincidencias revisadas en el esquema privado. Generar un secreto aleatorio de al menos 64 caracteres fuera del repositorio. Importar solo pruebas SHA-256 del secreto, separador ':' y DNI normalizado; no incluir DNI ni secreto en Git. Ensayar en ambiente separado antes de tocar el padrón real.
3. Probar una cuenta nueva, una existente, una coincidencia ambigua y DNI incorrecto; cerrar y reabrir sesión; revisar todos los torneos y casos sin datos de hoyo.
4. Confirmar que el botón AFO continúa limitado a los usuarios ya autorizados. Revisar que la caché del sitio tome ambos scripts nuevos al actualizar. 
