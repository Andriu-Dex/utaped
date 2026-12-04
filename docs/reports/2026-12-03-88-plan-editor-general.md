# 2026-12-03 — Rediseño visual del editor del Plan (paso 1) y de «Crear documento»

## Objetivo

Reducir los controles apilados sobre el contenido del editor del Plan (en el paso 1, el contenido empezaba a unos 720 px a 1440 × 900) y pulir la ventana «Crear documento». Se trabaja en la rama `feature/visual-redesign`.

## Cambios en el editor del Plan

- **Encabezado:** «Seguimiento del documento» y «Copiar a otra carrera» pasan a la derecha del título, en lugar de ocupar una fila propia. El estado, la versión y el indicador de guardado quedan bajo el título. El indicador tiene ahora `role="status"`.
- **Barra única:** los 5 pasos y los modos de vista (dividida, edición, vista previa) comparten una sola barra fija. Los modos de vista son botones con ícono que conservan su nombre accesible y su `title`. En tableta los modos de vista bajan a una segunda línea de la barra.
- **Vista previa:** al abrir, el panel ya no esconde su propia barra superior. Al ir a la primera página el panel vuelve arriba del todo, y en las demás páginas el desplazamiento descuenta solo la altura del navegador de páginas. El ajuste también corrige la consulta de borradores, que usa el mismo componente.
- **«Versiones formales y archivo»:** pasa al final del paso, antes de la paginación.
- **Procedencia institucional:** cuando se hereda de la comisión o del Plan base, se muestra como datos de solo lectura (tipo de unidad, unidad y carrera) en lugar de tres desplegables desactivados. Si no se hereda, los desplegables se mantienen.
- **Guardado:** la fila «Guardar borrador» solo aparece cuando hay cambios de contenido por guardar. Desaparece la fila «Contenido sincronizado», que repetía el indicador del encabezado.
- **Elaboradores y firmas:**
  - Es una sección del paso, separada por una línea, en lugar de una tarjeta dentro de otra tarjeta. El texto tiene el mismo tamaño que el resto del paso.
  - Cada elaborador aparece en una fila con su orden, el nombre, el cargo y una etiqueta («Editor principal» o «Coautor firmante»). Desaparece el punto suelto que había antes del cargo.
  - «Configurar elaboradores» pasa a ser una acción secundaria.

## Cambios en «Crear documento»

- La ventana se cierra con un botón ✕ que conserva el nombre accesible «Cancelar: …» y sigue pidiendo confirmación si hay datos escritos. El cambio afecta a todas las ventanas de acción, de forma uniforme.
- Se elimina el título interior «¿Qué documento desea crear?», que repetía el de la ventana.
- Las tarjetas de tipo ya no muestran el círculo de selección: el borde y el ícono indican la elección. El botón de opción se conserva oculto, de modo que siguen funcionando el teclado y los lectores de pantalla.

## Pruebas

Se adaptaron las pruebas que dependían de los controles retirados:

- La procedencia heredada se comprueba por su texto y por la ausencia de desplegables.
- La espera del autoguardado usa el indicador del encabezado.
- Con la configuración de elaboradores abierta, se comprueba que no se ofrece «Guardar borrador».
- Las pruebas de copia a otra carrera usan un Plan simulado, y algunas consultas del editor sin simular dejan avisos de error. Esos avisos tapaban «Copiar a otra carrera» en su nueva posición junto al título, así que la prueba los cierra antes de pulsar.
- En «Crear documento», el botón de opción invisible cubre toda la tarjeta, de modo que se puede pulsar en cualquier punto.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.principal` en el entorno manual: editor a 1440 px en modo claro y oscuro, en tableta (820 px), y la ventana «Crear documento».
- Se midió que entre la línea de estado y la barra de pasos quedan 16 px.
- E2E: 8 superadas.
- Aceptación: la primera ejecución completa dio 67 superadas, 2 omitidas y 4 fallos: tres de copia a otra carrera, por los avisos, y el circuito completo, porque el botón de opción oculto no se podía pulsar. Tras las correcciones, la ejecución completa dio 71 superadas y 2 omitidas.

## Riesgo observado

Los avisos aparecen arriba a la derecha. Varios avisos de error simultáneos pueden tapar las acciones del encabezado hasta que se cierren. Con un solo aviso no ocurre.
