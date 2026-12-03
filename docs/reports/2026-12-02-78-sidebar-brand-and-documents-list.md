# 2026-12-02 — Rediseño visual: cabecera del menú lateral y lista de Documentos

## Objetivo

Continuar la revisión visual por pantallas (rama `feature/visual-redesign`) con la cabecera del menú lateral, la barra superior y la vista Documentos.

## Cambios

- Menú lateral: «UTAPED» con el subtítulo corto «FISEI · UTA» en una línea. El botón para contraer se atenúa y gana contraste al pasar el puntero o al enfocarlo.
- Barra superior: una sola línea «Gestión Documental Académica / {pantalla}». Se quitan el título repetido y la píldora «FISEI · UTA». La pantalla de Documentos se llama «Documentos».
- Documentos:
  - «Crear documento» se mueve a la derecha del encabezado, igual que en Inicio.
  - Se elimina el encabezado interno «BANDEJA INSTITUCIONAL / Mis documentos». El título se conserva solo para lectores de pantalla y para el foco.
  - La búsqueda filtra mientras se escribe, sin botón «Buscar».
  - Chips por estado con conteo: Todos, Borradores, En revisión, Aprobados y Archivados.
    - Backend: `GET /api/work-plans` acepta `state` (`DRAFT`, `IN_REVIEW`, `APPROVED`, `ARCHIVED`) y devuelve `counts`, que no dependen del estado seleccionado. «Validado internamente» se agrupa en «En revisión».
  - Tabla:
    - Etiqueta de tipo en línea con el título.
    - La versión formal solo se muestra si es distinta de 1.0.
    - Columna «Actualizado» con tiempo relativo.
    - La columna Período se oculta cuando hay un período seleccionado.
    - Toda la fila abre el documento.
  - Descartar o archivar pasan a un menú «Más acciones» (⋯). El foco vuelve al botón «⋯» al cerrar el diálogo.
  - El total del pie solo aparece cuando hay paginación.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Backend: `WorkPlanIntegrationTests` y `TrackingIntegrationTests`, 7 pruebas superadas. Incluye el filtro por estado, los conteos y el rechazo de estados desconocidos.
- Aceptación: 71 superadas y 2 omitidas. Incluye una prueba nueva de los chips de estado; las pruebas afectadas se ajustaron a la búsqueda sin botón y al menú «Más acciones».
- E2E: 8 superadas.
- Revisión visual en PC (claro y oscuro, con el menú abierto). En tableta (820 px) se comprobó que no hay desplazamiento horizontal.
