# 2026-12-02 — Rediseño visual: bandeja de revisión y acciones de Documentos

## Objetivo

Revisar la pantalla «Revisión documental» y simplificar la columna de acciones de Documentos (rama `feature/visual-redesign`).

## Cambios

- Documentos:
  - La columna «Acciones» tiene encabezado visible y solo íconos: editar o ver, y descartar o archivar.
  - Se elimina el menú «⋯», que tenía una sola opción.
  - El ícono de descarte es neutro y solo se pone rojo al pasar el puntero; el diálogo de confirmación se mantiene.
- Bandeja de revisión:
  - Se eliminan las pestañas de intervención, las tres tarjetas de métricas y el encabezado interno «ASIGNACIONES PERSONALES».
  - Filtros:
    - Búsqueda mientras se escribe.
    - Desplegable «Etapa», que reemplaza a las pestañas.
    - «Tipo de documento».
    - Chips de estado con conteo (Todas, Pendientes, Completadas, Devueltas), que reemplazan al desplegable de estado y a las métricas.
  - Tabla:
    - Las tareas pendientes van primero, con una marca lateral y la acción principal destacada.
    - La ronda solo se muestra junto a la etapa cuando es mayor que 1.
    - Acciones solo con íconos y la fila completa clicable.
  - El estado vacío ocupa todo el ancho y explica cuándo aparecerán tareas.
- Seed: se comprobó que el Plan de ejemplo «En revisión» tiene su etapa activa asignada a `dev.approver` (validación). No requiere cambios.
- No se añadió un plazo por etapa porque el esquema no lo tiene. El plazo general de revisión del período ya aparece en Inicio.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Aceptación: 71 superadas y 2 omitidas. Las pruebas de la bandeja se ajustaron a los chips de estado y a la búsqueda sin botón; la del inicio verifica la columna «Acciones» y los nombres accesibles.
- E2E: 8 superadas.
- Revisión visual con `dev.approver` (tarea pendiente, claro y oscuro), `dev.member` (bandeja vacía) y `dev.principal` (Documentos).
