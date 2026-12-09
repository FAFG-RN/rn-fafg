# Tarjetas publicadas en Mi perfil

El jugador con sesión abre Mis resultados y tarjetas y declara una vez nombre deportivo y DNI. Se guarda una preferencia por cuenta que selecciona solo resultados ya públicos. No se confirma identidad, no se modifica el perfil federativo y no concede acceso a AFO ni administración. Al cerrar sesión se limpia la selección en pantalla; al volver, se lee de su cuenta.

Se cotejaron 304 cruces únicos presentes en dos o más padrones frente a las 18 fuentes públicas. No se importaron coincidencias de una sola fuente ni ambiguas. Copa de la República muestra scores por ronda, no tarjetas por hoyo no publicadas. Un caso sin coincidencia conserva el historial anterior.

El padrón de verificación vive en un esquema no expuesto con permisos revocados y RLS, y conserva solo pruebas HMAC de DNI y el nombre deportivo que ya figura en resultados. No almacenar DNIs del padrón, el secreto ni volcados en Git. Límites: 5 intentos por cuenta y 20 por nombre por hora. Si es necesario detenerlo, revocar EXECUTE en ambas funciones para authenticated; la app usa el flujo anterior cuando la consulta no está disponible.

Pruebas: fuentes, identidad ambigua, tarjeta por hoyos y tres rondas de Copa; transacción revertida de SQL con DNI incorrecto, persistencia, aislamiento entre cuentas, límite de intentos y continuidad de AFO.
