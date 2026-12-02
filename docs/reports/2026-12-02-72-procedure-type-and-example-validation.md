# Tipo de trámite por grupo y validación de ejemplo

## Objetivo

El cliente aún no confirmó qué unidades terminan en «Validado por» ni quién valida en cada una. El propietario decidió no esperar: administración designa el trámite de cada unidad y, por ahora, se asignan datos de ejemplo para poder integrar datos y hacer demostraciones. Se corregirá cuando lleguen los datos oficiales.

## Cambios

- **Lista de grupos** (Administración → Grupos): nueva columna «Trámite del plan». Muestra «Aprobación interna», «Validación para trámite externo» o «Sin flujo», según el flujo vigente del Plan de Trabajo (T1). `GET /api/admin/groups` devuelve el nuevo campo `completion_status`.
- **Semilla de desarrollo:** UPE, Vinculación con la Sociedad, Investigación y Tutor de seguimiento usan un flujo de validación con una sola etapa: «Validación del Subdecanato», por el cargo de ejemplo Subdecano/a. El resto de grupos con ámbito mantiene revisión y aprobación.
- Administración cambia cualquiera de estas asignaciones desde «Flujos de aprobación», con las plantillas de partida.

## Validaciones ejecutadas

- Frontend: lint y compilación sin errores.
- Backend, en PostgreSQL aislado: `DevelopmentSeedTests`, `OrganizationIntegrationTests` y `WorkflowIntegrationTests` pasaron. La prueba de la semilla comprueba que 24 asignaciones (8 ámbitos × 3 tipos de documento) terminan en validación.
- Entorno `utaped` regenerado desde cero; una consulta confirmó cuatro grupos con validación, doce con aprobación y siete sin flujo.

## Pendiente

- Datos oficiales del cliente: qué unidades validan y qué cargo valida en cada una.
- `scripts/start-development.ps1 -ResetData` vacía también tablas de referencia creadas por migraciones (por ejemplo `institutional_unit`), y la semilla falla después. Esta vez se regeneró el entorno borrando el volumen (`docker compose -p utaped down -v`). Queda por corregir el script.

## Alcance

Solo entorno de desarrollo y presentación. Las asignaciones son ejemplos ficticios, no reglas institucionales.
