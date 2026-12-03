# 2026-12-03 — Rediseño visual de «Reportes de gestión» y vocabulario «comisión» en el resto de pantallas

## Objetivo

Compactar «Reportes de gestión» en la rama `feature/visual-redesign` y completar el cambio de vocabulario: fuera de administración, la interfaz dice «comisión» y no «grupo».

## Vocabulario

Decisión del propietario, añadida a la de «comisión» en `docs/decisions/open-questions.md`:

- **Fuera de administración** se usa siempre «comisión», también cuando el dato es la entrada del catálogo. Por ejemplo:
  - Reportes: «Comisión del reporte», «Actividades por comisión» y la columna «Comisión».
  - Perfil: «Mis funciones y comisiones» y «Comisiones del período».
  - Inicio: «Integrantes de mis comisiones» y «Comisión a consultar».
  - Documentos: el filtro «Filtrar por comisión», la columna y el dato «Comisión» en la consulta y el editor, el buscador al crear documentos y la copia a otras carreras.
- **Administración:** el módulo «Grupos y pertenencias» pasa a llamarse «Catálogo de comisiones». Dentro de él se conserva «grupo» para las entradas, porque allí importa distinguir la entrada del catálogo de su configuración por carrera y período. En «Carreras y comisiones», el selector pasa a «Comisión del catálogo» y el texto de ayuda a «Cada comisión del catálogo se configura por carrera y período».
- **Mensajes del servidor que ven docentes y coordinación:** «Ya existe un Plan activo en esta comisión…», «Solo puede crear un Plan en sus comisiones activas», responsables «de la comisión» y las notificaciones de pertenencia. La cabecera del CSV exportado pasa de `Grupo` a `Comision`. Los mensajes exclusivos de administración no cambian.
- Los identificadores técnicos (`group`, `groupId`, `institutional_group`) no cambian.

## Cambios en «Reportes de gestión»

- **Filtros:** una sola barra compacta con la comisión, el período, «Incluir versiones archivadas» y un botón de actualizar con ícono («Actualizar reporte»). «Exportar CSV» sigue en el encabezado.
- **Indicadores:** el ícono va al lado del número y las tarjetas ocupan cerca de dos tercios de la altura anterior.
- **Detalle de actividades:** desaparece la tarjeta que solo contenía un botón. El enlace «Ver todas las actividades» está dentro de «Actividades por comisión» y abre el detalle con encabezado estándar, «Ocultar detalle» y desplazamiento hasta él. Si no hay actividades, muestra una línea en lugar de una tabla vacía, y la paginación solo aparece cuando hay más de una página.
- **Próximos vencimientos:** «Todo al día» es una sola línea con su ícono.
- **Resultados documentales:**
  - 10 columnas en lugar de 11: «Actividades con respaldo» y «Cobertura documental» se unen en «Respaldo documental» (por ejemplo, «3 / 3 · 100 %» con una barra pequeña).
  - Las cifras van centradas en columnas estrechas, con encabezados abreviados y el nombre completo como `title`.
  - Los valores cero se muestran atenuados.
  - A 1440 px la tabla cabe sin desplazamiento horizontal. En tableta se desplaza dentro de su recuadro, sin desbordar la página.
- Se eliminan los estilos de `.management-filters`, que ya no usa ninguna pantalla.

## Pruebas

- Los textos de las pruebas se actualizaron al nuevo vocabulario («Catálogo de comisiones», «Comisión del reporte», «Comisión a consultar», «Comisión del catálogo»).
- La prueba de reportes usa «Actualizar reporte» y comprueba que «Ver todas las actividades» abre el detalle y que «Ocultar detalle» lo cierra.

## Validaciones ejecutadas

- Frontend: lint y tipos.
- Revisión visual con `dev.coordinator` en el entorno manual reconstruido: reportes a 1440 px en modo claro y oscuro, detalle de actividades abierto y tableta (820 px) en modo oscuro.
- Backend: suite completa sin fallos.
- E2E: 8 superadas.
- Aceptación: en la primera ejecución, 70 superadas, 2 omitidas y 1 fallo. La prueba de perfil seguía buscando la sección «Funciones y grupos»; se actualizó al nuevo nombre. La segunda ejecución completa dio 71 superadas y 2 omitidas.
