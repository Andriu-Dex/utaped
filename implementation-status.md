# Estado de implementación productiva

## 12/11/2026 — Selector de archivos institucional

Los nueve campos de archivo usan el componente compartido `FileInput`, con botón y nombre en español y modo oscuro, en lugar del control nativo del navegador. Se actualizaron seis escenarios de aceptación desactualizados por el autoguardado, las reglas de documentos derivados y la bandeja contraída; la suite aprueba 63 escenarios y omite 2 que requieren documentos preparados. [Reporte](docs/reports/2026-11-12-66-styled-file-input.md).

## 12/11/2026 — Auditoría legible y pruebas reparadas

La Auditoría administrativa muestra nombres de personas y objetos en lugar de identificadores internos, filtra por nombre y traduce todas las acciones registradas; el CSV conserva los identificadores en columnas propias. Se repararon tres pruebas de la cronología documental que no cumplían el esquema real y dos escenarios E2E desactualizados por el ocultamiento de «Crear documento» sin ámbitos. [Reporte](docs/reports/2026-11-12-65-readable-audit-and-test-repairs.md).

## 05/11/2026 — Línea de Tiempo Documental y Trazabilidad Cronológica de Hitos

Implementada la Fase 2 del plan de mejoras: cronología estructurada, legible y accesible para la trazabilidad completa del ciclo de vida documental (`DocumentTimeline.tsx`, `document-timeline.css`, `DocumentTimelineService.java`, `DocumentTimelineController.java`). Reúne hitos existentes validados por ACL (`audit_event`, `document_review`, `review_task`, `signed_document_artifact` y árboles de versiones formales): inicio de elaboración, firmas electrónicas de autor registradas en orden, envíos a revisión, devoluciones con observaciones por etapa, aprobaciones formales, versiones formales y relación con informes derivados (T2/T3) o planes base (T1). Soporta ordenación cronológica o inversa (`asc`/`desc`), filtros por categoría (Firmas, Revisiones, Versiones, Informes) y conmutación fluida a la pestaña de «Auditoría técnica» (`AuditViewer`). Integrado en el menú «Seguimiento del documento» (`DocumentFollowUp.tsx`) y disponible en los editores de Plan (T1), Informe final (T2), Informe de ejecución (T3) y en Consulta Documental. Validado: suite backend en contenedor aislado PostgreSQL `DocumentTimelineIntegrationTests` (4/4 aprobadas), `oxlint` (0 advertencias/errores), `tsc -b && vite build` correcto, y despliegue local sincronizado. [Reporte](docs/reports/2026-11-05-64-document-timeline-milestones.md).

## 05/11/2026 — Acceso a revisión y seguridad de la vista previa

La navegación de revisión permanece disponible para no ocultar asignaciones por cargo o rol; el servidor conserva sus controles de acceso. La caché de previsualización se limpia al terminar o caducar la sesión. El selector de comisión exige confirmar una nueva selección al editar la búsqueda y comunica la opción activa al lector de pantalla. Los enlaces a informes históricos apuntan a su versión conservada en Git. [Reporte](docs/reports/2026-11-05-63-review-preview-and-selector.md).

## 05/11/2026 — Carga Inmediata y Transición Suave en la Previsualización Documental

Optimizada la experiencia y velocidad de renderizado de la previsualización simultánea de planes e informes (`PlanPreview.tsx`, `plan-preview.css`). Se eliminó el retraso artificial de espera (*debounce*) de 1400 ms en cargas iniciales y cambios de paso limpios, activando un temporizador reactivo de **0 ms** cuando el usuario no está editando texto y reservando 900 ms únicamente para la escritura activa en formularios. Se implementó una transición fluida (*Stale-While-Revalidate*): al alternar entre secciones o páginas, el visor mantiene visible la página anterior con atenuación visual sutil (`opacity: 0.65`) y el badge superior *"Actualizando vista…"*, eliminando parpadeos y pantallas vacías (*empty states* innecesarios). Se introdujo una caché en memoria de sesión (`draftViewCache`) que permite reabrir borradores recientes de manera instantánea (en **61 ms** en pruebas automatizadas frente a los ~1800 ms anteriores). El estado de carga inicial en frío se enriqueció con un micro-spinner institucional sobre el icono documental, manteniendo compatibilidad plena con modo oscuro (`:root[data-theme='dark']`). Verificado: `oxlint` (0 advertencias/errores), `tsc -b && vite build` correcto, sincronización en contenedor `utaped-frontend-1` y validación de rendimiento con Playwright (`isDeskStillThere: true`, cambio de paso resuelto en 199 ms). [Reporte](docs/reports/2026-11-05-62-preview-instant-load-and-smooth-transition.md).

## 05/11/2026 — Rediseño y Optimización Visual del Modal «Crear documento»

Optimizado el diseño, la simetría y la experiencia de usuario del modal de creación de documentos (`DocumentCreation.tsx`, `document-creation.css`, `Icon.tsx`). Se reemplazó el esquema anterior de dos entradas apiladas (campo de texto sobre selector nativo) por un **Combobox interactivo unificado** con filtrado en tiempo real, navegación por teclado (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) y menú flotante con realce de comisiones y carreras. Se eliminaron los scrollbars verticales internos en resoluciones de escritorio ajustando la integración con `.action-form-dialog` y refinando los márgenes de las tarjetas de formato (T1/T2/T3). Las etiquetas de ambas columnas se nivelaron horizontalmente mediante `.scope-col-label`, ubicando la insignia de disponibles en el extremo derecho de su fila. La información fija asignada por la administración (carrera y período) se presenta en una barra horizontal compacta con iconos semánticos, ratificando que el usuario no elige arbitrariamente estos datos. Verificado: `oxlint` (0 advertencias/errores), `tsc -b && vite build` correcto, sincronización en contenedor `utaped-frontend-1` y capturas visuales en temas claro y oscuro con Playwright. No se realizaron commits locales ni cambios en el área de staged conforme a las directrices vigentes. [Reporte](docs/reports/2026-11-05-61-create-document-modal-redesign.md).

## 05/11/2026 — Rediseño de Bandeja de Revisión Documental y Navegación Condicional

Rediseñada la bandeja de revisión documental (`ReviewWorkspace.tsx`, `review.css`) y condicionado el acceso en la barra lateral (`App.tsx`, `ReviewService.java`). Se corrigió la colisión CSS en `.review-actions` aislando la regla del inspector bajo `.review-decision-card .review-actions`, transformando los tres filtros en un control segmentado horizontal compacto (`.review-inbox-tabs`). El título de la tarjeta de asignaciones ahora es dinámico y refleja reactivamente la pestaña activa. Se incorporó una tarjeta de estado vacío institucional (`.review-empty-state`) con icono de verificación y botón de navegación directa hacia «Documentos». Se implementó la Opción B de navegación: el enlace «Revisión documental» en la barra lateral se oculta dinámicamente para usuarios sin intervenciones ni designaciones de revisión en ámbitos activos (como el creador principal), y se mantiene visible para revisores y aprobadores designados. Soporte completo para temas claro y oscuro (`:root[data-theme='dark']`). Verificado: `oxlint` (0 advertencias/errores), compilación Vite/TypeScript exitosa, sincronización en contenedor `utaped-frontend-1` y verificación automatizada mediante Playwright con capturas de escritorio y tabletas. [Reporte](docs/reports/2026-11-05-60-review-workspace-redesign-and-conditional-navigation.md).

## 05/11/2026 — Rediseño de Inicio: Banner Inteligente y Priorización de Documentos Recientes

Implementado el rediseño dinámico de la pantalla de Inicio (`/`) mediante la Alternativa B. Cuando el usuario no tiene pendientes activos (`total === 0`), la tarjeta de pendientes se contrae automáticamente en una barra delgada y elegante («✓ Al día: No tienes tareas pendientes. Puedes continuar con tus documentos recientes.»), permitiendo que la lista de **Documentos recientes** ascienda a la zona activa superior (*above the fold*) con visibilidad inmediata de borradores y documentos vigentes sin requerir desplazamiento. El banner incluye un control interactivo «Ver filtros» para desplegar manualmente las categorías de pendientes cuando se requiera auditoría, y un botón «Contraer aviso» para restaurar el formato compacto. Cuando ingresan tareas asignadas (`total > 0`), la tarjeta de pendientes se expande automáticamente arriba con prioridad. Soporte completo de modo oscuro (`:root[data-theme='dark']`) y adaptación para tabletas. Verificado: `oxlint` (0 advertencias/errores), `tsc -b && vite build` correcto, sincronización en contenedor `utaped-frontend-1` y capturas visuales aprobadas. [Reporte](docs/reports/2026-11-05-59-home-smart-banner-recent-documents.md).

## 05/11/2026 — Modernización del CAPTCHA de audio institucional y corrección de accesibilidad

Modernizada la accesibilidad y claridad del CAPTCHA de audio en inicio de sesión y recuperación de contraseña. Frontend con reproducción automática inmediata al pulsar «Escuchar código», rebobinado interactivo desde el segundo 0 al repetir clic y desmontaje seguro al renovar. Backend con corrección de remuestreo mediante interpolación lineal de muestras, eliminando discontinuidades y chasquidos digitales; cadencia rítmica ajustada a dictado natural (~350 ms). Regenerados los 32 clips de audio con voz neuronal ecuatoriana (`es-EC-AndreaNeural`), pronunciación directa de caracteres (sin prefijo redundante «letra/número»), recorte de silencios muertos y atenuación suave de bordes (15 ms fade-in/out). Validado: pruebas backend `CaptchaAudioTests` y `CaptchaGenerationTests` aprobadas, `oxlint` (0 advertencias/errores), `tsc -b && vite build` correcto, y 2 pruebas Playwright E2E aprobadas en 2.8s; endpoint en vivo verificado sin clipping (4.70s para 5 caracteres). [Reporte](docs/reports/2026-11-05-58-captcha-audio-neural-modernization.md).

## 01/11/2026 — Simplificación de ejecución local y unificación del entorno

Unificado el entorno de desarrollo en el proyecto Docker `utaped` y base de datos `utaped`, estandarizando en el archivo `.env` (con plantilla `.env.example`). Los scripts `./scripts/start-development.ps1` y `./scripts/start-development.sh` autogeneran `.env` con contraseñas seguras si no existe y levantan por defecto la aplicación completa (PostgreSQL, backend, Mailpit y frontend compilado) sin exigir dependencias del host (Node/Java/Maven). Se mantiene soporte opcional para Vite (`-Vite`), documentos preparados (`-PreparedDocuments`), reseteo de semillas (`-ResetData`) y parada controlada (`-Stop`). Migración de datos sin pérdida desde `utaped-sample` (730 MB documentales, 8 planes, 7 usuarios dev y 47 migraciones) respaldada y verificada mediante SHA-256. [Detalles y verificación](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-11-01-57-simplify-local-execution.md).

## 01/11/2026 — Recuperación de actividades incompletas

La matriz conserva borradores incompletos por documento y usuario, separados de los datos oficiales, con control de concurrencia y reintento. [Detalles y comprobaciones dirigidas](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-11-01-56-matrix-recovery.md).

## 31/10/2026 — Correcciones OCT30 implementadas y verificadas

Implementados catálogos oficiales jerárquicos/aplicabilidad/importación, firmas personales múltiples, T2 con T3 aprobados, nota editable, anexos ampliados/custodia, búsquedas inmediatas, período actual, autoguardado, correo administrativo, carreras, estructuras JSON, feriados asistidos, propuestas futuras y detalle paginado de reportes. [Reporte y comprobaciones](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-31-55-client-corrections-implementation.md). 190 pruebas backend y 14 recorridos de navegador aprobados en tandas dirigidas, lint/typecheck/build correctos; no equivale a aceptación institucional. Matriz de participantes, contrato FirmaEC y política definitiva siguen pendientes.


