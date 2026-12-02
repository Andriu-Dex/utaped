# Funciones de usuario

## Objetivo

En la última reunión se pidió que, al crear un usuario, administración indique qué puede hacer cada persona: elaborar, revisar o aprobar. También se dijo que una persona puede revisar unos documentos y aprobar otros, pero nunca revisar y aprobar el mismo. El propietario delegó la decisión técnica. Se eligió un modelo híbrido: las funciones del usuario acotan los candidatos, y la incompatibilidad se sigue controlando en cada documento.

## Cambios

- **Funciones por usuario** (V52): elaborar, revisar, validar y aprobar.
  - Se pueden marcar varias y al menos una es obligatoria.
  - Se eligen al crear el usuario (vienen todas marcadas) y se cambian al editar su perfil.
  - Las cuentas existentes y las importadas por CSV conservan todas las funciones.
- **Dónde se aplican:**
  - **Responsable principal del ámbito y coelaboradores:** solo quienes pueden elaborar.
  - **Etapas por persona del flujo:** quien no tiene la función de la etapa aparece deshabilitado. Si ya estaba asignado, el flujo muestra un bloqueo que impide activarlo.
  - **Sustitución de participantes de revisión:** solo se ofrecen personas con la función de la etapa.
- **Dónde no se aplican:** las etapas por cargo institucional, rol del grupo u órgano colegiado. En ellas la persona se determina al ejecutar el flujo, por lo que filtrarlas al configurar podría bloquear circuitos válidos.
- La regla «una misma persona no elabora, revisa y aprueba el mismo documento» se mantiene sin cambios.

## Validaciones ejecutadas

- Suite completa del backend tras reiniciar Docker: 427 pruebas, sin fallos.
- Backend, en PostgreSQL aislado: `WorkflowIntegrationTests`, `OrganizationIntegrationTests` y `ReviewReassignmentIntegrationTests` pasaron (76 pruebas). Las dos pruebas nuevas comprueban:
  - las funciones por defecto, el alta y la edición, y el rechazo de un alta sin funciones;
  - el bloqueo del flujo cuando falta la función;
  - que se conservan las funciones si la edición no las envía;
  - el filtro de responsable principal y de coelaboradores.
- Frontend: lint y compilación sin errores.
- E2E (`scripts/test-e2e.ps1`): 8 de 8. `workflow.spec.ts` ahora crea un usuario solo con «Revisar» y comprueba que no se le puede elegir para una aprobación por persona.

## Pendiente

Las cuentas de ejemplo `dev.*` conservan todas las funciones para no alterar los ensayos existentes.
