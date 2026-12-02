# Vista continua del documento y código de verificación

## Objetivo

Atender dos observaciones del propietario:
- la previsualización mostraba una sola página a la vez y saltaba de página en cada paso, lo que desperdiciaba espacio;
- el código de verificación del inicio de sesión aceptaba minúsculas.

## Cambios

- **Vista continua** (`PlanPreview`): todas las páginas se muestran seguidas y se recorren con scroll.
  - La barra de páginas queda fija arriba e indica la página que se está leyendo.
  - Las flechas, el campo «Ir a página» y las referencias (portada, secciones, firmas, anexos) desplazan la vista hasta esa página.
  - Al cambiar de paso, la vista se desplaza a la sección correspondiente. Las ediciones dentro del mismo paso conservan la posición de lectura.
  - Borradores: el servidor genera el PDF una sola vez y lo conserva en caché; las páginas cercanas a la lectura se piden una por una.
  - Documentos preparados y firmados: las imágenes se cargan de forma diferida (`loading="lazy"`).
  - Si el servidor responde «Hay otra generación en curso», la vista reintenta sola hasta tres veces.
- **Saltos de página del PDF:** no se modificaron. Portada, secciones, firmas y anexos empiezan en página nueva porque así lo define la plantilla institucional T1/T2.
- **Código de verificación:** se sigue aceptando minúsculas. El código solo usa mayúsculas y números, por lo que no se pierde seguridad, y el código de audio no puede distinguir mayúsculas. El campo ahora muestra lo escrito en mayúsculas, igual que la imagen.

## Validaciones ejecutadas

- Frontend: lint y compilación sin errores.
- Aceptación completa (`scripts/test-acceptance.ps1`): 64 pasaron, 2 omitidas, 0 fallos.
- E2E (`scripts/test-e2e.ps1`): 8 de 8.
- Pruebas ajustadas a la vista continua:
  - `draft-preview.spec.ts` ahora comprueba que se cargan varias páginas seguidas;
  - `product-circuit.spec.ts` comprueba que todas las páginas visibles provienen del PDF firmado o aprobado;
  - `review-navigation-combobox.spec.ts` se ajustó a que haya varias imágenes en pantalla.
- Capturas revisadas en escritorio (vista dividida) y en tablet con modo oscuro.

## Pendiente

- Las páginas lejanas a la lectura muestran «Cargando página N…» hasta que el usuario llega a ellas; en los borradores se piden de una en una.

## Alcance

Solo interfaz. Sin cambios de API ni de base de datos.