Planificación tras la transcripción corregida (31/10/2026): [26 puntos OCT30 y tandas de corrección](docs/planning/2026-10-30-client-corrections.md), con prioridades, backend/frontend, dependencias y aceptación. Precisadas firmas personales múltiples, nota editable obligatoria, autoguardado y correo administrativo. En esa revisión inicial solo se documentó; la entrega técnica y pruebas posteriores se registran en la entrada superior. El checklist anterior conserva su alcance histórico y no acredita los requisitos nuevos. [Revisión](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-31-54-corrected-client-meeting-plan.md).

Frontend de cierre integrado y revisado (30/10/2026): copias multicarrera, sustituciones, historial de participantes y persistencia de filtros/ubicación. Corregidos bloqueos de modales y selección del mismo ámbito, límite de diez destinos y avisos que tapaban acciones. Lint, typecheck y build correctos; 14 pruebas backend y 25 escenarios de navegador aprobados. Aceptación institucional aún pendiente. [Revisión](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-53-frontend-closeout-review.md).

Cierre backend (30/10/2026): sustitución autorizada de revisores y copias explícitas T1 entre carreras, con concurrencia, idempotencia, auditoría y custodia. 19 escenarios dirigidos aprobados, incluido reintento de la prueba de concurrencia tras corregir su diagnóstico. Migración V38 probada en entorno aislado; frontend integrado en la revisión posterior y aceptación institucional pendiente. RC014/RC051 siguen parciales. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-52-backend-closeout-and-frontend-handoff.md), [contrato API](docs/api/review-reassignment-and-career-copies.md).

Checklist de reuniones del cliente (30/10/2026): lectura íntegra y contraste de código/cobertura existente; 84 puntos, 70 cumplidos técnicamente, 12 parciales y 2 pendientes institucionales/operativos. Sin nueva ejecución de suite integral ni aceptación del cliente. [Checklist](docs/requirements/client-meeting-checklist.md), [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-51-client-meeting-requirements-checklist.md).

Rediseño visual de la Revisión Documental (2026-10-30): interfaz modernizada bajo el UTAPED Modern Design System en bandeja e inspector de revisión (`ReviewWorkspace.tsx`, `RoundComparison.tsx`, `review.css`, `work-assistance.css`). Incorpora tarjetas KPI institucionales para métricas de bandeja, barra de contexto documental unificada (`.review-summary`) con chips de estado semántico (`En revisión`, `Ronda X`, páginas y sello de PDF conservado), mesa técnica de drafting (`.document-reading-desk`) con marco realista de hoja A4 y callout de instrucciones con recarga rápida de imagen, stepper vertical continuo para la ruta de validación (`.review-stages`) con nodos iconográficos conectados (check en completadas, pulso en activa, indicador de firma electrónica requerida), panel de decisión (`Tu decisión`) con etiquetas interactivas de alcance (`📍 Zona`, `📄 Página`, `🌐 General`), alerta visual ante observaciones pendientes en la ronda y tarjetas de observación enriquecidas con avatar del autor, insignias de alcance y botón para ir a la página asociada. Soporte completo de modo oscuro (`:root[data-theme='dark']`) y adaptación para tabletas. Verificado: `tsc -b && vite build` y `oxlint` (0 errores/advertencias); pruebas de aceptación en entorno aislado `review-signing-draft.spec.ts` (3/3), `contextual-administration.spec.ts`, `integral-audit.spec.ts`, `work-assistance.spec.ts` y circuito completo multi-rol `product-circuit.spec.ts` aprobadas al 100%. Capturas visuales verificadas en PC y tablet oscura. Sin commits ni push según las directrices vigentes. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-50-document-review-modern-ui-refinement.md).

Optimizada carga de Reportes: catálogos independientes sin recarga por filtros, skeleton inicial, actualización conservando datos solo de la misma consulta y errores de exportación separados. ReportingService evita JIT dentro de su transacción; medición aislada de 104–130 ms a 1–6 ms, sin extrapolar a latencia del navegador. Ocho pruebas backend y cuatro aceptación aprobadas, typecheck/lint/build correctos. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-49-report-loading-performance.md).

Cierre de separación Inicio/Reportes (2026-10-30): cabecera personal compacta sin duplicación; pendientes y recientes separados de analítica, navegación a Documentos y estados vacíos validados. Revisión final: siete pruebas de aceptación aprobadas, typecheck/lint/build y captura tablet oscura revisada; tres pruebas backend aprobadas en la implementación del contrato. Cierre mediante commits locales autorizado; sin push. [Frontend](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-48-home-reporting-separation-frontend.md).

Separación Inicio/Reportes: frontend y backend completados conforme a la decisión del propietario (`instruction.md`). Inicio concentra el espacio personal con pendientes de intervención (`PendingInbox`) y documentos recientes (`/api/tracking/recent`) con estado documental real, pill secundario de solo lectura, fecha de actualización legible, navegación a documentos y enlace `Ver todos los documentos`. Retiradas de Inicio todas las métricas analíticas, filtros de grupo/período y llamadas concurrentes (`/reporting`, `/work-plans/options`). Reportes de gestión concentra toda la analítica, gráficos ejecutivos, filtros de supervisión institucional y exportación CSV. Administración conserva su Panel general. Verificado: `typecheck`, `lint` y `build` de frontend correctos; 6 pruebas Playwright de aceptación en `management-reporting.spec.ts`, 4 en `work-assistance.spec.ts` y circuito completo multi-rol en `product-circuit.spec.ts` aprobados al 100% en entorno aislado; capturas PC/tablet y temas claro/oscuro en `utaped-sample`. Sin commits ni push según las directrices vigentes. [Reporte frontend](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-48-home-reporting-separation-frontend.md), [reporte backend](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-47-home-reporting-separation-backend.md).

Observaciones de revisión editables y retiro lógico propio implementados con historial en `review_observation_history`, eventos de auditoría y migración V37. Normalización de presentación de etiquetas heredadas («Revisión de ejemplo» y «Aprobación de ejemplo») sin alterar persistencia histórica. Resuelta la preservación estricta de página asociada al hojear el PDF, detección de dirty al convertir notas de página en generales, protección con confirmación previa al cancelar edición e incorporación del historial de observaciones en el manifiesto del ZIP de custodia de período antes de purgas. Verificado: seis pruebas backend dirigidas, tres pruebas de aceptación Playwright, typecheck/lint/build y actualización del entorno de desarrollo manual; sin commits ni push según las instrucciones vigentes. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-46-editable-review-observations-and-labels.md).

Panel general administrativo reorganizado con período/ventanas independientes, cuatro indicadores, alertas reales, SVG por estado/tipo y respaldo por ámbito, separado del avance declarado. Auditoría categorizada y filtros de período al abrir Reportes; sin acceso documental implícito de ADMIN. Integradas mejoras visuales staged de certificados/catálogos/flujos. Verificado: ocho backend dirigidas, seis aceptación, ocho E2E, revisión visual PC/tablet/temas y lint/TypeScript/build. Entorno local actualizado; commits locales sin push. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-30-45-administrative-executive-overview.md).

Revisadas e integradas las mejoras visuales pendientes, incluidas las últimas modificaciones administrativas fuera del staged. Lint/TypeScript/build y once pruebas de aceptación correctos; revisión PC/tablet/temas y conservación de formularios, filtros y permisos. Cerrado el Vite residual PID 28180; puerto 5173 libre y Docker 64431 conservado. Dos commits locales, sin push. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-29-44-interface-review-and-local-commits.md).

Implementados pendientes personales en Inicio, comparación del contenido conservado de rondas consecutivas y lista guiada antes de firma. Permisos, turnos, prórrogas, evidencia y artefactos firmados conservados. Batería general 225 backend y cuatro regresiones dirigidas correctas; aceptación UI, circuito documental, reportería y navegación administrativa verificados. Accesos y checklist T1/T2/T3 verificados con cuatro pruebas UI finales; datos manuales conservados y entorno local actualizado. Cierre mediante commits locales autorizado el 2026-10-29. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-43-personal-work-comparison-and-signing-checklist.md).

Revisadas dependencias locales del runtime y despliegue: API relativa, persistencia real, plantillas empaquetadas y semillas aisladas. Corregida compatibilidad SMTP productiva y reforzado preflight contra URL local, remitentes de ejemplo y datos de desarrollo. Ensayos locales quedan explícitos. 18 pruebas operativas, cinco guardas, renderizado Compose y lint/TypeScript/build correctos. Despliegue/aceptación institucional pendientes. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-42-production-local-dependency-review.md).

SMTP externo local conectado mediante compose con credenciales privadas y alias de variables. Autenticación y aceptación de correo técnico verificadas; contenedor actualizado, sin cambiar cuentas ni afirmar recepción final. Mailpit conservado para automatización. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-41-external-smtp-local-configuration.md).

Recuperación de acceso con confirmación persistente «Revisa tu correo», foco, inicio de sesión y corrección del correo; errores conservan datos. Corregida interferencia de respuestas tardías después de logout. Entrega local Mailpit y circuito completo de enlace/cambio de contraseña verificados; ocho E2E, aceptación específica, lint/TypeScript/build y revisión visual PC/tablet. Gmail requiere cuenta registrada y SMTP externo configurado; no se afirma entrega externa. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-40-recovery-confirmation-and-mail-delivery.md).

Inicio, panel administrativo y Reportes de gestión ampliados con estados, gráficos por grupo, evidencias pendientes, próximos vencimientos con prórrogas y avance declarado acompañado de cobertura. Promedio global por actividad, sin convertir falta de resultados en cero; detalles privados conservan permisos documentales. CSV ampliado con los mismos filtros. Verificado: 225 pruebas backend, 32 de aceptación final, dos verificaciones visuales de contraste, lint/TypeScript/build y capturas PC/tablet. Corregida la acumulación de cuota CAPTCHA exclusivamente entre logins positivos de la fixture aislada. Entorno local actualizado. Los cambios previos del staged se cerraron primero en 21dbbc1. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-39-management-dashboard-and-reports.md).

Revisadas las mejoras staged de navegación fija y norma visual: altura compartida de barra superior, superficies opacas y tema oscuro. Eliminada medición duplicada que no se ejecutaba tras cargar el inspector. Lint/build/TypeScript y tres pruebas de aceptación correctos, con posición real al desplazar en PC/tablet. Cierre separado antes de ampliar reportería. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-28-38-staged-viewer-navigation-review.md).

CAPTCHA de cinco caracteres en generación, validación y campo, con imagen centrada. Se conserva el alfabeto sin O/0 e I/1, audio, mayúsculas/minúsculas, renovación, caducidad y uso único. Interfaz sin explicación extensa ni indicación visible sobre longitud. Verificado: 222 pruebas backend, ocho E2E, aceptación de importación, lint/TypeScript/build y revisión visual PC/tablet. Entorno local actualizado y servidor Vite restaurado. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-37-five-character-captcha.md).

Motivos de solo lectura calculados por el servidor y compartidos por documento, matriz y anexos: revisión, aprobación, firma, archivo, permisos y fechas efectivas. Aviso informativo en los editores T1/T2/T3, sin falsa atribución a plazo vencido; etiqueta del PDF conservado reconciliada. Revisadas e integradas las mejoras visuales previas de regreso/seguimiento, con corrección de capas al desplazar. Verificado: 221 pruebas backend sin fallos; aceptación general 29/30 con timeout de captcha en importación, repetición aislada correcta y dos regresiones finales correctas; lint/TypeScript/build y revisión visual PC/tablet. Sin ampliar permisos ni modificar documentos firmados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-36-read-only-reasons-and-interface-review.md).

