# 2026-12-03 — Rediseño visual: actividades y evidencias

## Objetivo

Compactar la pantalla «Actividades y evidencias» (seguimiento de ejecución del Plan T1 aprobado) en la rama `feature/visual-redesign`. Antes, con tres actividades, la página medía casi 3000 px.

El cambio es visual. No modifica permisos, plazos ni la carga de evidencias.

## Cambios

- **Encabezado**
  - Usa el encabezado estándar: «SEGUIMIENTO DE EJECUCIÓN», el botón de volver y el título.
  - Debajo aparecen el nombre del documento, los indicadores como etiquetas (medios con evidencia vigente, actividades completas y tamaño máximo del PDF) y la nota sobre el alcance de las evidencias.
  - Desde la consulta documental, el botón de volver se anuncia como «Volver al documento». Desde el editor del Plan conserva «Volver al Plan».
- **Actividades**
  - Cada actividad es un bloque plegable. La cabecera muestra en una línea el número, el título, el estado, el plazo y un indicador de despliegue.
  - Las actividades con evidencias completas empiezan plegadas y las pendientes, desplegadas. Esa decisión se toma solo en la primera carga, así que guardar una evidencia no pliega la actividad que se está editando.
- **Medios de verificación**
  - Cada medio ocupa una fila a todo el ancho, con el tipo, el nombre, el archivo o enlace vigente con su descarga, quién lo registró y cuándo, y la versión.
  - «Ver historial» y «Registrar o reemplazar evidencia» quedan debajo, como acciones secundarias pequeñas.
- **Extensión de plazo:** «Conceder extensión de plazo» pasa a ser un botón secundario. Sigue al final de la actividad, porque un formulario no puede ir dentro de la cabecera plegable.
- Modo oscuro y presentación en tableta: la cabecera y las filas se reorganizan en dos líneas por debajo de 1200 px.

## Pendiente de confirmar (no visual)

- La cuenta de coordinación de ejemplo ve «Registrar o reemplazar evidencia» en un Plan del que no es responsable principal. Puede ser correcto si la matriz la asigna como responsable, pero no se ha verificado y no se modificaron permisos.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator` sobre un T1 aprobado:
  - A 1440 px: actividades plegadas y una desplegada.
  - En modo oscuro: una actividad desplegada.
  - En tableta (820 px).
- Aceptación: 71 superadas y 2 omitidas.
- E2E: 8 superadas.
- El circuito completo con documentos preparados (`product-circuit`), que recorre la carga de evidencias y la extensión de plazo, no se ejecutó: ya fallaba antes de este cambio por el certificado efímero de la semilla (ver informe 80).
