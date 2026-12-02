# Revisión de usabilidad: guía del siguiente paso

## Objetivo

Revisar las vistas principales para que nadie se quede sin saber qué hacer ni cuál es el siguiente paso. Se recorrieron con capturas en el entorno de desarrollo:
- inicio, documentos y creación de documentos;
- los pasos del asistente del Plan y la firma;
- Mi organización y la bandeja de revisión.

El propietario aprobó la lista priorizada.

## Cambios

**Prioridad alta**
1. **Firma.** Si «Preparar firma» está deshabilitado, se explica el motivo:
   - falta confirmar la revisión del documento: el aviso incluye «Ir a la confirmación», que lleva a esa casilla;
   - hay cambios sin guardar: se pide guardarlos.
2. **Mi organización.** Con un solo ámbito, se selecciona automáticamente. Con varios, se muestran como tarjetas para elegir.
3. **Lista de documentos.** La acción principal muestra texto («Continuar» en borradores editables, «Ver» en los demás) y queda separada de descartar o archivar.
4. **Crear documento.** El formato del Plan aparece justo debajo de la elección del tipo de documento, y no antes de la pregunta.

**Prioridad media**
5. **Matriz.** «Agregar actividad» también está en el encabezado del resumen. En vista dividida, los botones pasan debajo del título.
6. **Inicio.** Nuevo acceso «Crear documento», que abre el formulario en Documentos. Si la persona no tiene comisiones o unidades donde crear, Documentos lo explica. El inicio no hace consultas adicionales.
7. **Inicio.** La tarjeta de grupos ahora se titula «Integrantes de mis grupos» y el selector «Grupo a consultar».
8. **Documentos.** El título de la página es «Documentos» y el botón «Buscar» usa el ícono de búsqueda.

**Prioridad baja**
9. Ya no se cortan palabras en «Comprobación del documento» ni en «CONFIGURACIÓN:».
10. La paginación de pendientes y de documentos se oculta si hay una sola página.
11. Se reserva espacio al final del contenido para que el botón de tema no tape acciones.
12. Se retiró la vista sin uso `?view=notifications`; ese enlace ahora lleva al inicio.

## Validaciones ejecutadas

- Frontend: lint y compilación sin errores.
- Aceptación completa: 66 pasaron, 2 omitidas, 0 fallos.
  - Nueva prueba `usability-guidance.spec.ts`: acceso de creación desde el inicio, orden del formato, acciones con texto y selección de ámbito.
  - `plan-wizard.spec.ts` comprueba el aviso de firma y el foco en la confirmación.
- E2E: 8 de 8. Se actualizaron los nombres «Documentos» y «Grupo a consultar».
- Capturas revisadas en escritorio: documentos, Mi organización, matriz y firma.
- El ajuste final del encabezado de la matriz (solo CSS) se verificó con captura después de las suites.

## Pendiente

Revisión de las pantallas de administración.

## Alcance

Solo interfaz. Sin cambios de API ni de base de datos.