T1: «Seguimiento del documento» en la cabecera, separado de los pasos. Agrupa rondas, historial y ejecución para aprobados; conserva el paso de regreso y bloquea accesos con cambios pendientes. Verificado: lint, TypeScript, build y dos pruebas de aceptación aisladas (menú/teclado y circuito T1/T2 completo), con revisión visual de escritorio y tablet oscura. Cambios visuales del propietario previamente staged conservados aparte. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-35-document-follow-up-menu.md).

Auditoría técnica integral desde main 06c3b53 en fix/integral-product-audit: inventario, matriz con 122 IDs heredados y 32 escenarios, hallazgos y guion de aceptación. Corregidas cargas sin recuperación, falso trámite Quipux, plazos/integrantes y consultas administrativas; contratos y E2E reconciliados. Verificado: 215 backend, dos regresiones ampliadas T2/T3, 8 E2E, 29 aceptación final, lint/TypeScript/build, 5 guardas y 11 pruebas operativas. PDFs actuales revisados; backup/restauración de 4 documentos/10 archivos y transporte HTTPS comprobados. Sin cambios de permisos, motor ni artefactos firmados; entorno manual conservado. Cierre mediante commits locales, sin push. Aceptación y operación institucional pendientes según fuentes vigentes. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-34-integral-product-audit.md).

Consulta y revisión separadas del editor: lectores y revisores entran desde Documentos sin pasos de creación; las rondas reutilizan el inspector del PDF firmado y sus permisos. El responsable conserva su editor y los coautores su firma ordenada, confirmación y protección de cambios. Conservados historial, observaciones, ejecución y evidencias. Verificado: lint, TypeScript, build y 24 pruebas de aceptación finales, con revisión visual de escritorio y tablet en tema oscuro. Cierre en commit local, sin push. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-33-document-consultation-and-review.md).

Documentos sin anexos: conservan el apartado y muestran «(No aplica)» debajo del título; T1 mantiene «4. ANEXOS», índice y navegación, con numeración del mismo estilo que las demás secciones. Aplicado también a informes vacíos, conservando las referencias/enlaces cuando existen. Versiones técnicas de plantillas actualizadas; artefactos firmados intactos. Verificado: 57 pruebas documentales/de revisión, PDFs T1/T2/T3 revisados visualmente y frontend lint/build/TypeScript. Entorno local actualizado y cierre en commit local, sin push. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-32-empty-annex-section.md).

Paso 5 T1 con distribución dividida PC/tablet, visor único y «Finalizar y volver a Documentos» tras firmar, sin cambiar estado. Eliminado enlace redundante; descarga solo del PDF de la ronda aprobada y ruta preliminar bloqueada incluso en documentos anteriores. Visor aprobado conserva todas las firmas; no muestra controles de nueva firma en solo lectura. Verificado: 214 pruebas backend, 24 de aceptación finales, lint/TypeScript/build, descarga comparada por SHA-256 y revisión visual. Lanzador de aceptación protegido contra ejecuciones simultáneas; entorno manual actualizado con datos conservados. Cierre de todos los cambios pendientes mediante commits locales autorizados, sin push. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-31-signing-completion-and-approved-download.md).

Unificado el visor de preparación y firma: T1 muestra el PDF firmado real en su visor persistente, con navegación/ampliación y página de firma dinámica; T2/T3 reutilizan su visor. Eliminada la segunda imagen del bloque de firma, conservando resultado, historial y descarga. Comprobado manualmente y con TypeScript, lint, build y 24 pruebas de aceptación. Cambios staged del propietario preservados; sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-30-single-signed-preview.md).

Corregida la espera de firma con confirmación fuera de pantalla: modal centrado y recuperable, foco/cancelación conservados y estados de comprobación, confirmación y firma diferenciados. Pantalla manual desbloqueada sin registrar firmas nuevas. Lint, TypeScript, build y 24 pruebas de aceptación correctos; sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-29-signing-confirmation-recovery.md).

T1 reducido a cinco pasos con «Revisar y firmar» y preparación automática. Firma real con .p12/.pfx, inspección/confirmación de titular y sin vínculo administrativo obligatorio para autor/revisor; V36 separa usuario ejecutor y metadatos públicos del certificado. Firmas históricas conservadas; límites de atribución y confianza solo en docs/. Backend verificado: 214 casos finales sin fallos, con regresión de 9 tras ajustar una aserción histórica. Frontend lint/TypeScript/build y 24 pruebas de aceptación correctos; entorno local actualizado. Estado anterior en e778dd6; implementación actual sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-28-five-steps-and-provided-certificate.md).

T1: paso 5 Preparación de firma (elaboradores, cargos, páginas y flujo, sin firmar); paso 6 Revisión final y firma a ancho completo, confirmación del artefacto y acciones después del visor. Distribución en orden DOM sin reordenamiento CSS de revisión. Verificado: lint/TypeScript/build y 24 pruebas de aceptación; entorno local actualizado. Cambios visuales previos en d93be48; esta implementación sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-27-27-signature-preparation-and-final-review.md).

T1: visor persistente en los seis pasos, basado en el diseño de revisión final, con navegación contextual, ampliación, distribución PC/tablet y avisos de cambios pendientes. Revisión/firma conservan el artefacto preparado. Verificado: 33 pruebas documentales, repetidas 16 sobre la última revisión, 24 de aceptación y lint/TypeScript/build. Entorno local actualizado; implementación sin commit. Ajuste anterior de portada cerrado en 60889c7. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-26-26-persistent-plan-preview.md).

Portada T1: unidad y carrera justificadas y agrupadas, mayúsculas, separación del título y posición vertical según el PDF oficial. 33 pruebas documentales, TypeScript/build y revisión visual correctos. Entorno local actualizado; sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-25-25-t1-cover-layout.md).

Auditoría integral tras el checkpoint local 422b5c3: correcciones de documentos, navegación T2/T3, protección de firmas, estados de carga, contraste y accesibilidad. Verificado: 209 pruebas backend generales, 71 regresiones documentales repetidas tras el último ajuste, 24 de aceptación y lint/TypeScript/build. Entorno local actualizado; cierre autorizado en commits locales 6061b71, 99e3fcf y 9bf18ee, sin push. [Reporte y cobertura](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-25-24-project-audit.md).

Paso 6 sin generación duplicada y bandeja con ordenación global validada en servidor implementados. Verificado: 3 pruebas backend, 22 de aceptación y lint/TypeScript/build. Entorno local actualizado, sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-24-23-signing-step-and-document-ordering.md).

Historial T1/T2: margen interno vertical de 3 pt en las celdas de datos, conservando centrado y crecimiento automático de fila. Sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-24-22-history-cell-padding.md).

Historial T1/T2: fila de datos blanca, altura mínima tomada del template, versión sin prefijo y descripción del grupo. Verificado: 194 pruebas backend y revisión visual T1/T2. Entorno local actualizado, sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-24-21-official-change-history.md).

Nombre completo de FISEI, corrección de borradores sin firmas, nombres en documentos derivados nuevos, flechas locales del visor del paso 5 y normalización de párrafos vacíos extremos del T1 implementados y verificados: 193 pruebas backend y 21 de aceptación, lint/TypeScript/build. Entorno local actualizado, sin commit. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-24-20-faculty-name-and-preview-keyboard.md).

Flujo T1: navegación persistente de seis pasos, pie común, regreso desde matriz a Contenido y barra de acciones de anexos; conserva borrador entre Información general/Contenido y confirma salidas de otros editores. Revisado para commit local autorizado el 2026-10-24. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-18-persistent-plan-wizard.md).

Revisión de entrega: documentos institucionales, acciones de bandeja y mejoras de notificaciones verificados para cierre en commits locales. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-17-staged-review-and-commits.md).

Acciones documentales visibles: descarte de borradores y archivo de aprobados desde la tabla, modal con motivo, control de concurrencia y permisos derivados del servidor. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-16-document-list-lifecycle-actions.md).

Fidelidad documental: revisión de staged/worktree, encabezado institucional, índices con páginas y enlaces reales, matriz T1 completa y previsualización nítida. T1/T2 engine12 y T3 engine8 para composiciones nuevas. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-15-institutional-document-fidelity-review.md).

Encabezado T1/T2: etiqueta de fecha a la izquierda y valor a la derecha; portada con un único tipo de unidad según procedencia, engine10. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-13-header-date-value-and-unit-label.md).

Encabezado T1/T2: Fecha de elaboración conserva dos celdas y divisor vertical según el original; engine9 para composición nueva, sin reescribir firmados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-12-header-date-cells-and-commits.md).

Procedencia institucional: catálogo académico/administrativo, carreras y ámbitos asociados, selección de catálogo e información heredada bloqueada en Planes/Informes; V34 preserva registros y artefactos. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-11-institutional-provenance-catalog.md).

Paso 5 T1: previsualización automática con reutilización del artefacto vigente, pendientes y reintento; conserva documentos no editables y bloquea avance incompleto a firma. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-10-automatic-plan-preview.md).

Responsables del resumen: nombres agrupados en un único badge por celda; representación colectiva conservada. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-09-single-responsibles-badge.md).

Ajuste visual de matriz: Plazo en una línea y responsables con etiquetas compactas; detalle colectivo en tooltip. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-08-matrix-column-presentation.md).

Responsables colectivos: etiquetas de ejemplo según tipo de grupo, reparación limitada de semillas antiguas y trazabilidad individual visible en resumen. Revisión de mejoras visuales y navegación secuencial. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-07-collective-responsibility-and-ui-review.md).


Navegación secuencial T1: Anexos → Preparación → Firma con regreso al paso anterior y protección de cambios. Compilación/lint y recorrido interactivo mediante Playwright aprobados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-06-plan-step-navigation.md).


## Revisión de interfaz — 2026-10-23

Mejoras del propietario en documentos, matriz, formularios y notificaciones revisadas e integradas con correcciones de teclado/foco/solo lectura, filtros, tokens de color y protección de la selección de elaboradores. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-05-ui-review-and-hardening.md).

## Validación de avance desde matriz — 2026-10-23

Siguiente: Anexos exige al menos una actividad completa incluso sin cambios pendientes; toast y foco contextual, sin perder el borrador. Guardar una matriz vacía continúa disponible. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-04-matrix-step-validation.md).

## Escenarios documentales preparados — 2026-10-23

Carga opcional y repetible en desarrollo: Plan editable, Plan en revisión, Plan aprobado con evidencia e Informe en borrador. Artefactos reales, firmas autofirmadas de ejemplo sin persistir claves, servicios normales y conservación de documentos/credenciales existentes. Ya cargados en utaped-sample. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-03-prepared-example-documents.md).

## Usabilidad del paso 3 — 2026-10-23

Resumen de matriz antes del detalle, campos pendientes, acceso al editor por actividad y navegación directa a Anexos con guardado de cambios y conservación ante errores. PC/tablet, temas y teclado. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-02-matrix-overview-and-navigation.md).

## Corrección documental — 2026-10-23

Encabezado T1/T2 con proporciones institucionales, escudo sin reducción, altura de filas y separación explícita antes del contenido. Se conserva A4, paginación dinámica y bytes históricos; las nuevas composiciones usan engine8. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-23-01-institutional-document-spacing.md).

## Estado vigente al 2026-10-21

La tanda amplia incorpora un circuito documental de desarrollo integrado. No equivale a completar todos los apartados del Plan Maestro ni a aprobación institucional para producción. Los apartados anteriores conservados debajo son registros históricos de entregas parciales; la tabla y límites de esta sección expresan el estado actual.

