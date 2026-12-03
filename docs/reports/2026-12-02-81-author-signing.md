# 2026-12-02 — Rediseño visual: revisión y firma del elaborador

## Objetivo

Ordenar la pantalla «Revisar y firmar» (paso 5 del Plan T1 y paso final de los demás documentos) en la rama `feature/visual-redesign`. El cambio es solo visual y no modifica la lógica de firma, el certificado ni la contraseña.

## Cambios

- Barra superior:
  - Ahora es opaca, sin transparencia.
  - La barra de pasos fija queda pegada a ella, así que ya no se ve contenido entre ambas al desplazarse.
- Se elimina la línea «Paso N de N · …», que repetía el paso activo y el título. También se elimina el subtítulo «PASO 5 DE 5 · REVISAR Y FIRMAR» del paso de firma.
- Tarjeta de firma, en este orden:
  1. Estado.
  2. Comprobación.
  3. Confirmación «He revisado el documento completo…».
  4. «Preparar firma».

  La confirmación queda justo encima del botón que habilita, así que se elimina el aviso «Ir a la confirmación».
- Comprobación antes de firmar:
  - Si todo está completo, se muestra una sola línea: «Comprobación completa: N de N apartados listos».
  - Si hay pendientes, solo se listan los apartados pendientes, con su enlace «Revisar».
- Los espacios de firma pasan a un desplegable «Espacios de firma (N)».
- «Actualizar estado de firma» pasa a ser un botón solo con ícono, junto al título de la tarjeta, y mantiene su nombre accesible. Se elimina la franja «Herramientas del documento».
- «Preparar firma» usa el ícono de candado.
- Modo oscuro para los elementos nuevos.

## Descartado

- Subir «Seguimiento» y «Copiar a otra carrera» a la fila del estado. Las notificaciones aparecen arriba a la derecha y tapaban esos botones, como detectaron las pruebas de copia entre carreras. La cabecera mantiene su distribución anterior.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Aceptación: 71 superadas y 2 omitidas. La prueba del asistente ahora verifica que la confirmación aparece antes de «Preparar firma» y que lo habilita.
- E2E: 8 superadas.
- Revisión visual con `dev.principal` a 1440 px, en modo claro y oscuro.
