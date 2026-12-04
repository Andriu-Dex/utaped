# 2026-12-03 — Rediseño visual: línea de tiempo e historial del documento

## Objetivo

Ordenar las pantallas «Línea de tiempo documental» e «Historial del documento» en la rama `feature/visual-redesign`. El cambio es visual: no modifica los eventos registrados ni sus permisos.

## Decisión

Se elimina la pestaña «Auditoría técnica» de la línea de tiempo. Mostraba el mismo registro que «Historial del documento», que sigue disponible desde las herramientas de la consulta y desde el seguimiento del documento.

## Cambios

- **Línea de tiempo**
  - Cada acontecimiento ocupa unas dos líneas en lugar de tres. La descripción, el responsable y las acciones comparten fila. Así caben casi el doble de eventos en pantalla.
  - «Examinar ronda N» aparece como botón solo en el primer acontecimiento de cada ronda. En los siguientes se muestra un enlace discreto, «Ver ronda N».
  - Se eliminan los estilos de las pestañas, que ya no se usan.
- **Historial del documento**
  - Usa el encabezado estándar: «TRAZABILIDAD DOCUMENTAL», botón de volver y título. Debajo aparecen el nombre del documento y la nota sobre el alcance del registro.
  - «Actualizar historial» pasa a ser un botón solo con ícono, junto al contador de eventos, y conserva su nombre accesible.
  - Los eventos se agrupan por día con un separador. Cada fila muestra solo la hora, en una columna estrecha.
  - La paginación solo aparece cuando hay más de una página. Lo mismo aplica a la auditoría administrativa.
  - La auditoría administrativa conserva el resto de su diseño: filtros, exportación y columnas.
- Modo oscuro para los elementos nuevos.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator` sobre un T1 aprobado:
  - Línea de tiempo e historial a 1440 px.
  - Historial en modo oscuro.
  - Línea de tiempo, historial y consulta documental en tableta (820 px).
- Aceptación: 71 superadas y 2 omitidas.
- E2E: 8 superadas.