| Capacidad | Alcance entregado |
|---|---|
| Organización | Edición/desactivación de carreras con concurrencia, historial visible de cargos/principales, recuperación delegada explícitamente a coordinadores; catálogo de carreras, ámbitos grupo/carrera/período, integrantes/cargos y responsable principal. Titularidad y unicidad de nuevos T1 por ámbito; acceso explícito, transferencia y concurrencia. |
| Creación documental | Modal de creación Plan de Trabajo / Informe de ejecución / Informe final, título propuesto por grupo/unidad y backend automático, búsqueda/paginación de Planes aprobados autorizados; crear o abrir Informe existente. Foco contenido, Escape/cancelación protegidos, selección conservada al filtrar. Históricos intactos; código individual pendiente de definición. |
| T1 | Editor con matriz y anexos, artefactos A4 de plantilla institucional, firmas reales sucesivas de los elaboradores y envío a revisión atómico tras la última firma en documentos por ámbito. |
| Estructura documental | ADMIN publica versiones de secciones/orden y apartados adicionales con texto inicial/obligatoriedad para T1/T2/T3. Cada documento conserva su estructura y contenido; los nuevos cambios no reescriben históricos. Se protegen encabezados, tablas oficiales y firmas/control final. |
| Plantillas de texto T1 | ADMIN configura/restaura la justificación inicial con versión, auditoría y formulario por acción. Se copia solo en Planes nuevos; históricos y blancos intencionales permanecen intactos. V23; [contrato](docs/api/document-templates.md). |
| Vista simultánea T1 | Paso Contenido con formulario y página real A4 en PC, ancho ajustable, alternancia en tablet, ampliación y reintento. Textos locales sin autosalvado ni artefacto firmable; mismo motor, contenido incompleto permitido y matriz vacía sin actividad ficticia. Endpoint privado con control de versión/estado/permisos y caché acotada en memoria. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-17-03-simultaneous-t1-preview.md). Matriz como editor simultáneo y T2 pendientes de extensión. |
| Revisión | Bandeja propia paginada con búsqueda/filtros/indicadores personales, tareas secuenciales, observaciones generales y resaltados, devolución y rondas independientes de versión formal, aprobación y descarga final autorizada. |
| Firmas sucesivas | Certificados personales temporales, vinculación pública por usuario, append incremental y comprobación de CMS/bytes previos. Sin material privado persistente ni afirmación de cadena/revocación/TSA. |
| Ejecución | PDF privado o enlace HTTPS versionado según el medio congelado en matriz; referencias textuales en T2 y manifiesto histórico, permisos del responsable asignado, fechas personales, cobertura e historial de evidencias. |
| Prórrogas | Coordinador del ámbito, destinatario individual, fecha original conservada, concurrencia e historial. Máximo técnico ajustable de tres días hábiles (fines de semana/feriados registrados excluidos) dentro del período. Reapertura de elaboración por ámbito y coordinador, con motivo y versión. Cinco días hábiles iniciales si no se indica fecha final; fechas explícitas preservadas. Ratificación institucional pendiente. |
| Informe de ejecución | Tipo interno T3; plantilla oficial UTA-SGC-A-1-1-P4-T2. Cortes I/II… de un T1 aprobado: actividades seleccionadas, porcentajes, análisis FODA, conclusiones/recomendaciones, mejoras, evidencias, anexos, autores, PDF A4, firma y revisión propias. No reemplaza al T2 final ni modifica al Plan. |
| Quipux | Exigencia opcional del flujo congelado; tras aprobar, coordinación registra PDF privado de constancia antes de evidencias/informes derivados/cierre del período. No hay integración remota ni modificación del PDF firmado. |
| T2 | Informe independiente derivado de T1 aprobado, narrativas, porcentaje manual, observaciones, delegaciones opcionales, anexos/evidencias y plantilla oficial A4; firma y revisión compartidas. |
| Versiones y archivo | Archivo lógico con motivo y familia formal T1/T2. Una actualización de aprobado crea nuevo ID/DRAFT/ronda 1 y conserva el anterior firmado. Una familia de Informe final por Plan, una versión activa. Borradores descartados manualmente: acceso exclusivo ADMIN; archivo automático por cierre es histórico, no descarte. |
| Flujos temporales | Plantillas generales, revisión asignada a cada ámbito y T1/T2/T3, guardado atómico y activación explícita del período. Participantes congelados, sin sustitución silenciosa por cambios de plantilla. Nuevas firmas requieren activación. Habilitación administrativa explícita de un T3 nuevo en períodos activados, una sola vez y sin alterar snapshots T1/T2. |
| Cierre e historial | ACTIVE→CLOSED con motivo, concurrencia, ZIP privado verificado; custodia completa ADMIN, verificación SHA-256 de la copia local y purga explícita tras gracia configurable (30 días). Inventario/auditoría retenidos; no hay borrado automático. Revisión pendiente conserva estados/bytes en solo lectura. Historia de períodos cerrados mediante cargo vigente con permiso administrativo explícito (ejemplos Decanato/Subdecanato), limitado por carrera cuando aplica; PDF histórico filtrado por aprobación. El ADMIN técnico no hereda permiso de lectura. |
| Avisos | Programador de vencimiento/evidencia pendiente con fechas personales, períodos vigentes y deduplicación persistente; avisos privados de restablecimiento de acceso. |
| Seguimiento | Filtros/CSV de totales/estados/cobertura y avance declarado separados: media simple de últimos resultados aprobados por actividad, prevaleciendo T2 final sobre T3; se informa la cantidad de actividades incluidas. ADMIN ve agregados sin acceso automático a contenido privado. |
| Desarrollo | Entorno y semillas aislados en utaped_dev, siete usuarios ficticios; Julio–Diciembre 2026 fijo, 3 carreras, 23 grupos, 30 ámbitos, 55 actividades y catálogos procedentes de templates. Configuración y pruebas sin modificar la DB principal ni importar firmas/autoridades reales. [Procedencia](docs/development/institutional-reference.md). |
| Aislamiento de entornos | Un entorno manual persistente utaped-sample; tres contenedores con Vite o cuarto frontend Docker opcional, mismos datos. Aceptación en utaped-acceptance desechable, guardas sin fallback manual, limpieza E2E/backend/aceptación y KeepOnFailure. Copias históricas detenidas y volúmenes conservados. Verificadas 177 pruebas backend, 16 de aceptación y regresiones adicionales de la tanda; lint/build aprobados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-16-02-single-development-and-isolated-tests.md). |
| Limpieza de ejemplos | Autorizada el 2026-10-17: respaldo validado, retirados los 122 documentos y usuarios extra de prueba; conservadas siete cuentas/contraseñas. Referencias oficiales reconstruidas: 3 carreras, 23 grupos, 30 ámbitos de Julio–Diciembre 2026, 55 actividades y 26 elementos de catálogo. A4 confirmado; archivos antiguos conservados fuera de la UI. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-17-01-clean-development-examples.md). |
| Importación | CSV administrativo UTF-8 prevalidado por fila, lotes atómicos, cuentas USER con contraseña aleatoria individual de descarga única y pertenencia opcional sin principal/permisos de recuperación; caducidad y limpieza de filas temporales. |
| CAPTCHA accesible | Mismo reto visual y audio español privado, teclado, reproducción/pausa/repetición, ID/sesión/caducidad/consumo únicos, sin proveedor externo. Aceptación de pronunciación con usuarios pendiente. |
| Carga documental | Escenarios aislados de tres autores/ámbitos, T1 extensos y T2 con evidencia paginada: generación, rasterizado, descarga, conflictos de evidencia y firmas concurrentes. Métricas por fase; no acredita capacidad institucional sostenida. |
| Acceso temporal | Cambio obligatorio de contraseña mantiene el acceso con una sesión nueva; revoca sesiones previas y enlaces. El cambio voluntario normal sigue cerrando las sesiones. |
| Interfaz | Se conserva la modernización del propietario y se amplía con tarjetas, métricas, editores por pasos, feedback toast, modo oscuro y adaptación a PC/tableta. |
| Navegación documental | Diseño staged revisado; URL conserva documento y sección T1/T2 al recargar, protege cambios ante navegación del historial y sigue nuevos IDs de Informes/versiones. Solo recupera contenido guardado, sin autosalvado del borrador local. 8 E2E generales y 11 escenarios sample verificados, con repetición focalizada de recarga/circuito. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-16-01-staged-ui-review-and-docker-plan.md). |
| Formularios por acción | Creación, edición y acciones cerradas inicialmente, con apertura explícita por botón; acceso/filtros visibles. Cancelación con confirmación de cambios y retorno de foco; editores documentales y flujos ya abiertos por acción conservados. Lint/build, 7 E2E generales y 8 de sample aprobados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-14-02-explicit-form-actions.md). |
| Confirmaciones y avisos | 41 llamadas confirm nativas sustituidas por modal asíncrono compartido; sin alert/confirm/prompt en src. Toasts y cambio de tema operables sobre el modal activo, teclado/foco de controles portales corregido. Staged del propietario validado y commit 59ceeb2; 7 E2E generales, 9 sample de regresión y 2 específicos aprobados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-14-04-custom-confirmations-and-staged-review.md). |
| Redacción | Propuestas T1/T2 con consentimiento, comparación, aplicar/descartar y protección ante cambios locales/versiones. Groq/OpenAI detrás de interfaz backend; deshabilitado por defecto. El propietario configuró proveedor/modelo/clave en sus entornos; aceptación de privacidad/calidad institucional pendiente. |
| Documentos extensos | Navegación directa por página, firmas/anexos/observaciones y estado de carga. Aceptación T1 extenso y T2 de 18 páginas con evidencia/índice/slots/firmas e integridad del Plan base. |
| Operación | Override HTTPS 64430 con servicios internos sin publicar, SMTP externo configurable y preflight. Respaldo conjunto DB/volumen/imágenes, validación y restauración en proyectos nuevos; ensayo completo con datos ficticios. No desplegado institucionalmente. |

Persistencia: Flyway V13–V33 y almacenamiento privado real. Los borradores individuales anteriores conservan sus IDs; se prohíbe crear nuevos por esa ruta fuera de fixtures de prueba. API: [circuito documental](docs/api/document-circuit.md) y [períodos/archivo](docs/api/period-control.md). Escenario: [entorno de ejemplo](docs/development/sample-environment.md). Evidencia: [circuito](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-01-large-document-circuit.md) y [cierre y flujos](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-02-period-closure-and-workflows.md). Administración/alertas: [contrato](docs/api/contextual-administration.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-03-contextual-administration-and-notices.md).

Importaciones/enlaces: [contrato](docs/api/user-imports-and-external-evidence.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-04-user-imports-and-external-evidence.md). Validación de esta tanda: 116 ejecuciones de pruebas de backend sin fallos, ocho escenarios E2E, lint/build y revisión visual de interfaces/T2.

Redacción/bandeja: [contrato](docs/api/writing-and-review-inbox.md), [configuración](docs/development/writing-configuration.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-05-writing-assistance-and-review-inbox.md). Validación vigente: 129 ejecuciones backend en 19 suites sin fallos, cinco E2E generales y cuatro escenarios del entorno de ejemplo, lint/build y revisión visual PC/tableta. Transporte IA con fixtures locales; no se consumió una cuenta externa. El agente de código/Trello se desarrolla aparte por el propietario.

Aceptación/operación: [escenarios](docs/testing/role-and-document-acceptance.md), [herramientas](docs/operations/production-readiness.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-12-06-role-acceptance-and-operational-readiness.md). Validación actual: 131 ejecuciones backend en 19 suites, diez escenarios E2E y siete pruebas de herramientas, sin fallos finales; lint/build y revisión visual. Recuperación de 57 documentos/156 archivos e imágenes originales; HTTPS con certificado temporal, cookie Secure, login y PDF firmado con hash intacto. Cuarenta consultas de salud concurrentes no acreditan dimensionamiento institucional.

Accesibilidad/carga (2026-10-13): [contrato](docs/api/local-access.md), [escenarios reproducibles](docs/testing/captcha-and-document-load.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-13-01-accessible-captcha-and-document-load.md). Validación: 135 ejecuciones backend en 20 suites, siete E2E generales y cinco de ejemplo; dos escenarios de audio repetidos sobre Nginx, sin fallos finales. Lint/build y revisión visual PC/tableta. No se modificaron datos principales, proveedores ni variables privadas. La concurrencia de firma se prueba en servicios reales con fixture de transporte seguro; no es carga de certificados por HTTPS.

