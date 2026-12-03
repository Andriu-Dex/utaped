# 2026-12-03 — Rediseño visual: rondas y observaciones

## Objetivo

Ordenar la pantalla «Rondas y observaciones» de la consulta documental y el detalle de una ronda, en la rama `feature/visual-redesign`.

## Cambios

- **Lista de rondas**
  - El nombre del documento aparece debajo del título.
  - La tabla se sustituye por una lista de tarjetas. Cada tarjeta muestra la ronda, su estado, el inicio, el cierre («En curso» si sigue abierta), el número de observaciones y el botón «Ver ronda N».
- **Servidor:** `GET /api/work-plans/{doc}/reviews` añade el campo `observation_count`. Cuenta solo las observaciones vigentes, sin las eliminadas. Ya devolvía `closed_at`. El cambio solo añade un campo y es compatible con los clientes actuales.
- **Detalle de una ronda**
  - El subtítulo pasa a ser «RONDA N · CONSULTA».
  - El botón de volver se anuncia como «Volver a rondas».
- **Comparar rondas:** solo se ofrece a partir de la segunda ronda, también en el espacio de revisión, porque en la primera no hay nada con qué comparar.
- Modo oscuro y presentación en tableta para la lista.

## Descartado

- Abrir directamente la ronda cuando solo hay una. Se mantiene la lista para que se vea que puede haber más rondas y para que el botón de volver se comporte siempre igual.

## Pruebas

- Backend: la prueba de observaciones que bloquean la finalización comprueba también que el historial de rondas cuenta la observación registrada.
- La prueba de comparación entre rondas, que requiere documentos preparados, ahora simula una segunda ronda. La comparación ya no se ofrece en la primera.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator` sobre un T1 aprobado: lista y detalle a 1440 px, lista en modo oscuro y en tableta (820 px).
- Backend: suite completa sin fallos.
- Aceptación: 71 superadas y 2 omitidas.
- E2E: 8 superadas.
- La prueba de comparación entre rondas siguió omitida incluso con `-PreparedDocuments`, porque los documentos preparados no dejan una tarea de revisión activa para `dev.reviewer`. Su ajuste no quedó ejecutado.
