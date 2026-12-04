# 2026-12-03 — Rediseño visual del editor del Plan: Contenido y Actividades y matriz

## Objetivo

Continuar el rediseño del editor del Plan con los pasos 2 (Contenido) y 3 (Actividades y matriz). El trabajo se hace en la rama `feature/visual-redesign`.

## Paso 2 · Contenido

- El recuadro de responsable, comisión, período y fecha solo se muestra en el paso 1. Así, en el paso 2 la justificación aparece arriba.
- **Datos de ejemplo:** la semilla de desarrollo ya decía «Planificar las actividades de la comisión». En el entorno manual `utaped` se actualizaron 5 documentos de ejemplo que aún decían «del ámbito». No se tocaron los artefactos firmados ni su contenido binario.

## Paso 3 · Actividades y matriz

- **Encabezado único:** «Actividades del Plan», con el número de actividades, «Elaborado por…» y, si hay cambios, «Cambios pendientes de guardar». Las acciones «Agregar actividad» y «Ver matriz completa» o «Vista dividida» quedan a la derecha.
  - Desaparecen el título «Actividades y matriz T1», su descripción, la etiqueta de resumen y la nota «Puede ampliar la matriz…».
  - La vista independiente de la matriz, fuera del editor, conserva su título.
  - Sin actividades, la misma tarjeta muestra el aviso vacío y el botón para agregarlas.
- **Un solo «Agregar actividad»:** desaparece el bloque «Actividades del Plan (2)» del pie, que solo repetía el botón. La ventana de agregar actividades se mantiene y se abre desde el encabezado. `ActionForm` admite `hideTrigger` para este caso.
- **«Datos de la matriz»:** reúne en una tarjeta la fuente y la nota, que antes estaban en dos tarjetas.
- **Guardado:** la fila «Guardar matriz» solo aparece cuando hay cambios o un autoguardado en curso. Desaparece «Matriz sincronizada con el servidor».
- **Edición a ancho completo:** se ajustaron los anchos para que la columna «Acción» quepa entera a 1440 px.
- **Vista dividida:**
  - Cada ficha de actividad queda en tres líneas: título; plazo y configuración; responsables. Se quitaron las etiquetas «PLAZO:», «RESPONSABLES:» y «CONFIGURACIÓN:», porque el ícono y la etiqueta de cada dato bastan.
  - En modo oscuro, la ficha bajo el puntero ya no muestra franjas.

## Vista previa

Cuando el servidor responde «Hay otra generación en curso» (503), la vista previa reintenta sola, hasta 3 veces, sin mostrar un aviso de error. El aviso aparece solo si se agotan los reintentos. Antes salía el aviso aunque el reintento automático resolviera la espera.

## Pruebas

Se actualizaron los encabezados esperados: «Actividades del Plan» en lugar de «Resumen de la matriz» y de «Actividades y matriz T1».

Con la matriz vacía, «Siguiente: Anexos» enfoca ahora el botón visible «Agregar actividad» del resumen. Antes enfocaba el botón del formulario, que quedó oculto. La prueba de espera de la vista previa admite hasta 20 s, porque el aviso solo aparece después de los reintentos.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.principal` en el entorno manual:
  - Paso 2 a 1440 px.
  - Paso 3 en vista dividida y en edición a ancho completo.
  - Modo oscuro.
  - Tableta (820 px).

- E2E: 8 superadas.
- Aceptación, primera ejecución: 66 superadas, 2 omitidas y 5 fallidas. Fallaron las pruebas que buscaban «Agregar actividad» y la del aviso de espera de la vista previa. Se corrigieron como se describe arriba.
- Aceptación, ejecución completa tras las correcciones: 70 superadas, 2 omitidas y 1 fallida. La fallida es `product-circuit`: «Aplicar al borrador» del asistente de redacción no se habilitó a tiempo. Al repetirla aislada, pasó (1 de 1). Es intermitente y no tiene relación con estos cambios.
