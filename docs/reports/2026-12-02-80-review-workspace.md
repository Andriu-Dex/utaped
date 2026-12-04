# 2026-12-02 — Rediseño visual: espacio de trabajo de revisión y firma

## Objetivo

Ajustar la pantalla de trabajo de una revisión (anotar el PDF, decidir y firmar) en la rama `feature/visual-redesign`. El cambio es solo visual: no modifica reglas, API ni base de datos.

## Cambios

- Cabecera:
  - El título ocupa una sola línea; si es largo se recorta y el texto completo aparece al pasar el puntero.
  - Los chips de estado, ronda, páginas y PDF conservado van debajo del título, en lugar de en una tarjeta aparte.
- Documento:
  - La ayuda «Arrastra sobre la página…» queda en una línea discreta.
  - Se quitan el marco interior y el ancho máximo de la página, que ahora ocupa más espacio.
  - Queda un solo control «Recargar página»; se elimina el botón duplicado de arriba.
  - El navegador de páginas sigue fijo al desplazarse.
- Divisor ajustable (`WorkspaceResizer`) entre el documento y el panel lateral, con un rango del 45 % al 75 % y un valor inicial del 64 %. En tableta se oculta y la vista pasa a una sola columna.
- Panel lateral:
  - Queda fijo al desplazarse, con desplazamiento propio.
  - Nuevo orden: «Tu decisión», observaciones, etapas del flujo y comparación entre rondas. La comparación deja de ocupar espacio entre el título y el documento.
- Jerarquía de botones:
  - «Agregar observación» pasa a botón secundario.
  - «Preparar firma» usa el ícono de candado y es la única acción principal.
- Las marcas de alcance de cada observación (zona, página, general) usan íconos del sistema en lugar de emojis.
- Formulario de firma: certificado .p12/.pfx y contraseña. No se guardan y se mantiene la confirmación previa a firmar.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Aceptación estándar: 71 superadas y 2 omitidas.
- E2E: 8 superadas.
- Aceptación con documentos preparados (`-PreparedDocuments`): 71 superadas, 1 omitida y 1 fallida.
  - Las pruebas de revisión pasan: observaciones, asociación de página, comparación entre rondas y enlace directo.
  - Falla `product-circuit`: espera que un usuario no tenga certificados, pero la semilla de documentos preparados registra un certificado efímero de ejemplo. No depende de este cambio.
- Revisión visual con `dev.approver`: PC a 1440 px con el formulario de firma abierto, y tableta a 820 px.

## Pendientes

- Ajustar la prueba `product-circuit` o la semilla de documentos preparados para que el certificado de ejemplo no afecte esa aserción.
