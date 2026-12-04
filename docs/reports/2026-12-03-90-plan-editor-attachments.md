# 2026-12-03 — Rediseño visual del editor del Plan: Anexos

## Objetivo

Rediseñar el paso 4 del editor del Plan, «Anexos y opciones», en la rama `feature/visual-redesign`. El paso debe quedar en línea con los pasos 1 a 3 y ser más fácil de usar.

## Alcance

El mismo componente (`AttachmentEditor`) se usa en el Plan T1, en el Informe final T2 y en el Informe de ejecución T3. Los cambios se aplican a los tres.

## Cambios

- **Encabezado**
  - Igual que en el paso 3: el kicker («PLAN DE TRABAJO · T1», «INFORME FINAL · T2» o «INFORME DE EJECUCIÓN · T3») y el título («Anexos del Plan», del Informe final o del Informe de ejecución) están dentro de la tarjeta.
  - Debajo se muestran el número de anexos, el espacio usado frente al máximo y, si los hay, los cambios pendientes.
- **¿El Plan tiene anexos?**
  - El desplegable Sí/No pasa a ser un interruptor con dos opciones: «Sin anexos» y «Con anexos».
  - Sigue guardando al elegir una opción.
  - El servidor ya rechazaba elegir «No» si quedaban anexos. Por eso «Sin anexos» aparece desactivado cuando hay anexos cargados, con una indicación de que hay que quitarlos antes. No hace falta confirmación porque esa opción nunca borra anexos.
- **Límites**
  - La frase técnica («…Límites técnicos configurables.») se sustituye por una línea corta: «PDF, PNG o JPEG · hasta 20 anexos · 10 MB por archivo · 50 MB en total».
- **Lista de anexos**
  - Cada anexo es una fila compacta, en lugar de una tarjeta grande con cinco botones con borde.
  - La fila muestra un ícono, «Anexo A. Título», el archivo, las páginas y el tamaño, y la descripción si existe.
  - Las acciones son íconos a la derecha: descargar, editar, subir, bajar y quitar.
  - En vista dividida, donde hay menos ancho, las acciones pasan a una segunda línea.
  - Se corrige «1 páginas» por «1 página».
- **Editar anexo**
  - Pasa a un diálogo modal con cierre ✕, en lugar de aparecer al final de la página.
  - Si hay cambios, pide confirmación antes de descartarlos.
  - Al guardar o cancelar, el foco vuelve al botón «Editar» del anexo.
- **Agregar anexo**
  - Se quita el título repetido dentro del formulario.
- **Estado vacío**
  - Con «Sin anexos», un aviso indica que el documento se generará sin sección de anexos.
  - Con «Con anexos» y ninguno cargado, un aviso explica cómo agregar uno.
- **Botón «Recargar anexos»**
  - Se elimina, porque no hacía falta en el uso normal.
  - Se mantiene «Reintentar carga de anexos» para cuando la carga falla.
- **Mensajes del servidor**
  - Pasan de «Sí/No» al nuevo vocabulario.
  - Ejemplos: «Quite los anexos antes de elegir «Sin anexos».», «Elija «Con anexos» para agregar anexos.» y «Agregue un anexo o elija «Sin anexos».».
- **Estilos**
  - Interruptor, filas, avisos y diálogo con modo oscuro completo.

## Pruebas

- La prueba del asistente del Plan elige «Con anexos» con el nuevo interruptor.
- También comprueba que «Sin anexos» queda desactivado cuando hay anexos.
- La edición de un anexo se hace ahora en el diálogo, con las mismas etiquetas.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.principal` en el entorno manual:
  - Vista dividida y edición a ancho completo a 1440 px.
  - Formulario de alta.
  - Diálogo de edición en claro y en oscuro.
  - Tableta (820 px) en oscuro.
- Aceptación: 71 superadas, 2 omitidas.
- E2E: 8 superadas.
- Backend: suite completa sin fallos.