Corrección del 2026-10-14: selector y nombres automáticos autorizados; [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-14-01-document-creation-options.md). 137 ejecuciones backend en 20 suites, siete E2E generales y seis de ejemplo aprobados; circuito reejecutado para reapertura sin duplicación. Lint/build y capturas PC/tableta. Ajustes visuales staged del propietario conservados en commit separado. Sin push/PR de esta rama ni modificaciones de DB principal.

### Trabajo que aún falta para completar el producto

- Ratificación institucional de retención/reapertura/cargos; los permisos históricos y la purga provisional controlada ya están implementados. Exportación histórica en streaming para volúmenes mayores al límite técnico inicial de 128 MiB. El ZIP no sustituye un respaldo restaurable.
- Política frente a bajas/cambio de ejecutores de flujos ya activados, sin invalidar asignaciones y firmas históricas.
- Administración avanzada de ámbitos, tabla oficial completa de cargos/fechas de vigencia, pertenencias globales por carrera y alta/importación delegada. Catálogo de cargos y asignación por período/carrera, CSV de asignaciones, integrantes ordinarios delegados, edición de carreras, historial visible de cargos/prórrogas y recuperación contextual explícita ya entregados. Agregar un miembro delegado no permite restablecer su contraseña global.
- Archivos adjuntos no PDF y formatos documentales oficiales adicionales: pendientes de especificación/plantillas. Referencias HTTPS ya entregadas, sin descarga ni comprobación remota de disponibilidad/integridad.
- Importación delegada, actualización de cuentas por archivo y distribución institucional de credenciales aún no entregadas. CSV administrativo ya implementado. Canales/frecuencia institucional y correo de recordatorios pendientes.
- Aceptación de tratamiento de datos, presupuesto y calidad real de redacción. El propietario configuró Groq/modelo/clave en el entorno principal y agregó variables al ejemplo; se verificó una llamada real con texto ficticio en la revisión anterior. Las pruebas automatizadas controlan sus respuestas y no consumen la cuenta. El agente de código/Trello lo construye el propietario por separado; queda fuera de este producto.
- Aceptación del audio con usuarios, necesidades que no cubre imagen/audio, prueba de carga documental sostenida y del transporte de firma HTTPS en infraestructura institucional. Carga acotada e integridad ya comprobadas; no se fija SLA. La API anterior de tareas conserva límite 200 por compatibilidad.
- Ratificación de ventanas T2, días de prórroga, múltiples elaboradores y secuencias/personas oficiales; los ejemplos no reemplazan esas decisiones.
- Insumos reales HTTPS/DNS/CA/firewall y SMTP institucional, custodio/cifrado/frecuencia/retención/RPO/RTO de respaldos y despliegue operativo. Las herramientas y restauración técnica de ejemplo ya están comprobadas; todavía se requiere ensayo/aceptación institucional. Puerto web principal 64430; el override productivo requiere selección explícita.

Validación de la tanda: [reporte del 2026-10-21](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-21-01-institutional-completion-and-stabilization.md).

Próxima etapa propuesta: recorrido de aceptación con el cliente, evaluación del audio con usuarios y ajuste de incidencias; cerrar reglas institucionales pendientes y validar carga/insumos reales de operación con DTIC. El agente externo no bloquea estas tareas. No se declara terminado el producto institucional.

## Registro histórico de entregas

Inicio: 2026-10-02. Actualización: 2026-10-06. PR #1–8 fusionados; base develop 248eeba. Entrega actual en feature/modern-workspace-access, con commits por bloque y un PR hacia develop.

El Plan Maestro del 2026-10-06 y la decisión posterior de rediseñar la interfaz prevalecen sobre las decisiones históricas. Las secciones anteriores fechadas se conservan como historial de entregas, no como preguntas institucionales aún abiertas cuando el Plan Maestro ya las resolvió. No se declara finalizado el proyecto.

| Área | Estado | Evidencia |
|---|---|---|
| Documentación inicial | Disponible; pendientes institucionales registrados | docs/requirements y docs/validation. |
| Stack productivo | Seleccionado e implementado | ADR-0001, manifests y Dockerfiles. |
| Credenciales locales | Implementado en alcance actual | Usuario/correo, CAPTCHA real, Argon2id y migración de bcrypt al login correcto, CSRF, sesión JDBC, cambio obligatorio, recuperación SMTP y reset ADMIN. Coordinador espera ámbitos. |
| Interfaz productiva | Base moderna implementada | Diseño propio, tokens/iconos, acceso, menú lateral, panel con datos reales, formularios/tablas, accesos administrativos y adaptación escritorio/tableta/móvil. Validación estética final del cliente pendiente. |
| Usuarios y permisos | Primera entrega implementada | Bootstrap, alta, directorio paginado, edición de nombre/permiso y activación con concurrencia; revocación y protección último admin. |
| Grupos y pertenencias | Primera entrega implementada | Alta/listado, edición/activación con concurrencia, MEMBER/COORDINATOR, asignación/retiro y aislamiento por objeto. |
| Períodos | Alta/consulta, rangos y ventana de elaboración de borradores | Fechas civiles inclusivas en zona configurable; cierre definitivo/reapertura pendientes. |
| Auditoría | Visor e historial documental inicial implementados | Filtros, paginación, nombres capturados para eventos nuevos y autorización por Plan; exportación CSV filtrada implementada; política de retención institucional pendiente. |
| Pruebas | Backend PostgreSQL y E2E de identidad ejecutados | docs/reports/2026-10-03-01-project-foundation.md. |
| CI | Workflow frontend/backend/E2E disponible | Base publicada y fusionada; cambios actuales verificados localmente, ejecución remota pendiente de publicación. |
| Notificaciones | Canal interno inicial implementado | Bandeja privada, contador, lectura y navegación con autorización; avisos de pertenencia y previsualización, sin correo/push. |
| Seguimiento personal | Panel inicial implementado | Contadores, filtros, distribución y documentos recientes bajo propiedad/pertenencia; sin métricas ficticias de aprobación. |
| Borradores T1 | Parcial; modelo pendiente de reconciliación | Persistencia/aislamiento/concurrencia implementados. Titularidad individual y carrera libre contradicen el nuevo modelo de comisión/carrera/período; migración pendiente, no habilitar como modelo institucional definitivo. |
| Actividades y matriz T1 | Primera entrega implementada | Catálogos por grupo, obligatorias/opcionales/Otra, fechas, responsables múltiples/colectivos, recursos/medios, fuente, resumen y persistencia atómica. |
| Catálogos y feriados | Administración inicial implementada | Altas, edición/desactivación de actividades/recursos/medios; denominación colectiva; feriados y restricción configurable por período. |
| Configuración de flujos | Primera entrega administrativa implementada | Etapas ordenadas T1/T2 por grupo; personas/roles/órganos, requerimiento de firma, borrador, revisiones inmutables y deshabilitación. No ejecuta revisión documental. |
| Anexos T1 | Implementados en alcance inicial | PDFs privados, sí/no, metadata, orden, etiquetas automáticas, baja lógica y concurrencia. |
| Preparación/previsualización T1 | Implementada en alcance inicial | Plantilla DOCX oficial, páginas T1 A4, matriz horizontal, índices reales, snapshot/PDF inmutables y visor paginado. |
| Preparación de firma | Implementada con bloqueo institucional | Snapshot de flujo/participantes, integridad y bloqueos por artefacto. Sin carga de secretos ni transiciones. |
| Núcleo criptográfico .p12/.pfx | Implementado; firma visible del elaborador conectada | CMS separado real RSA/EC, preservación incremental, comprobación de huella pública vinculada, vigencia e integridad. Modo PKIX interno disponible; la ruta de firma usa confianza directa por huella y declara cadena/revocación no comprobadas. |
| Firma visible del elaborador T1 | Primera entrega implementada | Administración vincula huella pública con evidencia de identidad; usuario selecciona archivo/contraseña. PDF independiente e inmutable, visor/descarga privados, ubicación real, reintentos idempotentes y auditoría. Sin almacenamiento de secretos. |
| T1 completo/T2, revisión, evidencias | Pendientes en producto | La firma del artefacto no finaliza ni envía el Plan; DRAFT permanece editable separado del firmado. Firmas de revisores, T2 y evidencias aún no entregados. |
| SMTP institucional/HTTPS/operación | Pendiente | Mailpit captura correo local; Compose local no es publicación institucional. |
| JPA/API v1/OpenAPI/Testcontainers | Pendiente de transición | Los módulos existentes siguen con JDBC y pruebas PostgreSQL aisladas por Compose. No se atribuye cumplimiento a tecnologías aún no incorporadas. |

## Espacio de trabajo y acceso — entrega 2026-10-06

UT-AUTH-020–024 y UT-UI-020 implementados en el alcance de [ADR-0003](docs/architecture/adr/0003-modern-workspace-access.md). Fuentes: Plan Maestro §§6–7 y decisión visual del propietario. Se incorporan sus plantillas/documentos como referencias, sin importar personas o permisos incompletos ni modificar Prototipos.

- Alta con nombres/apellidos y username normalizado, directorio con búsqueda por identificador y perfiles compatibles con registros históricos. V12 deriva usernames existentes y conserva nombres sin inferir su desglose.
- Hashes nuevos Argon2id; bcrypt previo sigue validándose y se actualiza después de credenciales correctas, con protección frente a cambio concurrente.
- CAPTCHA PNG real: seis caracteres, tres minutos, sesión, consumo atómico e invalidación al regenerar; sin bypass ni respuestas en claro. URL única para evitar reutilización de imágenes. Mantiene rate limiting y CSRF.
- Reset ADMIN con concurrencia, confirmación UI, contraseña temporal, revocación de sesiones/enlaces y auditoría sin secretos. El permiso de coordinador sigue pendiente del nuevo ámbito autorizado.
- Nueva base visual común para módulos existentes, menú/contexto/identidad, panel real y estados vacíos. Los períodos se expanden sin perder historial. Se conserva advertencia al abandonar cambios y se ignoran respuestas de identidad anteriores al logout.
- Login tras logout/expiración espera el nuevo CSRF antes de montar el reto, evitando sesiones anónimas paralelas. Una cuenta revocada no deja bloqueado el navegador para acceder con otra identidad.

Verificaciones: frontend lint/build, 59 pruebas backend con PostgreSQL aislado y tres escenarios E2E completos sobre Docker/Nginx. Se corrigieron fixtures de fecha que mezclaban UTC y America/Guayaquil sin debilitar controles. Capturas revisadas en escritorio/tableta/móvil y regresión de planificación, documentos, firma, administración y notificaciones. [Reporte nuevo](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-06-01-modern-workspace-access.md).

Próxima implementación: carreras y pertenencias por período/cargo, responsable principal, titularidad y unicidad por comisión/carrera/período, archivo de borradores y conservación histórica. Después: workflow secuencial, tareas/observaciones/rondas, múltiples firmas y firma→envío atómico; luego ejecución/evidencias y T2. El rediseño no concede permisos ni resuelve esas transiciones por apariencia visual.

## Trazabilidad

FR-AUTH-001/003/004/005 cubiertos en esta entrega; FR-AUTH-002 parcialmente: contraseñas temporales para altas administrativas, sin importación masiva. FR-GRP-001/002/003 cubiertos; FR-GRP-006 parcial: MEMBER/COORDINATOR, no roles personalizados. FR-PER-001/002 cubiertos para alta/consulta; FR-PER-003 parcial hasta edición/configuración posterior. FR-ARCH-DB-001 implementado.

Directorio paginado y edición de perfiles están implementados. Administración completa, roles personalizados, importación y políticas institucionales de períodos/retención aún no se entregan. Las reglas institucionales pendientes no se consideran resueltas por la existencia de tablas o pantallas.

