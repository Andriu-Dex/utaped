# Plantillas de flujo y ayuda en pantalla

## Objetivo

En la última reunión costó ubicar dónde se configura quién revisa, valida y aprueba, y distinguir un trámite interno de uno externo. Esta entrega facilita ambas cosas en «Flujos de aprobación», sin cambiar las reglas del sistema.

## Cambios

- **Plantillas de partida** dentro de «Editar flujo»:
  - «Comisión — aprobación interna». El resultado es «Aprobación interna», con etapas de Revisión y Aprobación.
  - «Coordinación — validación para trámite externo». El resultado es «Validación interna para trámite externo», con una sola etapa de Validación. Esa etapa se asigna al cargo Subdecano/a si existe y está activo; si no, queda para elegir personas.
  - Si el borrador ya tiene etapas, aplicar una plantilla pide confirmación. Se conserva el nombre del flujo que ya existía. Al cancelar el formulario se restaura el borrador guardado.
  - Las plantillas no asignan revisores ni aprobadores, porque la matriz oficial de quién revisa a cada comisión sigue pendiente. Los bloqueos de siempre indican qué falta antes de activar.
- **Ayuda contextual** bajo «Resultado del trámite interno»:
  - explica en qué termina el documento en cada caso;
  - indica que en la validación externa la última etapa debe ser de Validación y no se incluye Aprobación;
  - recuerda que los elaboradores firman primero, en el orden definido por el responsable;
  - recuerda que una misma persona no puede cubrir funciones incompatibles en el mismo documento. Esa regla ya la aplica el backend.
- Estilos con modo oscuro. No hay cambios en el backend ni en el esquema.

## Fuentes

- `docs/decisions/Todas las reuniones.txt`: trámite con validación externa (UPE, coordinaciones, vinculación) y la dificultad para ubicar la configuración de flujos.
- `docs/templates/Plan de Tranbajo con validación externa.pdf`: cierre con «Validado por».

## Validaciones ejecutadas

- Frontend: lint y compilación sin errores.
- Aceptación en el entorno desechable: `validation-circuit.spec.ts` aprobado. Ahora también aplica las dos plantillas, comprueba el resultado y las etapas, y cancela restaurando el borrador antes de activar el flujo real.
- E2E general (`scripts/test-e2e.ps1`): 8 de 8 aprobadas. Antes hubo que actualizar en `workflow.spec.ts` el encabezado de la sección, que había cambiado a «Revisores, validadores y aprobadores» en la entrega del 23/11.

## Pendientes

- Matriz oficial de revisores y aprobadores por comisión. Cuando llegue, las plantillas podrán proponer cargos concretos.
- Lista definitiva de unidades con validación para trámite externo.
