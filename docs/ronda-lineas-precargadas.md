# Ronda: líneas precargadas

19/12/2026: migración de base aplicada tras aprobación del organizador. Sin cambios al cliente web. La rama conserva el SQL desplegado; no se fusionó.

La precarga administrativa crea líneas sin responsable. `amistosa_unirse` reclama la línea seleccionada solo si está libre, conserva la tarjeta y rechaza otra cuenta cuando la línea ya está tomada. Mantiene una línea por cuenta por ronda, autenticación y las políticas existentes de escritura de golpes. No incluye anotación como invitado.

Pruebas en una transacción revertida: reclamar una línea precargada preserva sus jugadores, repetir la unión devuelve la línea propia, no se sobrescribe otro responsable y una línea no preparada todavía se puede crear. Tras aplicar, se verificaron 13 líneas con cuatro nombres cada una y 52 entradas en el tablero, sin modificar golpes ni anotadores existentes.

Los nombres y los códigos de la ronda no se guardan en GitHub.