## Entrega de borradores T1

Commit de esta entrega autorizado el 2026-10-03. El nuevo agente de inspección de proyecto/Trello está registrado como requisito, sin implementación ni cambios al esquema documental: [alcance y propuestas](docs/requirements/project-advisor-agent.md).

FR-T1-001 parcial: identidad autenticada, grupo y período; unidad y carrera son texto manual mientras no exista catálogo institucional. FR-T1-004 registra fecha civil al crear; FR-T1-005 depende de finalización futura. FR-T1-CONT-001/002 disponen de un campo persistido por documento, permitiendo valores incompletos en borrador. No se afirma que el asistente T1 completo esté implementado.

Q-001 y Q-002 siguen pendientes: no se redefine el número de pasos; hay dos secciones de edición inicial. Unicidad por docente/grupo/período configurable y deshabilitada provisionalmente. La idempotencia de una solicitud no equivale a unicidad institucional.

Validación anterior: frontend build/lint, 15 pruebas backend con PostgreSQL aislado y E2E ampliado con Vite y Nginx/Docker. Reporte: [borradores T1](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-03-work-plan-drafts.md).

## Actividades y matriz T1

FR-ACT-001–006, FR-DATE-001–004, FR-RESP-001–005, FR-REC-001–005, FR-MED-001–003, FR-MAT-001/002 y UT-SEC-011 cubiertos en alcance inicial de borradores. No constituye aceptación institucional de catálogos/feriados; los datos deben configurarse por administración. Se conservan snapshots de selección y se valida pertenencia activa al volver a guardar. No hay PDF ni evidencia en este módulo.

La matriz comparte el contador técnico del Plan y no permite sobrescrituras entre secciones o sesiones. Obligaciones nuevas se incorporan solo al borrador editable, sin reescribir selecciones ya guardadas; solo lectura muestra exclusivamente la matriz guardada.

Q-001/Q-002 siguen pendientes; no se ha fijado el asistente completo ni cambiado la unicidad provisional. El agente interno código/Trello sigue documentado y no implementado.

Evidencia anterior: [reporte de actividades y matriz](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-05-work-plan-activities.md); entrega fusionada por PR #3. Anexos y preparación documental se incorporan en la entrega siguiente descrita abajo.

## Anexos y preparación documental T1

FR-ANX-001–005 implementados en alcance inicial. UT-SEC-017 parcial: condición explícita de nota de datos personales. UT-SEC-019 parcial hasta aceptación institucional; UT-SEC-020/022/023/025 cubiertos en previsualización inicial. UT-SEC-021 parcial con campos institucionales manuales; UT-SEC-024 parcial: solo elaborador conocido, sin firma ni workflow institucional supuesto.

El propietario confirmó almacenamiento local privado persistente con 10 MB/anexo y 20 anexos ajustables, y A4 manteniendo estructura/estilo. Q-010/Q-013 parcialmente resueltas; retención, aceptación final y operación institucional siguen pendientes. [ADR-0002](docs/architecture/adr/0002-t1-document-preparation.md), [API](docs/api/t1-document-preparation.md) y [respaldo](docs/development/document-storage.md).

Flyway V6 incorpora archivos privados, anexos y artefactos. PDF real validado, hash comprobado en lecturas, snapshot independiente y PDFs anteriores conservados tras editar/quitar anexos. pageCount y espacios de elaboración derivados de composición real. Generar no altera versión formal, estado ni contador de edición.

Validación: 22 pruebas backend con PostgreSQL aislado; frontend build/lint; E2E ampliado con Vite y Nginx/Docker. Revisión visual de las 8 páginas del escenario con anexos y 9 del escenario de contenido largo. [Reporte de entrega](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-07-t1-document-preparation.md).

Siguen pendientes firma real, ejecución de flujos por grupo, revisión/observaciones, T2, evidencias y agente interno código/Trello. [Publicación autorizada](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-08-t1-publication.md); revisión y fusión a cargo del propietario. Próxima entrega sugerida: configurar flujos por grupo y bandeja de revisión, definiendo primero Q-003/Q-007 y sin simular firmas productivas.



## Flujos, administración y trazabilidad

Configuración T1/T2 por grupo, borrador, etapas ordenadas, destinatarios personales/roles/órganos colegiados, revisiones técnicas inmutables y deshabilitación. FR-FLOW-001–005 cubiertos para configuración; asignación a documentos y ejecución institucional pendientes de Q-003/Q-007/Q-018. Configurar un flujo no equivale a aprobar un documento ni conceder acceso.

Directorio con búsqueda literal/paginación, filtros, perfiles de usuario/grupo y contadores de concurrencia. Las bajas son lógicas, conservan documentos y revocan el ámbito aplicable. Visor de eventos administrativo y registro del Plan con autorización exacta, sin acceso privilegiado a archivos ajenos. La exportación CSV administrativa filtrada está implementada; no existe política de retención institucional.

Evidencia: [reporte de entrega ampliada](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-09-workflow-administration-audit.md), [flujos](docs/api/workflow-configuration.md), [directorio](docs/api/administrative-directory.md), [auditoría](docs/api/audit-history.md).

## Seguimiento, notificaciones y exportación

UT-SEC-051 parcial: bandeja interna privada, contador, lectura y navegación con autorización; primeros avisos de pertenencia y previsualización. Asignación/revisión/evidencias/vencimientos y canales externos dependen de módulos/políticas aún pendientes. Q-015/Q-017 no se consideran resueltas. Seguimiento personal usa datos reales de T1 y ventanas vigentes, sin ranking ni sanciones.

Exportación ADMIN de auditoría con filtros aplicados, todas las filas hasta un límite técnico ajustable, snapshot consistente, control de acceso, representación segura de valores de texto y registro de descarga. No exporta PDF ni cambia retención; no constituye un reporte institucional definitivo.

[Reporte de entrega](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-03-10-tracking-notifications-audit-export.md). Siguiente paso recomendado: acordar contrato de firma real y reglas de asignación/transición por grupo para implementar finalización T1 y revisión sobre artefactos exactos. Q-003/Q-007/Q-018 bloquean ese comportamiento; T2/evidencias se construyen después sobre decisiones y artefactos preservados.

## Preparación de firma y snapshots de flujo — entrega 2026-10-04

Mecanismo .p12/.pfx confirmado por el propietario el 2026-10-04; flujos aún no ratificados. Nuevos artefactos fijan revisión vigente T1, etapas y participantes/nombres/actividad resueltos, conservando órganos sin representantes personales cuando así están configurados. Cambios de configuración o participantes afectan vigencia de preparación y nunca reescriben PDFs anteriores. Consulta/UI por documento y artefacto explícitos, con integridad verificada y acceso del elaborador vigente, sin bypass ADMIN ni acceso de futuros revisores.

El núcleo interno genera y verifica una firma CMS real sin recomponer el PDF, exige huella pública y raíces confiables explícitas y borra los arrays de contenedor/contraseña en éxito/fallo. No se conserva ninguna referencia en servicio persistente. La destrucción completa de copias internas JCA/JVM no puede garantizarse. No está conectado a HTTP, almacenamiento, asignaciones, finalización ni notificaciones.

FR-SIGN-* permanece parcial/no habilitado en producto: vinculación real de cuenta/certificado, revocación, TSA/perfil, representación visible y múltiples firmas no están entregados. Q-003/Q-018 no se cierran; no se agrega ningún estado distinto de DRAFT. [Contrato](docs/decisions/signature-review-contract.md), [ficha de validación](docs/validation/workflow-signature-confirmation.md) y [reporte de entrega](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-04-01-signature-core-workflow-snapshots.md).

## Firma visible del elaborador — entrega 2026-10-05

La entrega actual conecta el núcleo a firma/consulta/descarga privadas, con huella pública administrativa, comprobación básica y ubicación visible derivada. El PDF firmado queda separado del borrador editable y conserva bytes/hashes históricos. FR-SIGN-001–005 son PARCIAL: se entrega elaborador, no múltiples firmantes o aceptación institucional. Cadena/revocación se declaran no comprobadas. HTTPS por defecto, sin persistir secretos; entorno HTTP solo explícito local. Continúan DRAFT y los bloqueos de finalización/envío/aprobación. [API](docs/api/author-signing.md) y [reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-05-01-visible-author-signing.md).

## Actualización 2026-10-07: contraseña y toast

Diseño de cambio de contraseña del propietario revisado y registrado por separado. Avisos operativos/error/advertencia convertidos a toast común en los módulos actuales; conserva validaciones de campos y confirmaciones de acciones sensibles. Tres escenarios E2E, lint/build y capturas de escritorio/móvil verificados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-07-01-password-layout-and-toasts.md). Sigue en el PR #10 abierto hacia develop.

## Actualización 2026-10-07: temas y destinos de interfaz

Modo claro/oscuro con selector iconográfico flotante, tooltip, preferencia del sistema, persistencia local y sincronización entre pestañas. Documentos institucionales/CAPTCHA sin inversión de colores. Destinos vigentes: PC y tablet, sin nuevos estilos específicos de celular. Lint/build y cinco escenarios E2E verificados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-07-02-color-themes.md). Por instrucción actual del propietario solo se realiza commit local; no se actualiza el PR ni se hace push hasta nueva indicación.

## 2026-10-07 — Espacio administrativo independiente

- ADMIN inicia en Panel general: usuarios registrados/activos, grupos activos, períodos registrados y eventos administrativos recientes, consultados en APIs existentes.
- Navegación y renderizado independiente de usuarios, grupos/pertenencias, períodos, actividades, recursos/medios, feriados, flujos, auditoría y certificados. Directorio de usuarios y perfiles de grupos separados.
- Inicio personal y documentos separados del espacio administrativo. Una cuenta ADMIN con pertenencia activa puede cambiar de espacio sin cambiar de identidad ni ampliar los permisos del servidor.
- Protección de formularios sin guardar al navegar, cerrar sesión, recargar y cambiar de espacio; guardado de un formulario conserva la advertencia de otros formularios pendientes.
- Sin cambios de backend, migraciones, variables de entorno ni estilos nuevos para teléfonos. Carreras/cargos, plantillas administrables, reportes globales y ejecución de revisión/aprobación continúan pendientes conforme al alcance anterior.
- Cambios locales sin commit, push ni actualización del PR, por instrucción expresa. Validación detallada en el reporte de esta entrega.

## 2026-10-07 — Proxy persistente de desarrollo

Vite obtiene automáticamente el puerto del backend desde `BACKEND_PORT` del `.env` principal; `API_TARGET` de la terminal o `frontend/.env.local` permite un destino explícito. Sin configuración conserva 8080, el predeterminado de Compose. Se agrega ejemplo seguro y documentación de reinicio/arranque de servicios. No se modifican puertos Docker ni variables privadas del propietario. Sin commit.

## Revisión del staged — 2026-10-17

Modernización del propietario conservada: menú plegable, editor/matriz T1, campos T2, vista simultánea y estudio modal de redacción con propuesta editable. Corregidas sustituciones silenciosas de justificaciones históricas, foco y confirmaciones anidadas, protección de propuestas editadas, nombres accesibles de matriz/logout y salto directo de página. La configuración ADMIN T1 no cambia documentos existentes ni plantillas A4. Backend completo (146 casos) y dos pruebas focalizadas aprobados; 13 escenarios de aceptación, ocho E2E generales, lint/build y revisión visual PC/tablet aprobados. [Revisión y validaciones](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-17-04-staged-templates-and-ui-review.md).

## Personas ficticias realistas — 2026-10-17

Semillas con siete nombres completos y cargos legibles; actualización acotada de etiquetas originales, sin sobrescribir perfiles personalizados. Credenciales, permisos, documentos y artefactos conservados. Aplicado en utaped-sample con respaldo previo y comprobación de integridad; nuevas instalaciones usan la misma presentación. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-17-05-realistic-development-identities.md).

