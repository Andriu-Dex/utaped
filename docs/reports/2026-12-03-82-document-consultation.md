# 2026-12-03 — Rediseño visual: consulta documental

## Objetivo

Ordenar la pantalla «Consulta documental» en la rama `feature/visual-redesign`. Esta pantalla la ve quien abre un documento del que no es responsable principal: coautores, coordinación y aprobación.

El cambio es visual. No modifica permisos, rondas ni firma.

## Cambios

- **Encabezado único.**
  - La franja «Herramientas del documento», que aparecía encima del título (documentos en revisión o aprobados) o debajo (borradores), se integra en el encabezado. Queda como un grupo compacto junto a la etiqueta de estado.
  - «Actualizar consulta» pasa a ser un botón con ícono y conserva su nombre accesible.
- **Subtítulo.** En los documentos que ya tienen rondas, el subtítulo «ARTEFACTO FIRMADO · REVISIÓN» se sustituye por «CONSULTA DOCUMENTAL · T1/T2/T3». El espacio de revisión conserva su subtítulo original.
- **Panel lateral.**
  - Quien solo consulta ya no ve la tarjeta «Observaciones de la ronda» si está vacía, así que las etapas del flujo aparecen primero.
  - Quien tiene una tarea de revisión sigue viendo la tarjeta como siempre.
- **«Recargar página».** El enlace bajo el documento solo aparece cuando una página no se pudo cargar.
- **Borrador ajeno.**
  - El estado se muestra como etiqueta en el encabezado.
  - «Información del documento» presenta sus datos en dos columnas: responsable principal, grupo, período y tipo.
  - Se añade el divisor arrastrable entre la información y la vista previa. Se oculta por debajo de 1200 px, donde el contenido se apila.
- **Vista previa** (corrección).
  - Al cargar el PDF, la vista previa saltaba a la página solicitada desplazando la ventana completa, y el encabezado quedaba fuera de la vista.
  - Ahora, cuando la tarjeta de vista previa tiene su propio desplazamiento, solo se mueve esa tarjeta.
- Modo oscuro para los elementos nuevos.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator` a 1440 px:
  - Plan T1 aprobado.
  - Plan T1 en borrador, en modo claro y oscuro.
  - Navegación a la página siguiente de la vista previa.
- Aceptación: 71 superadas y 2 omitidas.
- E2E: 8 superadas.