## Auditoría de reuniones — 2026-10-17

La transcripción completa de reuniones hasta el 06-10-2026 confirma faltantes del producto: estructura versionada de plantillas, múltiples elaboradores/cargos y administración contextual, entre otros. Se localizaron diferencias concretas en aprobación con observaciones registradas, órganos colegiados sin personas y acceso a borradores descartados. Son hallazgos de inspección estática, no correcciones entregadas ni pruebas nuevas. Quipux, retención y cómputos de plazos requieren reconciliación; la transcripción no sustituye automáticamente el Plan Maestro ni demuestra aceptación del producto. [Matriz, fuentes y prioridades](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-17-06-meeting-transcripts-gap-audit.md).

## Tanda de autoría y revisión — 2026-10-18

Entregado: selección independiente de elaboradores T1/T2, principal único editor, cargos congelados, firmas sucesivas previas a revisión, aviso al siguiente coautor y congelación tras la primera firma. Decisión colegiada con registrador designado sin firma personal, bloqueo de completar/firmar con observaciones de la ronda y encabezado institucional compartido corregido. V24; [contrato](docs/api/document-authorship-and-review.md). Verificados 150 backend durante la tanda y 4 escenarios finales focales, 15 de aceptación más 2 finales sobre código actual, 8 E2E, lint/build y revisión visual. [Reporte de entrega](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-18-01-document-authorship-review-and-headers.md). No incluye todavía catálogo completo de cargos, Quipux, retención ni delegaciones administrativas avanzadas.

## Bordes del encabezado institucional — 2026-10-18

Bordes exteriores e interiores explícitos y continuos para T1/T2, con logo combinado y separación de unidad/carrera. engine6 evita reutilizar nuevas preparaciones del motor anterior; artefactos firmados conservados. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-18-02-institutional-header-borders.md).

## Matriz y catálogos — 2026-10-20

Fuente editable aclarada, «Elaborado por» automático y representación colectiva al seleccionar todos, sin casilla adicional. Combo de actividades con texto solo en Otra; recursos/medios conservan catálogos y Otro. Semillas adicionales opcionales en grupos sin catálogo: 20 ejemplos separados de las 55 actividades de fuentes oficiales, exclusivamente en desarrollo. [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-20-01-matrix-catalogs-and-collective-responsibility.md).

## Reglas institucionales provisionales — 2026-10-20

F1: prórrogas de evidencias en días hábiles (sin fines de semana ni feriados registrados) y reapertura individual de elaboración por ámbito concedida por su coordinador, con historial y auditoría (V25). F2: fecha de elaboración fijada al preparar la firma y sello visible con QR, firmante y fecha en el espacio asignado. F3: copia de custodia del período y eliminación de su documentación tras período de gracia, conservando inventario, huella y auditoría (V26). F4: cargos institucionales por período y carrera, etapas de flujo por cargo, importación CSV y alta/retiro de integrantes por el coordinador del ámbito (V27). [Reporte](https://github.com/Andriu-Dex/utaped/blob/f2243b23019f62243365d89a67bc12f031bf60ba/docs/reports/2026-10-20-04-institutional-rules-and-execution-report.md).


## Validación interna para trámite externo — 2026-11-23

Implementación de cierre explícito `VALIDATED`, distinto de `APPROVED`, conservado en el snapshot del flujo. Incluye configuración administrativa, finalización secuencial, descarga autenticada del PDF validado, auditoría, notificación, estados en consulta y contador separado en reportes/CSV. Los artefactos históricos conservan su resultado original; la validación interna no habilita ejecución ni informes reservados a aprobación. Se añadieron el Plan T1 y el Informe T2 de evento, sus editores, los PDF basados en los DOCX oficiales y el correo de turno de firma con reintentos. El alcance confirmado del trámite externo termina en la descarga del PDF validado. [Registro y pendientes](docs/planning/2026-11-23-internal-validation-and-events.md).

## Plantillas de flujo y ayuda en pantalla — 2026-12-01

«Flujos de aprobación» ofrece dos plantillas de partida dentro de «Editar flujo»: «Comisión — aprobación interna» (Revisión y Aprobación) y «Coordinación — validación para trámite externo» (una Validación, asignada al cargo Subdecano/a cuando existe y está activo). Las plantillas reemplazan las etapas del borrador solo tras confirmación y dejan los participantes vacíos, porque la matriz oficial de revisores y aprobadores sigue pendiente; los bloqueos existentes indican qué falta completar. La ayuda contextual explica el resultado del trámite, la firma previa de los elaboradores y la incompatibilidad de funciones. Sin cambios de backend ni de esquema. [Reporte](docs/reports/2026-12-01-69-workflow-templates-and-help.md).

## Anulación de firmas de elaboración y panel de estado — 2026-12-01

Mientras se recopilan las firmas de elaboración, el responsable ve el estado de cada elaborador (firmó, en turno o en espera) y puede reenviar el aviso a quien tiene el turno, como máximo una vez cada 10 minutos. Puede además reabrir la edición: se anulan todas las firmas de la versión, se conservan en el historial (V51), se avisa por notificación y correo a quienes ya habían firmado y la secuencia empieza de nuevo sobre una nueva previsualización. Solo el responsable puede hacerlo y únicamente con el documento en borrador; un documento en revisión sigue el circuito de devolución existente. [Reporte](docs/reports/2026-12-01-70-author-signature-cancellation.md).

## Funciones de usuario — 2026-12-02

Al crear o editar un usuario, administración indica sus funciones: elaborar, revisar, validar o aprobar; puede marcar varias (V52). Las funciones acotan quién puede ser responsable principal o coelaborador, quién puede elegirse en una etapa por persona de revisión, validación o aprobación (si no tiene la función, la persona aparece deshabilitada y el flujo muestra un bloqueo) y a quién se puede sustituir un participante de revisión. La regla que impide repetir funciones en un mismo documento sigue vigente. Las cuentas existentes e importadas conservan todas las funciones. [Reporte](docs/reports/2026-12-02-71-user-capabilities.md).

## Tipo de trámite por grupo y datos de ejemplo — 2026-12-02

La lista de grupos en administración muestra el trámite del Plan de Trabajo de cada grupo: «Aprobación interna», «Validación para trámite externo» o «Sin flujo». En el entorno de desarrollo, cuatro unidades terminan en validación interna por el cargo de ejemplo Subdecano/a: UPE, Vinculación, Investigación y Tutor de seguimiento. Son asignaciones de ejemplo, no reglas institucionales. [Reporte](docs/reports/2026-12-02-72-procedure-type-and-example-validation.md).

## Reinicio de datos de desarrollo — 2026-12-02

`start-development.ps1 -ResetData` conserva las tablas de referencia creadas por migraciones (`institutional_unit`, `institutional_document_template` y `academic_career`), y la semilla vuelve a arrancar. [Reporte](docs/reports/2026-12-02-73-development-reset-reference-data.md).

## Vista continua del documento — 2026-12-02

La previsualización muestra todas las páginas seguidas, con la barra de páginas fija y desplazamiento a la sección de cada paso. El campo del código de verificación muestra lo escrito en mayúsculas. [Reporte](docs/reports/2026-12-02-74-continuous-preview-and-captcha.md).

## Revisión de usabilidad — 2026-12-02

Guías del siguiente paso en firma, Mi organización, lista y creación de documentos, matriz e inicio; ajustes visuales menores. [Reporte](docs/reports/2026-12-02-75-usability-guidance.md).

## Revisión de usabilidad de administración — 2026-12-02

Selección por tarjetas y período vigente preseleccionado, jerarquía de acciones en Feriados y Auditoría, títulos de sección e íconos de navegación coherentes, y ajustes en Usuarios, Cargos, Períodos y Carreras. [Reporte](docs/reports/2026-12-02-76-administration-usability.md).

## Rediseño visual: inicio, barra lateral y perfil — 2026-12-02

Inicio en dos columnas con fases del período, cuenta en la barra lateral con nombre corto y vista «Mi perfil» (datos, contraseña, funciones y grupos). [Reporte](docs/reports/2026-12-02-77-home-sidebar-and-profile.md).

## Rediseño visual: cabecera del menú lateral y Documentos — 2026-12-02

Marca compacta en el menú lateral, barra superior en una línea y lista de Documentos con chips por estado, columna de actualización, filas clicables y menú «Más acciones». [Reporte](docs/reports/2026-12-02-78-sidebar-brand-and-documents-list.md).

## Rediseño visual: bandeja de revisión — 2026-12-02

Bandeja de revisión con filtros compactos, chips de estado con conteo, pendientes destacadas y filas clicables; acciones de Documentos solo con íconos. [Reporte](docs/reports/2026-12-02-79-review-inbox.md).

## Rediseño visual: espacio de trabajo de revisión — 2026-12-02

Espacio de trabajo de revisión con cabecera compacta, documento más amplio, divisor ajustable y panel de decisión fijo. [Reporte](docs/reports/2026-12-02-80-review-workspace.md).

## Rediseño visual: revisión y firma del elaborador — 2026-12-02

Barra superior opaca, pasos fijos sin hueco, confirmación junto a «Preparar firma», comprobación compacta y espacios de firma plegables. [Reporte](docs/reports/2026-12-02-81-author-signing.md).

## Rediseño visual: consulta documental — 2026-12-03

Herramientas integradas en el encabezado, subtítulo de consulta, panel lateral sin observaciones vacías, información en dos columnas con divisor arrastrable y vista previa que ya no desplaza la ventana al cargar. [Reporte](docs/reports/2026-12-03-82-document-consultation.md).

## Rediseño visual: línea de tiempo e historial del documento — 2026-12-03

Línea de tiempo compacta sin pestaña de auditoría duplicada; historial con encabezado estándar, agrupación por día, actualización con ícono y paginación solo cuando hay más páginas. [Reporte](docs/reports/2026-12-03-83-document-timeline-history.md).

## Rediseño visual: rondas y observaciones — 2026-12-03

Lista de rondas en tarjetas con cierre y número de observaciones (`observation_count` en el historial de rondas), detalle con subtítulo de consulta y «Volver a rondas», y comparación solo desde la segunda ronda. [Reporte](docs/reports/2026-12-03-84-review-rounds.md).

## Rediseño visual: actividades y evidencias — 2026-12-03

Encabezado estándar con indicadores en etiquetas, actividades plegables (las completas empiezan plegadas), una fila por medio de verificación y acciones secundarias compactas. [Reporte](docs/reports/2026-12-03-85-execution-evidence.md).

## Rediseño visual: Mi organización y vocabulario «comisión» — 2026-12-03

La interfaz dice «comisión» en lugar de «ámbito». Mi organización lista las comisiones agrupadas por carrera con búsqueda, filtros y rol del usuario (`my_role`), y el detalle es una vista propia con volver, integrantes con rol único y acciones secundarias. [Reporte](docs/reports/2026-12-03-86-my-organization.md).

## Rediseño visual: Reportes de gestión y vocabulario «comisión» — 2026-12-03

Filtros en una barra compacta, indicadores con el ícono junto al número, detalle de actividades abierto desde «Actividades por comisión», «Todo al día» en una línea y tabla de resultados con 10 columnas que cabe en PC. Fuera de administración la interfaz dice «comisión» en lugar de «grupo»; el catálogo administrativo pasa a «Catálogo de comisiones». [Reporte](docs/reports/2026-12-03-87-management-reports.md).

## Rediseño visual: editor del Plan (paso 1) y «Crear documento» — 2026-12-03

Acciones junto al título, pasos y modos de vista en una sola barra, vista previa que ya no oculta su barra al cargar, procedencia heredada como datos de solo lectura, «Guardar borrador» solo con cambios, elaboradores como sección compacta y ventana de creación con cierre ✕ y un solo título. [Reporte](docs/reports/2026-12-03-88-plan-editor-general.md).

## Rediseño visual: editor del Plan, Contenido y matriz — 2026-12-03

El paso 2 sin datos repetidos; el paso 3 con un solo encabezado «Actividades del Plan», un solo «Agregar actividad», fuente y nota en «Datos de la matriz», «Guardar matriz» solo con cambios, fichas compactas en vista dividida y una vista previa que reintenta sin aviso cuando el servidor está ocupado. [Reporte](docs/reports/2026-12-03-89-plan-editor-content-matrix.md).

## Rediseño visual: editor del Plan, Anexos — 2026-12-03

Encabezado dentro de la tarjeta con número de anexos y espacio usado, interruptor «Sin anexos / Con anexos», límites en una línea, una fila compacta por anexo con acciones en íconos, edición en un diálogo, avisos para el estado vacío y sin el botón «Recargar anexos». Aplica también a los anexos de T2 y T3. [Reporte](docs/reports/2026-12-03-90-plan-editor-attachments.md).

## Rediseño visual: editor del Plan, Revisar y firmar — 2026-12-03

Encabezado «Revisar y firmar» dentro de la tarjeta de estado, firma sin tarjeta anidada, selector de versión sin texto cortado, sin lista duplicada de espacios de firma y «Elaboradores, opciones y circuito de revisión» como sección plegable con estilo propio debajo de la firma.

## Rediseño visual: catálogo de actividades y anexos de imagen — 2026-12-03

El diálogo «Agregar actividad» muestra búsqueda y origen en una fila, con el número de actividades por origen. Los filtros institucionales quedan plegados y cada actividad del catálogo es una tarjeta con su categoría. «Otra actividad» se presenta como una opción aparte, el estado vacío indica qué hacer y el contador aparece junto al botón. En el PDF, cada anexo de imagen comienza con su título «Anexo X. Título» y la imagen original justo debajo, en lugar de una imagen centrada en una página vacía. Los PDF anexos se insertan sin cambios, como antes. En el entorno de ejemplo se incorporaron al catálogo de cada comisión las actividades oficiales que sugiere la referencia institucional 2026.

## Rediseño visual: editor del Informe de ejecución (T3) — 2026-12-03

El Informe de ejecución usa la misma disposición que el Plan:
- **Cabecera:** compacta, con «Seguimiento del documento».
- **Pasos:** siete pasos en una sola fila.
- **Vista:** dividida, de edición o de previsualización, con redimensionador y vista previa del contenido guardado.
- **Anexos y «Firma y finalización»:** se muestran dentro del mismo editor. Los enlaces «Revisar» de la comprobación llevan al paso pendiente.
- **Paso 2:** contador de actividades con resultado y porcentaje compacto.
- **FODA:** matriz 2×2.
- **Acciones de mejora:** estado vacío explicativo y tarjetas por acción.

La vista previa de borradores T3 ya no falla cuando una actividad seleccionada todavía no tiene porcentaje.

## Rediseño visual: editor del Informe final (T2) — 2026-12-03

El Informe final usa la misma disposición que el Plan y el Informe de ejecución:
- **Cabecera:** compacta, con «Seguimiento del documento».
- **Pasos:** ocho pasos en una fila.
- **Vista:** dividida, con vista previa del contenido guardado y redimensionador.
- **Anexos y firma:** se muestran dentro del mismo editor.
- **Guardado:** junto a la navegación entre pasos.
- **Información general:** cortes de referencia como tarjetas seleccionables.
- **Resultados:** contador de actividades con resultado y porcentaje compacto.
- **Delegaciones:** estado vacío explicativo.

La vista previa ya admite borradores T2 normales y actividades sin porcentaje declarado.

## Rediseño visual: espacio de eventos — 2026-12-03

El Plan y el Informe de evento usan la misma disposición que los demás editores:
- **Cabecera:** compacta, con «Seguimiento del documento» (rondas, línea de tiempo e historial) y con «Crear o abrir informe del evento» entre las herramientas.
- **Vista:** dividida, de edición o de previsualización.
- **Datos del evento:** agrupados en identificación, fecha y hora, modalidad y lugar, asistentes, logística y difusión, y protección de datos.
- **Desarrollo del evento:** contador de actividades completas, tarjetas por actividad y estado vacío explicativo.
- **Diálogo de actividad:** responsables como etiquetas seleccionables y acciones «Cancelar» / «Aplicar actividad» al pie.
- **Guardado:** junto a la navegación entre pasos.

El asistente de redacción conserva la sugerencia si un autoguardado no cambió el texto del campo.

## Rediseño visual: períodos académicos — 2026-12-03

- **Crear período:** botón en la cabecera de la página; el formulario abre en un diálogo y se cierra al registrar el período.
- **Resumen del período:** selector, fechas en formato día/mes/año, estado, fases de elaboración y revisión (en curso, días restantes o finalizada) y totales de documentos.
- **Flujos de Plan e Informe:** encabezado «Asignación por comisión», explicación breve y estado vacío mientras no se elige una comisión.
- **Avisos y cierre:** en dos columnas; el cierre usa un botón de contorno de peligro y recuerda que cerrar no aprueba documentos.
- Modo oscuro completo y una sola columna en tableta.

## Rediseño visual: plantillas — 2026-12-03

- **Cabecera:** descripción breve; las secciones quedan al primer nivel, sin tarjeta contenedora.
- **Texto inicial:** encabezado «Texto inicial · T1» con icono, «Editar plantilla» a la derecha, metadatos en una fila y vista previa del texto.
- **Estructura versionada:** formato documental junto a los totales de versión y secciones; herramientas JSON como botones secundarios compactos; «Editar estructura» con icono de edición; «Subir» y «Bajar» con iconos.
- Modo oscuro completo y totales a ancho completo en tableta.

## Rediseño visual: flujos de aprobación — 2026-12-03

- **Lista de grupos:** búsqueda por nombre y grupos agrupados por tipo (comisiones, clubes, unidades académicas y otros) con icono y contador.
- **Detalle:** botón de volver a los grupos junto al nombre del grupo; grupo y tipo documental en una fila.
- **Configuración vigente:** etapas como pasos numerados con rol y responsables, seguidos del resultado final del flujo.
- **Acciones:** «Editar flujo» con icono de edición, «Deshabilitar configuración» con contorno de peligro y «Recargar flujo» como acción secundaria; historial en un bloque propio.
- Modo oscuro completo y una sola columna en tableta.

## Rediseño visual: catálogo de actividades — 2026-12-03

- **Lista de grupos:** el mismo selector con búsqueda y bloques por tipo que «Flujos de aprobación», ahora compartido (`GroupPicker`).
- **Detalle:** botón de volver a los grupos junto al nombre del grupo.
- **Actividades del grupo:** sección principal con contador, «Crear o editar actividad» como acción principal, «Incorporar actividades oficiales» y «Editar denominación colectiva» como secundarias, y el tipo de cada actividad como etiqueta.
- **Propuestas procedentes de Informes:** franja compacta con contador; se resalta solo cuando hay propuestas pendientes.
- Modo oscuro completo.

## Rediseño visual: recursos y medios — 2026-12-03

- **Cabecera:** descripción breve; «Crear o editar elemento» con icono de edición.
- **Filtros:** búsqueda por nombre y filtros «Todos», «Recursos» y «Medios de verificación» con contador.
- **Lista:** dos bloques, «Medios de verificación» y «Recursos institucionales», con icono y contador, en dos columnas en PC; el formato de cada medio aparece como etiqueta.
- Modo oscuro completo y una sola columna en tableta.

## Rediseño visual: feriados y restricciones — 2026-12-03

- **Cabecera:** descripción breve de la página.
- **Dos columnas en PC:** «Feriados registrados» como sección principal con contador; «Consulta asistida de feriados» y «Restricción por período» como tarjetas de herramientas con icono y encabezado.
- **Feriados:** cada fecha se muestra con día, mes abreviado y día de la semana; estado vacío que remite a agregar o a la consulta asistida.
- Modo oscuro completo y una sola columna en tableta.

## Rediseño visual: usuarios — 2026-12-03

- **Búsqueda:** el directorio ya filtra al escribir; «Buscar usuarios» pasa a ser una acción secundaria.
- **Tabla:** «Administrador» destacado y «Usuario» discreto; estado como punto verde «Activo» o etiqueta ámbar «Inactivo».
- **Acciones:** desactivar con candado y contorno de peligro; restablecer acceso con llave.
- **Paginación:** «Página X de Y · N usuarios»; los botones de anterior y siguiente son iconos y solo aparecen si hay más de una página.
- Modo oscuro completo.

## Rediseño visual: catálogo de comisiones — 2026-12-03

- **Acciones:** «Crear grupo» (principal) y «Asignar integrante» (secundaria) en una fila compacta, en lugar de dos tarjetas.
- **Un solo directorio:** se retira la cuadrícula de grupos duplicada; cada fila de la tabla tiene «Integrantes», que abre el panel de miembros de ese grupo, y «Editar perfil».
- **Tabla:** sin desplazamiento interno; trámite del plan como texto discreto y estado con el mismo marcador que «Usuarios».
- Modo oscuro completo.

## Rediseño visual: carreras y comisiones — 2026-12-04

- **Resumen:** texto breve, cifras y «Crear comisión» en la misma tarjeta.
- **Directorio de comisiones:** tabla con comisión, carrera o unidad, período, responsable principal e integrantes, con búsqueda y filtro por carrera; «Gestionar» abre el detalle existente y desplaza hasta él. El selector «Comisión institucional» se conserva.
- **Carreras y unidades:** al final de la página, a ancho completo para que la tabla de unidades no se recorte.

## Rediseño visual: cargos institucionales — 2026-12-04

- **Catálogo de cargos:** título y texto más breves; nueva columna «Historial» (Autorizado / Sin acceso), acciones solo con icono y «Desactivar» con contorno de peligro; estado con el marcador de «Usuarios».
- **Asignaciones por período:** el período vigente queda preseleccionado y se reduce el espacio entre tarjetas.
- Modo oscuro completo.

## Rediseño visual: reportes de gestión — 2026-12-04

- **Indicadores:** la cuarta tarjeta destaca la cobertura de resultados (actividades informadas) y deja el avance declarado como dato secundario, para no sugerir un 100 % global.
- **Estado documental:** «Validados internamente» con color propio (violeta) en el gráfico y la leyenda; la tarjeta ya no se estira hasta la altura de la columna vecina.
- **Actividades por comisión:** filas más compactas.
- **Resultados documentales:** «Sin resultado» como texto atenuado en una sola línea, lo que reduce la altura de las filas.
- Modo oscuro completo.

## Rediseño visual: auditoría administrativa — 2026-12-04

- **Encabezado:** texto breve bajo el título; la tarjeta «Registro de acciones» usa kicker e icono en recuadro. Las acciones siguen en la tarjeta, dentro de la región de auditoría.
- **Filtros:** la etiqueta visible pasa a «Registro afectado» (el nombre accesible se conserva) y los campos quedan alineados.
- **Tabla:** fecha en negrita con la hora debajo, filas más compactas y objeto atenuado cuando coincide con el actor.
- **Paginación:** «Página X de N» con flechas compactas, como en «Usuarios».
- Modo oscuro completo.

## Rediseño visual: certificados — 2026-12-04

- **Encabezado:** texto breve bajo el título y candado en recuadro de sección.
- **Búsqueda:** «Buscar firmante» y «Cuenta del firmante» en una sola fila; contador de firmantes sobre el listado.
- **Firmante elegido:** resumen con inicial, nombre y correo, y botón «Cambiar firmante» para volver al listado.
- **Sin certificados:** estado vacío compacto que indica que los certificados aparecen al vincularse a la cuenta.
- Modo oscuro completo.
